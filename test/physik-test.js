// Prüft den Physikkern: Kräfte gegen Handrechnung, Ruhe, Zittern, Stabilität.  node test/physik-test.js
const P = require('../physik.js'), LEVELS = require('../level.js');
let bad = 0; const check = (n, ok, info) => { if (!ok) bad++; console.log((ok ? 'ok     ' : 'FEHLER ') + n + '  ' + info); };
const run = (w, s, f) => { for (let i = 0; i < s / P.H; i++) { w.step(); if (f) f(w); } };

{ // Zweibock: Eigengewicht im Knoten, Stabkraft = m·g / (2·sin a)
  const L = { ...LEVELS[0], anchors: [[0, -2], [4, -2]] }, w = new P.World(L, [[0, -2, 2, 0, 'steel'], [4, -2, 2, 0, 'steel']], { start: -40 });
  const free = w.nodes.find(n => !n.fixed && n.kind === 'bridge'); w.motor = 0; run(w, 4);
  const soll = free.m * P.G / (2 * Math.SQRT1_2), ist = Math.abs(w.beams[0].F);
  check('Stabkraft gegen Handrechnung', Math.abs(ist / soll - 1) < .01, `${ist.toFixed(3)} kN, erwartet ${soll.toFixed(3)} kN`);
}
for (const L of LEVELS) { // Ruhe ohne Laster; Zittern = Richtung wechselt in jedem Schritt (4× in Folge), nicht einzelne Stöße
  const rest = P.restSpeed(L, L.plan), v = new P.World(L, L.plan), last = [], run = []; let zit = 0;
  while (v.state === 'run' && v.t < 40) {
    const old = v.nodes.map(n => n.y); v.step(); if (v.t < 1) continue;
    v.nodes.forEach((n, i) => { const d = n.y - old[i], r = run[i] = run[i] || []; if (last[i] * d < 0) r.push(Math.abs(d)); else r.length = 0; last[i] = d;
      if (r.length >= 4) zit = Math.max(zit, Math.min(...r.slice(-4))); });
  }
  check(`${L.id}: ruht und zittert nicht`, rest < 1e-3 && zit < 1e-4, `Restbewegung ${(rest * 1000).toExponential(1)} mm/s, Zittern ${(zit * 1000).toFixed(4)} mm`);
}
{ // Dauerbelastung: zufällige Bauten einstürzen lassen, nichts darf explodieren
  let s = 7, vmax = 0, nan = 0, breaks = 0, slow = 0; const R = () => (s = (s * 48271) % 2147483647) / 2147483647;
  for (let k = 0; k < 60; k++) {
    const L = LEVELS[k % LEVELS.length], b = L.plan.filter(q => q[4] === 'road' || R() > .35), w = new P.World(L, b), t0 = performance.now(); let c = 0;
    while (w.t < 16) { w.step(); c++; for (const q of w.nodes) { if (!Number.isFinite(q.x + q.y)) nan++; else vmax = Math.max(vmax, Math.hypot(q.vx, q.vy)); } }
    breaks += w.broken; slow = Math.max(slow, (performance.now() - t0) / c);
  }
  check('60 Einstürze stabil', !nan && vmax < 44.9, `${breaks} Brüche, höchste Geschwindigkeit ${vmax.toFixed(1)} m/s, höchstens ${slow.toFixed(2)} ms je Schritt`);
}
{ // Reihenfolge des Bauens darf das Ergebnis nicht ändern
  const L = LEVELS[9], a = P.simulate(L, L.plan), b = P.simulate(L, [...L.plan].reverse().map(q => [q[2], q[3], q[0], q[1], q[4]]));
  check('Ergebnis unabhängig von der Baureihenfolge', a.peak === b.peak && a.time === b.time, `${a.peak}`);
}
{ // Zugbrücke: geschlossen gebaute Brücke ohne Zylinder muss das Schiff treffen; die Klappen schließen exakt
  const L = LEVELS.find(l => l.id === 'hafen'), fix = L.plan.filter(b => b[4] !== 'push' && b[4] !== 'pull'), r = P.simulate(L, [...fix, [0, 0, 2, 1, 'steel'], [2, 1, 4, 1, 'steel'], [4, 1, 6, 0, 'steel']]);
  check('Schiff trifft geschlossene Brücke', r.state === 'lost' && /Schiff/.test(r.why), r.why);
  const w = new P.World(L, L.plan); run(w, w.go); const q = w.latches[0], a = w.nodes[q.a], b = w.nodes[q.b];
  check('Zugbrücke schließt', Math.hypot(a.x - b.x, a.y - b.y) < .02, `Spalt ${(Math.hypot(a.x - b.x, a.y - b.y) * 1000).toFixed(1)} mm`);
}
{ // Seile übertragen nie Druck
  let least = 0; const L = LEVELS.find(l => l.id === 'eis'), w = new P.World(L, [...L.plan, [0, 4, 5, 0, 'rope']].filter(b => P.beamLen(b) <= P.MATS[b[4]].max));
  run(w, 8, () => { for (const b of w.beams) if (b.slack) least = Math.min(least, b.F); }); check('Seile ziehen nur', least >= -1e-9, `kleinste Kraft ${least.toFixed(3)} kN`);
}
{ // Wiederholung: zweite Rechnung bricht am selben Teil zur selben Zeit
  const L = LEVELS[2], b = L.plan.filter(q => q[4] === 'road' || Math.min(q[0], q[2]) < 3), x = P.simulate(L, b).first, y = P.simulate(L, b).first;
  check('Wiederholung identisch', x && x.key === y.key && x.t === y.t, x && `${x.key} bei ${x.t.toFixed(3)} s`);
}
{ // Brücken-Code: hin und zurück, Tippfehler wird erkannt
  let ok = true, caught = 0, n = 0; for (const L of LEVELS) { const c = LEVELS.encode(L, L.plan), d = LEVELS.decode(c); ok = ok && LEVELS[d.li] === L && JSON.stringify(d.beams) === JSON.stringify(L.plan);
    for (let i = 3; i < c.length; i += 5) { n++; const t = LEVELS.decode(c.slice(0, i) + (c[i] === 'A' ? 'B' : 'A') + c.slice(i + 1)); if (!t || JSON.stringify(t) === JSON.stringify(d)) caught++; } }
  const s = LEVELS.sandLevel({ gap: 16, rise: 0, car: 7, towers: true, ship: true, wind: true }), q = LEVELS.decode(LEVELS.encode(s, [[0, 0, 2, 0, 'road'], [2, -3, 2, 0, 'pull']]));
  check('Brücken-Code', ok && caught === n && q.li === -1 && JSON.stringify(q.cfg) === JSON.stringify(s.sand), `${caught} von ${n} Tippfehlern erkannt`);
}
process.exit(bad ? 1 : 0);
