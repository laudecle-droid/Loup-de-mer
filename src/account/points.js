// Le barème, côté jeu : les mêmes calculs que ldm_score dans supabase/1-schema.sql (tools/season_test.py compare les deux).
// Sert à additionner les points pendant un tournoi et à les montrer pendant la partie. Les vrais points de ligue, eux, sont toujours
// calculés par le serveur.
export const BAR = { loup_touch: 2, loup_free: 5, loup_place: 10, loup_long: .5, ep_catch: 2, ep_all: 4, ep_nest: 2.5, ep_inc: .25, ep_place: 5, dr_div: 4, dr_flag: 5, dr_best: 5, zo_hit: 2, zo_hit2: 1, zo_hit3: .5, zo_place: 10, zo_last: 5,
  dp_top: 18, dp_end: 5, pa_win: 10, pa_step: 5, pa_min: 6, pa_lose: 4, dn_play: 5, dn_t: 5, dn_place: 6, nb: .1, to_play: 5, to_win: 10, to_mult5: 1.2, to_mult7: 1.5 };
// l'équilibre entre les modes : sans lui, une manche de Zone pèserait bien plus lourd qu'une autre dans un tournoi
export const MULT = { loup: 1, drapeau: 1, epervier: 1, zone: .7, dropper: .4, parcours: 1, deneige: 1 };
let bar = BAR, mult = MULT;
export const setBar = (b, m) => { bar = Object.assign({}, BAR, b || {}); if (b && b.zo_hit && b.zo_hit2 === undefined) bar.zo_hit2 = bar.zo_hit3 = b.zo_hit; mult = Object.assign({}, MULT, m || {}); };   // ceux du serveur, si l'administrateur les a changés
export const modeMult = md => mult[md] ?? 1;
const r1 = v => Math.round(v * 10 + 1e-7) / 10;
// Parcours : le chat part du maximum et perd 1 point par palier, sans descendre sous pa_min ; la souris prise gagne 1 point par palier, pa_lose au plus
// (le maximum si elle rentre) ; le chat battu a 1 point par tranche de deux paliers, pa_lose au plus
export const parcoursNow = (sec, b = bar) => { const k = Math.floor(sec / Math.max(1, b.pa_step)); return { cat: Math.max(b.pa_min, b.pa_win - k), mouse: Math.min(b.pa_lose, k), beat: Math.min(b.pa_lose, Math.floor(k / 2)) }; };
// rows : [[indice, place, victoire, a, b, c], …] (voir rankOf) ; r : la ligne du joueur ; sec : durée ; rend [[action, nombre, points], …]
export function score(md, rows, r, sec, b = bar) {
  const n = rows.length, [, p0, won, v1, v2, v3] = r, place = Math.min(n, Math.max(1, p0)), pl = n > 1 ? (n - place) / (n - 1) : 0, o = [], add = (k, q, p) => o.push([k, q, r1(p)]); let k;
  if (md === 'loup') { k = Math.min(v1, Math.max(3, Math.floor(sec / 8))); if (k > 0) add('loup_touch', k, k * b.loup_touch); if (!v2 && rows.some(e => e[4] === 1)) add('loup_free', 1, b.loup_free); if (pl > 0) add('loup_place', place, pl * b.loup_place);
    // trop longtemps loup : au-delà de sa part (durée / joueurs), chaque tranche de 5 s coûte un peu plus que la précédente (jamais sous zéro)
    const over = v3 - Math.floor(sec * 10 / n), q = Math.min(20, Math.floor(over / 50)), t = o.reduce((a, x) => a + x[2], 0), m = Math.min(t, q * (q + 1) / 2 * b.loup_long); if (q > 0 && m > 0) add('loup_long', Math.floor(over / 10), -m); }
  else if (md === 'epervier') {
    k = Math.min(v1, n - 1); if (k > 0) add('ep_catch', k, k * b.ep_catch);   // pour tous les éperviers, attrapés en route compris
    if (v2 === 1) { if (v3 > 0) add('ep_all', v3, Math.max(1, b.ep_all + 1 - v3)); }
    else { k = Math.min(v3, 10, Math.floor(sec / 3)); let t = 0; for (let i = 0; i < k; i++) t += b.ep_nest + b.ep_inc * i; if (k > 0) add('ep_nest', k, t); if (pl > 0) add('ep_place', place, pl * b.ep_place); }   // oiseaux : tenir plus longtemps que les autres compte aussi
  } else if (md === 'drapeau') { const best = Math.max(...rows.map(e => e[3])); k = Math.min(v1, sec); if (k > 0) add('dr_div', k, k / Math.max(.1, b.dr_div)); if (v2 === 1) add('dr_flag', 1, b.dr_flag); if (v1 > 0 && v1 === best) add('dr_best', 1, b.dr_best); }
  else if (md === 'zone') { k = Math.min(v1, sec, 8 * (n - 1)); if (k > 0) add('zo_hit', k, Math.min(k, 3) * b.zo_hit + Math.min(3, Math.max(0, k - 3)) * b.zo_hit2 + Math.max(0, k - 6) * b.zo_hit3); if (pl > 0) add('zo_place', place, pl * b.zo_place); if (won) add('zo_last', 1, b.zo_last); }
  else if (md === 'dropper') { if (pl > 0) add('dp_top', place, pl * pl * b.dp_top); if (v1 === 1) add('dp_end', 1, b.dp_end); }
  else if (md === 'deneige') { if (sec >= 50) add('dn_play', 1, b.dn_play); k = Math.min(v1, sec * 20); if (k > 0) add('dn_t', k, k * b.dn_t / 1000); if (pl > 0) add('dn_place', place, pl * b.dn_place); }
  else if (md === 'parcours') { const s = v3 >= sec - 15 && v3 <= sec ? v3 : sec, q = parcoursNow(s, b); if (v2 === 1 && won) add('pa_win', 1, b.pa_win); else if (v2 === 1) { if (q.mouse > 0) add('pa_hold', s, q.mouse); } else if (won) add('pa_catch', s, q.cat); else if (q.beat > 0) add('pa_beat', s, q.beat); }
  return o;
}
export const total = l => r1(l.reduce((a, x) => a + x[2], 0));
