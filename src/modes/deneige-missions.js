import { G } from '../core/state.js';
import { OBJ } from '../maps/cour-objets.js';
import { PH, PW, U } from '../core/config.js';
import { burst, snowPuff } from '../engine/fx.js';
import { fuse, isEv } from './deneige-events.js';
import { gint, grand } from '../core/rng.js';
import { slopeY } from '../engine/geometry.js';
import { snowH } from '../maps/cour.js';
/* =========================================================
   DÉNEIGEUSE : ce qui se cache sous la neige et les missions. Tout l'état est dans G, en données simples :
   G.hid  : objets enfouis { o, s, i, m } (objet, surface, colonne, m : 1 mission, 2 cadeau)
   G.fly  : objets qui volent vers leur place { o, x, y, tx, ty, t, up, w } (up : simple trouvaille qui monte et s'efface)
   G.mis  : la mission en cours { k, n, of, st } ; G.misT : temps avant la suivante ; G.todo : celles qui restent cette nuit
   G.w    : la cour elle-même (ampoules allumées, bonhomme de neige, oiseaux…)
   ========================================================= */
export const PLACE = { sapin: [7.35, 1.5], bonhomme: [13.5, .7], oiseaux: [6.28, 2.55], lettre: [3.38, .75], chat: [11.2, 1] };
const ground = [0, 1], region = { voiture: [[0, 1.12, 3.18], [2, 1.55, 2.75]], porte: [[1, 8.45, 10], [5, 8.45, 9.95]] };
export const MIS = {
  sapin: { t: 'Rallume le sapin', un: 'Une ampoule !', end: 'Le sapin brille de nouveau !', go: 'Le vent a soufflé les ampoules du sapin', items: ['ampoule', 'ampoule', 'ampoule', 'ampoule', 'ampoule'] },
  bonhomme: { t: 'Habille le bonhomme de neige', un: 'Ça lui va bien !', end: 'Il a fière allure !', go: 'Le bonhomme de neige a froid', items: ['carotte', 'chapeau', 'echarpe'] },
  oiseaux: { t: 'Retrouve les graines des oiseaux', un: 'Des graines !', end: 'Les oiseaux sont revenus !', go: 'La mangeoire est vide', items: ['graines', 'graines', 'graines'] },
  lettre: { t: 'Retrouve la lettre au Père Noël', t2: 'Porte la lettre à la boîte rouge', un: 'La lettre !', end: 'Elle part pour le pôle Nord !', go: 'Une lettre au Père Noël s’est perdue', items: ['lettre'] },
  voiture: { t: 'Dégage la voiture', end: 'Elle démarre !', go: 'La voiture est ensevelie' },
  porte: { t: 'Dégage l’entrée', end: 'Le voisin peut sortir !', go: 'Le voisin est coincé chez lui' },
  chat: { t: 'Va chercher le chat sur le toit', end: 'Il est mieux sur le banc !', go: 'Un chat miaule sur le toit' },
};
const RARE = [[0, 70, 23, 6, 1], [0, 0, 62, 32, 6]];   // chances (sur 100) de tomber sur chaque rareté : trouvaille, cadeau de mission
export function drawFind(gift) { let k = grand(0, 100), r = 1; while (r < 4 && k >= RARE[gift ? 1 : 0][r]) k -= RARE[gift ? 1 : 0][r++]; const l = Object.keys(OBJ).filter(o => OBJ[o].r === r); return l[gint(l.length)]; }
export const colX = (s, i) => s.x1 + (i + .5) * (s.x2 - s.x1) / s.n, baseY = (s, x) => s.y1 + (s.y2 - s.y1) * (x - s.x1) / (s.x2 - s.x1);
export const spot = h => { const s = G.map.snow[h.s], x = colX(s, h.i); return { x, y: baseY(s, x), h: snowH(s, G.sn[h.s][h.i]) }; };
export function say(t, d = 3.4) { G.note = t; G.noteT = d; }
// remonte la neige d'une colonne au moins jusqu'à h (une congère)
export function heap(k, i, h) { const s = G.map.snow[k]; if (i < 0 || i >= s.n) return; const v = Math.min(s.cap, h); if (snowH(s, G.sn[k][i]) < v) G.sn[k][i] = Math.round((v - G.fall) * 100) / 100; }
export function bury(o, m, only) {
  const S = G.map.snow; let best = null, bd = -1;
  for (let q = 0; q < 14; q++) {   // on garde l'endroit le plus loin des autres objets
    const s = only ? only[gint(only.length)] : grand() < .56 ? ground[gint(2)] : 2 + gint(S.length - 2), n = S[s].n; if (n < 7) continue;
    const i = 3 + gint(n - 6), x = colX(S[s], i), d = Math.min(400, ...G.hid.map(h => { const p = spot(h); return Math.abs(p.x - x) + Math.abs(p.y - baseY(S[s], x)); }), ...G.players.map(p => Math.abs(p.x - x) + Math.abs(p.y - baseY(S[s], x))));
    if (d > bd) { bd = d; best = { o, s, i, m }; }
  }
  if (best) { for (let j = -3; j <= 3; j++) heap(best.s, best.i + j, 19 - Math.abs(j) * 2.5); G.hid.push(best); }
  return best;
}
const inRegion = f => { let ok = 0, all = 0; for (const [k, a, b] of region[G.mis.k]) { const s = G.map.snow[k]; for (let i = 0; i < s.n; i++) { const x = colX(s, i); if (x > a * U && x < b * U) { all++; if (f(s, k, i)) ok++; } } } return ok / all; };
export function initMissions() { Object.assign(G, { hid: [], fly: [], mis: null, misT: 22, todo: [], nuit: 0, findT: 0, w: { tree: 5, snow: [0, 0, 0], birds: 0, car: 0, door: 0, post: 0, cat: 0, catX: 0, done: 0 } }); for (const p of G.players) p.got = []; for (let i = 0; i < 6 + G.players.length * 2; i++) bury(drawFind(false), 0); }
function begin(k) {
  const d = MIS[k], W = G.w; G.mis = { k, n: 0, of: d.items ? d.items.length : 1, st: 0 }; say(d.go, 3.6);
  if (k === 'sapin') W.tree = 0; if (k === 'bonhomme') W.snow = [0, 0, 0]; if (k === 'oiseaux') W.birds = 0; if (k === 'lettre') W.post = 0; if (k === 'chat') { W.cat = 1; W.catX = 11.3 * U; } if (k === 'voiture') W.car = 0; if (k === 'porte') W.door = 0;
  if (d.items) for (const o of d.items) bury(o, 1); else if (region[k]) inRegion((s, n, i) => { heap(n, i, s.cap * (.78 + .2 * Math.sin(i * .8))); return true; });
}
function finish() {
  const k = G.mis.k; say(MIS[k].end, 4); G.w.done++; G.mis = null; G.misT = grand(34, 52); if (G.hid.filter(h => h.m === 2).length < 3) bury('cadeau', 2, ground);
  for (const p of G.players) burst(p.x + PW / 2, p.y - 6, ['#ffe27a', '#fff', '#ff9ae0']);
}
const near = (p, x, y, r) => !p.out && Math.hypot(p.x + PW / 2 - x, p.y + PH / 2 - y) < r;
// la pelle de p vient de passer sur les colonnes a..b de la surface k : ce qui n'est presque plus couvert se découvre
export function dig(p, k, a, b) {
  for (const h of G.hid.slice()) {
    if (h.s !== k || h.i < a || h.i > b) continue; const q = spot(h); if (q.h > 7) continue;
    G.hid.splice(G.hid.indexOf(h), 1); snowPuff(q.x, q.y - 8, 6); const y = q.y - 14;
    if (h.m === 3) { G.fly.push({ o: h.o, x: q.x, y, tx: 9.95 * U, ty: G.map.L(1.35), t: 0, fu: 1 }); continue; }
    if (h.m === 1) { const [tx, ty] = PLACE[G.mis ? G.mis.k : 'sapin']; G.fly.push(h.o === 'lettre' ? { o: h.o, x: q.x, y, tx: q.x, ty: y - 60, t: 0, up: 1 } : { o: h.o, x: q.x, y, tx: tx * U, ty: G.map.L(ty), t: 0, i: G.mis ? G.mis.n : 0 }); if (G.mis) { if (h.o === 'lettre') { G.mis.st = 1; G.mis.by = p.id; say(MIS.lettre.un, 2); } else say(MIS[G.mis.k].un, 1.6); } continue; }
    const o = h.m === 2 || (isEv('aurore') && OBJ[h.o].r === 1) ? drawFind(true) : h.o; p.got.push(o); G.fly.push({ o, x: q.x, y, tx: q.x, ty: y - 74, t: 0, up: 1, r: OBJ[o].r }); if (OBJ[o].r > 2) burst(q.x, y - 20, ['#ffe27a', '#fff', '#8fe0ff']); say(`Trouvé : ${OBJ[o].un} !`, 2.6);
  }
}
const land = f => {   // un objet de mission arrive à sa place
  const M = G.mis, W = G.w; if (!M) return; M.n++; burst(f.tx, f.ty, ['#ffe27a', '#fff', '#ff9ae0']);
  if (M.k === 'sapin') W.tree = Math.min(5, W.tree + 1); if (M.k === 'bonhomme') W.snow[MIS.bonhomme.items.indexOf(f.o)] = 1; if (M.k === 'oiseaux' && M.n >= M.of) W.birds = 1;
  if (M.n >= M.of) finish();
};
export function stepFinds(dt) {
  for (const f of G.fly) f.t += dt / (f.up ? 1.5 : .95);
  if (G.fly.some(f => f.t >= 1)) { const L = G.fly.filter(f => f.t >= 1); G.fly = G.fly.filter(f => f.t < 1); for (const f of L) if (f.fu) fuse(); else if (!f.up && !f.drop) land(f); }
  // des trouvailles se reforment sous la neige, sans fin
  G.findT += dt; if (G.findT > 7) { G.findT = 0; if (G.hid.filter(h => !h.m).length < 6 + G.players.length * 2) bury(drawFind(false), 0); }
}
export function stepMissions(dt) {
  const W = G.w, M = G.mis; stepFinds(dt);
  W.car = Math.max(0, W.car - dt); W.door = Math.max(0, W.door - dt);
  if (W.cat === 2) { const x = PLACE.chat[0] * U; W.catX = Math.max(x, W.catX - 1e3); W.cat = 3; }
  if (!G.mis) {
    if (isEv('coupure') || (G.misT -= dt) > 0) return;
    if (!G.todo.length) { G.todo = Object.keys(MIS); if (G.nuit++) { say('Une nouvelle nuit commence…', 4); Object.assign(W, { snow: [0, 0, 0], birds: 0, post: 0, cat: 0 }); G.misT = 8; return; } }
    begin(G.todo.splice(gint(G.todo.length), 1)[0]); return;
  }
  if ((M.t = (M.t || 0) + dt) > 240 && !G.fly.length && !isEv('coupure')) { G.hid = G.hid.filter(h => h.m !== 1); G.todo.push(M.k); if (M.k === 'sapin') W.tree = 5; if (M.k === 'chat') W.cat = 0; G.mis = null; G.misT = 20; return; }   // personne ne s'en occupe : elle reviendra
  if (region[M.k]) { M.n = Math.floor(Math.min(1, inRegion((s, k, i) => snowH(s, G.sn[k][i]) < 14) / .9) * 100) / 100; if (M.n >= 1) { if (M.k === 'voiture') W.car = 7; else W.door = 9; finish(); } }
  else if (M.k === 'lettre' && M.st) { if (G.players.some(p => near(p, 3.38 * U, G.map.L(.5), 62))) { W.post = 1; finish(); } }
  else if (M.k === 'chat') { const s = G.map.slopes[1], y = slopeY(s, W.catX); if (G.players.some(p => near(p, W.catX, y - 14, 46))) { W.cat = 2; G.fly.push({ o: 'chat', x: W.catX, y, tx: PLACE.chat[0] * U, ty: G.map.L(1), t: 0, up: 1 }); finish(); } }
}
// ce que l'on cherche, pour la ligne du haut et les flèches au bord de l'écran
export function missionText() { const M = G.mis; if (!M) return ''; const d = MIS[M.k]; return region[M.k] ? `${d.t} (${Math.round(M.n * 100)} %)` : M.k === 'lettre' ? (M.st ? d.t2 : d.t) : M.k === 'chat' ? d.t : `${d.t} (${M.n}/${M.of})`; }
export function targets() {
  const M = G.mis, l = G.hid.filter(h => isEv('coupure') ? h.m === 3 : h.m === (M ? 1 : 2)).map(h => { const q = spot(h); return [q.x, q.y - q.h, h.m]; }); if (!M) return l;
  if (M.k === 'lettre' && M.st) l.push([3.38 * U, G.map.L(.8), 1]); if (M.k === 'chat' && G.w.cat === 1) l.push([G.w.catX, slopeY(G.map.slopes[1], G.w.catX) - 20, 1]); if (M.k === 'voiture') l.push([2.15 * U, G.map.L(.8), 1]); if (M.k === 'porte') l.push([9.3 * U, G.map.L(.8), 1]);
  return l;
}
