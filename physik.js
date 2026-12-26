/* Brückenschlag – Physikkern (Fast-Shift_J Studios)
   Einheiten: Meter, Tonnen, Sekunden, Kilonewton.
   Verfahren: implizites Euler-Verfahren mit Newton-Iteration und Skyline-Cholesky.
   Es bleibt auch bei sehr steifen Stäben stabil und schwingt nicht auf.
   Läuft im Browser (window.Physik) und in Node (require). */
(function (root) {
  'use strict';
  const CELL = 2, G = 9.81, H = 1 / 120, DECK = 0.16;

  // Preis €/m, Gewicht t/m, Höchstlänge m, Stärke kN (Zug wie Druck), EA kN
  const MATS = {
    road:  { name: 'Straße', price: 100, mass: 0.22, max: 4.5, cap: 180, EA: 20000 },
    wood:  { name: 'Holz',   price: 50,  mass: 0.07, max: 6,   cap: 130, EA: 11000 },
    steel: { name: 'Stahl',  price: 140, mass: 0.15, max: 9,   cap: 420, EA: 34000 },
    rope:  { name: 'Seil',   price: 25,  mass: 0.015, max: 14, cap: 200, EA: 12000, slack: true },
    // Hydraulik: ändert beim Öffnen einer Zugbrücke ihre Länge um den Faktor move
    push:  { name: 'Druckzylinder', price: 220, mass: 0.12, max: 7, cap: 420, EA: 30000, move: 1.7 },
    pull:  { name: 'Zugzylinder',   price: 220, mass: 0.12, max: 9, cap: 420, EA: 30000, move: .4 }
  };

  // Fahrzeuge: x relativ zum Vorderrad, y über der Fahrbahn. r = Rad- bzw. Eckenradius
  // links: [Knoten, Knoten, Steifigkeit je Tonne Gesamtgewicht]
  const S = 2500, F = 260;
  const VEHICLES = {
    van: { name: 'Kleinlaster', mass: 4, speed: 6.5, nodes: [
      { x: 0, y: .42, r: .42, m: .1, wheel: 1 }, { x: -3.1, y: .42, r: .42, m: .1, wheel: 1 },
      { x: 0, y: 1.6, r: .4, m: .38 }, { x: -3.1, y: 1.6, r: .4, m: .42 }],
      links: [[0, 1, S], [2, 3, S], [0, 2, F], [1, 3, F], [0, 3, F], [1, 2, F]] },
    truck: { name: 'Laster', mass: 10, speed: 6, nodes: [
      { x: 0, y: .5, r: .5, m: .08, wheel: 1 }, { x: -4.4, y: .5, r: .5, m: .08, wheel: 1 },
      { x: 0, y: 1.8, r: .4, m: .38 }, { x: -4.4, y: 1.8, r: .4, m: .46 }],
      links: [[0, 1, S], [2, 3, S], [0, 2, F], [1, 3, F], [0, 3, F], [1, 2, F]] },
    tipper: { name: 'Kipper', mass: 14, speed: 5.5, nodes: [
      { x: 0, y: .52, r: .52, m: .06, wheel: 1 }, { x: -3.9, y: .52, r: .52, m: .06, wheel: 1 },
      { x: -5.2, y: .52, r: .52, m: .06, wheel: 1 },
      { x: 0, y: 1.9, r: .4, m: .32 }, { x: -4.6, y: 1.9, r: .4, m: .5 }],
      links: [[0, 1, S], [1, 2, S], [3, 4, S], [0, 3, F], [1, 4, F], [2, 4, F], [0, 4, F], [1, 3, F], [2, 3, F]] },
    semi: { name: 'Sattelzug', mass: 26, speed: 5.5, nodes: [
      { x: 0, y: .52, r: .52, m: .04, wheel: 1 }, { x: -3.6, y: .52, r: .52, m: .04, wheel: 1 },
      { x: 0, y: 1.6, r: .4, m: .16 }, { x: -3.6, y: 1.6, r: .3, m: .16 },
      { x: -10.2, y: .52, r: .52, m: .04, wheel: 1 }, { x: -11.5, y: .52, r: .52, m: .04, wheel: 1 },
      { x: -10.9, y: 1.6, r: .3, m: .3 }, { x: -3.6, y: 3.4, r: .3, m: .11 }, { x: -10.9, y: 3.4, r: .3, m: .11 }],
      links: [[0, 1, S], [2, 3, S], [0, 2, F], [1, 3, F], [0, 3, F], [1, 2, F],
        [3, 6, S], [3, 7, S], [6, 8, S], [7, 8, S], [3, 8, S], [6, 7, S],
        [4, 6, F], [5, 6, F], [4, 5, S], [3, 4, F], [3, 5, F]] },
    ice: { name: 'Eiswagen', mass: 3, speed: 5.5, nodes: [
      { x: 0, y: .42, r: .42, m: .1, wheel: 1 }, { x: -3.1, y: .42, r: .42, m: .1, wheel: 1 },
      { x: 0, y: 1.6, r: .4, m: .38 }, { x: -3.1, y: 1.6, r: .4, m: .42 }],
      links: [[0, 1, S], [2, 3, S], [0, 2, F], [1, 3, F], [0, 3, F], [1, 2, F]] },
    bus: { name: 'Bus', mass: 12, speed: 6, nodes: [
      { x: 0, y: .5, r: .5, m: .07, wheel: 1 }, { x: -5.6, y: .5, r: .5, m: .07, wheel: 1 },
      { x: 0, y: 1.8, r: .4, m: .4 }, { x: -5.6, y: 1.8, r: .4, m: .46 }],
      links: [[0, 1, S], [2, 3, S], [0, 2, F], [1, 3, F], [0, 3, F], [1, 2, F]] },
    tank: { name: 'Panzer', mass: 36, speed: 4, nodes: [
      ...[0, 1, 2, 3, 4].map(i => ({ x: -i * 1.1, y: .42, r: .42, m: .04, wheel: 1 })),
      { x: 0, y: 1.5, r: .4, m: .4 }, { x: -4.4, y: 1.5, r: .4, m: .4 }],
      links: [[0, 1, S], [1, 2, S], [2, 3, S], [3, 4, S], [5, 6, S], ...[0, 1, 2, 3, 4].flatMap(i => [[i, 5, 130], [i, 6, 130]])] },
    herd: { name: 'Elefantenherde', mass: 17, speed: 3.6, nodes: [[0, 5, 1], [-5, 5, 1], [-9.4, 2, .6], [-13, 5, 1]].flatMap(([x, t, k]) => [
      { x, y: .3, r: .3, m: .22 * t / 17, wheel: 1 }, { x: x - 1.7 * k, y: .3, r: .3, m: .22 * t / 17, wheel: 1 },
      { x, y: 1.9 * k, r: .4, m: .28 * t / 17 }, { x: x - 1.7 * k, y: 1.9 * k, r: .4, m: .28 * t / 17 }]),
      links: [0, 4, 8, 12].flatMap(i => [[0, 1, S / 2], [2, 3, S / 2], [0, 2, F / 2], [1, 3, F / 2], [0, 3, F / 2], [1, 2, F / 2]].map(l => [l[0] + i, l[1] + i, l[2]])) }
  };

  const sqrt = Math.sqrt, abs = Math.abs, min = Math.min, max = Math.max;
  const smooth = t => t <= 0 ? 0 : t >= 1 ? 1 : t * t * (3 - 2 * t);

  /* ---------- Bauplan-Hilfen (Rasterkoordinaten) ---------- */
  const gcd = (a, b) => { a = abs(a); b = abs(b); while (b) { const t = a % b; a = b; b = t; } return a; };
  const beamLen = b => CELL * sqrt((b[2] - b[0]) * (b[2] - b[0]) + (b[3] - b[1]) * (b[3] - b[1]));
  const beamCost = b => beamLen(b) * MATS[b[4]].price;
  const totalCost = bs => Math.round(bs.reduce((s, b) => s + beamCost(b), 0));
  const orient = b => (b[0] < b[2] || (b[0] === b[2] && b[1] <= b[3])) ? b : [b[2], b[3], b[0], b[1], b[4]];
  const keyOf = b => { const o = orient(b); return o[0] + ',' + o[1] + ',' + o[2] + ',' + o[3]; };

  // Teilt Stäbe an Knoten, durch die sie laufen, und entfernt Doppelte (das zuletzt gebaute zählt).
  function normalize(beams) {
    const nodes = new Set();
    for (const b of beams) { nodes.add(b[0] + ',' + b[1]); nodes.add(b[2] + ',' + b[3]); }
    const out = new Map();
    for (const raw of beams) {
      const b = orient(raw), n = gcd(b[2] - b[0], b[3] - b[1]);
      if (!n) continue;
      const dx = (b[2] - b[0]) / n, dy = (b[3] - b[1]) / n;
      let px = b[0], py = b[1];
      for (let i = 1; i <= n; i++) {
        const x = b[0] + dx * i, y = b[1] + dy * i;
        if (i === n || nodes.has(x + ',' + y)) {
          const nb = [px, py, x, y, b[4]], k = keyOf(nb);
          out.delete(k); out.set(k, nb); px = x; py = y;
        }
      }
    }
    return [...out.values()];
  }

  /* ---------- Gelände ---------- */
  function terrain(level) {
    const W = level.gap * CELL, R = (level.rise || 0) * CELL, D = -level.depth;
    const low = min(0, R, ...level.anchors.map(a => a[1] * CELL)) - 1.5;
    const solids = [
      [[-90, DECK], [0, DECK], [0, low], [1.6, D], [1.6, D - 30], [-90, D - 30]],
      [[W + 90, R + DECK], [W + 90, D - 30], [W - 1.6, D - 30], [W - 1.6, D], [W, low], [W, R + DECK]],
      [[1.6, D], [W - 1.6, D], [W - 1.6, D - 30], [1.6, D - 30]]
    ];
    for (const p of level.pillars || []) {
      const x = p.x * CELL, t = p.top * CELL - .25, w = p.w || .8;
      solids.push([[x - w, t], [x + w, t], [x + w * 1.5, D - 1], [x - w * 1.5, D - 1]]);
    }
    return solids.map(pts => {
      const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
      return { pts, x0: min(...xs), x1: max(...xs), y0: min(...ys), y1: max(...ys) };
    });
  }
  function inside(pts, x, y) {
    let c = false;
    for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
      const a = pts[i], b = pts[j];
      if ((a[1] > y) !== (b[1] > y) && x < (b[0] - a[0]) * (y - a[1]) / (b[1] - a[1]) + a[0]) c = !c;
    }
    return c;
  }
  // Darf an diesem Rasterpunkt gebaut werden?
  function buildable(level, gx, gy) {
    if (level.anchors.some(a => a[0] === gx && a[1] === gy)) return true;
    if (gx <= 0 || gx >= level.gap) {
      const top = gx <= 0 ? 0 : (level.rise || 0);
      if (gy <= top) return false;
      if (gx < 0 || gx > level.gap) return false;
    }
    if (gy * CELL < -level.depth + 3 || gy > level.top) return false;
    for (const p of level.pillars || []) if (gx === p.x && gy <= p.top) return false;
    for (const z of level.zones || []) if (gx > z[0] && gx < z[2] && gy > z[1] && gy < z[3]) return false;
    return true;
  }
  // Läuft der Stab durch Sperrzone, Fels oder Pfeiler?
  function blocked(level, b) {
    const solids = level._solids || (level._solids = terrain(level));
    for (let i = 1; i < 24; i++) {
      const t = i / 24, x = b[0] + (b[2] - b[0]) * t, y = b[1] + (b[3] - b[1]) * t;
      for (const z of level.zones || []) if (x > z[0] && x < z[2] && y > z[1] && y < z[3]) return 'Hier muss die Durchfahrt frei bleiben';
      const mx = x * CELL, my = y * CELL;
      if (mx < -.01 || mx > level.gap * CELL + .01 || (i > 2 && i < 22))
        for (const s of solids) if (inside(s.pts, mx, my - .3) && inside(s.pts, mx, my + .02)) return 'Durch Fels kann nicht gebaut werden';
    }
    return '';
  }

  // Ist die Straße von links bis rechts durchgehend?
  function deckOk(level, beams) {
    const goal = level.gap + ',' + (level.rise || 0), seen = new Set(['0,0']), todo = ['0,0'];
    while (todo.length) {
      const k = todo.pop();
      if (k === goal) return true;
      for (const b of beams) if (b[4] === 'road') {
        const p = b[0] + ',' + b[1], q = b[2] + ',' + b[3], o = p === k ? q : q === k ? p : null;
        if (o && !seen.has(o)) { seen.add(o); todo.push(o); }
      }
    }
    return false;
  }

  // Trifft die Strecke pq das Rechteck?
  function crosses(p, q, x0, x1, y0, y1) {
    let a = 0, b = 1;
    for (const [s, d, lo, hi] of [[p.x, q.x - p.x, x0, x1], [p.y, q.y - p.y, y0, y1]]) {
      if (abs(d) < 1e-9) { if (s < lo || s > hi) return false; continue; }
      const u = (lo - s) / d, v = (hi - s) / d; a = max(a, min(u, v)); b = min(b, max(u, v));
    }
    return a <= b;
  }

  /* ---------- Welt ---------- */
  class World {
    constructor(level, beams, opt = {}) {
      this.level = level; this.t = 0; this.h = H;
      this.solids = terrain(level);
      this.W = level.gap * CELL; this.R = (level.rise || 0) * CELL;
      this.water = -level.depth + (level.water == null ? 2.2 : level.water);
      this.nodes = []; this.beams = []; this.events = [];
      this.state = 'run'; this.peak = 0; this.now = 0; this.broken = 0; this.firstBreak = null; this.stuck = 0; this.lastX = -99;
      this.w0 = this.water; this.phase = ''; this.open = 0; this.wind = 0; this.qx = this.qy = 0;
      // Ablauf bei Zugbrücken: öffnen, Schiff durchlassen, schließen, verriegeln, losfahren
      const sh = level.ship;
      this.tOpen = 1.4; this.tPass = 5.6; this.tClose = 8.6; this.tLatch = 12.8; this.go = sh ? 14.2 : .8;
      const map = new Map(), lat = sh ? level.latch || [] : [];
      const node = (gx, gy, ox) => { // an einer Trennstelle haben linke und rechte Teile eigene Knoten
        const split = lat.some(a => a[0] === gx && a[1] === gy), k = gx + ',' + gy + (split ? ox > gx ? 'R' : 'L' : '');
        if (!map.has(k)) {
          map.set(k, this.nodes.length);
          this.addNode(gx * CELL, gy * CELL, 0, !(split && ox <= gx) && level.anchors.some(a => a[0] === gx && a[1] === gy), 'bridge', .12);
        }
        return map.get(k);
      };
      // Feste Reihenfolge: gleiche Brücke, gleiches Ergebnis – egal in welcher Folge gebaut wurde
      const sorted = beams.map(orient).sort((p, q) => p[0] - q[0] || p[1] - q[1] || p[2] - q[2] || p[3] - q[3]);
      for (const b of sorted) {
        const i = node(b[0], b[1], b[2]), j = node(b[2], b[3], b[0]), L = beamLen(b), M = MATS[b[4]];
        const k = M.EA / L;
        this.beams.push({ a: i, b: j, mat: b[4], L0: L, k, c: k * .014, cap: M.cap, F: 0, s: 0, peak: 0, half: false, dead: false, key: keyOf(b), slack: !!M.slack, rest: L, move: M.move || 0, vL: 0 });
        for (const n of [i, j]) { this.nodes[n].m += M.mass * L / 2; if (b[4] === 'wood') this.nodes[n].wood += M.mass * L / 2; }
      }
      this.bridgeBeams = this.beams.length;
      this.latches = [];
      for (const [x, y] of lat) if (map.has(x + ',' + y + 'L')) {
        if (level.anchors.some(a => a[0] === x && a[1] === y)) node(x, y, x + 1);
        if (map.has(x + ',' + y + 'R')) this.latches.push({ a: map.get(x + ',' + y + 'L'), b: map.get(x + ',' + y + 'R') });
      }
      this.latch = 1;
      // Fahrzeug
      const V = VEHICLES[level.vehicle], x0 = opt.start == null ? -4 : opt.start;
      this.who = (level.vehicle === 'herd' ? 'Die ' : 'Der ') + V.name; this.vehicle = V; this.vStart = this.nodes.length;
      const wheels = V.nodes.filter(n => n.wheel).length;
      for (const n of V.nodes) this.addNode(x0 + n.x, n.y + DECK - (n.wheel ? .012 : .012), n.m * V.mass, false, 'truck', n.r, n.wheel);
      this.links = V.links.map(([a, b, f]) => {
        const p = V.nodes[a], q = V.nodes[b], k = f * V.mass;
        return { a: a + this.vStart, b: b + this.vStart, L0: sqrt((p.x - q.x) * (p.x - q.x) + (p.y - q.y) * (p.y - q.y)), k, c: k * (f > 1000 ? .01 : .035) };
      });
      this.kc = V.mass * G / wheels / .02; this.ct = V.mass * 9 / wheels; this.motor = 1; this.speed = V.speed;
      this.reindex();
    }
    addNode(x, y, m, fixed, kind, r, wheel) {
      this.nodes.push({ x, y, px: x, py: y, vx: 0, vy: 0, m, fixed, kind, r, wheel: !!wheel, wood: 0, ang: 0, pang: 0, spin: 0, wet: false, id: 0 });
      return this.nodes.length - 1;
    }
    // Unbekannte nach x sortieren (schmale Skyline), Fahrzeug ans Ende
    reindex() {
      const free = this.nodes.map((n, i) => i).filter(i => !this.nodes[i].fixed && this.nodes[i].m > 0);
      free.sort((p, q) => {
        const a = this.nodes[p], b = this.nodes[q];
        return (a.kind === 'truck') - (b.kind === 'truck') || a.x - b.x || a.y - b.y || p - q;
      });
      for (const n of this.nodes) n.id = -1;
      free.forEach((i, k) => { this.nodes[i].id = k * 2; });
      const N = this.N = free.length * 2;
      this.free = free;
      this.row0 = new Int32Array(N); this.base = new Int32Array(N + 1);
      this.g = new Float64Array(N); this.dx = new Float64Array(N);
      this.cap = 0; this.A = new Float64Array(0);
    }
    envelope(contacts) {
      const { row0, base, N, nodes } = this;
      for (let i = 0; i < N; i++) row0[i] = i & ~1;
      const link = (p, q) => {
        const a = nodes[p].id, b = nodes[q].id;
        if (a < 0 || b < 0) return;
        const lo = min(a, b), hi = max(a, b);
        if (row0[hi] > lo) row0[hi] = row0[hi + 1] = lo;
      };
      for (const b of this.beams) if (!b.dead) link(b.a, b.b);
      for (const l of this.links) link(l.a, l.b);
      for (const l of this.latches) link(l.a, l.b);
      for (const c of contacts) if (c.a >= 0) { link(c.i, c.a); link(c.i, c.b); link(c.a, c.b); }
      let s = 0;
      for (let i = 0; i < N; i++) { base[i] = s - row0[i]; s += i - row0[i] + 1; }
      if (this.A.length < s) this.A = new Float64Array(s + 256);
      this.size = s;
    }
    add2(i, j, xx, xy, yy) { // symmetrischer 2×2-Block zwischen Knoten-Freiheitsgraden i und j
      if (i < 0 || j < 0) return;
      const { A, base } = this;
      if (i === j) { A[base[i] + i] += xx; A[base[i + 1] + i] += xy; A[base[i + 1] + i + 1] += yy; return; }
      if (i < j) { const t = i; i = j; j = t; }
      A[base[i] + j] += xx; A[base[i] + j + 1] += xy; A[base[i + 1] + j] += xy; A[base[i + 1] + j + 1] += yy;
    }
    contacts() {
      const out = [], h = this.h, nodes = this.nodes;
      const roads = this.beams.filter(b => b.mat === 'road' && !b.dead);
      for (let i = 0; i < nodes.length; i++) {
        const n = nodes[i];
        if (n.fixed || !(n.m > 0)) continue;
        const x = n.x + h * n.vx, y = n.y + h * n.vy, truck = n.kind === 'truck';
        const kc = truck ? this.kc : max(400, n.m * 6000);
        for (const s of this.solids) {
          if (x < s.x0 - n.r || x > s.x1 + n.r || y < s.y0 - n.r || y > s.y1 + n.r) continue;
          const P = s.pts; let bd = 1e18, qx = 0, qy = 0, ex = 0, ey = 0;
          for (let a = 0, b = P.length - 1; a < P.length; b = a++) {
            const ax = P[b][0], ay = P[b][1], dx = P[a][0] - ax, dy = P[a][1] - ay;
            const t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
            const cx = ax + dx * t, cy = ay + dy * t, d = (x - cx) * (x - cx) + (y - cy) * (y - cy);
            if (d < bd) { bd = d; qx = cx; qy = cy; ex = dx; ey = dy; }
          }
          let d = sqrt(bd); const ins = inside(P, x, y);
          if (!ins && d >= n.r + .05) continue;
          let nx, ny;
          if (d > 1e-6) { nx = (x - qx) / d; ny = (y - qy) / d; if (ins) { nx = -nx; ny = -ny; } }
          else { const l = sqrt(ex * ex + ey * ey); nx = ey / l; ny = -ex / l; if (inside(P, x + nx * .01, y + ny * .01)) { nx = -nx; ny = -ny; } }
          this.pushContact(out, i, -1, -1, 0, nx, ny, n.r + nx * qx + ny * qy, kc, x, y);
        }
        if (truck) for (const b of roads) {
          const p = nodes[b.a], q = nodes[b.b];
          const ax = p.x + h * p.vx, ay = p.y + h * p.vy, dx = q.x + h * q.vx - ax, dy = q.y + h * q.vy - ay;
          const t = max(0, min(1, ((x - ax) * dx + (y - ay) * dy) / (dx * dx + dy * dy)));
          const ux = x - ax - dx * t, uy = y - ay - dy * t, d = sqrt(ux * ux + uy * uy), rad = n.r + DECK;
          if (d >= rad + .05 || d < 1e-6) continue;
          this.pushContact(out, i, b.a, b.b, t, ux / d, uy / d, rad, kc, x, y);
        }
      }
      return out;
    }
    pushContact(out, i, a, b, t, nx, ny, off, kc) {
      const n = this.nodes[i], A = a < 0 ? null : this.nodes[a], B = a < 0 ? null : this.nodes[b], h = this.h;
      const rvx = n.vx - (A ? (1 - t) * A.vx + t * B.vx : 0), rvy = n.vy - (A ? (1 - t) * A.vy + t * B.vy : 0);
      const px = n.x + h * n.vx - (A ? (1 - t) * (A.x + h * A.vx) + t * (B.x + h * B.vx) : 0);
      const py = n.y + h * n.vy - (A ? (1 - t) * (A.y + h * A.vy) + t * (B.y + h * B.vy) : 0);
      const pen = max(0, off - nx * px - ny * py), Fn = kc * pen;
      const tx = ny, ty = -nx, vt = rvx * tx + rvy * ty;
      const drive = n.wheel ? this.vTarget : 0, slip = drive - vt;
      const ct = n.wheel ? this.ct : 1e3 * n.m;
      out.push({ i, a, b, t, nx, ny, off, kc, tx, ty, drive, pen, vt,
        cn: kc * .012 * min(1, pen / .01), ct: min(ct, (n.wheel ? 1.1 : .5) * Fn / max(1e-3, abs(slip))) });
    }
    step() {
      const h = this.h, nodes = this.nodes, ih = 1 / h, ih2 = ih * ih;
      this.t += h;
      const grav = G * smooth(this.t / .7);
      this.vTarget = this.motor * this.speed * smooth((this.t - this.go) / 1.6);
      this.script(h);
      const cs = this.contacts();
      this.envelope(cs);
      const { free, g, dx, A, row0, base, N } = this;
      for (const n of nodes) { n.px = n.x; n.py = n.y; n.pang = n.ang; }
      this.loads();
      // Trägheitsziel, Wasser, Luftwiderstand
      for (const i of free) {
        const n = nodes[i], w = max(0, min(1, (this.water - n.y) / .8));
        const v = min(30, sqrt(n.vx * n.vx + n.vy * n.vy));
        n.w = w; n.drag = n.m * ((n.kind === 'truck' ? .02 : .15 + .04 * v + (n.m < .05 ? 1.5 : 0)) + 5 * w);
        n.fy = -n.m * grav * (1 - w * (.8 + .35 * (n.kind === 'truck' ? 0 : n.wood / n.m))) + n.ly - n.m * this.qy;
        n.fx = n.lx - n.m * this.qx;
        if (w > 0 && !n.wet) { n.wet = true; this.events.push({ type: 'splash', x: n.x, v: -n.vy, m: n.m }); }
        n.x += h * n.vx; n.y += h * n.vy; // Startwert
      }
      for (let it = 0; it < 6; it++) {
        A.fill(0, 0, this.size); g.fill(0);
        for (const i of free) {
          const n = nodes[i], d = n.id, m = n.m * ih2, q = n.drag * ih;
          this.add2(d, d, m + q, 0, m + q);
          g[d] -= m * (n.x - n.px - h * n.vx) + q * (n.x - n.px) - n.fx;
          g[d + 1] -= m * (n.y - n.py - h * n.vy) + q * (n.y - n.py) - n.fy;
        }
        for (const b of this.beams) if (!b.dead) this.spring(b, ih);
        for (const l of this.links) this.spring(l, ih);
        if (this.latch > 0) for (const l of this.latches) this.lock(l, ih);
        for (const c of cs) this.contactForce(c, ih);
        // Skyline-Cholesky
        for (let i = 0; i < N; i++) {
          const fi = row0[i], bi = base[i]; let di = A[bi + i], gi = g[i];
          for (let j = fi; j < i; j++) {
            const bj = base[j]; let s = A[bi + j];
            for (let k = max(fi, row0[j]); k < j; k++) s -= A[bi + k] * A[bj + k];
            s /= A[bj + j]; A[bi + j] = s; di -= s * s; gi -= s * dx[j];
          }
          di = sqrt(max(di, 1e-9)); A[bi + i] = di; dx[i] = gi / di;
        }
        let big = 0;
        for (let i = N - 1; i >= 0; i--) {
          const v = dx[i] /= A[base[i] + i];
          for (let k = row0[i]; k < i; k++) dx[k] -= A[base[i] + k] * v;
          if (abs(v) > big) big = abs(v);
        }
        const damp = big > .5 ? .5 / big : 1;
        for (const i of free) { const n = nodes[i]; n.x += damp * dx[n.id]; n.y += damp * dx[n.id + 1]; }
        if (big < 1e-7) break;
      }
      for (const i of free) {
        const n = nodes[i]; n.vx = (n.x - n.px) * ih; n.vy = (n.y - n.py) * ih;
        const v = sqrt(n.vx * n.vx + n.vy * n.vy);
        if (v > 45) { n.vx *= 45 / v; n.vy *= 45 / v; }
      }
      // Raddrehung
      for (const n of nodes) if (n.wheel) n.touch = false;
      for (const c of cs) { const n = nodes[c.i]; if (n.wheel && c.pen > 0) { n.touch = true; n.spin = c.vt / n.r; } }
      for (const n of nodes) if (n.wheel) { if (!n.touch) n.spin += (this.vTarget / n.r - n.spin) * h * 2; n.ang += n.spin * h; }
      this.stress(); this.judge();
    }
    spring(b, ih) {
      const p = this.nodes[b.a], q = this.nodes[b.b];
      let dx = q.x - p.x, dy = q.y - p.y; const L = sqrt(dx * dx + dy * dy) || 1e-9; dx /= L; dy /= L;
      const rate = ((q.x - q.px - p.x + p.px) * dx + (q.y - q.py - p.y + p.py) * dy) * ih;
      let c = b.c;
      if (b.slack) { if (L <= b.L0) return; c *= min(1, (L - b.L0) / .01); } // Seile ziehen nur
      const f = b.k * (L - b.L0) + c * (rate - (b.vL || 0));
      const kg = max(0, b.k * (1 - b.L0 / L)), ka = b.k + c * ih - kg;
      const xx = ka * dx * dx + kg, xy = ka * dx * dy, yy = ka * dy * dy + kg, i = p.id, j = q.id, g = this.g;
      if (i >= 0) { g[i] += f * dx; g[i + 1] += f * dy; }
      if (j >= 0) { g[j] -= f * dx; g[j + 1] -= f * dy; }
      this.add2(i, i, xx, xy, yy); this.add2(j, j, xx, xy, yy); this.add2(i, j, -xx, -xy, -yy);
    }
    // Verriegelung an der Trennstelle: Feder der Länge null
    lock(l, ih) {
      const p = this.nodes[l.a], q = this.nodes[l.b], k = 40000 * this.latch, c = k * .012, K = k + c * ih, g = this.g;
      const fx = k * (q.x - p.x) + c * (q.x - q.px - p.x + p.px) * ih, fy = k * (q.y - p.y) + c * (q.y - q.py - p.y + p.py) * ih;
      if (p.id >= 0) { g[p.id] += fx; g[p.id + 1] += fy; }
      if (q.id >= 0) { g[q.id] -= fx; g[q.id + 1] -= fy; }
      this.add2(p.id, p.id, K, 0, K); this.add2(q.id, q.id, K, 0, K); this.add2(p.id, q.id, -K, 0, -K);
    }
    // Zugbrücke, Schiff und Hochwasserstand
    script(h) {
      const l = this.level, t = this.t;
      if (l.flood) this.water = this.w0 + (l.flood.to - this.w0) * smooth((t - .5) / 5);
      if (!l.ship) return;
      this.open = smooth((t - this.tOpen) / 3.8) * (1 - smooth((t - this.tClose) / 3.8));
      this.phase = t < this.tOpen ? '' : t < this.tPass ? 'open' : t < this.tClose ? 'pass' : t < this.go ? 'close' : '';
      for (const b of this.beams) if (b.move && !b.dead && !b.half) { const L = b.rest * (1 + (b.move - 1) * this.open); b.vL = (L - b.L0) / h; b.L0 = L; }
      const was = this.latch;
      this.latch = t < this.tOpen ? 1 : t < this.tLatch ? 0 : smooth((t - this.tLatch) / .9) + .001;
      if (!was && this.latch) for (const q of this.latches) { // nur einrasten, wenn die Enden wieder beieinander sind
        const a = this.nodes[q.a], b = this.nodes[q.b];
        if (sqrt((a.x - b.x) * (a.x - b.x) + (a.y - b.y) * (a.y - b.y)) > .8) this.ajar = true;
      }
      if (this.ajar) this.latch = 0;
      if (this.state !== 'run') return;
      if (this.ajar) return this.fail('Die Zugbrücke schließt nicht mehr richtig');
      if (this.phase === 'pass') {
        const s = l.ship, x0 = s.x * CELL - s.w, x1 = s.x * CELL + s.w, hit = this.beams.filter(b => !b.dead && crosses(this.nodes[b.a], this.nodes[b.b], x0, x1, this.water - 1, s.h));
        if (hit.length) { const early = this.firstBreak; for (const b of hit) this.snap(b); if (!early) this.firstBreak.ship = true; this.fail('Das Schiff ist mit der Brücke zusammengestoßen'); }
      }
    }
    // Wind, Strömung und Erdbeben als äußere Kräfte
    loads() {
      const l = this.level, t = this.t, on = smooth((t - .8) / 1.5);
      for (const n of this.nodes) { n.lx = 0; n.ly = 0; }
      const wind = this.wind = (l.wind || 0) * on * (.6 + .4 * Math.sin(1.3 * t) + .15 * Math.sin(3.1 * t + 1));
      const cur = l.flood ? l.flood.push * on * (.75 + .25 * Math.sin(2.1 * t)) : 0;
      if (wind || cur) for (const b of this.beams) {
        if (b.dead) continue;
        const p = this.nodes[b.a], q = this.nodes[b.b], w = max(0, min(1, (this.water - (p.y + q.y) / 2) / .6));
        const fx = (cur * w - wind * (1 - w)) * b.L0 / 2, fy = wind * (1 - w) * .35 * b.L0 / 2;
        p.lx += fx; q.lx += fx; p.ly += fy; q.ly += fy;
      }
      if (wind) for (let i = this.vStart; i < this.vStart + this.vehicle.nodes.length; i++) { const n = this.nodes[i]; n.lx -= wind * 5 * n.m / this.vehicle.mass; }
      const e = (l.quake || 0) * smooth((t - this.go - 1.2) / .8) * (1 - smooth((t - this.go - 6.5) / 1.5)); // Beschleunigung des Bodens
      this.quake = e; this.qx = e * (.65 * Math.sin(8.5 * t) + .35 * Math.sin(13.7 * t + 1)); this.qy = e * .5 * Math.sin(11.3 * t + 2);
    }
    contactForce(c, ih) {
      const N = this.nodes, n = N[c.i], A = c.a < 0 ? null : N[c.a], B = A ? N[c.b] : null, u = 1 - c.t, t = c.t;
      const x = n.x - (A ? u * A.x + t * B.x : 0), y = n.y - (A ? u * A.y + t * B.y : 0);
      const pen = c.off - c.nx * x - c.ny * y;
      if (pen <= 0) return;
      const rx = (x - n.px + (A ? u * A.px + t * B.px : 0)) * ih, ry = (y - n.py + (A ? u * A.py + t * B.py : 0)) * ih;
      const fn = c.kc * pen - c.cn * (rx * c.nx + ry * c.ny), ft = c.ct * (c.drive - rx * c.tx - ry * c.ty);
      const fx = fn * c.nx + ft * c.tx, fy = fn * c.ny + ft * c.ty;
      const a = c.kc + c.cn * ih, b = c.ct * ih;
      const xx = a * c.nx * c.nx + b * c.tx * c.tx, xy = a * c.nx * c.ny + b * c.tx * c.ty, yy = a * c.ny * c.ny + b * c.ty * c.ty;
      const g = this.g, i = n.id;
      g[i] += fx; g[i + 1] += fy; this.add2(i, i, xx, xy, yy);
      if (!A) return;
      const p = A.id, q = B.id;
      if (p >= 0) { g[p] -= u * fx; g[p + 1] -= u * fy; this.add2(p, p, u * u * xx, u * u * xy, u * u * yy); this.add2(i, p, -u * xx, -u * xy, -u * yy); }
      if (q >= 0) { g[q] -= t * fx; g[q + 1] -= t * fy; this.add2(q, q, t * t * xx, t * t * xy, t * t * yy); this.add2(i, q, -t * xx, -t * xy, -t * yy); }
      if (p >= 0 && q >= 0) this.add2(p, q, u * t * xx, u * t * xy, u * t * yy);
    }
    stress() {
      let worst = null, now = 0; const a = this.h / .035;
      for (const b of this.beams) {
        if (b.dead) continue;
        const p = this.nodes[b.a], q = this.nodes[b.b], dx = q.x - p.x, dy = q.y - p.y;
        let f = b.k * (sqrt(dx * dx + dy * dy) - b.L0);
        if (b.slack && f < 0) f = 0;
        b.F += (f - b.F) * a; b.s = abs(b.F) / b.cap;
        if (b.half) continue;
        if (b.s > b.peak) b.peak = b.s;
        if (b.s > now) now = b.s;
        if (b.s >= 1 && (!worst || b.s > worst.s)) worst = b;
      }
      this.now = now; if (now > this.peak) this.peak = now;
      if (worst) this.snap(worst);
    }
    // Stab in der Mitte brechen: zwei Hälften bleiben an ihren Knoten hängen
    snap(b) {
      const N = this.nodes, p = N[b.a], q = N[b.b], M = MATS[b.mat], mq = M.mass * b.L0 / 4;
      const L = sqrt((q.x - p.x) * (q.x - p.x) + (q.y - p.y) * (q.y - p.y)), dx = (q.x - p.x) / L, dy = (q.y - p.y) / L;
      const cx = (p.x + q.x) / 2, cy = (p.y + q.y) / 2, l = b.L0 / 2 - .04, kick = b.F > 0 ? 1.2 : -.8;
      b.dead = true; this.broken++;
      const make = (host, hi, s) => {
        host.m -= mq; if (b.mat === 'wood') host.wood = max(0, host.wood - mq);
        const id = this.addNode(host.x + s * dx * l, host.y + s * dy * l, mq, false, 'bridge', .12), n = N[id];
        n.vx = (p.vx + q.vx) / 2 - s * dx * kick; n.vy = (p.vy + q.vy) / 2 - s * dy * kick;
        if (b.mat === 'wood') n.wood = mq;
        const k = M.EA / l * .5;
        this.beams.push({ a: s > 0 ? hi : id, b: s > 0 ? id : hi, mat: b.mat, L0: l, k, c: k * .014, cap: M.cap, F: 0, s: 0, peak: 0, half: true, dead: false, key: b.key, end: s, slack: b.slack });
      };
      make(p, b.a, 1); make(q, b.b, -1);
      this.events.push({ type: 'break', x: cx, y: cy, mat: b.mat, key: b.key, tension: b.F > 0 });
      if (!this.firstBreak) this.firstBreak = { key: b.key, mat: b.mat, tension: b.F > 0, t: this.t };
      this.reindex();
    }
    judge() {
      if (this.state !== 'run') return;
      let back = 1e9, front = -1e9, low = 1e9;
      for (let i = this.vStart; i < this.vStart + this.vehicle.nodes.length; i++) {
        const n = this.nodes[i]; if (n.x < back) back = n.x; if (n.x > front) front = n.x; if (n.y < low) low = n.y;
      }
      this.back = back; this.frontX = front;
      const floor = min(0, this.R);
      if (back > this.W + 1.2 && low > this.R - .5) { this.state = 'won'; this.events.push({ type: 'won' }); this.motor = 1; return; }
      if (low < max(this.water, floor - 9)) { this.fail(this.who + ' ist abgestürzt'); return; }
      if (this.t > this.go + 2.7) {
        if (front > this.lastX + .25) { this.lastX = front; this.stuck = 0; }
        else if ((this.stuck += this.h) > 4) this.fail(this.who + ' kommt nicht weiter');
      }
    }
    fail(why) { this.state = 'lost'; this.why = why; this.motor = 0; this.events.push({ type: 'lost' }); }
  }

  // Ganze Testfahrt ohne Grafik; liefert das Ergebnis für Prüfungen
  function simulate(level, beams, opt = {}) {
    const w = new World(level, beams, opt), end = (opt.max || 60) / H;
    for (let i = 0; i < end && w.state === 'run'; i++) { w.step(); w.events.length = 0; if (opt.strict && w.broken) break; if (opt.each) opt.each(w); }
    return { ok: w.state === 'won', state: w.state, why: w.why, broken: w.broken, peak: w.peak, time: w.t, x: w.frontX, first: w.firstBreak, world: w };
  }

  // Steht die Brücke ohne Laster still? (höchste Restgeschwindigkeit in m/s nach 5 s)
  function restSpeed(level, beams) {
    const w = new World({ ...level, wind: 0, quake: 0, flood: null, ship: null }, beams); w.speed = 0; let v = 0;
    while (w.t < 6) { w.step(); if (w.t > 5) for (let i = 0; i < w.vStart; i++) { const n = w.nodes[i]; v = max(v, abs(n.vx) + abs(n.vy)); } }
    return w.broken ? 99 : v;
  }

  const API = { CELL, G, H, DECK, MATS, VEHICLES, World, simulate, restSpeed, terrain, inside, buildable, blocked, deckOk, normalize, beamLen, beamCost, totalCost, orient, keyOf };
  if (typeof module !== 'undefined' && module.exports) module.exports = API; else root.Physik = API;
})(typeof window !== 'undefined' ? window : this);
