// Épervier : que deviennent les oiseaux ? À chaque manche : arrivés au nid, touchés, ou « trop tard » (pris par le temps).
// usage : node tools/bots/epervier.mjs N [niveaux] [joueurs] [temps par manche]
import { play } from './play.mjs';
const N = +process.argv[2] || 20, LV = (process.argv[3] || 'debutant,intermediaire,avance,impossible').split(','), PL = (process.argv[4] || '4,6').split(',').map(Number), EP = +process.argv[5] || 30;
export function run(lv, n, map, N, o = 0, ep = 30) {
  const r = { safe: 0, tag: 0, late: 0, rounds: 0, t: 0, wait: 0, all: 0 };
  for (let i = 0; i < N; i++) {
    let was = null; const g = play({ mode: 'epervier', map, lv: Array.isArray(lv) ? lv : Array(n).fill(lv), seed: o + i, cap: 420, ep, tick: g => {
      if (was && g.state !== 'countdown') g.players.forEach((p, k) => { if (!was.s[k].hawk && p.hawk) { if (g.ep.time <= 0) r.late++; else r.tag++; } if (!was.s[k].safe && p.safe) { r.safe++; r.t += ep - g.ep.time; } });
      was = { s: g.players.map(p => ({ hawk: p.hawk, safe: p.safe })) }; } });
    r.rounds += g.ep.round;
  }
  return r;
}
if (process.argv[1].endsWith('epervier.mjs')) for (const lv of LV) for (const n of PL) for (const map of ['epervier', 'nuages']) {
  const r = run(lv, n, map, N, 0, EP), t = r.safe + r.tag + r.late, p = v => (100 * v / t).toFixed(0).padStart(3) + ' %';
  console.log(lv.padEnd(14), n + ' joueurs', map.padEnd(9), 'arrivés', p(r.safe), '(en', (r.t / Math.max(1, r.safe)).toFixed(1), 's) · touchés', p(r.tag), '· trop tard', p(r.late), '· manches', (r.rounds / N).toFixed(1));
}
