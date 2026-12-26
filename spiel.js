/* Brückenschlag – Oberfläche, Zeichnung, Ton, Speichern (Fast-Shift_J Studios) */
{
'use strict';
const P = window.Physik, LEVELS = window.LEVELS, CELL = P.CELL, MATS = P.MATS;
const $ = id => document.getElementById(id), app = $('app'), cv = $('c'), ctx = cv.getContext('2d');
const calm = matchMedia('(prefers-reduced-motion:reduce)').matches;
const clamp = (v, a, b) => v < a ? a : v > b ? b : v, lerp = (a, b, t) => a + (b - a) * t;
const eur = n => Math.round(n).toLocaleString('de-DE') + ' €', num = n => n.toLocaleString('de-DE');
const STAR = 'M12 2.200l2.900 6.200 6.700.8-5 4.600 1.300 6.700L12 17.200l-5.900 3.300 1.300-6.700-5-4.600 6.700-.8z';
const stars = n => [1, 2, 3].map(i => `<svg viewBox="0 0 24 24" class="${i <= n ? 'y' : ''}"><path d="${STAR}"/></svg>`).join('');

/* ---------- Spielstand ---------- */
const KEY = 'brueckenschlag.v1';
let save = { done: {}, builds: {}, last: 0, muted: false, sand: LEVELS.SAND };
const legal = (l, q) => l.mats.includes(q[4]) && P.beamLen(q) > 0 && P.beamLen(q) <= MATS[q[4]].max && P.buildable(l, q[0], q[1]) && P.buildable(l, q[2], q[3]) && !P.blocked(l, q);
const adopt = s => {
  if (!s || typeof s !== 'object') return;
  save.sand = LEVELS.tidy(s.sand || LEVELS.SAND);
  for (const L of [...LEVELS, LEVELS.sandLevel(save.sand)]) {
    const d = s.done && s.done[L.id], b = s.builds && s.builds[L.id];
    if (d && d.stars >= 1 && d.stars <= 3 && d.cost > 0) save.done[L.id] = { stars: d.stars | 0, cost: +d.cost };
    if (Array.isArray(b)) save.builds[L.id] = b.filter(q => Array.isArray(q) && q.slice(0, 4).every(Number.isInteger) && legal(L, q));
  }
  save.last = clamp(s.last | 0, 0, LEVELS.length - 1); save.muted = !!s.muted;
};
const store = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch (e) {} };
try { adopt(JSON.parse(localStorage.getItem(KEY))); } catch (e) {}
const doneCount = () => LEVELS.filter(l => save.done[l.id]).length;
const open = i => i <= doneCount() + 1 || !!save.done[LEVELS[i].id];
const starsFor = (L, cost) => cost <= L.three ? 3 : cost <= L.two ? 2 : cost <= L.budget ? 1 : 0;

/* ---------- Zustand ---------- */
let screen = 'menu', li = 0, L = LEVELS[0], beams = [], undo = [], redo = [], mat = 'road', del = false, plan = false;
let world = null, acc = 0, ts = 1, slowUntil = 0, manual = false, endAt = 0, peaks = {}, firstKey = null, parts = [], shake = 0;
let sel = null, act = null, hover = null, cam = { x: 0, y: 0, s: 20 }, view = { x: 0, y: 0, w: 1, h: 1 }, free = false;
let W = 0, Hh = 0, dpr = 1, layer = null, layerKey = '', clock = 0, pointers = new Map(), pinch = null, attract = null;
let loadShown = 0, replay = null, said = '';

/* ---------- Ton ---------- */
let ac = null, hum = null;
const audio = () => {
  if (save.muted) return null;
  try { ac = ac || new (window.AudioContext || window.webkitAudioContext)(); if (ac.state === 'suspended') ac.resume(); } catch (e) { return null; }
  return ac;
};
const noise = (dur, freq, vol, q = 1) => {
  const a = ac; if (!a || save.muted) return;
  const b = a.createBuffer(1, a.sampleRate * dur, a.sampleRate), d = b.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / d.length) ** 3;
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain();
  s.buffer = b; f.type = 'bandpass'; f.frequency.value = freq; f.Q.value = q; g.gain.value = vol;
  s.connect(f).connect(g).connect(a.destination); s.start();
};
const tone = (f, at, dur, vol, type = 'triangle') => {
  const a = ac; if (!a || save.muted) return;
  const o = a.createOscillator(), g = a.createGain(), t = a.currentTime + at;
  o.type = type; o.frequency.value = f; g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.0001, t + dur);
  o.connect(g).connect(a.destination); o.start(t); o.stop(t + dur);
};
const engine = on => {
  if (on && !hum && ac && !save.muted) {
    const o = ac.createOscillator(), f = ac.createBiquadFilter(), g = ac.createGain();
    o.type = 'sawtooth'; o.frequency.value = 38; f.type = 'lowpass'; f.frequency.value = 190; g.gain.value = 0;
    o.connect(f).connect(g).connect(ac.destination); o.start(); hum = { o, g };
  } else if (!on && hum) { hum.g.gain.setTargetAtTime(0, ac.currentTime, .1); hum.o.stop(ac.currentTime + .6); hum = null; }
};

/* ---------- Größe und Kamera ---------- */
const measure = () => {
  const r = app.getBoundingClientRect(); W = r.width; Hh = r.height; dpr = Math.min(2, window.devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(Hh * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(Hh * dpr); }
  const v = (screen === 'menu' ? $('hero') : $('stage')).getBoundingClientRect();
  view = { x: v.left - r.left, y: v.top - r.top, w: Math.max(50, v.width), h: Math.max(50, v.height) }; layerKey = ''; $('toast').style.top = view.y + 10 + 'px';
};
const bounds = l => {
  const w = l.gap * CELL, r = (l.rise || 0) * CELL, top = Math.max(r + 5.5, 6, ...l.anchors.map(a => a[1] * CELL + 2.5));
  return { x0: -5.5, x1: w + 5.5, y0: -Math.min(l.depth, 13) - 1.2, y1: top };
};
const fitCam = () => {
  const b = bounds(world && screen === 'menu' ? world.level : L), menu = screen === 'menu';
  const top = menu ? Math.min(view.h * .42, 150) : 0, h = view.h - top;
  const s = Math.min(view.w / (b.x1 - b.x0), h / (b.y1 - b.y0));
  const spare = view.h / s - (b.y1 - b.y0) - top / s; // freier Platz geht vor allem an den Himmel
  return { x: (b.x0 + b.x1) / 2, y: b.y0 - spare * .2 + view.h / 2 / s, s };
};
const resetCam = () => { cam = fitCam(); free = false; layerKey = ''; };
const sx = x => view.x + view.w / 2 + (x - cam.x) * cam.s, sy = y => view.y + view.h / 2 - (y - cam.y) * cam.s;
const wx = x => (x - view.x - view.w / 2) / cam.s + cam.x, wy = y => -(y - view.y - view.h / 2) / cam.s + cam.y;
const zoomAt = (x, y, f) => {
  const ax = wx(x), ay = wy(y), m = fitCam().s; cam.s = clamp(cam.s * f, m * .9, Math.max(m * 5, 60));
  cam.x += ax - wx(x); cam.y += ay - wy(y); limitCam(); free = true;
};
const limitCam = () => { const b = bounds(L); cam.x = clamp(cam.x, b.x0, b.x1); cam.y = clamp(cam.y, b.y0, b.y1 + 6); };

/* ---------- Farben ---------- */
const SKIES = [
  { top: '#86c1cd', low: '#fde6c6', far: '#c3c4c4', mid: '#9d95a8', near: '#75657f', sun: '#fff6dc', grass: '#6d9a72' },
  { top: '#69b2d8', low: '#eef4e4', far: '#b3cbd3', mid: '#8fa0b3', near: '#6c6c87', sun: '#fffbe8', grass: '#6fa06f' },
  { top: '#8a86bd', low: '#ffc79c', far: '#d2a0a5', mid: '#9d7793', near: '#6f5376', sun: '#fff0c9', grass: '#7a8c67' },
  { top: '#232650', low: '#8f75a5', far: '#6b5c8d', mid: '#52487a', near: '#3d3560', sun: '#f3efdf', grass: '#4c6f68', night: true },
  { top: '#8fb6cf', low: '#f1f4f5', far: '#c9d6df', mid: '#a3b6c6', near: '#7b90a5', sun: '#ffffff', grass: '#f3f7f9', rock: '#4d5a70', lit: '#7688a0', dark: '#3c475b', pine: ['#dfe9ee', '#7d9aa3'] },
  { top: '#e9a765', low: '#fbe9c0', far: '#dfa878', mid: '#c17f5e', near: '#96584c', sun: '#fff8dc', grass: '#d9a759', rock: '#7a4640', lit: '#a9685a', dark: '#5d3435', pine: ['#7f9157', '#5f6f42'] }
];
const hex = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));
const RAMP = (() => {
  const s = [[47, 174, 104], [242, 197, 48], [229, 50, 45]], o = [];
  for (let i = 0; i <= 100; i++) { const t = i / 100, k = t < .55 ? 0 : 1, u = k ? (t - .55) / .45 : t / .55; o.push(`rgb(${s[k].map((c, j) => Math.round(lerp(c, s[k + 1][j], u)))})`); }
  return o;
})();
const heat = s => RAMP[clamp(Math.round(s * 100), 0, 100)];
const mix = (a, b, t) => { const p = hex(a), q = hex(b); return `rgb(${p.map((c, i) => Math.round(lerp(c, q[i], t)))})`; };

/* ---------- Landschaft (Standbild, zwischengespeichert) ---------- */
const poly = (g, pts) => { g.beginPath(); pts.forEach((p, i) => i ? g.lineTo(p[0], p[1]) : g.moveTo(p[0], p[1])); g.closePath(); };
const mesa = (x, k) => { // Tafelberge: weich gestufte Sinuskurve
  const v = Math.sin(x * .7 + k * 2.1) + .6 * Math.sin(x * 1.7 + k * 5.3) + .25 * Math.sin(x * 4.1 + k);
  return clamp(v * 1.7, -1, 1.1) * .5 + .5 + .06 * Math.sin(x * 9 + k);
};
const world2 = g => g.transform(cam.s, 0, 0, cam.s, view.x + view.w / 2 - cam.x * cam.s, view.y + view.h / 2 + cam.y * cam.s); // y zeigt danach nach unten

function landscape(g, l) {
  const C = SKIES[l.sky], hz = sy(-1.5), sky = g.createLinearGradient(0, 0, 0, Math.max(60, hz));
  sky.addColorStop(0, C.top); sky.addColorStop(1, C.low); g.fillStyle = sky; g.fillRect(0, 0, W, Hh);
  if (C.night) { g.fillStyle = '#fff'; for (let i = 0; i < 70; i++) { const a = i * 137.5 % 997 / 997, b = i * 71.3 % 499 / 499; g.globalAlpha = .3 + .6 * (i % 5) / 5; g.fillRect(a * W, b * hz * .75, 1.6, 1.6); } g.globalAlpha = 1; }
  const sunX = W * .76, sunY = Math.max(44, hz * .4), sr = clamp(W * .045, 20, 46);
  g.fillStyle = C.sun; g.globalAlpha = .22; g.beginPath(); g.arc(sunX, sunY, sr * 1.8, 0, 7); g.fill(); g.globalAlpha = 1; g.beginPath(); g.arc(sunX, sunY, sr, 0, 7); g.fill();
  if (C.night) { g.fillStyle = C.top; g.globalAlpha = .9; g.beginPath(); g.arc(sunX - sr * .42, sunY - sr * .15, sr * .85, 0, 7); g.fill(); g.globalAlpha = 1; }
  else { g.fillStyle = '#fff'; for (const [a, b, s] of [[.12, .3, 1], [.46, .16, .7], [.9, .5, .85]]) { g.globalAlpha = .55; const x = a * W - cam.x * 1.2, y = b * hz, r = clamp(W * .03, 12, 34) * s; g.beginPath(); g.ellipse(x, y, r * 2.6, r * .5, 0, 0, 7); g.ellipse(x - r * .6, y - r * .35, r, r * .6, 0, 0, 7); g.ellipse(x + r * .5, y - r * .5, r * 1.2, r * .75, 0, 0, 7); g.fill(); } g.globalAlpha = 1; }
  [[C.far, .16, 95, .02], [C.mid, .3, 70, .05], [C.near, .5, 42, .1]].forEach(([col, par, amp, off], k) => {
    const A = amp * clamp(view.h / 480, .5, 1.5); g.fillStyle = col; g.beginPath(); g.moveTo(0, Hh);
    for (let x = 0; x <= W + 8; x += 8) g.lineTo(x, hz + off * 100 - A * (.35 + mesa((x + cam.x * cam.s * par) / (150 + 40 * k), k + l.gap)));
    g.lineTo(W, Hh); g.fill();
    if (k === 2) { const f = g.createLinearGradient(0, hz, 0, hz + 160); f.addColorStop(0, C.near); f.addColorStop(1, C.night ? '#6d6194' : mix(C.mid, '#e8d5cf', .25)); g.fillStyle = f; g.fillRect(0, hz, W, Hh); }
  });
  ground(g, l, C);
}
function pine(g, x, y, h, a, b) {
  g.fillStyle = '#3c2b38'; g.fillRect(x - h * .04, y - h * .2, h * .08, h * .22);
  for (let i = 0; i < 3; i++) { const yy = y - h * (.12 + i * .26), w = h * (.27 - i * .06), t = yy - h * .38;
    g.fillStyle = a; poly(g, [[x - w, yy], [x, t], [x + w, yy]]); g.fill(); g.fillStyle = b; poly(g, [[x, t], [x + w, yy], [x + w * .1, yy]]); g.fill(); }
}
function ground(g, l, C) {
  g.save(); world2(g);
  const solids = P.terrain(l), w = l.gap * CELL, R = (l.rise || 0) * CELL, n = C.night, rock = C.rock || (n ? '#33284a' : '#574056'), lit = C.lit || (n ? '#50416b' : '#8a6673'), dark = C.dark || (n ? '#271f3b' : '#43314a'), leaf = C.pine || (n ? ['#2f5553', '#24423f'] : ['#4c7d62', '#3a644f']);
  solids.forEach((s, k) => {
    const pts = s.pts.map(p => [p[0], -p[1]]), pillar = k > 2;
    g.save(); poly(g, pts); g.fillStyle = pillar ? '#a89a98' : rock; g.fill(); g.clip();
    if (pillar) { // gemauerter Pfeiler
      g.fillStyle = '#c9bbb2'; g.fillRect(s.x0, -s.y1, (s.x1 - s.x0) * .4, 60);
      g.strokeStyle = '#7d6d74'; g.lineWidth = .07; for (let y = -s.y1 + .7, i = 0; y < 40; y += .7, i++) { g.beginPath(); g.moveTo(s.x0, y); g.lineTo(s.x1, y); g.moveTo((s.x0 + s.x1) / 2 + (i % 2 ? .35 : -.35), y); g.lineTo((s.x0 + s.x1) / 2 + (i % 2 ? .35 : -.35), y + .7); g.stroke(); }
    } else if (k < 2) { // Gesteinsschichten
      const top = -s.y1, e = k ? w : 0, d = k ? 1 : -1;
      for (let i = 0; i < 9; i++) { g.fillStyle = i % 2 ? dark : lit; g.globalAlpha = i % 2 ? .55 : .3; const y = top + 1.6 + i * 2.3; g.beginPath(); g.moveTo(e - d * 4, y);
        for (let q = -4; q <= 40; q += 2) g.lineTo(e + d * q, y + .3 * Math.sin(q * .8 + i * 2)); for (let q = 40; q >= -4; q -= 2) g.lineTo(e + d * q, y + .8 + .25 * Math.sin(q * .6 + i)); g.fill(); }
      g.globalAlpha = 1; g.fillStyle = k ? lit : dark; g.globalAlpha = .75; // Kante zur Schlucht
      g.beginPath(); g.moveTo(e, top); for (let y = 0; y <= 40; y += 1.5) g.lineTo(e + d * (.35 + .28 * Math.sin(y * 2.3) + .1 * y * .3), top + y); g.lineTo(e - d * 5, top + 40); g.lineTo(e - d * 5, top); g.fill(); g.globalAlpha = 1;
    } else { g.fillStyle = dark; g.fillRect(-5, l.depth, w + 10, 40); }
    g.restore();
  });
  for (const [a, b, y, d] of [[-90, 0, 0, -1], [w, w + 90, R, 1]]) { // Wiese, Bäume, Asphalt
    g.fillStyle = C.grass; g.fillRect(a, -y - .16, b - a, .55); for (let i = 0; i < 60; i++) { const x = d < 0 ? -.4 - i * 1.1 : w + .4 + i * 1.1; g.beginPath(); g.arc(x, -y + .36, .3 + .12 * Math.sin(i * 7), 0, 7); g.fill(); }
    for (let i = 0; i < 26; i++) { const x = (d < 0 ? -2.6 : w + 5.6) + d * (i * 2.1 + Math.sin(i * 9) * .9); pine(g, x, -y - .1, 3.2 + 1.7 * Math.abs(Math.sin(i * 3.7)), leaf[0], leaf[1]); }
    g.fillStyle = '#3a3340'; g.fillRect(a, -y - .16, b - a, .32); g.fillStyle = '#e9dccb'; for (let i = 0; i < 40; i++) g.fillRect(d < 0 ? -1.4 - i * 2 : w + .5 + i * 2, -y - .04, .9, .08);
  }
  for (const [tx, ty] of l.towers || []) { // Türme
    const x = tx * CELL, y = ty * CELL, base = tx ? R : 0, d = tx ? 1 : -1;
    g.fillStyle = '#8d7f8b'; poly(g, [[x + d * 1.5, -base], [x + d * .7, -y - .5], [x + d * .1, -y - .5], [x + d * .1, -base]]); g.fill();
    g.fillStyle = '#b9aaae'; poly(g, [[x + d * .5, -base], [x + d * .35, -y - .5], [x + d * .1, -y - .5], [x + d * .1, -base]]); g.fill(); g.fillStyle = '#6b5d6c'; g.fillRect(x + (d > 0 ? -.15 : -.9), -y - .8, 1.05, .45);
  }
  // Zielfahne
  const fx = w + 4.2; g.fillStyle = '#efe4d6'; g.fillRect(fx, -R - 3.4, .12, 3.3);
  for (let i = 0; i < 4; i++) for (let j = 0; j < 3; j++) { g.fillStyle = (i + j) % 2 ? '#2a1f33' : '#fff'; g.fillRect(fx + .12 + i * .42, -R - 3.4 + j * .38, .43, .39); }
  g.restore();
}
function water(g, l, t) {
  const w = l.gap * CELL, y = world ? -world.water : -waterOf(l), n = SKIES[l.sky].night, a = 1.6;
  g.fillStyle = n ? 'rgba(48,84,120,.82)' : 'rgba(58,132,146,.8)'; const low = 1.5 - Math.min(0, (l.rise || 0) * CELL, ...l.anchors.map(p => p[1] * CELL)), x0 = y > low ? a * (y - low) / (l.depth - low) : 0, x1 = w - x0; // Ufer folgt der Felswand
  g.beginPath(); g.moveTo(a, l.depth + .1); if (y < low) g.lineTo(0, low); g.lineTo(x0, y); for (let x = x0; x <= x1; x += .8) g.lineTo(x, y + .07 * Math.sin(x * 1.3 + t * 1.6)); g.lineTo(x1, y); if (y < low) g.lineTo(w, low); g.lineTo(w - a, l.depth + .1); g.fill();
  g.strokeStyle = 'rgba(255,255,255,.5)'; g.lineWidth = .09; g.lineCap = 'round';
  for (let i = 0; i < w / 3; i++) { const x = 1.6 + i * 3 + Math.sin(t * .4 + i * 2) * .5, yy = y + .35 + (i % 3) * .4; if (x < w - 3) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + 1, yy); g.stroke(); } }
}
const waterOf = l => -l.depth + (l.water == null ? 2.2 : l.water);
function ship(g, l) { // Segelschiff von vorn, fährt auf den Betrachter zu
  const s = l.ship; let k = 1, a = .32;
  if (world) { const t = world.t; if (t < world.tOpen) { k = .25; } else k = t < world.tPass ? lerp(.25, .85, (t - world.tOpen) / (world.tPass - world.tOpen)) : t < world.tClose ? lerp(.85, 1.05, (t - world.tPass) / 3) : 1.05 + (t - world.tClose) * .22; a = clamp(1 - (t - world.tClose) / 1.8, 0, 1); }
  if (a <= 0) return;
  const y = world ? -world.water : -waterOf(l), h = s.h + (world ? -world.water : y) , w = s.w; g.save(); g.globalAlpha = a; g.translate(s.x * CELL, y + (world ? .05 * Math.sin(clock * 1.5) : 0)); g.scale(k, k); if (world) g.rotate(.02 * Math.sin(clock * 1.2));
  g.fillStyle = '#251a2c'; g.fillRect(-.09, -h, .18, h); g.fillRect(-w * .85, -h * .86, w * 1.7, .12); g.fillRect(-w * .9, -h * .52, w * 1.8, .12);
  g.fillStyle = '#fbf1e6'; for (const [t, b, q] of [[.85, .56, .8], [.51, .24, .86]]) { g.beginPath(); g.moveTo(-w * q, -h * t); g.lineTo(w * q, -h * t); g.quadraticCurveTo(w * q * 1.12, -h * (t + b) / 2, w * q * .9, -h * b); g.quadraticCurveTo(0, -h * b - .3, -w * q * .9, -h * b); g.quadraticCurveTo(-w * q * 1.12, -h * (t + b) / 2, -w * q, -h * t); g.fill(); }
  g.fillStyle = '#FF7A1A'; poly(g, [[.09, -h], [.95, -h + .25], [.09, -h + .5]]); g.fill(); g.beginPath(); g.arc(0, -h * .37, w * .3, 0, 7); g.fill();
  g.fillStyle = '#251a2c'; g.beginPath(); g.moveTo(-w, -1.35); g.lineTo(w, -1.35); g.quadraticCurveTo(w * .75, .5, 0, .6); g.quadraticCurveTo(-w * .75, .5, -w, -1.35); g.fill(); g.fillStyle = '#8f5526'; g.beginPath(); g.moveTo(-w * .92, -1.25); g.lineTo(w * .92, -1.25); g.quadraticCurveTo(w * .68, .4, 0, .5); g.quadraticCurveTo(-w * .68, .4, -w * .92, -1.25); g.fill();
  g.fillStyle = '#6d3d1c'; g.fillRect(-.08, -1.25, .16, 1.75); g.fillStyle = '#f0c58f'; g.fillRect(-w * .9, -1.25, w * 1.8, .14); g.restore();
}
function boat(g, l, t) {
  const y = l.depth - l.water + .1 + .06 * Math.sin(t * 1.4), x = l.gap * CELL * .62; g.save(); g.translate(x, y); g.rotate(.015 * Math.sin(t));
  g.fillStyle = '#efe4d6'; g.fillRect(-1.6, -1.9, 2.5, 1.2); g.fillStyle = '#3b3145'; for (let i = 0; i < 3; i++) g.fillRect(-1.35 + i * .75, -1.6, .5, .5);
  g.fillStyle = '#FF7A1A'; g.fillRect(-.9, -2.8, .55, .95); g.fillStyle = '#3b3145'; g.fillRect(-.9, -2.8, .55, .25);
  poly(g, [[-3, -.75], [3.4, -.95], [2.5, .55], [-2.5, .55]]); g.fill(); g.fillStyle = '#c94f3a'; poly(g, [[-2.75, 0], [2.85, 0], [2.5, .55], [-2.5, .55]]); g.fill(); g.restore();
}

/* ---------- Bauteile ---------- */
const THICK = { road: .32, wood: .27, steel: .24, rope: .1, push: .34, pull: .34 }, TINT = { road: '#4a4252', wood: '#b9793f', steel: '#93a7b8', rope: '#e6cf9a', push: '#e9bd3f', pull: '#58b3ad' };
function rope(g, x0, y0, x1, y1, col, len) { // lockeres Seil hängt durch
  const d = Math.hypot(x1 - x0, y1 - y0), sag = len > d ? Math.sqrt(.375 * (len * len - d * d)) : 0; g.lineCap = 'round';
  for (const [c, w] of [['#251a2c', .2], [col || TINT.rope, .11]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(x0, -y0); g.quadraticCurveTo((x0 + x1) / 2, -(y0 + y1) / 2 + sag * 2, x1, -y1); g.stroke(); }
}
function cylinder(g, len, m, col, rest) { // Rohr und Kolbenstange
  const t = .17, body = Math.min(len * .92, (rest || len) * (m === 'push' ? .62 : .38)); g.fillStyle = '#251a2c'; g.fillRect(0, -.11, len, .22); g.fillStyle = '#e8edf0'; g.fillRect(0, -.06, len, .12);
  g.fillStyle = '#251a2c'; g.fillRect(.1, -t - .06, body, t * 2 + .12); g.fillStyle = col || TINT[m]; g.fillRect(.16, -t, body - .12, t * 2); g.fillStyle = 'rgba(255,255,255,.4)'; g.fillRect(.16, -t, body - .12, .07);
  g.strokeStyle = '#251a2c'; g.lineWidth = .07; const c = body / 2, s = m === 'push' ? 1 : -1; g.beginPath(); for (const d of [-1, 1]) { const x = c + d * .3; g.moveTo(x - d * s * .08, -.1); g.lineTo(x + d * s * .08, 0); g.lineTo(x - d * s * .08, .1); } g.stroke();
}
function drawBeam(g, x0, y0, x1, y1, m, col, broken, rest) { // broken: 1 = Ende b gebrochen, -1 = Ende a
  if (m === 'rope') return rope(g, x0, y0, x1, y1, col, rest || 0);
  const dx = x1 - x0, dy = y1 - y0, len = Math.sqrt(dx * dx + dy * dy), t = THICK[m] / 2;
  g.save(); g.translate(x0, -y0); g.rotate(-Math.atan2(dy, dx));
  if (MATS[m].move && !broken) { cylinder(g, len, m, col, rest); g.restore(); return; }
  const a = broken === -1, b = broken === 1;
  const shape = e => { g.beginPath(); g.moveTo(0, -t - e);
    if (b) { g.lineTo(len - .1, -t - e); g.lineTo(len + .16, -t * .4); g.lineTo(len - .14, 0); g.lineTo(len + .1, t * .5); g.lineTo(len - .2, t + e); } else { g.lineTo(len, -t - e); g.lineTo(len, t + e); }
    g.lineTo(0, t + e); if (a) { g.lineTo(.18, t * .4); g.lineTo(-.14, 0); g.lineTo(.12, -t * .5); } g.closePath(); };
  shape(.06); g.fillStyle = '#251a2c'; g.fill(); shape(0);
  g.fillStyle = col || TINT[m]; g.fill();
  if (m === 'road') { if (col) { g.fillStyle = '#3a3340'; g.fillRect(0, -t, len, t * .75); } g.fillStyle = '#efe4d6'; for (let x = .35; x < len - .5; x += 1.3) g.fillRect(x, -t + .06, .6, .06); }
  else if (m === 'wood') { g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(.1, -t, len - .2, .06); g.strokeStyle = 'rgba(60,25,10,.38)'; g.lineWidth = .035; g.beginPath(); g.moveTo(.3, .02); g.lineTo(len * .55, .04); g.moveTo(len * .4, -.05); g.lineTo(len - .3, -.03); g.stroke(); }
  else { g.fillStyle = 'rgba(255,255,255,.45)'; g.fillRect(0, -t, len, .06); g.fillStyle = 'rgba(20,20,40,.4)'; g.fillRect(0, -.035, len, .07); g.fillRect(0, t - .04, len, .04); }
  g.restore();
}
function drawNode(g, x, y, fixed, r = .19) {
  if (fixed) { g.fillStyle = '#251a2c'; g.fillRect(x - .36, -y - .36, .72, .72); g.fillStyle = '#FF7A1A'; g.fillRect(x - .29, -y - .29, .58, .58); g.fillStyle = '#251a2c'; g.beginPath(); g.arc(x, -y, .15, 0, 7); g.fill(); return; }
  g.fillStyle = '#251a2c'; g.beginPath(); g.arc(x, -y, r + .05, 0, 7); g.fill(); g.fillStyle = '#e8dccf'; g.beginPath(); g.arc(x, -y, r - .02, 0, 7); g.fill(); g.fillStyle = '#6a5a70'; g.beginPath(); g.arc(x, -y, .07, 0, 7); g.fill();
}

/* ---------- Laster ---------- */
const rr = (g, x, y, w, h, r) => { g.beginPath(); g.roundRect(x, -y - h, w, h, r); g.fill(); };
function cab(g, x0, x1, top) { // Führerhaus, Koordinaten: x zum Vorderrad, y über der Straße
  g.fillStyle = '#251a2c'; rr(g, x0 - .06, .5, x1 - x0 + .12, top - .44, [.3, .38, .14, .1]);
  g.fillStyle = '#FF7A1A'; rr(g, x0, .56, x1 - x0, top - .56, [.25, .34, .1, .06]);
  g.fillStyle = '#d95d08'; g.fillRect(x0, -1.05, x1 - x0, .5); g.fillStyle = '#ffa25c'; g.fillRect(x0 + .15, -top + .04, x1 - x0 - .4, .07);
  g.fillStyle = '#bfe4ea'; poly(g, [[x0 + .42, -top + .3], [x1 - .22, -top + .3], [x1 - .06, -top + 1.15], [x0 + .42, -top + 1.15]]); g.fill();
  g.fillStyle = '#fff'; g.globalAlpha = .55; poly(g, [[x0 + .75, -top + .3], [x0 + 1, -top + .3], [x0 + .72, -top + 1.15], [x0 + .47, -top + 1.15]]); g.fill(); g.globalAlpha = 1;
  g.fillStyle = '#3b2a35'; g.beginPath(); g.arc(x0 + .78, -top + .83, .17, 0, 7); g.fill(); g.fillRect(x0 + .58, -top + .97, .4, .18); // Fahrer
  g.fillStyle = '#251a2c'; g.fillRect(x0 + .5, -1.3, .28, .07); g.fillRect(x1 - .2, -.75, .3, .22);
  g.fillStyle = '#fff3c4'; rr(g, x1 - .2, .86, .22, .24, .05);
}
function wheel(g, x, y, r, a) {
  g.save(); g.translate(x, -y); g.fillStyle = '#251a2c'; g.beginPath(); g.arc(0, 0, r, 0, 7); g.fill(); g.rotate(a);
  g.fillStyle = '#d8ccc4'; g.beginPath(); g.arc(0, 0, r * .56, 0, 7); g.fill(); g.fillStyle = '#7b6b7c'; for (let i = 0; i < 5; i++) { g.beginPath(); g.arc(Math.cos(i * 1.2566) * r * .34, Math.sin(i * 1.2566) * r * .34, r * .09, 0, 7); g.fill(); } g.beginPath(); g.arc(0, 0, r * .16, 0, 7); g.fill(); g.restore();
}
function truck(g, w, al) {
  const V = w.vehicle, n = i => { const q = w.nodes[w.vStart + i]; return { x: lerp(q.px, q.x, al), y: lerp(q.py, q.y, al) - P.DECK * 0, a: lerp(q.pang, q.ang, al), r: q.r }; };
  const frame = (f, b, h, fn) => { const p = n(f), q = n(b); g.save(); g.translate(p.x, -p.y); g.rotate(-Math.atan2(p.y - q.y, p.x - q.x)); g.translate(-V.nodes[f].x, h); fn(); g.restore(); };
  const kind = w.level.vehicle;
  if (kind === 'van') frame(2, 3, 1.6, () => {
    g.fillStyle = '#251a2c'; rr(g, -4.16, .5, 3.4, 2.42, .12); g.fillStyle = '#fbf1e6'; rr(g, -4.1, .56, 3.28, 2.3, .08); g.fillStyle = '#e2d2c6'; g.fillRect(-4.1, -.95, 3.28, .39); g.fillStyle = '#FF7A1A'; g.fillRect(-4.1, -1.35, 3.28, .2);
    g.fillStyle = '#33263d'; g.font = '700 .52px Barlow,sans-serif'; g.textAlign = 'center'; g.fillText('Fast-Shift_J', -2.45, -1.85); cab(g, -.85, .95, 2.35); });
  if (kind === 'truck') frame(2, 3, 1.8, () => {
    g.fillStyle = '#251a2c'; g.fillRect(-5.6, -1.05, 5, .4); for (const [x, y] of [[0, 0], [1, 0], [0, 1]]) for (let i = 0; i < 1; i++) { g.fillStyle = y ? '#c98a4d' : x ? '#a96c34' : '#b9793f'; }
    for (let r = 0; r < 3; r++) { g.fillStyle = '#251a2c'; rr(g, -5.45 + r * .12, 1.05 + r * .46, 4.3 - r * .24, .5, .24); g.fillStyle = ['#a96c34', '#b9793f', '#cb8f55'][r]; rr(g, -5.4 + r * .12, 1.09 + r * .46, 4.2 - r * .24, .42, .2); g.fillStyle = '#f0c58f'; g.beginPath(); g.ellipse(-5.24 + r * .12, -1.3 - r * .46, .13, .2, 0, 0, 7); g.fill(); }
    g.fillStyle = '#251a2c'; for (const x of [-4.7, -3.2, -1.7]) g.fillRect(x, -2.55, .1, 1.6); cab(g, -.95, 1.05, 2.65); });
  if (kind === 'tipper') frame(3, 4, 1.9, () => {
    g.fillStyle = '#251a2c'; g.fillRect(-6.1, -1.05, 5.4, .35); g.fillStyle = '#8a7a80'; g.beginPath(); g.moveTo(-6.2, -2.5); for (let i = 0; i <= 10; i++) g.lineTo(-6.2 + i * .5, -2.6 - .75 * Math.sin(i / 10 * 3.14) - .1 * Math.sin(i * 5)); g.lineTo(-1.2, -2.4); g.fill();
    g.fillStyle = '#251a2c'; poly(g, [[-6.75, -2.7], [-1.05, -2.7], [-1.35, -1], [-6, -1]]); g.fill(); g.fillStyle = '#f2b632'; poly(g, [[-6.62, -2.62], [-1.15, -2.62], [-1.42, -1.07], [-5.95, -1.07]]); g.fill(); g.fillStyle = '#c98d12'; for (const x of [-5.4, -4.2, -3, -1.9]) g.fillRect(x, -2.62, .14, 1.55); g.fillRect(-6.6, -2.62, 5.45, .13); cab(g, -.95, 1.1, 2.8); });
  if (kind === 'semi') {
    frame(2, 3, 1.6, () => { g.fillStyle = '#251a2c'; g.fillRect(-4.6, -1.15, 4.6, .4); cab(g, -1, 1.1, 3.3); });
    frame(3, 6, 1.6, () => { g.fillStyle = '#251a2c'; rr(g, -13, 1.2, 11.1, 2.95, .14); g.fillStyle = '#fbf1e6'; rr(g, -12.93, 1.27, 10.96, 2.8, .1); g.fillStyle = '#FF7A1A'; g.fillRect(-12.93, -1.75, 10.96, .48); g.fillStyle = '#e2d2c6'; for (let i = 1; i < 9; i++) g.fillRect(-12.93 + i * 1.22, -4, .04, 2.2);
      g.fillStyle = '#33263d'; g.font = '700 1.1px Barlow,sans-serif'; g.textAlign = 'center'; g.fillText('Fast-Shift_J Studios', -7.45, -2.5); g.fillStyle = '#251a2c'; g.fillRect(-12.2, -1.3, 2.6, .35); });
  }
  if (kind === 'ice') frame(2, 3, 1.6, () => {
    g.fillStyle = '#251a2c'; rr(g, -4.16, .5, 3.4, 2.32, .2); g.fillStyle = '#ffd9e3'; rr(g, -4.1, .56, 3.28, 2.2, .16); g.fillStyle = '#fff'; g.fillRect(-4.1, -1.1, 3.28, .54); g.fillStyle = '#5c4660'; g.fillRect(-3.5, -2.2, 1.9, .95); g.fillStyle = '#fff2d8'; g.fillRect(-3.4, -2.1, 1.7, .75);
    g.fillStyle = '#a96c34'; g.fillRect(-2.75, -1.75, .12, .4); for (let i = 0; i < 7; i++) { g.fillStyle = i % 2 ? '#fff' : '#ef5d7d'; g.beginPath(); g.moveTo(-3.7 + i * .33, -2.5); g.lineTo(-3.37 + i * .33, -2.5); g.lineTo(-3.37 + i * .33, -2.12); g.arc(-3.535 + i * .33, -2.12, .165, 0, 3.15); g.fill(); }
    g.fillStyle = '#251a2c'; poly(g, [[-3, -4.1], [-1.75, -4.1], [-2.37, -2.7]]); g.fill(); g.fillStyle = '#e0a052'; poly(g, [[-2.9, -4], [-1.85, -4], [-2.37, -2.82]]); g.fill();
    for (const [x, y, c] of [[-2.7, 4.2, '#ff9fb6'], [-2.05, 4.2, '#fff1c9'], [-2.38, 4.62, '#8a5a44']]) { g.fillStyle = '#251a2c'; g.beginPath(); g.arc(x, -y, .43, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.arc(x, -y, .37, 0, 7); g.fill(); } cab(g, -.85, .95, 2.35); });
  if (kind === 'bus') frame(2, 3, 1.8, () => {
    g.fillStyle = '#251a2c'; rr(g, -8.06, .44, 10.12, 3.02, .4); g.fillStyle = '#FF7A1A'; rr(g, -8, .5, 10, 2.9, .34); g.fillStyle = '#fbf1e6'; g.fillRect(-8, -1.5, 10, .28); g.fillStyle = '#d95d08'; g.fillRect(-7.7, -.86, 9.5, .36);
    for (let i = 0; i < 6; i++) { g.fillStyle = '#bfe4ea'; rr(g, -7.6 + i * 1.38, 1.75, 1.2, 1.15, .1); g.fillStyle = ['#7a4b3a', '#d9a27c', '#4b3040', '#c98a5c', '#8b5a44', '#e3b592'][i]; g.beginPath(); g.arc(-7 + i * 1.38, -2.2, .23, 0, 7); g.fill(); g.fillStyle = ['#4d7a9c', '#ef5d7d', '#e9bd3f', '#58b3ad', '#8a86bd', '#6d9a72'][i]; g.fillRect(-7.28 + i * 1.38, -1.98, .56, .23); }
    g.fillStyle = '#bfe4ea'; rr(g, .8, 1.45, 1.1, 1.5, .16); g.fillStyle = '#3b2a35'; g.beginPath(); g.arc(1.2, -2.15, .22, 0, 7); g.fill(); g.fillStyle = '#fff3c4'; rr(g, 1.75, .8, .25, .26, .05); g.fillStyle = '#33263d'; g.font = '700 .42px Barlow,sans-serif'; g.textAlign = 'center'; g.fillText('Fast-Shift_J Linie 12', -3, -3.02); });
  if (kind === 'tank') frame(5, 6, 1.5, () => {
    g.fillStyle = '#251a2c'; g.fillRect(-.9, -2.62, 4.3, .26); rr(g, 3.1, 2.3, .5, .38, .06); g.fillStyle = '#7e8b5c'; g.fillRect(-.9, -2.56, 4.1, .14); g.fillStyle = '#251a2c'; poly(g, [[-3.9, -1.75], [-3.5, -3], [-1.2, -3.05], [-.3, -1.75]]); g.fill(); g.fillStyle = '#7e8b5c'; poly(g, [[-3.75, -1.8], [-3.42, -2.92], [-1.25, -2.97], [-.45, -1.8]]); g.fill(); g.fillStyle = '#9dab77'; g.fillRect(-3.3, -2.97, 2, .12); g.fillStyle = '#5f6b45'; rr(g, -2.9, 2.95, 1, .22, .08);
    g.fillStyle = '#251a2c'; poly(g, [[-5.4, -1], [-5.2, -1.85], [.4, -1.85], [1.3, -1]]); g.fill(); g.fillStyle = '#6e7b4e'; poly(g, [[-5.25, -1], [-5.1, -1.78], [.36, -1.78], [1.12, -1]]); g.fill(); g.fillStyle = '#FF7A1A'; g.font = `1.1px Barlow,sans-serif`; poly(g, [[-2.6, -2.7], [-2.2, -2.45], [-2.6, -2.15]]); g.fill();
    g.fillStyle = '#251a2c'; rr(g, -5.35, 0, 6.3, 1.22, .6); g.fillStyle = '#4a4252'; rr(g, -5.2, .13, 6, .96, .48); });
  if (kind === 'herd') [0, 4, 8, 12].forEach((o, i) => {
    const k = i === 2 ? .6 : 1, F = n(o), B = n(o + 1), P2 = n(o + 2), Q = n(o + 3), ph = F.a * .55 / k, skin = ['#8f8a9c', '#9c93a0', '#aaa3b0', '#857f93'][i], dark = '#6d667c';
    g.lineCap = 'round'; const leg = (top, foot, sw, c) => { const x = foot.x + Math.sin(sw) * .32 * k, y = foot.y - .3 + Math.max(0, Math.cos(sw)) * .16 * k; for (const [col, w] of [['#251a2c', .62], [c, .5]]) { g.strokeStyle = col; g.lineWidth = w * k; g.beginPath(); g.moveTo(top.x, -top.y + .2 * k); g.lineTo(x, -y - .3 * k); g.stroke(); } };
    leg(P2, F, ph + 3.1, dark); leg(Q, B, ph + 1.5, dark); leg(P2, F, ph, skin); leg(Q, B, ph + 4.6, skin);
    g.save(); g.translate((P2.x + Q.x) / 2, -(P2.y + Q.y) / 2); g.rotate(-Math.atan2(P2.y - Q.y, P2.x - Q.x)); g.scale(k, k); const sw = Math.sin(ph * .5) * .12;
    g.strokeStyle = '#251a2c'; g.lineWidth = .1; g.beginPath(); g.moveTo(-1.5, -.3); g.quadraticCurveTo(-1.95, .1, -1.8 + sw, .7); g.stroke();
    const blob = (x, y, a, b, c, w = .07) => { g.fillStyle = '#251a2c'; g.beginPath(); g.ellipse(x, y, a + w, b + w, 0, 0, 7); g.fill(); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
    for (const [c, w] of [['#251a2c', .52], [skin, .38]]) { g.strokeStyle = c; g.lineWidth = w; g.beginPath(); g.moveTo(1.95, -.55); g.quadraticCurveTo(2.75, -.1, 2.45 + sw, 1.05); g.stroke(); }
    blob(0, -.3, 1.62, 1.05, skin); g.fillStyle = '#FF7A1A'; g.beginPath(); g.ellipse(-.15, -.62, .85, .74, 0, 3.3, 6.12); g.fill(); blob(1.6, -.75, .72, .7, skin); g.fillStyle = skin; g.fillRect(.8, -1, .7, .9); blob(1.2, -.65, .48, .66, i % 2 ? '#b9aeb9' : '#aba0b0');
    g.fillStyle = '#251a2c'; g.beginPath(); g.arc(1.98, -.88, .08, 0, 7); g.fill(); if (k === 1) { g.strokeStyle = '#fff6e4'; g.lineWidth = .13; g.beginPath(); g.moveTo(1.95, -.3); g.quadraticCurveTo(2.3, .1, 2.65, -.1); g.stroke(); } g.restore();
  });
  if (kind !== 'herd') V.nodes.forEach((q, i) => { if (q.wheel) { const p = n(i); wheel(g, p.x, p.y, p.r, p.a); } });
}

/* ---------- Szene ---------- */
const at = (n, al) => [lerp(n.px, n.x, al), lerp(n.py, n.y, al)];
function scene(g, big) {
  const l = world ? world.level : L; g.save(); world2(g); g.lineJoin = 'round';
  if (l.id === 'schiff') boat(g, l, clock);
  if (l.ship && (!world || world.t < world.tClose - 1.2)) ship(g, l);
  if (world) {
    const al = clamp(acc / P.H, 0, 1);
    for (const pass of [0, 1]) for (const b of world.beams) if (!b.dead && (b.mat === 'road') === !!pass) {
      const [x0, y0] = at(world.nodes[b.a], al), [x1, y1] = at(world.nodes[b.b], al);
      drawBeam(g, x0, y0, x1, y1, b.mat, b.half ? '#8b5a55' : heat(b.s), b.half ? b.end : 0, b.slack ? b.L0 : b.rest);
    }
    for (let i = 0; i < world.vStart; i++) { const n = world.nodes[i], [x, y] = at(n, al); drawNode(g, x, y, n.fixed); }
    truck(g, world, al);
    for (const p of parts) { g.globalAlpha = clamp(p.life / p.max * 1.6, 0, 1); g.fillStyle = p.c; g.save(); g.translate(p.x, -p.y); g.rotate(p.a); if (p.round) { g.beginPath(); g.arc(0, 0, p.s, 0, 7); g.fill(); } else g.fillRect(-p.s, -p.s * .25, p.s * 2, p.s * .5); g.restore(); } g.globalAlpha = 1;
  } else builder(g, l, big);
  if (world && l.ship && world.t >= world.tClose - 1.2) ship(g, l);
  water(g, l, clock); g.restore();
}
const nodeSet = () => { const s = new Map(L.anchors.map(a => [a.join(), true])); for (const b of beams) { for (const k of [b[0] + ',' + b[1], b[2] + ',' + b[3]]) if (!s.has(k)) s.set(k, false); } return s; };
function builder(g, l) {
  const px = 1 / cam.s, from = act && act.type === 'beam' ? act.from : sel, reach = from ? targets(from) : null;
  for (const z of l.zones || []) { // Sperrzone
    const x = z[0] * CELL + .1, w = (z[2] - z[0]) * CELL - .2, y = -z[3] * CELL + .5, h = l.depth - (l.water == null ? 2.2 : l.water) + z[3] * CELL - .5;
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); g.strokeStyle = 'rgba(255,255,255,.2)'; g.lineWidth = .28; g.beginPath(); for (let i = -h; i < w; i += 1.4) { g.moveTo(x + i, y + h); g.lineTo(x + i + h, y); } g.stroke(); g.restore();
    g.fillStyle = '#fff'; g.font = `600 ${Math.max(.7, 14 * px)}px Barlow,sans-serif`; g.textAlign = 'center'; g.fillText('Hier frei lassen', x + w / 2, y + Math.max(1.4, 24 * px));
  }
  const tag = (t, x, y, c = '#2a1f33', f = '#fff') => { const fs = Math.max(.55, 12.5 * px); g.font = `600 ${fs}px Barlow,sans-serif`; g.textAlign = 'center'; const w = g.measureText(t).width + fs; g.fillStyle = c; g.beginPath(); g.roundRect(x - w / 2, y - fs, w, fs * 1.6, fs * .35); g.fill(); g.fillStyle = f; g.fillText(t, x, y + fs * .15); };
  if (l.ship) { const s = l.ship, x = s.x * CELL; g.setLineDash([.35, .3]); g.lineWidth = .1; g.strokeStyle = '#fff'; g.strokeRect(x - s.w, -s.h, s.w * 2, s.h - waterOf(l)); g.setLineDash([]); }
  if (l.flood) { g.setLineDash([.5, .35]); g.lineWidth = .14; g.strokeStyle = '#7fd4e6'; g.beginPath(); g.moveTo(.2, -l.flood.to); g.lineTo(l.gap * CELL - .2, -l.flood.to); g.stroke(); g.setLineDash([]); tag('Hochwasser', l.gap * CELL * .5, -l.flood.to + Math.max(.9, 20 * px)); }
  const dots = grid();
  for (const [x, y] of dots) { const hot = reach && reach.some(t => t[0] === x && t[1] === y); g.fillStyle = hot ? '#fff' : 'rgba(255,255,255,.6)'; const r = Math.max(hot ? .13 : .06, (hot ? 3.4 : 1.7) * px); g.fillStyle = '#251a2c'; g.globalAlpha = hot ? .8 : .35; g.beginPath(); g.arc(x * CELL, -y * CELL, r + 1.1 * px, 0, 7); g.fill(); g.globalAlpha = reach && !hot ? .35 : 1; g.fillStyle = hot ? '#fff' : 'rgba(255,255,255,.85)'; g.beginPath(); g.arc(x * CELL, -y * CELL, r, 0, 7); g.fill(); g.globalAlpha = 1; }
  if (plan) { g.setLineDash([.4, .3]); g.lineCap = 'butt'; for (const b of l.plan) { g.strokeStyle = '#fff'; g.lineWidth = .34; line(g, b); g.strokeStyle = TINT[b[4]]; g.lineWidth = .2; line(g, b); } g.setLineDash([]); }
  for (const pass of [0, 1]) for (const b of beams) if ((b[4] === 'road') === !!pass) drawBeam(g, b[0] * CELL, b[1] * CELL, b[2] * CELL, b[3] * CELL, b[4], hover === P.keyOf(b) ? '#ff8d7d' : null);
  const target = act && act.type === 'beam' && act.to;
  if (target) { g.globalAlpha = .8; drawBeam(g, act.from[0] * CELL, act.from[1] * CELL, target[0] * CELL, target[1] * CELL, mat); g.globalAlpha = 1; drawNode(g, target[0] * CELL, target[1] * CELL, false, .26); }
  for (const [k, fix] of nodeSet()) { const [x, y] = k.split(',').map(Number); drawNode(g, x * CELL, y * CELL, fix); }
  for (const [x, y] of l.latch || []) { g.fillStyle = '#fff'; g.fillRect(x * CELL - .05, -y * CELL - .6, .1, 1.2); tag('Trennstelle', x * CELL, -y * CELL + Math.max(1.4, 30 * px)); }
  if (from) { g.strokeStyle = '#FF7A1A'; g.lineWidth = Math.max(.12, 3 * px); g.beginPath(); g.arc(from[0] * CELL, -from[1] * CELL, Math.max(.55, 13 * px), 0, 7); g.stroke(); }
  g.textAlign = 'center'; const fs = Math.max(.5, 12.5 * px); // Spitzenlast der letzten Testfahrt
  for (const b of beams) { const k = P.keyOf(b), p = peaks[k]; if (p == null) continue; const first = firstKey === k; if (p < .6 && !first && cam.s < 34) continue;
    const x = (b[0] + b[2]) / 2 * CELL, y = -(b[1] + b[3]) / 2 * CELL; g.font = `700 ${fs}px Barlow,sans-serif`; const t = first ? 'Bruch' : Math.round(p * 100) + ' %', w = g.measureText(t).width + fs * .7;
    g.fillStyle = '#251a2c'; g.beginPath(); g.roundRect(x - w / 2 - px, y - fs * .75 - px, w + 2 * px, fs * 1.5 + 2 * px, fs * .4); g.fill(); g.fillStyle = heat(p); g.beginPath(); g.roundRect(x - w / 2, y - fs * .75, w, fs * 1.5, fs * .35); g.fill(); g.fillStyle = p > .82 ? '#fff' : '#1d1424'; g.fillText(t, x, y + fs * .35); }
}
const line = (g, b) => { g.beginPath(); g.moveTo(b[0] * CELL, -b[1] * CELL); g.lineTo(b[2] * CELL, -b[3] * CELL); g.stroke(); };
let gridFor = null, gridPts = [];
const grid = () => { if (gridFor !== L) { gridFor = L; gridPts = []; for (let x = 0; x <= L.gap; x++) for (let y = -Math.ceil(L.depth / CELL); y <= L.top; y++) if (P.buildable(L, x, y)) gridPts.push([x, y]); } return gridPts; };
function targets(from) {
  const key = from.join() + mat; if (targets.k === key && targets.l === L) return targets.v;
  targets.k = key; targets.l = L; return targets.v = grid().filter(p => { const b = [from[0], from[1], p[0], p[1], mat], d = P.beamLen(b); return d > 0 && d <= MATS[mat].max && !P.blocked(L, b); });
}

function draw() {
  const key = [W, Hh, cam.x.toFixed(3), cam.y.toFixed(3), cam.s.toFixed(3), (world ? world.level : L).id, dpr].join();
  if (key !== layerKey || !layer) {
    layer = layer || document.createElement('canvas'); if (layer.width !== cv.width || layer.height !== cv.height) { layer.width = cv.width; layer.height = cv.height; }
    const g = layer.getContext('2d'); g.setTransform(dpr, 0, 0, dpr, 0, 0); landscape(g, world ? world.level : L); layerKey = key;
  }
  const e = world && world.quake && !calm ? 1.6 : 0; let qx = shake ? Math.sin(clock * 61) * shake : 0, qy = shake ? Math.cos(clock * 47) * shake : 0; if (e) { qx -= world.qx * e; qy += world.qy * e; }
  ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.drawImage(layer, 0, 0); if (e) ctx.drawImage(layer, qx * dpr, qy * dpr); ctx.setTransform(dpr, 0, 0, dpr, qx * dpr, qy * dpr); scene(ctx);
  const gust = world ? world.wind : L.wind ? .5 : 0;
  if (gust > .02 && !calm) { ctx.strokeStyle = '#fff'; ctx.lineCap = 'round'; ctx.lineWidth = 2; for (let i = 0; i < 22; i++) { const sp = 260 + i * 37 % 200, x = W + 120 - (clock * sp + i * 211) % (W + 260), y = view.y + (i * 97 % 100) / 100 * view.h * .8; ctx.globalAlpha = clamp(gust * .4, 0, .5); ctx.beginPath(); ctx.moveTo(x, y); ctx.bezierCurveTo(x + 25, y - 6, x + 45, y + 6, x + 70 + i % 4 * 12, y); ctx.stroke(); } ctx.globalAlpha = 1; }
  if (replay) mark();
  if (world && screen === 'test' && ts < .6) { // Zeitlupe kenntlich machen
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.fillStyle = '#2a1f33'; const h = Math.min(26, view.h * .06) * clamp((.6 - ts) * 3, 0, 1); ctx.fillRect(0, view.y, W, h); ctx.fillRect(0, view.y + view.h - h, W, h + 1);
  }
  if (act && act.type === 'beam' && act.touch && act.moved) loupe();
}
function loupe() { // Lupe über dem Finger
  const r = 58, x = clamp(act.x, r + 8, W - r - 8); let y = act.y - 105; if (y < view.y + r + 6) y = act.y + 115;
  const keep = cam, ax = wx(act.x), ay = wy(act.y), s = Math.max(cam.s * 1.6, 26);
  ctx.save(); ctx.setTransform(dpr, 0, 0, dpr, 0, 0); ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.save(); ctx.clip();
  cam = { s, x: ax - (x - view.x - view.w / 2) / s, y: ay + (y - view.y - view.h / 2) / s };
  ctx.fillStyle = SKIES[L.sky].mid; ctx.fillRect(x - r, y - r, r * 2, r * 2); ground(ctx, L, SKIES[L.sky]); scene(ctx); cam = keep;
  ctx.restore(); ctx.strokeStyle = '#fff'; ctx.lineWidth = 4; ctx.beginPath(); ctx.arc(x, y, r, 0, 7); ctx.stroke(); ctx.restore();
}

/* ---------- Bauen ---------- */
let toastT = 0;
const toast = (t, ms = 2600) => { $('toast').textContent = t; $('toast').classList.add('on'); clearTimeout(toastT); toastT = setTimeout(() => $('toast').classList.remove('on'), ms); };
const change = next => {
  next = P.normalize(next); if (JSON.stringify(next) === JSON.stringify(beams)) return false;
  undo.push({ b: beams, c: L.sand }); if (undo.length > 200) undo.shift(); redo = []; setBeams(next); return true;
};
const setBeams = b => {
  const old = new Map(beams.map(q => [P.keyOf(q), q[4]])); beams = b; const now = new Map(b.map(q => [P.keyOf(q), q[4]]));
  for (const k in peaks) if (now.get(k) !== old.get(k)) { delete peaks[k]; if (firstKey === k) firstKey = null; }
  if (sel && !nodeSet().has(sel.join())) sel = null; hover = null; save.builds[L.id] = beams; if (L.sand) save.sand = L.sand; store(); hudUpdate();
};
const addBeam = (a, b) => {
  const q = [a[0], a[1], b[0], b[1], mat], had = beams.some(p => P.keyOf(p) === P.keyOf(q));
  if (change([...beams, q])) { audio(); if (mat === 'steel') tone(620, 0, .16, .07); else noise(.07, mat === 'wood' ? 900 : 380, .5); return true; }
  if (had) toast('Dieses Teil gibt es schon'); return false;
};
const erase = k => { if (change(beams.filter(b => P.keyOf(b) !== k))) { audio(); noise(.09, 240, .5); return true; } };
const beamAt = (x, y, tol) => { // nächster Stab in Bildschirmnähe
  const mx = wx(x), my = wy(y); let best = null, bd = tol / cam.s;
  for (const b of beams) { const ax = b[0] * CELL, ay = b[1] * CELL, dx = b[2] * CELL - ax, dy = b[3] * CELL - ay, t = clamp(((mx - ax) * dx + (my - ay) * dy) / (dx * dx + dy * dy), 0, 1), d = Math.hypot(mx - ax - dx * t, my - ay - dy * t); if (d < bd) { bd = d; best = b; } }
  return best;
};
const nodeAt = (x, y, tol) => { let best = null, bd = tol; for (const [k] of nodeSet()) { const [a, b] = k.split(',').map(Number), d = Math.hypot(sx(a * CELL) - x, sy(b * CELL) - y); if (d < bd) { bd = d; best = [a, b]; } } return best; };
const snap = (from, x, y, clampIt) => {
  const mx = wx(x) / CELL, my = wy(y) / CELL; let best = null, bd = clampIt ? 1e9 : .75; const d0 = Math.hypot(mx - from[0], my - from[1]); if (d0 < .5) return null;
  for (const p of targets(from)) { const d = Math.hypot(p[0] - mx, p[1] - my); if (d < bd) { bd = d; best = p; } } return best;
};
const pos = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };

cv.addEventListener('contextmenu', e => e.preventDefault());
cv.addEventListener('pointerdown', e => {
  if (screen !== 'build') return;
  $('toast').classList.remove('on');
  const [x, y] = pos(e), touch = e.pointerType !== 'mouse'; try { cv.setPointerCapture(e.pointerId); } catch (_) {}
  pointers.set(e.pointerId, [x, y]);
  if (pointers.size === 2) { const [a, b] = [...pointers.values()]; act = null; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), x: (a[0] + b[0]) / 2, y: (a[1] + b[1]) / 2 }; return; }
  if (pointers.size > 2) return;
  const base = { x, y, x0: x, y0: y, touch, moved: false };
  if (e.button === 2 || del) { act = { ...base, type: 'del', mark: beams, n: 0, tol: touch ? 20 : 11 }; wipe(); return; }
  if (e.button === 1) { act = { ...base, type: 'pan' }; return; }
  const n = nodeAt(x, y, touch ? Math.max(24, cam.s * .8) : Math.max(14, cam.s * .5));
  if (sel && !(n && n.join() === sel.join())) { act = { ...base, type: 'tap2', n }; return; }
  act = n ? { ...base, type: 'beam', from: n, to: null } : { ...base, type: 'pan' };
});
const wipe = () => { const b = beamAt(act.x, act.y, act.tol); if (b && erase(P.keyOf(b))) { if (act.n++) undo.pop(); } };
cv.addEventListener('pointermove', e => {
  if (screen !== 'build') return; const [x, y] = pos(e);
  if (pointers.has(e.pointerId)) pointers.set(e.pointerId, [x, y]);
  if (pinch && pointers.size === 2) { const [a, b] = [...pointers.values()], d = Math.hypot(a[0] - b[0], a[1] - b[1]), mx = (a[0] + b[0]) / 2, my = (a[1] + b[1]) / 2; cam.x -= (mx - pinch.x) / cam.s; cam.y += (my - pinch.y) / cam.s; zoomAt(mx, my, d / pinch.d); pinch = { d, x: mx, y: my }; return; }
  if (!act) { const b = del && beamAt(x, y, 11); hover = b ? P.keyOf(b) : null; cv.style.cursor = del ? '' : nodeAt(x, y, Math.max(14, cam.s * .5)) ? 'pointer' : 'default'; return; }
  const px = act.x, py = act.y; act.x = x; act.y = y; if (Math.hypot(x - act.x0, y - act.y0) > (act.touch ? 9 : 4)) act.moved = true;
  if (act.type === 'beam' && act.moved) act.to = snap(act.from, x, y, true);
  else if (act.type === 'del') wipe();
  else if (act.moved && act.type === 'tap2') { if (act.n) { sel = null; act = { ...act, type: 'beam', from: act.n, to: null }; } else act.type = 'pan'; }
  if (act.type === 'pan' && act.moved) { cam.x -= (x - px) / cam.s; cam.y += (y - py) / cam.s; limitCam(); free = true; }
});
const up = e => {
  pointers.delete(e.pointerId); if (pinch) { if (pointers.size === 0) pinch = null; act = null; return; }
  const a = act; act = null; if (!a || screen !== 'build' || e.type === 'pointercancel') return;
  if (a.type === 'beam') { if (a.moved) { if (a.to) addBeam(a.from, a.to); sel = null; } else sel = sel && sel.join() === a.from.join() ? null : a.from; }
  else if (a.type === 'tap2') { const t = snap(sel, a.x, a.y, false); if (t) { const from = sel; addBeam(from, t); sel = t; } else if (a.n) { toast(`${MATS[mat].name} reicht höchstens ${num(MATS[mat].max)} m`); sel = a.n; } else sel = null; }
  else if (a.type === 'pan' && !a.moved) { // Antippen: Material tauschen
    const b = beamAt(a.x, a.y, a.touch ? 18 : 10); if (b && b[4] !== mat) { if (P.beamLen(b) > MATS[mat].max) toast(`${MATS[mat].name} reicht höchstens ${num(MATS[mat].max)} m`); else addBeam([b[0], b[1]], [b[2], b[3]]); }
  }
};
cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up);
cv.addEventListener('wheel', e => { if (screen !== 'build') return; e.preventDefault(); const [x, y] = pos(e); zoomAt(x, y, Math.exp(-e.deltaY * .0015)); }, { passive: false });

/* ---------- Anzeige ---------- */
const hudUpdate = () => {
  const c = P.totalCost(beams), over = c > L.budget; $('cost').textContent = eur(c); $('budget').textContent = L.sand ? 'ohne Budget' : 'von ' + eur(L.budget);
  $('cost').className = $('fill').className = over ? 'over' : ''; $('fill').style.width = Math.min(100, c / L.budget * 100) + '%';
  $('live').className = 'st'; $('live').innerHTML = stars(starsFor(L, c)); $('money').title = L.sand ? '' : `3 Sterne bis ${eur(L.three)}, 2 Sterne bis ${eur(L.two)}`;
  $('m3').style.left = L.three / L.budget * 100 + '%'; $('m2').style.left = L.two / L.budget * 100 + '%';
  $('undo').disabled = !undo.length; $('redo').disabled = !redo.length; $('clear').disabled = !beams.length; $('test').disabled = !beams.length;
};
const matUpdate = () => {
  $('mats').innerHTML = L.mats.map(m => `<button class="mat" id="mat-${m}" data-m="${m}" aria-pressed="${!del && m === mat}"><span>${MATS[m].name}<em>${MATS[m].price} €/m</em></span><i style="background:${TINT[m]}${m === 'road' ? ';box-shadow:inset 0 2px #efe4d6' : ''}"></i></button>`).join('');
  const M = MATS[mat]; $('spec').innerHTML = del ? '<b>Löschen:</b> Teile antippen oder darüberstreichen.' : `<b>${M.name}:</b> ${M.price} € und ${Math.round(M.mass * 1000)} kg je Meter, höchstens ${num(M.max)} m lang, hält ${M.cap} kN${M.slack ? ' Zug' : ''}.${M.move ? ` Wird beim Öffnen ${M.move > 1 ? 'auf 170 % länger' : 'auf 40 % kürzer'}.` : ''} <span>${L.sand ? '' : `3 Sterne bis ${eur(L.three)}, 2 bis ${eur(L.two)}.`}</span>`; $('mats').className = L.mats.length > 3 ? 'many' : '';
  $('del').setAttribute('aria-pressed', del); $('hint').setAttribute('aria-pressed', plan); app.dataset.tool = del ? 'del' : mat;
};
const show = s => { screen = s; app.dataset.screen = s; $('result').hidden = $('marker').hidden = true; app.removeAttribute('data-replay'); replay = null; act = null; pinch = null; pointers.clear(); measure(); resetCam(); };
const thumb = l => {
  const w = l.gap * 2, R = (l.rise || 0) * 2, top = Math.max(4.6, R + 3, ...l.anchors.map(a => a[1] * 2 + 1.5)), H2 = Math.max((w + 8) / 2.5, top + 6), y0 = -Math.max(top, H2 * .5);
  const rock = SKIES[l.sky].rock || (SKIES[l.sky].night ? '#33284a' : '#574056'), col = { road: '#33263d', wood: '#a35f24', steel: '#4d7a9c', rope: '#7a6440', push: '#a87c08', pull: '#23807a' };
  return `<svg viewBox="${w / 2 - H2 * 1.25} ${y0} ${H2 * 2.5} ${H2}" preserveAspectRatio="xMidYMid slice"><path fill="#4f919b" d="M0 ${y0 + H2 - 1.6}h${w}v9H0z"/><path fill="${rock}" d="M-40 0H0V7L1.500 60H-40zM${w + 40} ${-R}H${w}V7L${w - 1.5} 60H${w + 40}z"/>${(l.pillars || []).map(p => `<path fill="#a89a98" d="M${p.x * 2 - .9} ${-p.top * 2}h1.800v60h-1.800z"/>`).join('')}${(l.towers || []).map(t => `<path fill="#8d7f8b" d="M${t[0] ? w : -1} ${-t[1] * 2}h1v${t[1] * 2}h-1z"/>`).join('')}${(save.builds[l.id] || []).map(b => `<path stroke="${col[b[4]]}" stroke-width="${b[4] === 'road' ? .6 : .42}" stroke-linecap="round" d="M${b[0] * 2} ${-b[1] * 2}L${b[2] * 2} ${-b[3] * 2}"/>`).join('')}</svg>`;
};
let chap = 0;
const card = i => { const l = LEVELS[i]; const d = save.done[l.id], o = open(i); return `<button class="card ${SKIES[l.sky].night ? 'night' : ''}" id="lv-${l.id}" data-i="${i}" ${o ? '' : 'disabled'}>${thumb(l)}<div><b>${i + 1}. ${l.name}</b>${d ? `<span class="st" role="img" aria-label="${d.stars} Sterne">${stars(d.stars)}</span>` : `<small>${o ? P.VEHICLES[l.vehicle].name + ', ' + P.VEHICLES[l.vehicle].mass + ' t' + (hazards(l) ? ', ' + hazards(l) : '') : 'Noch gesperrt'}</small>`}</div></button>`; };
const cards = () => { // ein Kapitel zeigt 10 Level
  const got = k => LEVELS.slice(k * 10, k * 10 + 10).reduce((s, l) => s + (save.done[l.id] ? save.done[l.id].stars : 0), 0);
  $('tabs').innerHTML = LEVELS.KAPITEL.map((n, k) => `<button id="kap-${k}" data-k="${k}" aria-pressed="${k === chap}">${n}<small>${k * 10 + 1} bis ${k * 10 + 10}, ${got(k)} von 30 Sternen</small></button>`).join('');
  $('cards').innerHTML = LEVELS.map((l, i) => i).slice(chap * 10, chap * 10 + 10).map(card).join('');
};
const showTab = () => { const t = $('tabs'), b = $('kap-' + chap); t.scrollLeft = b.offsetLeft - t.offsetLeft - (t.clientWidth - b.offsetWidth) / 2; };
const menu = () => {
  const from = screen === 'menu' ? -1 : li; stopTest(); show('menu'); const total = LEVELS.reduce((s, l) => s + (save.done[l.id] ? save.done[l.id].stars : 0), 0);
  $('sum').textContent = `${total} von ${LEVELS.length * 3} Sternen`;
  let nx = LEVELS.findIndex((l, i) => !save.done[l.id] && open(i)); if (nx < 0) nx = save.last;
  $('go').textContent = doneCount() ? `Weiter mit Level ${nx + 1}` : 'Spiel starten'; $('go').onclick = () => { audio(); enter(nx); };
  chap = Math.floor((from >= 0 ? from : nx) / 10); cards(); showTab(); $('pick').scrollTop = 0;
  $('cfg').hidden = $('share').hidden = true; app.removeAttribute('data-sand'); attractOn();
};
const attractOn = () => { const l = LEVELS[5]; world = new P.World(l, l.plan); acc = 0; ts = 1; parts = []; if (calm) for (let i = 0; i < 480; i++) world.step(); resetCam(); };
const hazards = l => [l.ship && 'Schiff', l.wind && 'Wind', l.quake && 'Erdbeben', l.flood && 'Hochwasser'].filter(Boolean).join(', ');
const headline = () => {
  $('lname').textContent = L.sand ? 'Sandbox' : `${li + 1}. ${L.name}`; const V = P.VEHICLES[L.vehicle], h = hazards(L); $('lsub').textContent = `${V.name}, ${V.mass} t` + (h ? ' · ' + h : '');
};
const enter = i => { // -1 = Sandbox
  li = i; L = i < 0 ? LEVELS.sandLevel(save.sand) : LEVELS[i]; app.toggleAttribute('data-sand', i < 0); $('cfg').hidden = $('share').hidden = true; world = null; beams = (save.builds[L.id] || []).slice(); undo = []; redo = []; peaks = {}; firstKey = null; sel = null; plan = false; del = false;
  if (!L.mats.includes(mat)) mat = 'road'; if (!beams.length) mat = 'road'; save.last = Math.max(0, i); store();
  headline();
  matUpdate(); hudUpdate(); show('build'); toast((i ? '' : 'Ziehe von einem orangen Punkt aus Teile über das Raster. ') + L.tip, 9000);
  if (i < 0 && !beams.length) openCfg();
};

/* ---------- Testfahrt ---------- */
const startTest = () => {
  const c = P.totalCost(beams);
  if (c > L.budget) return toast(`${eur(c - L.budget)} über dem Budget. Spare Teile ein.`);
  if (!P.deckOk(L, beams)) return toast('Die Straße muss durchgehend von links nach rechts reichen');
  $('toast').classList.remove('on'); sel = null; audio(); const keep = free ? { ...cam } : null; show('test'); if (keep) cam = keep;
  world = new P.World(L, beams); acc = 0; ts = 1; slowUntil = 0; manual = false; endAt = 0; parts = []; loadShown = 0; said = ''; $('slow').setAttribute('aria-pressed', false); engine(true);
};
const stopTest = () => {
  if (replay) world = replay.orig;
  engine(false); shake = 0; parts = []; if (world && screen === 'test') { peaks = {}; for (const b of world.beams.slice(0, world.bridgeBeams)) peaks[b.key] = b.peak; firstKey = world.firstBreak ? world.firstBreak.key : null; } world = null;
};
const toBuild = () => { stopTest(); matUpdate(); hudUpdate(); show('build'); };
/* Wiederholung: Die Physik ist deterministisch, also wird die Fahrt bis kurz vor dem ersten Bruch neu gerechnet. */
const startReplay = () => {
  const orig = replay ? replay.orig : world, f = orig.firstBreak, w = new P.World(L, beams); while (w.t < f.t - 1.1) { w.step(); w.events.length = 0; }
  $('result').hidden = true; world = w; replay = { orig, f, at: [0, 0], fit: fitCam() }; acc = 0; ts = .3; parts = []; shake = 0; slowUntil = 0; endAt = 0; app.toggleAttribute('data-replay', true);
  $('mtext').textContent = f.ship ? `Vom Schiff getroffen: ${MATS[f.mat].name}` : `Zuerst gebrochen: ${MATS[f.mat].name}, ${f.tension ? 'zu viel Zug' : 'zu viel Druck'}`; toast('Wiederholung in Zeitlupe', 2500); engine(true);
};
const endReplay = () => { if (!replay) return; world = replay.orig; replay = null; app.removeAttribute('data-replay'); $('marker').hidden = true; parts = []; acc = P.H; resetCam(); finish(); };
const spot = () => { // Mitte des markierten Teils, nach dem Bruch zwischen beiden Hälften
  const al = clamp(acc / P.H, 0, 1), bs = world.beams.filter(b => b.key === replay.f.key && !b.dead); if (!bs.length) return replay.at;
  let x = 0, y = 0, n = 0; for (const b of bs) for (const i of b.half ? [b.end > 0 ? b.b : b.a] : [b.a, b.b]) { const [u, v] = at(world.nodes[i], al); x += u; y += v; n++; } return replay.at = [x / n, y / n];
};
const mark = () => { const [x, y] = spot(), late = world.t > replay.f.t; $('marker').hidden = false; $('marker').style.transform = `translate(${sx(x).toFixed(1)}px,${sy(y).toFixed(1)}px)`; $('mtext').hidden = !late;
  const w = $('mtext').offsetWidth / 2 + 10; $('mtext').style.left = clamp(sx(x), w, W - w) - sx(x) + 'px'; };
const replayTick = dt => {
  const rel = world.t - replay.f.t, [x, y] = spot(), f = replay.fit, truck = world.nodes[world.vStart];
  if (!calm) { // Kamerafahrt: heran an das Teil, beim Bruch ganz nah, danach dem Fahrzeug nach und zurück
    const far = rel > 1.1, g = rel > 2.2 ? f : { x: far ? (x + truck.x) / 2 : x, y: far ? (y + truck.y) / 2 : y, s: f.s * (far ? 1.5 : 2.4) }, k = Math.min(1, dt * (far ? 1.6 : 2.6)); cam.x += (g.x - cam.x) * k; cam.y += (g.y - cam.y) * k; cam.s *= (g.s / cam.s) ** k;
  }
  if (rel > 3) endReplay();
  return rel < -.2 ? .38 : rel < .45 ? .1 : .4;
};
const finish = () => {
  const won = world.state === 'won', c = P.totalCost(beams), n = won && !L.sand ? starsFor(L, c) : 0, f = world.firstBreak; engine(false);
  $('rstars').innerHTML = won && !L.sand ? stars(n) : ''; $('rtitle').textContent = won ? (li === LEVELS.length - 1 && doneCount() >= li ? 'Alle Schluchten überbrückt' : 'Geschafft!') : world.why;
  $('rrep').hidden = won || !f; $('rrep').onclick = startReplay;
  if (won && L.sand) $('rtext').textContent = `Die Brücke hält. Sie würde ${eur(c)} kosten.`;
  else if (won) {
    const old = save.done[L.id]; if (!old || c < old.cost) save.done[L.id] = { stars: n, cost: c }; store();
    const goal = n === 1 ? L.two : L.three; $('rtext').textContent = `Kosten ${eur(c)}, ${eur(L.budget - c)} gespart. ` + (n < 3 ? `Für ${n + 1} Sterne noch ${eur(Math.max(1, c - goal))} einsparen.` : 'Volle Punktzahl.');
    [523, 659, 784, 1047].slice(0, n + 1).forEach((h, i) => tone(h, i * .13, .45, .12));
  } else $('rtext').textContent = f ? f.ship ? 'Beim Öffnen muss die gestrichelte Fahrrinne ganz frei werden. Wähle andere Ansatzpunkte für die Zylinder.' : `Zuerst gebrochen: ${MATS[f.mat].name}, ${f.tension ? 'auf Zug überlastet' : 'durch Druck geknickt'}. Beim Bauen ist die Stelle markiert.` : 'Nichts ist gebrochen, aber die Form gibt nach. Baue Dreiecke ein.';
  const next = won && li >= 0 && li < LEVELS.length - 1 && open(li + 1); $('rback').textContent = won ? (n < 3 && !L.sand ? 'Sparsamer bauen' : 'Umbauen') : 'Zur Levelauswahl'; $('rnext').textContent = next ? 'Nächstes Level' : won ? 'Zur Levelauswahl' : 'Weiterbauen';
  $('rback').onclick = won ? toBuild : menu; $('rnext').onclick = next ? () => { stopTest(); enter(li + 1); } : won ? menu : toBuild;
  $('result').hidden = false; $('rnext').focus({ preventScroll: true });
};
const burst = (x, y, m) => { for (let i = 0; i < 16; i++) { const a = Math.random() * 6.3, v = 1 + Math.random() * 5; parts.push({ x, y, vx: Math.cos(a) * v, vy: Math.sin(a) * v + 1.5, a, w: (Math.random() - .5) * 14, s: .06 + Math.random() * .16, life: 1.3, max: 1.3, c: m === 'wood' ? ['#d99a58', '#8f5526', '#f0c58f'][i % 3] : m === 'steel' ? ['#fff1a8', '#ffb347', '#cfdbe4'][i % 3] : ['#4a4252', '#857a8b', '#e8dccf'][i % 3] }); } };
const splash = (x, y, p) => { const n = Math.min(26, 4 + p * 9); for (let i = 0; i < n; i++) parts.push({ x: x + (Math.random() - .5), y, vx: (Math.random() - .5) * 5, vy: 2 + Math.random() * (3 + p * 2), a: 0, w: 0, s: .07 + Math.random() * .15, life: 1.2, max: 1.2, c: '#dff3f4', round: 1 }); };
const events = () => {
  for (const e of world.events) {
    if (e.type === 'break') { burst(e.x, e.y, e.mat); if (screen === 'test') { if (!slowUntil && !replay) slowUntil = clock + 2.2; if (!calm) shake = 5; if (e.mat === 'steel') { tone(190, 0, .5, .2, 'square'); noise(.25, 2600, .7); } else noise(.22, e.mat === 'wood' ? 1300 : 500, 1.2); } }
    if (e.type === 'splash') { splash(e.x, world.water, Math.min(3, e.v * .12 + e.m * .3)); if (screen === 'test' && e.m > .3) noise(.5, 420, Math.min(.8, .2 + e.m * .2), .5); }
    if (e.type === 'won' && screen === 'test') endAt = clock + 1.1; if (e.type === 'lost' && screen === 'test') endAt = clock + 1.6;
    if (replay) endAt = 0;
  }
  world.events.length = 0;
};
const tick = dt => {
  clock += dt; if (!world) return;
  const auto = slowUntil && clock < slowUntil, goal = replay ? replayTick(dt) : screen === 'test' && (manual || auto) ? .16 : 1; ts += (goal - ts) * Math.min(1, dt * (goal < ts ? 14 : 2.5));
  if (screen === 'test') $('slow').setAttribute('aria-pressed', !!(manual || auto));
  if (screen === 'menu' && calm) return;
  const sim = dt * ts; acc += sim; let n = 0; while (acc >= P.H && n++ < 14) { world.step(); acc -= P.H; events(); } if (acc > P.H) acc = P.H;
  if (world.state === 'won' && world.back > world.W + 2) world.motor = Math.max(0, world.motor - sim * .8);
  if (screen === 'menu' && world.state !== 'run' && (attract = (attract || 0) + dt) > 3.5) { attract = 0; const l = world.level; world = new P.World(l, l.plan); acc = 0; }
  for (const p of parts) { p.life -= sim; p.vy -= 9.8 * sim; p.x += p.vx * sim; p.y += p.vy * sim; p.a += p.w * sim; } parts = parts.filter(p => p.life > 0); shake = shake > .2 ? shake * Math.exp(-dt * 5) : 0;
  if (screen !== 'test') return;
  loadShown += ((world.broken ? 1 : world.now) - loadShown) * Math.min(1, dt * 9); $('pct').textContent = Math.round(loadShown * 100) + ' %'; $('needle').style.left = clamp(loadShown, 0, 1) * 100 + '%';
  if (hum) { hum.g.gain.setTargetAtTime(world.state === 'lost' ? 0 : .11, ac.currentTime, .1); hum.o.frequency.setTargetAtTime((34 + 16 * clamp((world.vTarget || 0) / 6, 0, 1)) * (.5 + ts / 2), ac.currentTime, .08); }
  if (!replay) { const m = world.phase === 'open' ? 'Die Brücke öffnet sich' : world.phase === 'pass' ? 'Das Schiff fährt durch' : world.phase === 'close' ? 'Die Brücke schließt sich' : world.quake > .1 ? 'Erdbeben!' : ''; if (m && m !== said && world.state === 'run') { said = m; toast(m, 2200); if (m === 'Erdbeben!') noise(2.5, 60, 1.5, .6); } }
  if (!replay && cam.s * (world.W + 11) > view.w * 1.05) { const half = view.w / 2 / cam.s, b = bounds(L); cam.x += (clamp(world.frontX == null ? cam.x : world.frontX - 2, b.x0 + half, Math.max(b.x0 + half, b.x1 - half)) - cam.x) * Math.min(1, dt * 3); }
  if (endAt && clock > endAt && !(slowUntil && clock < slowUntil)) { endAt = 0; if (world.state === 'lost' && world.firstBreak) startReplay(); else finish(); }
};

/* ---------- Knöpfe und Tasten ---------- */
const step = (a, b) => { if (!a.length || screen !== 'build') return; const e = a.pop(); b.push({ b: beams, c: L.sand }); if (e.c && e.c !== L.sand) setSand(e.c); setBeams(e.b); };
const doUndo = () => step(undo, redo), doRedo = () => step(redo, undo);
$('cards').onclick = e => { const b = e.target.closest('.card'); if (b && !b.disabled) { audio(); enter(+b.dataset.i); } };
$('tabs').onclick = e => { const b = e.target.closest('button'); if (b) { const x = $('tabs').scrollLeft; chap = +b.dataset.k; cards(); $('tabs').scrollLeft = x; $('kap-' + chap).focus({ preventScroll: true }); } };
$('mats').onclick = e => { const b = e.target.closest('.mat'); if (b) { mat = b.dataset.m; del = false; matUpdate(); $('mat-' + mat).focus({ preventScroll: true }); } };
$('undo').onclick = doUndo; $('redo').onclick = doRedo; $('home').onclick = menu; $('test').onclick = startTest; $('stop').onclick = toBuild;
$('del').onclick = () => { del = !del; sel = null; matUpdate(); };
$('clear').onclick = () => { if (change([])) toast('Alles entfernt. Mit „Rückgängig“ kommt es zurück.'); };
$('hint').onclick = () => { plan = !plan; matUpdate(); toast(plan ? 'Gestrichelt: ein geprüfter Bauplan. Baue ihn nach oder finde einen eigenen.' : L.tip, 6000); };
$('slow').onclick = () => { const on = manual || (slowUntil && clock < slowUntil); manual = !on; slowUntil = slowUntil ? .001 : 0; };
const muteUi = () => { $('mute').classList.toggle('muted', save.muted); $('mute').setAttribute('aria-pressed', save.muted); $('mute').setAttribute('aria-label', save.muted ? 'Ton einschalten' : 'Ton ausschalten'); };
$('mute').onclick = () => { save.muted = !save.muted; store(); muteUi(); if (save.muted) engine(false); else { audio(); if (screen === 'test') engine(true); } };
addEventListener('keydown', e => {
  const k = e.key.toLowerCase(), box = !$('cfg').hidden || !$('share').hidden;
  if (box) { if (k === 'escape') $('cfg').hidden = $('share').hidden = true; return; }
  if (screen === 'menu') return;
  if ((e.ctrlKey || e.metaKey) && (k === 'z' || k === 'y')) { e.preventDefault(); (k === 'y' || e.shiftKey ? doRedo : doUndo)(); return; }
  if (e.ctrlKey || e.metaKey || e.altKey) return;
  if (k === ' ' && !(e.target.closest && e.target.closest('button'))) { e.preventDefault(); if (screen === 'build') startTest(); else if (screen === 'test') toBuild(); }
  if (k === 'escape') { if (screen === 'test') toBuild(); else { sel = null; act = null; if (del) { del = false; matUpdate(); } } }
  if (screen !== 'build') return;
  if ('123456'.includes(k) && L.mats[k - 1]) { mat = L.mats[k - 1]; del = false; matUpdate(); }
  if (k === 'delete' || k === 'backspace' || k === 'e') { del = !del; sel = null; matUpdate(); }
});

/* ---------- Sandbox ---------- */
const FLAG = { towers: 'Türme', pillar: 'Pfeiler', ship: 'Zugbrücke mit Schiff', wind: 'Wind', quake: 'Erdbeben', flood: 'Hochwasser' };
const setSand = c => { L = LEVELS.sandLevel(c); sel = null; peaks = {}; firstKey = null; headline(); matUpdate(); resetCam(); if (!$('cfg').hidden) cfgUi(); };
const applySand = (c, next) => {
  undo.push({ b: beams, c: L.sand }); redo = []; const n = next || beams; setSand(c); const ok = P.normalize(n.filter(q => legal(L, q))); setBeams(ok); return n.length - ok.length;
};
const cfgUi = () => {
  const c = L.sand; $('gapv').textContent = c.gap * CELL + ' m'; $('risev').textContent = c.rise * CELL + ' m'; $('gap-').disabled = c.gap <= 4; $('gap+').disabled = c.gap >= 24; $('rise-').disabled = c.rise <= 0; $('rise+').disabled = c.rise >= 3 || c.ship;
  $('car').innerHTML = LEVELS.CARS.map((v, i) => `<option value="${i}" ${i === c.car ? 'selected' : ''}>${P.VEHICLES[v].name}, ${P.VEHICLES[v].mass} t</option>`).join('');
  $('flags').innerHTML = LEVELS.FLAGS.map(f => `<button id="flag-${f}" data-f="${f}" aria-pressed="${c[f]}" ${f === 'pillar' && c.ship ? 'disabled' : ''}>${FLAG[f]}</button>`).join('');
};
const openCfg = () => { cfgUi(); $('share').hidden = true; $('cfg').hidden = false; $('toast').classList.remove('on'); };
const tweak = o => { const lost = applySand(LEVELS.tidy({ ...L.sand, ...o })); if (lost) toast(`${lost} Teile passten nicht mehr. „Rückgängig“ holt sie zurück.`); };
for (const [id, f, d] of [['gap-', 'gap', -1], ['gap+', 'gap', 1], ['rise-', 'rise', -1], ['rise+', 'rise', 1]]) $(id).onclick = () => tweak({ [f]: L.sand[f] + d * (f === 'gap' && L.sand.ship ? 2 : 1) });
$('car').onchange = e => tweak({ car: +e.target.value });
$('flags').onclick = e => { const f = e.target.dataset.f; if (f) { tweak({ [f]: !L.sand[f] }); $('flag-' + f).focus({ preventScroll: true }); } };
$('set').onclick = openCfg; $('cfgok').onclick = () => { $('cfg').hidden = true; }; $('sand').onclick = () => { audio(); enter(-1); };

/* ---------- Teilen ---------- */
const openShare = own => { $('cfg').hidden = true; $('own').hidden = !own; $('sht').textContent = own ? 'Brücke teilen' : 'Code laden'; if (own) $('mycode').value = LEVELS.encode(L, beams); $('incode').value = ''; $('cmsg').textContent = ''; $('share').hidden = false; $('toast').classList.remove('on'); };
$('code').onclick = () => openShare(beams.length > 0); $('mcode').onclick = () => openShare(false); $('shx').onclick = () => { $('share').hidden = true; };
$('copy').onclick = async () => { const t = $('mycode'); try { await navigator.clipboard.writeText(t.value); $('cmsg').textContent = 'Kopiert'; } catch (e) { t.focus(); t.select(); $('cmsg').textContent = 'Der Code ist markiert und kann jetzt kopiert werden.'; } };
$('loadc').onclick = () => {
  const d = LEVELS.decode($('incode').value); if (!d) return void ($('cmsg').textContent = 'Der Code ist unvollständig oder beschädigt.');
  if (d.li >= 0 && !open(d.li)) return void ($('cmsg').textContent = `Der Code gehört zu Level ${d.li + 1}. Das ist bei dir noch gesperrt.`);
  if (screen === 'menu' || li !== d.li) enter(d.li); $('cfg').hidden = true;
  let lost; if (d.li < 0) lost = applySand(d.cfg, d.beams); else { const b = d.beams.filter(q => legal(L, q)); lost = d.beams.length - b.length; change(b); }
  $('share').hidden = true; toast(lost ? `Brücke geladen, ${lost} ungültige Teile weggelassen` : 'Brücke geladen');
};
$('skip').onclick = endReplay;

/* ---------- Start ---------- */
let prev = 0;
const frame = t => { const dt = Math.min(.05, (t - prev) / 1000 || 0); prev = t; tick(dt); draw(); requestAnimationFrame(frame); };
const ro = new ResizeObserver(() => { const ow = W, k = free ? { ...cam } : null; measure(); resetCam(); if (Math.abs(W - ow) > 60) return; if (k) { cam = k; free = true; } }); ro.observe(app); ro.observe($('stage'));
const hot = window.claude && window.claude.hot;
if (hot && hot.snapshot) hot.snapshot(() => ({ save, li, screen }));
const start = d => { d = d || {}; if (d.save) adopt(d.save); muteUi(); if (d.screen && d.screen !== 'menu') enter(clamp(d.li | 0, -1, LEVELS.length - 1)); else menu(); requestAnimationFrame(frame); };
window.BRUECKE = { state: () => ({ replay, L, screen, li, beams, world, ts, cam, view, save }), toPx: (gx, gy) => [sx(gx * CELL), sy(gy * CELL)] };
if (hot && hot.ready) hot.ready(start); else start(hot && hot.data);
}
