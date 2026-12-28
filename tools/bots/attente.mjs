// Épervier : un vrai joueur garde un passage (il ne bouge pas). Combien de temps les oiseaux tournent-ils sur place au lieu de tenter leur chance ?
// Usage : node tools/bots/attente.mjs [niveau] [parties] [carte]. Affiche les secondes d'attente (plus de 5 s au même endroit) par minute et par oiseau.
import { play } from './play.mjs';
const lvl = process.argv[2] || 'avance', N = +(process.argv[3] || 3), only = process.argv[4], MAX = 9;
const SPOTS = {
  nuages: [null, [10.7, 3], [10.6, 1], [9.9, 1], [10.7, 0], [8, 4], [8, 5], [6, 3], [1.3, 3], [1.3, 0], [2, 6], [5, 5]],
  epervier: [null, [7, 3], [6.2, 3], [7.8, 3], [7, 4], [7, 1], [7, 2], [3.2, 3], [10.8, 3], [5, 4], [9, 4], [5, 2], [9, 2]],
};
let bad = 0;
for (const map in SPOTS) if (!only || only === map) for (const sp of SPOTS[map]) {
  let wait = 0, bird = 0, runs = 0, caught = 0; const where = {};
  for (let s = 1; s <= N; s++) {
    const seen = new Map(); let me, prev = 0;
    const g = play({ mode: 'epervier', map, lv: [lvl, lvl, lvl, lvl], seed: s * 31, dur: 120, cap: 120, tick(G) {
      if (!me) { me = G.players[0]; me.bot = null; me.ctrl = { kind: 't', sample: () => ({ dir: 0, jump: false }) }; }
      if (G.state !== 'play') return;
      if (!me.hawk) { const o = G.players.find(p => p.origin && p !== me); if (o) { o.hawk = o.origin = false; me.hawk = me.origin = true; } }
      if (sp) { me.x = sp[0] * 100 - 13; me.y = G.map.L(sp[1]) - 28; me.vx = me.vy = 0; }
      for (const p of G.players) {
        if (!p.bot || p.hawk) continue;
        if (p.safe || !p.leftPocket || p.frozenT > 0 || p.travel) { seen.delete(p); continue; }
        bird += 1 / 7200; const X = (p.x + 13) / 100, K = (G.map.FLOOR - p.y - 28) / 100, q = seen.get(p);
        if (!q || Math.abs(X - q.X) > 1.1 || Math.abs(K - q.K) > 1.4 || G.elapsed < q.t) { seen.set(p, { X, K, t: G.elapsed }); continue; }
        if (G.elapsed - q.t > 5) { wait += 1 / 120; const k = `${q.X.toFixed(0)}@${q.K.toFixed(0)}`; where[k] = (where[k] || 0) + 1 / 120; }
      }
    } });
    runs += g.ep ? g.ep.round : 0; caught += g.players.filter(p => p.bot && p.hawk).length;
  }
  const r = wait / Math.max(bird, .01), ko = r > MAX; bad += ko;
  console.log(ko ? 'ÉCHEC' : 'OK   ', map, sp ? sp.join('@') : 'au départ', `attente ${r.toFixed(1)} s/min`, `· manches ${(runs / N).toFixed(1)} · pris ${caught}/${3 * N}`, Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 3).map(([k, v]) => `${k} ${v.toFixed(0)}s`).join(' '));
}
process.exit(bad ? 1 : 0);
