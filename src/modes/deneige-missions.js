import { G } from '../core/state.js';
import { PH, PW, U } from '../core/config.js';
import { burst, snowPuff } from '../engine/fx.js';
import { gint, grand } from '../core/rng.js';
import { nextEvent, startEvent } from './deneige-events.js';
import { slopeY } from '../engine/geometry.js';
import { snowH } from '../maps/cour.js';
/* =========================================================
   DÉNEIGEUSE : les missions. Une seule à la fois, un seul but à la fois, et entre deux une vraie pause où l'on ne fait que pelleter.
   Tout l'état est dans G, en données simples :
   G.mis  : la mission en cours { k, n (étapes faites), of, st, t } ; G.misT : pause avant la suivante ; G.todo : celles qui restent cette nuit
   G.hid  : l'objet enfoui à trouver maintenant { o, s, i } (objet, surface, colonne), jamais plus d'un
   G.fly  : l'objet trouvé, qui vole vers sa place { o, x, y, tx, ty, t, i } ; G.win : la mission qui vient d'être réussie { k, t }
   G.w    : la cour elle-même (ampoules allumées, bonhomme de neige, oiseaux…)
   ========================================================= */
export const BONUS = 40;   // kilos offerts à chacun pour une mission réussie
const PAUSE = [38, 55], FIRST = 35;
export const KITE = [5.02, 4.05];   // le cerf-volant, coincé dans la fourche du grand arbre
const PLACE = { sapin: [7.35, 1.5], bonhomme: [13.5, .7], oiseaux: [6.28, 2.55], coupure: [9.95, 1.35] };
const region = { voiture: [[0, 1.12, 3.18], [2, 1.55, 2.75]], porte: [[1, 8.45, 10], [5, 8.45, 9.95]] };
// t : le titre ; how : quoi faire, étape par étape ; ic : l'image ; end : une fois réussie ; items : ce qui se cherche, l'un après l'autre
export const MIS = {
  sapin: { t: 'Rallume le sapin', ic: 'ampoule', items: ['ampoule', 'ampoule', 'ampoule'], how: ['Trouve 3 ampoules sous la neige'], end: 'Le sapin brille de nouveau !' },
  bonhomme: { t: 'Habille le bonhomme de neige', ic: 'chapeau', items: ['carotte', 'chapeau', 'echarpe'], how: ['Trouve sa carotte sous la neige', 'Trouve son chapeau', 'Trouve son écharpe'], end: 'Il a fière allure !' },
  oiseaux: { t: 'Nourris les oiseaux', ic: 'graines', items: ['graines'], how: ['Trouve le sac de graines sous la neige'], end: 'Les oiseaux sont revenus !' },
  lettre: { t: 'Poste la lettre au Père Noël', ic: 'lettre', items: ['lettre'], how: ['Trouve la lettre sous la neige', 'Porte-la à la boîte rouge, près de la voiture'], end: 'Elle part pour le pôle Nord !' },
  voiture: { t: 'Dégage la voiture', ic: 'voiture', how: ['Pellette autour d’elle et sur son toit'], end: 'Elle démarre !' },
  porte: { t: 'Libère le voisin', ic: 'porte', how: ['Pellette devant sa porte et sur l’auvent'], end: 'Le voisin peut sortir !' },
  chat: { t: 'Sauve le chat', ic: 'chat', how: ['Grimpe le chercher sur le toit de la maison'], end: 'Il est mieux sur le banc !' },
  traces: { t: 'Suis les traces de l’oiseau', ic: 'cadeau', items: ['cadeau'], how: ['Elles mènent à un cadeau, sous la neige'], end: 'Un cadeau de Noël !' },
  cerf: { t: 'Décroche le cerf-volant', ic: 'cerfIc', how: ['Monte sur la cabane et saute dans l’arbre'], end: 'Le voilà libre !' },
};
// grands moments qui sont aussi des missions : ils viennent avec les événements, pas avec les autres
Object.assign(MIS, {
  coupure: { big: 1, t: 'Coupure de courant !', ic: 'fusible', items: ['fusible', 'fusible', 'fusible'], how: ['Trouve 3 fusibles, à la lanterne'], end: 'La lumière est revenue !' },
  noel: { big: 1, t: 'Les cadeaux du Père Noël', ic: 'cadeau', items: ['cadeau', 'cadeau', 'cadeau'], how: ['Il en a perdu 3 dans la neige : trouve-les'], end: 'Noël est sauvé !' },
});
const USUAL = Object.keys(MIS).filter(k => !MIS[k].big);
export const colX = (s, i) => s.x1 + (i + .5) * (s.x2 - s.x1) / s.n, baseY = (s, x) => s.y1 + (s.y2 - s.y1) * (x - s.x1) / (s.x2 - s.x1);
export const spot = h => { const s = G.map.snow[h.s], x = colX(s, h.i); return { x, y: baseY(s, x), h: snowH(s, G.sn[h.s][h.i]) }; };
export function say(t, d = 3.4) { G.note = t; G.noteT = d; }
// remonte la neige d'une colonne au moins jusqu'à h (une congère)
export function heap(k, i, h) { const s = G.map.snow[k]; if (i < 0 || i >= s.n) return; const v = Math.min(s.cap, h); if (snowH(s, G.sn[k][i]) < v) G.sn[k][i] = Math.round((v - G.fall) * 100) / 100; }
// enfouit l'objet suivant, assez loin des joueurs et du précédent pour qu'il y ait un petit trajet
function bury(o, only) {
  const S = G.map.snow; let best = null, bd = -1;
  for (let q = 0; q < 10; q++) {
    const s = only !== undefined ? only : grand() < .65 ? gint(2) : [2, 3, 4, 5, 7][gint(5)], n = S[s].n, i = 3 + gint(n - 6), x = colX(S[s], i), y = baseY(S[s], x), d = Math.min(650, ...G.players.map(p => Math.abs(p.x - x) + Math.abs(p.y - y)));
    if (d > bd) { bd = d; best = { o, s, i }; }
  }
  for (let j = -3; j <= 3; j++) heap(best.s, best.i + j, 20 - Math.abs(j) * 2.5); G.hid = [best];
}
const inRegion = f => { let ok = 0, all = 0; for (const [k, a, b] of region[G.mis.k]) { const s = G.map.snow[k]; for (let i = 0; i < s.n; i++) { const x = colX(s, i); if (x > a * U && x < b * U) { all++; if (f(s, k, i)) ok++; } } } return ok / all; };
export function initMissions() { Object.assign(G, { hid: [], fly: [], mis: null, misT: FIRST, todo: USUAL.slice(), turn: 0, bags: [[], []], evLast: ['', ''], ev: null, tracks: null, misLast: '', win: null, w: { tree: 3, snow: [0, 0, 0], birds: 0, car: 0, door: 0, post: 0, cat: 0, catX: 0, done: 0 } }); }
function begin(k) {
  const d = MIS[k], W = G.w; G.mis = { k, n: 0, of: d.items ? d.items.length : 1, st: 0, t: 0 }; G.win = null;
  if (k === 'sapin') W.tree = 0; if (k === 'bonhomme') W.snow = [0, 0, 0]; if (k === 'oiseaux') W.birds = 0; if (k === 'lettre') W.post = 0; if (k === 'chat') { W.cat = 1; W.catX = 11.3 * U; } if (k === 'voiture') W.car = 0; if (k === 'porte') W.door = 0;
  if (k === 'traces') { bury('cadeau', 1); const h = G.hid[0], s = G.map.snow[1], x = colX(s, h.i), q = x - s.x1 > s.x2 - x ? -1 : 1; G.tracks = { s: 1, a: Math.max(s.x1 + 14, Math.min(s.x2 - 14, x + q * grand(300, 420))), b: x, t: 0 }; }
  else if (d.items) bury(d.items[0]); else if (region[k]) inRegion((s, n, i) => { heap(n, i, s.cap * (.78 + .2 * Math.sin(i * .8))); return true; });
}
function finish() {
  G.win = { k: G.mis.k, t: 0 }; G.misLast = G.mis.k; G.w.done++; G.mis = null; G.hid = []; G.misT = grand(...PAUSE); G.tracks = null;
  for (const p of G.players) { p.kg += BONUS; burst(p.x + PW / 2, p.y - 6, ['#ffe27a', '#fff', '#ff9ae0']); }
}
const near = (p, x, y, r) => !p.out && Math.hypot(p.x + PW / 2 - x, p.y + PH / 2 - y) < r;
// la pelle vient de passer sur les colonnes a..b de la surface k : l'objet presque découvert s'envole vers sa place
export function dig(p, k, a, b) {
  const h = G.hid[0], M = G.mis; if (!h || !M || h.s !== k || h.i < a || h.i > b) return; const q = spot(h); if (q.h > 8) return;
  G.hid = []; snowPuff(q.x, q.y - 8, 8); if (M.k === 'lettre') { M.st = 1; M.by = p.id; return; }   // la lettre, elle, se porte
  const [tx, ty] = PLACE[M.k] || [q.x / U, 0]; G.fly.push({ o: h.o, x: q.x, y: q.y - 14, tx: tx * U, ty: PLACE[M.k] ? G.map.L(ty) : q.y - 90, t: 0, i: M.n });
}
function land(f) {   // l'objet arrive à sa place : on passe au suivant, ou c'est gagné
  const M = G.mis, W = G.w; if (!M || f.free) return; M.n++; burst(f.tx, f.ty, ['#ffe27a', '#fff', '#ff9ae0']);
  if (M.k === 'sapin') W.tree = M.n; if (M.k === 'bonhomme') W.snow[M.n - 1] = 1; if (M.k === 'oiseaux') W.birds = 1;
  if (M.n >= M.of) finish(); else bury(MIS[M.k].items[M.n]);
}
export function stepMissions(dt) {
  const W = G.w; for (const f of G.fly) f.t += dt / 1.1;
  if (G.fly.some(f => f.t >= 1)) { const L = G.fly.filter(f => f.t >= 1); G.fly = G.fly.filter(f => f.t < 1); for (const f of L) land(f); }
  if (G.win && (G.win.t += dt) > 4.2) G.win = null;
  W.car = Math.max(0, W.car - dt); W.door = Math.max(0, W.door - dt); if (W.cat === 2 && !G.fly.length) W.cat = 3;
  const M = G.mis;
  if (!M) {
    if (G.ev || (G.misT -= dt) > 0) return; if (G.sled) { G.sled = 0; begin('noel'); return; }   // le traîneau est passé : on cherche ses cadeaux
    // une mission, une pause, une surprise, une pause, une mission, une pause, un grand moment… et on recommence
    if (G.turn++ % 2) { const k = nextEvent(G.turn % 4 ? 0 : 1); G.misT = grand(...PAUSE); if (MIS[k] && k !== 'noel') begin(k); else { startEvent(k); if (k === 'noel') { G.misT = 0; G.sled = 1; } } return; }
    if (!G.todo.length) { G.todo = USUAL.slice(); Object.assign(W, { snow: [0, 0, 0], birds: 0, post: 0, cat: 0 }); }   // tout est fait : la cour se remet à zéro, sans rien dire
    const l = G.todo.filter(k => k !== G.misLast), k = l[gint(l.length)]; G.todo = G.todo.filter(q => q !== k); begin(k); return;
  }
  M.t += dt; if (G.tracks) G.tracks.t += dt;
  if (M.t > 240 && !G.fly.length && !M.st) { G.hid = []; if (!MIS[M.k].big) G.todo.push(M.k); G.misLast = M.k; if (M.k === 'sapin') W.tree = 3; if (M.k === 'bonhomme') W.snow = [1, 1, 1]; if (M.k === 'chat') W.cat = 0; G.mis = null; G.tracks = null; G.misT = 20; return; }   // personne ne s'en occupe : elle reviendra
  if (region[M.k]) { M.n = Math.floor(Math.min(1, inRegion((s, k, i) => snowH(s, G.sn[k][i]) < 20) / .9) * 100) / 100; if (M.n >= 1) { if (M.k === 'voiture') W.car = 7; else W.door = 9; finish(); } }
  else if (M.k === 'lettre' && M.st) { if (G.players.some(p => near(p, 3.38 * U, G.map.L(.5), 62))) { W.post = 1; finish(); } }
  else if (M.k === 'chat') { const y = slopeY(G.map.slopes[1], W.catX); if (G.players.some(p => near(p, W.catX, y - 14, 46))) { W.cat = 2; G.fly.push({ o: 'chat', x: W.catX, y, tx: 11.2 * U, ty: G.map.L(1), t: 0, free: 1 }); finish(); } }
  else if (M.k === 'cerf') { const x = KITE[0] * U, y = G.map.L(KITE[1]); if (G.players.some(p => near(p, x, y, 48))) { G.fly.push({ o: 'cerf', x, y, tx: x + 420, ty: y - 420, t: 0, free: 1 }); finish(); } }
}
// où aller maintenant : un seul endroit, avec l'image de ce qui s'y trouve
export function target() {
  const M = G.mis, m = G.map; if (!M || G.fly.some(f => !f.free)) return null; if (M.k === 'traces') return G.tracks && { x: (G.tracks.a + G.tracks.b) / 2, y: m.FLOOR - 40, ic: 'cadeau', edge: 1 };   // les traces suffisent ; une flèche seulement si on ne les voit pas
  const h = G.hid[0]; if (h) { const q = spot(h); return { x: q.x, y: q.y - q.h, ic: h.o, i: M.n }; }
  if (M.k === 'lettre') return { x: 3.38 * U, y: m.L(1) - 4, ic: 'boite' }; if (M.k === 'chat') return { x: G.w.catX - 6, y: slopeY(m.slopes[1], G.w.catX) - 48, ic: 'chat' }; if (M.k === 'cerf') return { x: KITE[0] * U, y: m.L(KITE[1]) - 18, ic: 'cerfIc' };
  if (M.k === 'voiture') return { x: 2.15 * U, y: m.L(1.3), ic: 'voiture' }; if (M.k === 'porte') return { x: 9.2 * U, y: m.L(2.35), ic: 'porte' }; return null;
}
export const howTo = () => { const M = G.mis, l = MIS[M.k].how; return l[Math.min(l.length - 1, M.k === 'lettre' ? M.st : Math.floor(M.n))]; };
