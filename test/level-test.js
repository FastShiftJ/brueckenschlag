// Fährt jedes Level mit dem hinterlegten Bauplan durch und prüft Budget und Sterne.  node test/level-test.js
const P = require('../physik.js'), LEVELS = require('../level.js'); let bad = 0;
LEVELS.forEach((L, i) => {
  const c = P.totalCost(L.plan), r = P.simulate(L, L.plan), roads = L.plan.filter(b => b[4] === 'road');
  const legal = L.plan.every(b => L.mats.includes(b[4]) && P.beamLen(b) <= P.MATS[b[4]].max && P.buildable(L, b[0], b[1]) && P.buildable(L, b[2], b[3]) && !P.blocked(L, b))
    && JSON.stringify(P.normalize(L.plan)) === JSON.stringify(L.plan) && P.deckOk(L, L.plan);
  const bare = P.simulate(L, roads), okBare = !bare.ok, order = L.three < L.two && L.two < L.budget;
  const ok = r.ok && !r.broken && c <= L.three && legal && okBare && order; if (!ok) bad++;
  console.log(`${ok ? 'ok    ' : 'FEHLER'} ${i + 1} ${L.name}: ${r.state}, Brüche ${r.broken}, höchste Last ${(r.peak * 100).toFixed(0)} %, Kosten ${c} (3★ ${L.three}, 2★ ${L.two}, Budget ${L.budget}), erlaubt ${legal}, nur Straße scheitert ${okBare}`);
});
console.log(bad ? bad + ' Level fehlerhaft' : 'Alle ' + LEVELS.length + ' Level sind mit 3 Sternen schaffbar'); process.exit(bad ? 1 : 0);
