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
    const L = LEVELS[k % 10], b = L.plan.filter(q => q[4] === 'road' || R() > .35), w = new P.World(L, b), t0 = performance.now(); let c = 0;
    while (w.t < 16) { w.step(); c++; for (const q of w.nodes) { if (!Number.isFinite(q.x + q.y)) nan++; else vmax = Math.max(vmax, Math.hypot(q.vx, q.vy)); } }
    breaks += w.broken; slow = Math.max(slow, (performance.now() - t0) / c);
  }
  check('60 Einstürze stabil', !nan && vmax < 44.9, `${breaks} Brüche, höchste Geschwindigkeit ${vmax.toFixed(1)} m/s, höchstens ${slow.toFixed(2)} ms je Schritt`);
}
{ // Reihenfolge des Bauens darf das Ergebnis nicht ändern
  const L = LEVELS[9], a = P.simulate(L, L.plan), b = P.simulate(L, [...L.plan].reverse().map(q => [q[2], q[3], q[0], q[1], q[4]]));
  check('Ergebnis unabhängig von der Baureihenfolge', a.peak === b.peak && a.time === b.time, `${a.peak}`);
}
process.exit(bad ? 1 : 0);
