// Combien rapporte chaque mode ? Points moyens par joueur et par partie, avec des adversaires du même niveau (force × 1 : sans les bonus de nombre).
// usage : node tools/bots/points.mjs N [niveau]
import { play, score } from './play.mjs';
const N = +process.argv[2] || 20, LV = process.argv[3] || 'avance', M = { zone: .7, dropper: .4 }, r1 = v => v.toFixed(1).replace('.', ',');
const T = [['loup', 'favelas', 4, 120], ['loup', 'epave', 4, 120], ['epervier', 'epervier', 4, 0], ['epervier', 'nuages', 4, 0], ['epervier', 'epervier', 6, 0], ['drapeau', 'neige', 4, 120], ['zone', 'zone', 4, 120], ['dropper', 'dropper', 4, 0], ['parcours', 'parcours', 2, 0]];
for (const [mode, map, n, dur] of T) {
  let P = [], t = 0; for (let i = 0; i < N; i++) { const g = play({ mode, map, lv: Array(n).fill(LV), seed: 40 + i, dur: dur || 120, cap: 420 }), r = g.mode.results(), at = []; r.rows.forEach((o, k) => { at[k] = r.winners.includes(o.p) ? 1 : k && o.k !== undefined && o.k === r.rows[k - 1].k ? at[k - 1] : k + 1; });
    const rk = r.rows.map((o, k) => [g.players.indexOf(o.p), at[k], r.winners.includes(o.p) ? 1 : 0, ...g.mode.stats(o.p)]), sec = Math.floor(g.elapsed); t += sec; for (const q of rk) P.push(score(mode, rk, q, sec).reduce((a, x) => a + x[2], 0) * (M[mode] || 1)); }
  P.sort((a, b) => a - b); const m = P.reduce((a, b) => a + b, 0) / P.length, s = t / N; console.log(`${mode.padEnd(9)} ${map.padEnd(9)} ${n} joueurs · ${Math.round(s)} s · moyenne ${r1(m)} · médiane ${r1(P[P.length >> 1])} · un sur dix au-dessus de ${r1(P[Math.floor(P.length * .9)])} · à zéro ${Math.round(100 * P.filter(x => x <= 0).length / P.length)} % · ${r1(m / s * 60)} par minute`);
}
