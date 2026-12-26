/* Brückenschlag – die Level, die Sandbox und der Brücken-Code.
   gap: Breite der Schlucht, rise: Höhe der rechten Seite, anchors: feste Punkte (alles in Rasterfeldern zu 2 m).
   depth: Tiefe in m. zones: Sperrzonen [x0,y0,x1,y1]. mats: erlaubte Materialien.
   latch: Trennstelle einer Zugbrücke, ship: Schiff (Mitte x, halbe Breite und Masthöhe in m).
   wind in kN/m, quake in m/s², flood: Wasserstand in m und Strömung in kN/m.
   budget = 1 Stern, two/three = Kosten bis zu denen es 2 bzw. 3 Sterne gibt.
   plan: geprüfter Bauplan, der innerhalb der 3-Sterne-Grenze ans Ziel kommt. */
(function (root) {
  'use strict';
  const LEVELS = [
    { id: 'steg', name: 'Erster Steg', vehicle: 'van', gap: 4, depth: 11, top: 4, sky: 0,
      anchors: [[0, 0], [4, 0], [0, -2], [4, -2]], mats: ['road', 'wood'],
      tip: 'Eine Straße allein knickt ein. Stütze ihre Mitte mit zwei Holzbalken zum Fels.',
      budget: 2800, two: 2000, three: 1600,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[0,-2,2,0,'wood'],[2,0,4,-2,'wood']] },
    { id: 'dreieck', name: 'Dreiecke', vehicle: 'van', gap: 6, depth: 12, top: 4, sky: 1,
      anchors: [[0, 0], [6, 0]], mats: ['road', 'wood'],
      tip: 'Dreiecke verformen sich nicht. Setze sie über oder unter die Straße.',
      budget: 3700, two: 2700, three: 2100,
      plan: [[0,0,2,1,'road'],[2,1,4,1,'road'],[4,1,6,0,'road'],[2,0,2,1,'wood'],[0,0,2,0,'wood'],[2,0,4,1,'wood']] },
    { id: 'bach', name: 'Am Wildbach', vehicle: 'truck', gap: 8, depth: 14, top: 5, sky: 2,
      anchors: [[0, 0], [8, 0], [0, -3], [8, -3]], mats: ['road', 'wood', 'steel'],
      tip: 'Die unteren Felspunkte tragen mit. Lange Stäbe gibt es nur aus Stahl.',
      budget: 7000, two: 5100, three: 4100,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[6,-2,8,-3,'steel'],[0,-3,1,-1,'wood'],[6,-2,8,0,'wood'],[4,0,6,-2,'wood'],[0,0,1,-1,'wood'],[6,-2,6,0,'wood'],[1,-1,2,0,'wood']] },
    { id: 'pfeiler', name: 'Alter Pfeiler', vehicle: 'tipper', gap: 12, depth: 15, top: 5, sky: 0,
      anchors: [[0, 0], [12, 0], [6, -2]], pillars: [{ x: 6, top: -2 }], mats: ['road', 'wood', 'steel'],
      tip: 'Der Pfeiler teilt die Strecke in zwei kurze Brücken.',
      budget: 10600, two: 7700, three: 6100,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[10,0,12,0,'road'],[2,0,2,1,'wood'],[6,-2,8,0,'steel'],[10,0,10,1,'wood'],[10,1,12,0,'wood'],[2,1,4,0,'wood'],[4,0,6,-2,'steel'],[8,0,10,1,'wood'],[0,0,2,1,'wood'],[6,-2,6,0,'wood']] },
    { id: 'bergauf', name: 'Bergauf', vehicle: 'truck', gap: 10, rise: 2, depth: 14, top: 7, sky: 3,
      anchors: [[0, 0], [10, 2], [0, -2], [10, 0]], mats: ['road', 'wood', 'steel'],
      tip: 'Verteile die Steigung. Ein Straßenstück schafft höchstens ein Feld Höhe auf zwei Feldern Länge.',
      budget: 11700, two: 8500, three: 6700,
      plan: [[0,0,2,0,'road'],[2,0,4,1,'road'],[4,1,6,2,'road'],[6,2,8,3,'road'],[8,3,10,2,'road'],[1,1,2,0,'wood'],[1,1,3,2,'steel'],[3,2,4,1,'wood'],[3,2,6,2,'steel'],[6,2,10,0,'steel'],[0,0,1,1,'steel'],[2,0,3,2,'wood']] },
    { id: 'schiff', name: 'Freie Durchfahrt', vehicle: 'truck', gap: 10, depth: 10, top: 6, sky: 1, water: 4,
      anchors: [[0, 0], [10, 0]], zones: [[0, -9, 10, 0]], mats: ['road', 'wood', 'steel'],
      tip: 'Unter der Straße ist kein Platz. Das Fachwerk muss nach oben.',
      budget: 12300, two: 8900, three: 7100,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[2,0,2,1,'wood'],[2,1,4,0,'wood'],[6,2,8,0,'wood'],[4,0,6,2,'wood'],[6,0,6,2,'wood'],[6,2,10,0,'steel'],[2,1,6,2,'steel'],[0,0,2,1,'steel']] },
    { id: 'holz', name: 'Nur Holz', vehicle: 'truck', gap: 10, depth: 15, top: 6, sky: 2,
      anchors: [[0, 0], [10, 0], [0, -3], [10, -3]], mats: ['road', 'wood'],
      tip: 'Ohne Stahl zählt die Form. Leite die Last auf vielen Wegen in den Fels.',
      budget: 9300, two: 6800, three: 5400,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[4,-2,6,-2,'wood'],[6,-2,6,0,'wood'],[4,-2,6,0,'wood'],[9,-2,10,0,'wood'],[2,0,4,-2,'wood'],[9,-2,10,-3,'wood'],[2,-1,2,0,'wood'],[4,-2,4,0,'wood'],[0,-3,2,-1,'wood'],[6,-2,8,0,'wood'],[0,0,2,-1,'wood'],[8,0,9,-2,'wood']] },
    { id: 'seil', name: 'Zwei Türme', vehicle: 'truck', gap: 14, depth: 18, top: 6, sky: 3,
      anchors: [[0, 0], [14, 0], [0, 4], [14, 4]], towers: [[0, 4], [14, 4]], zones: [[0, -9, 14, 0]], mats: ['road', 'wood', 'steel'],
      tip: 'Hänge die Straße an den Türmen auf. Stahl reicht am weitesten.',
      budget: 16600, two: 12000, three: 9500,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[10,0,12,0,'road'],[12,0,14,0,'road'],[0,0,2,2,'wood'],[2,2,4,0,'wood'],[10,0,11,2,'wood'],[2,0,2,2,'wood'],[11,2,14,4,'steel'],[8,1,10,0,'wood'],[11,2,12,0,'wood'],[8,1,11,2,'steel'],[11,2,14,0,'steel'],[8,0,8,1,'wood'],[0,4,2,2,'steel'],[6,0,8,1,'wood']] },
    { id: 'schwer', name: 'Schwertransport', vehicle: 'semi', gap: 12, depth: 16, top: 6, sky: 0,
      anchors: [[0, 0], [12, 0], [0, -3], [12, -3]], mats: ['road', 'wood', 'steel'],
      tip: 'Der Sattelzug verteilt 26 Tonnen auf vier Achsen. Verstärke zuerst, was rot wird.',
      budget: 15900, two: 11500, three: 9200,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[10,0,12,0,'road'],[2,0,4,1,'steel'],[4,0,5,1,'wood'],[5,1,6,0,'wood'],[4,1,5,1,'steel'],[6,0,7,1,'wood'],[7,1,8,0,'wood'],[5,1,7,1,'steel'],[8,0,8,1,'steel'],[7,1,8,1,'steel'],[8,1,10,0,'steel'],[0,-3,2,0,'steel'],[10,0,12,-3,'steel'],[4,0,4,1,'steel']] },
    { id: 'schlucht', name: 'Die große Schlucht', vehicle: 'semi', gap: 18, depth: 20, top: 7, sky: 2,
      anchors: [[0, 0], [18, 0], [0, -3], [18, -3], [9, -4]], pillars: [{ x: 9, top: -4, w: 1 }], mats: ['road', 'wood', 'steel'],
      tip: 'Ein Pfeiler, 36 Meter, der schwerste Laster. Spare erst, wenn es hält.',
      budget: 27800, two: 20200, three: 16000,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[6,0,8,0,'road'],[8,0,10,0,'road'],[10,0,12,0,'road'],[12,0,14,0,'road'],[14,0,16,0,'road'],[16,0,18,0,'road'],[8,0,9,1,'steel'],[9,1,10,0,'wood'],[14,0,15,1,'wood'],[15,1,16,0,'steel'],[12,2,15,1,'steel'],[0,0,4,2,'steel'],[16,0,18,-3,'steel'],[10,0,12,2,'wood'],[0,-3,2,0,'steel'],[9,1,12,2,'steel'],[12,0,12,2,'wood'],[4,2,8,0,'steel'],[12,2,14,0,'wood'],[4,0,4,2,'wood'],[4,2,6,0,'steel'],[8,0,9,-4,'steel']] },
    { id: 'eis', name: 'Eis in Sicht', vehicle: 'ice', gap: 10, depth: 14, top: 5, sky: 1,
      anchors: [[0, 0], [10, 0], [0, 4], [10, 4]], towers: [[0, 4], [10, 4]], zones: [[0, -9, 10, 0]], mats: ['road', 'wood', 'rope'],
      tip: 'Seile sind billig und reichen 14 Meter weit. Sie halten nur Zug, also hänge die Straße daran auf.',
      budget: 6100, two: 4200, three: 3300,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,1,'road'],[6,1,8,1,'road'],[8,1,10,0,'road'],[0,4,2,0,'rope'],[6,1,10,4,'rope'],[8,1,10,4,'rope']] },
    { id: 'hafen', name: 'Zugbrücke am Hafen', vehicle: 'bus', gap: 6, depth: 9, water: 4, top: 6, sky: 2, latch: [[3, 0]], ship: { x: 3, w: 1.6, h: 4.5 },
      anchors: [[0, 0], [6, 0], [0, 3], [6, 3], [0, -1], [6, -1]], towers: [[0, 3], [6, 3]], mats: ['road', 'wood', 'steel', 'rope', 'push', 'pull'],
      tip: 'In der Mitte trennt sich die Straße. Ziehe beide Hälften mit Zugzylindern hoch, bevor das Schiff kommt.',
      budget: 8900, two: 6100, three: 4900,
      plan: [[0,0,2,0,'road'],[2,0,3,0,'road'],[5,0,6,0,'road'],[3,0,5,0,'road'],[5,1,6,-1,'rope'],[5,0,6,3,'rope'],[2,0,2,1,'wood'],[0,0,2,1,'wood'],[5,0,5,1,'push'],[3,0,5,1,'rope'],[2,1,3,0,'rope'],[0,3,2,0,'pull']] },
    { id: 'herde', name: 'Elefanten und Erdbeben', vehicle: 'herd', gap: 12, depth: 15, top: 6, sky: 0, quake: 3,
      anchors: [[0, 0], [12, 0], [0, -3], [12, -3]], mats: ['road', 'wood', 'steel', 'rope'],
      tip: 'Sobald die Herde unterwegs ist, bebt die Erde. Plane Reserven ein, auch seitlich.',
      budget: 14800, two: 10100, three: 8100,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[4,0,6,0,'road'],[5,2,6,0,'rope'],[6,0,8,0,'road'],[8,0,10,0,'road'],[8,2,10,0,'steel'],[10,0,12,0,'road'],[0,-3,2,0,'steel'],[8,0,8,2,'rope'],[3,1,5,2,'wood'],[10,0,12,-3,'steel'],[6,0,8,2,'rope'],[0,0,3,1,'rope'],[5,2,8,2,'wood'],[2,0,3,1,'steel'],[3,1,4,0,'rope']] },
    { id: 'panzer', name: 'Panzer im Hochwasser', vehicle: 'tank', gap: 8, depth: 11, water: 2, top: 6, sky: 3, flood: { to: -1.6, push: 9 },
      anchors: [[0, 0], [8, 0], [0, -2], [8, -2]], mats: ['road', 'wood', 'steel', 'rope'],
      tip: '36 Tonnen auf kurzer Strecke. Der Fluss steigt und drückt gegen alles, was im Wasser steht.',
      budget: 12000, two: 8200, three: 6600,
      plan: [[0,0,2,0,'road'],[1,1,2,0,'rope'],[2,0,4,0,'road'],[4,0,6,0,'road'],[4,0,6,2,'rope'],[6,0,8,0,'road'],[6,0,8,-2,'steel'],[3,2,4,0,'rope'],[0,-2,2,0,'steel'],[2,0,3,2,'wood'],[3,2,6,2,'steel'],[0,0,1,1,'wood'],[1,1,3,2,'wood'],[6,0,6,2,'wood'],[6,2,8,0,'wood']] },
    { id: 'sturm', name: 'Sturm über dem Hafen', vehicle: 'herd', gap: 8, depth: 9, water: 3, top: 7, sky: 3, latch: [[4, 0]], ship: { x: 4, w: 1.8, h: 5 },
      wind: 1.2, quake: 1.2, flood: { to: -3, push: 6 },
      anchors: [[0, 0], [8, 0], [0, 4], [8, 4], [0, -1], [8, -1]], towers: [[0, 4], [8, 4]], mats: ['road', 'wood', 'steel', 'rope', 'push', 'pull'],
      tip: 'Zugbrücke, Wind, Beben und Hochwasser zugleich. Die Klappen müssen auch offen im Sturm stehen.',
      budget: 11600, two: 7900, three: 6400,
      plan: [[0,0,2,0,'road'],[2,0,4,0,'road'],[2,0,2,2,'rope'],[6,0,8,0,'road'],[4,0,6,0,'road'],[6,1,8,4,'pull'],[4,0,6,1,'rope'],[6,0,6,1,'rope'],[2,2,4,0,'wood'],[0,0,2,2,'wood'],[0,4,2,2,'push']] }
  ];
  // Level 16 bis 100 stehen in level-mehr.js
  LEVELS.push(...(typeof module !== 'undefined' && module.exports ? require('./level-mehr.js') : root.LEVEL_MEHR));
  const KAPITEL = ['Erste Brücken', 'Hafen und Herde', 'Hochland', 'Flusstal', 'Kanal', 'Holzland', 'Wüste', 'Winterküste', 'Schwerlast', 'Meisterprüfung'];

  /* ---------- Sandbox ---------- */
  const CARS = ['van', 'truck', 'tipper', 'semi', 'ice', 'bus', 'tank', 'herd'], MATS = ['road', 'wood', 'steel', 'rope', 'push', 'pull'];
  const FLAGS = ['towers', 'pillar', 'ship', 'wind', 'quake', 'flood'];
  const SAND = { gap: 10, rise: 0, car: 1, towers: true, pillar: false, ship: false, wind: false, quake: false, flood: false };
  const int = (v, a, b, d) => Number.isInteger(v) ? Math.min(b, Math.max(a, v)) : d;
  function tidy(c) {
    c = c || {}; const o = { gap: int(c.gap, 4, 24, 10), rise: int(c.rise, 0, 3, 0), car: int(c.car, 0, CARS.length - 1, 1) };
    for (const f of FLAGS) o[f] = !!c[f];
    if (o.ship) { o.gap += o.gap % 2; o.rise = 0; o.pillar = false; }
    return o;
  }
  function sandLevel(cfg) {
    const c = tidy(cfg), W = c.gap, R = c.rise, m = W >> 1, l = { id: 'sand', name: 'Sandbox', sand: c, vehicle: CARS[c.car], gap: W, rise: R, depth: 14, top: R + 7, sky: 1, mats: MATS,
      water: c.ship ? 8 : 2.2, anchors: [[0, 0], [W, R], [0, -2], [W, R - 2]], budget: Infinity, two: Infinity, three: Infinity, tip: 'Freies Bauen ohne Budget. Unter „Einstellen“ wählst du Schlucht, Fahrzeug und Prüfungen.' };
    if (c.towers) { l.towers = [[0, 4], [W, R + 4]]; l.anchors.push([0, 4], [W, R + 4]); }
    if (c.pillar) { l.pillars = [{ x: m, top: -3 }]; l.anchors.push([m, -3]); }
    if (c.ship) { l.latch = [[m, 0]]; l.ship = { x: m, w: 1.6, h: 4.5 }; }
    if (c.wind) l.wind = 1.2; if (c.quake) l.quake = 3; if (c.flood) l.flood = { to: -3, push: 6 };
    return l;
  }

  /* ---------- Brücken-Code: Level oder Sandbox-Einstellungen, Knoten, Stäbe, Prüfsumme ---------- */
  const sum = a => a.reduce((s, v) => (s * 31 + v + 7) % 65521, 1);
  function encode(level, beams) {
    const li = LEVELS.findIndex(l => l.id === level.id), out = [1, li < 0 ? 255 : li];
    if (li < 0) { const c = level.sand; out.push(c.gap, c.rise, c.car, FLAGS.reduce((s, f, i) => s | (c[f] ? 1 << i : 0), 0)); }
    const ids = new Map(), pts = []; const id = (x, y) => { const k = x + ',' + y; if (!ids.has(k)) { ids.set(k, ids.size); pts.push(x, y + 64); } return ids.get(k); };
    const bs = beams.flatMap(b => [id(b[0], b[1]), id(b[2], b[3]), MATS.indexOf(b[4])]);
    if (ids.size > 255) return '';
    out.push(ids.size, ...pts, ...bs); const s = sum(out); out.push(s >> 8, s & 255);
    return 'BS-' + btoa(String.fromCharCode(...out)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
  }
  // Liefert { li, cfg, beams } oder null, wenn der Code beschädigt ist
  function decode(text) {
    try {
      const t = String(text).replace(/\s+/g, ''); if (!/^BS-[\w-]{6,4000}$/.test(t)) return null;
      const a = [...atob(t.slice(3).replace(/-/g, '+').replace(/_/g, '/'))].map(c => c.charCodeAt(0)), s = a.pop() + a.pop() * 256;
      if (sum(a) !== s || a[0] !== 1) return null;
      let p = 2, cfg = null; const li = a[1] === 255 ? -1 : a[1];
      if (li >= LEVELS.length) return null;
      if (li < 0) { cfg = { gap: a[2], rise: a[3], car: a[4] }; FLAGS.forEach((f, i) => { cfg[f] = !!(a[5] >> i & 1); }); cfg = tidy(cfg); p = 6; }
      const n = a[p++], pts = []; for (let i = 0; i < n; i++) pts.push([a[p++], a[p++] - 64]);
      const beams = []; for (; p < a.length; p += 3) { const u = pts[a[p]], v = pts[a[p + 1]], m = MATS[a[p + 2]]; if (!u || !v || !m) return null; beams.push([...u, ...v, m]); }
      return { li, cfg, beams };
    } catch (e) { return null; }
  }
  Object.assign(LEVELS, { KAPITEL, CARS, SAND, FLAGS, tidy, sandLevel, encode, decode });
  if (typeof module !== 'undefined' && module.exports) module.exports = LEVELS; else root.LEVELS = LEVELS;
})(typeof window !== 'undefined' ? window : this);
