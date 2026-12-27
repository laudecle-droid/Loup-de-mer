// Loup : un joueur qui reste perché tout en haut toute la partie. Les bots doivent venir le chercher, pas se courir après en bas.
// Usage : node tools/bots/perche.mjs [niveau] [parties]. Affiche, par perchoir : touches par minute sur le perché, touches entre bots, part du temps où le loup le vise.
import { play } from './play.mjs';
const lvl = process.argv[2] || 'avance', N = +(process.argv[3] || 6);
const SPOTS = [['favelas', 2.12, 5], ['favelas', 7, 4], ['favelas', 1.12, 4], ['epave', 6.5, 7], ['epave', 8.2, 7], ['neige', 11, 8], ['neige', 4.6, 7.5]];
let bad = 0; const ou = {};
for (const [map, X, K] of SPOTS) {
  let mine = 0, bots = 0, aim = 0, tot = 0, min = 0, wait = [], since = 0;
  for (let s = 1; s <= N; s++) {
    let me, prev, back = 0; since = 0;
    play({ mode: 'loup', map, lv: [lvl, lvl, lvl, lvl], seed: s * 13, dur: 120, tick(G) {
      if (G.state !== 'play') return;
      if (!me) { me = G.players[0]; me.bot = null; me.ctrl = { kind: 't', sample: () => ({ dir: 0, jump: false }) }; me.x = X * 100 - 13; me.y = G.map.FLOOR - K * 100 - 30; me.vx = me.vy = 0; if (G.wolf === me) G.wolf = G.players[1]; prev = G.wolf; }
      if (Math.abs(me.x + 13 - X * 100) > 30 || Math.abs(G.map.FLOOR - me.y - 28 - K * 100) > 60) { me.x = X * 100 - 13; me.y = G.map.FLOOR - K * 100 - 30; me.vx = me.vy = 0; }
      since += 1 / 120; min += 1 / 7200;
      if (G.wolf !== prev) { if (G.wolf === me) { mine++; wait.push(since); since = 0; back = 1.8; } else bots++; prev = G.wolf; }
      if (G.wolf === me) { back -= 1 / 120; if (back <= 0) { G.wolf = G.players[1 + mine % 3]; G.wolfColor = G.wolf.color; me.immuneT = 1.8; prev = G.wolf; } return; }   // il rend le rôle : un vrai joueur irait toucher quelqu'un
      tot++; if (G.wolf.bot && G.wolf.bot.goal && G.wolf.bot.goal.q === me) { aim++; if (process.env.OU && tot % 30 === 0) { const w = G.wolf, c = `${(w.x / 100 + .13).toFixed(0)},${((G.map.FLOOR - w.y - 28) / 100).toFixed(0)} ${w.bot.why}`; ou[c] = (ou[c] || 0) + 1; } }
    } });
  }
  const r = mine / min, ko = r < 1.2; bad += ko;
  console.log(ko ? 'ÉCHEC' : 'OK   ', map, `${X}@${K}`, `perché ${r.toFixed(1)}/min · entre bots ${(bots / min).toFixed(1)}/min · visé ${(100 * aim / tot).toFixed(0)} % · plus longue attente ${Math.max(0, since, ...wait).toFixed(0)} s`);
  if (process.env.OU) { console.log('   le loup qui le vise est en :', Object.entries(ou).sort((a, b) => b[1] - a[1]).slice(0, 12).map(e => e.join('×')).join(' | ')); for (const k in ou) delete ou[k]; }
}
process.exit(bad ? 1 : 0);
