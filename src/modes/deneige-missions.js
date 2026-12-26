import { G } from '../core/state.js';
import { OBJ, VALUE } from '../maps/cour-objets.js';
import { PH, PW, U } from '../core/config.js';
import { STEPS } from '../maps/cour-poids.js';
import { arrived, carrying, emptyBags, full, stepCarry } from './deneige-porter.js';
import { burst, snowPuff } from '../engine/fx.js';
import { gint, grand } from '../core/rng.js';
import { nextEvent, startEvent } from './deneige-events.js';
import { shown, snowCap, snowH } from '../maps/cour.js';
import { slopeY } from '../engine/geometry.js';
import { snowBook } from '../core/storage.js';
/* =========================================================
   DÉNEIGEUSE : les missions. Une seule à la fois, et entre deux une vraie pause où l'on ne fait que pelleter. On cherche par soi-même : pas de flèche.
   Tout l'état est dans G, en données simples :
   G.mis  : la mission en cours { k, n (étapes faites), of, st, t } ; G.misT : pause avant la suivante ; G.todo : celles qui restent cette nuit
   G.hid  : ce qui est enfoui { o, s, i, m } (objet, surface, colonne ; m : 1 pour la mission, 0 pour un objet perdu, qui vaut des points)
   G.fly  : l'objet trouvé, qui vole vers sa place { o, x, y, tx, ty, t, i } ; G.win : la mission qui vient d'être réussie { k, t }
   G.w    : la cour elle-même (ampoules allumées, bonhomme de neige, oiseaux…)
   ========================================================= */
export const BONUS = 40, MIS_PTS = 3;   // kilos et points de ligue offerts à chacun pour une mission réussie
export const NIGHT = 100;   // kilos offerts à chacun quand les neuf missions sont faites
export const GOT = [2.6, 4.5];   // secondes d'affichage d'une trouvaille : pour une mission, objet perdu (rare)
const QUIT = 120;   // secondes sans avancer avant qu'une mission s'efface (choix de Clément)
export const KITE_T = 12;   // secondes de promenade du cerf-volant avant de se prendre dans l'arbre
// où il en est : il entre par le ciel, passe et repasse au-dessus du joueur, puis file vers l'arbre
export function kiteAt(t) {
  const L = G.map.L, k = Math.min(1, G.kite.t / KITE_T), x = G.kite.x, P = [[x + 760, L(4.6)], [x + 260, L(3.7)], [x - 60, L(2.5)], [x - 250, L(3.5)], [x + 40, L(3)], [x + 180, L(3.9)], [(x + 60 + KITE[0] * U) / 2, L(4.5)], [KITE[0] * U, L(KITE[1])]], n = P.length - 1, q = k * n, i = Math.min(n - 1, Math.floor(q)), u = q - i, a = P[Math.max(0, i - 1)], b = P[i], c = P[i + 1], d = P[Math.min(n, i + 2)], f = j => .5 * (2 * b[j] + (c[j] - a[j]) * u + (2 * a[j] - 5 * b[j] + 4 * c[j] - d[j]) * u * u + (3 * b[j] - a[j] - 3 * c[j] + d[j]) * u * u * u);
  return [f(0) + Math.sin(t * 2.3) * 9, f(1) + Math.sin(t * 3.1) * 12, c[0] - b[0]];
}
const PAUSE = [38, 55], FIRST = [14, 34];
export const KITE = [5.02, 4.05];   // le cerf-volant, coincé dans la fourche du grand arbre
const region = { voiture: [[0, 1.12, 3.18], [2, 1.55, 2.75]], porte: [[1, 8.45, 10], [5, 8.45, 9.95]] };
// t : le titre ; how : quoi faire, étape par étape ; ic : l'image ; end : une fois réussie ; items : ce qui se cherche, l'un après l'autre
export const MIS = {
  sapin: { t: 'Rallume le sapin', ic: 'ampoule', items: Array(5).fill('ampoule'), how: ['Trouve 5 ampoules sous la neige', 'Accroche-les au sapin'], end: 'Le sapin brille de nouveau !' },
  bonhomme: { t: 'Habille le bonhomme de neige', ic: 'chapeau', items: ['carotte', 'chapeau', 'echarpe', 'bouton', 'bouton'], how: ['Ses 5 affaires sont sous la neige', 'Rapporte-lui ses affaires'], end: 'Il a fière allure !' },
  oiseaux: { t: 'Nourris les oiseaux', ic: 'graines', items: Array(4).fill('graines'), how: ['Trouve 4 sacs de graines sous la neige', 'Monte-les à la mangeoire, près de la cabane'], end: 'Les oiseaux sont revenus !' },
  lettre: { t: 'Poste les lettres au Père Noël', ic: 'lettre', items: Array(3).fill('lettre'), how: ['Trouve 3 lettres sous la neige', 'Porte-les à la boîte rouge'], end: 'Elles partent pour le pôle Nord !' },
  voiture: { t: 'Dégage la voiture', ic: 'voiture', how: ['Pellette autour d’elle et sur son toit'], end: 'Elle démarre !' },
  porte: { t: 'Libère le voisin', ic: 'porte', how: ['Pellette devant sa porte et sur l’auvent'], end: 'Le voisin peut sortir !' },
  chat: { t: 'Sauve le chat', ic: 'chat', how: ['Il miaule, là-haut', 'Porte-le jusqu’au banc, sous la fenêtre'], end: 'Il est mieux au chaud !' },
  traces: { t: 'Suis les traces de l’oiseau', ic: 'cadeau', items: ['cadeau'], how: ['Un oiseau t’attend : rejoins-le, il te montre un cadeau', 'Pose-le au pied du sapin'], end: 'Un cadeau de Noël !' },
  cerf: { t: 'Décroche le cerf-volant', ic: 'cerfIc', how: ['Il est coincé dans un arbre'], end: 'Le voilà libre !' },
};
// grands moments qui sont aussi des missions : ils viennent avec les événements, pas avec les autres
Object.assign(MIS, {
  coupure: { big: 1, t: 'Coupure de courant !', ic: 'fusible', items: Array(5).fill('fusible'), how: ['Trouve 5 fusibles, à la lanterne, un par un', 'Rapporte-le au générateur, contre la maison'], end: 'La lumière est revenue !' },
  noel: { big: 1, t: 'Les cadeaux du Père Noël', ic: 'cadeau', items: Array(5).fill('cadeau'), how: ['Il en a perdu 5 dans la neige', 'Pose-les au pied du sapin'], end: 'Noël est sauvé !' },
});
const USUAL = Object.keys(MIS).filter(k => !MIS[k].big);
export const colX = (s, i) => s.x1 + (i + .5) * (s.x2 - s.x1) / s.n, baseY = (s, x) => s.y1 + (s.y2 - s.y1) * (x - s.x1) / (s.x2 - s.x1);
export const spot = h => { const s = G.map.snow[h.s], x = colX(s, h.i); const v = snowH(s, G.sn[h.s][h.i]); return { x, y: baseY(s, x), h: v, top: shown(s, h.i, v) }; };
export function say(t, d = 3.4) { G.note = t; G.noteT = d; }
// remonte la neige d'une colonne au moins jusqu'à h (une congère)
export function heap(k, i, h) { const s = G.map.snow[k]; if (i < 0 || i >= s.n) return; const v = Math.min(snowCap(s), h); if (snowH(s, G.sn[k][i]) < v) G.sn[k][i] = Math.round((v - G.fall) * 100) / 100; }
// enfouit un objet, le plus loin possible des joueurs et de ce qui est déjà caché
export function bury(o, mis, only) {
  const S = G.map.snow; let best = null, bd = -1;
  for (let q = 0; q < 14; q++) {
    const s = only !== undefined ? only : grand() < .6 ? (grand() < .3 ? 0 : 1) : [2, 3, 4, 5, 7][gint(5)], n = S[s].n, i = 3 + gint(n - 6), x = colX(S[s], i), y = baseY(S[s], x);
    const d = Math.min(420, ...G.players.map(p => Math.abs(p.x - x) + Math.abs(p.y - y)), ...G.hid.map(h => { const p = spot(h); return 1.4 * (Math.abs(p.x - x) + Math.abs(p.y - y)); }));
    if (d > bd) { bd = d; best = { o, s, i, m: mis }; }
  }
  for (let j = -3; j <= 3; j++) heap(best.s, best.i + j, 20 - Math.abs(j) * 2.5); G.hid.push(best); return best;
}
// du 6 au 10 janvier, une fève est cachée quelque part, une seule fois (le serveur vérifie la date de son côté)
export const feveDay = () => { const d = new Date(); return d.getFullYear() === 2027 && d.getMonth() === 0 && d.getDate() >= 6 && d.getDate() <= 10; };
const clearHid = () => { G.hid = G.hid.filter(h => !h.m); };
// un objet perdu : rarement plus d'un caché à la fois (un pour trois joueurs), et le suivant se fait attendre
const LOST = [55, 85], room = () => Math.ceil(G.players.length / 3);
export function lostOne(r) { const l = Object.keys(OBJ).filter(o => OBJ[o].r === r && o !== G.lostLast); G.lostLast = l[gint(l.length)]; return bury(G.lostLast, 0); }
// les presque introuvables : 2,5 % au départ, un peu plus à chaque objet caché sans en voir passer (G.dry, gardé d'une balade à l'autre), 12 % au plus
export const topOdds = () => Math.min(12, (2.5 + .1 * (G.dry || 0)) * (G.luck || 1));
function lost() { const k = grand(0, 100), a = topOdds(), b = a + 11 * (G.luck || 1), r = k >= 100 - a ? 4 : k >= 100 - b ? 3 : k >= .69 * (100 - b) ? 2 : 1; G.dry = r === 4 ? 0 : (G.dry || 0) + 1; const l = Object.keys(OBJ).filter(o => OBJ[o].r === r && o !== G.lostLast); G.lostLast = l[gint(l.length)]; bury(G.lostLast, 0); }
const inRegion = f => { let ok = 0, all = 0; for (const [k, a, b] of region[G.mis.k]) { const s = G.map.snow[k]; for (let i = 0; i < s.n; i++) { const x = colX(s, i); if (x > a * U && x < b * U) { all++; if (f(s, k, i)) ok++; } } } return ok / all; };
export function initMissions() { Object.assign(G, { hid: [], fly: [], mis: null, misT: grand(...FIRST), todo: USUAL.slice(), turn: 0, bags: [[], []], evLast: ['', ''], ev: null, tracks: null, misLast: '', win: null, w: { tree: 5, snow: [0, 0, 0, 0, 0], birds: 0, car: 0, door: 0, post: 0, cat: 0, catX: 0, gifts: 0, done: 0, cuts: 0 }, dry: 0, put: null, kite: null, fete: null, feve: 0, lostT: 25, lostLast: '' }); for (const p of G.players) Object.assign(p, { found: 0, val: 0, got: null, finds: [], bag: [], dropT: 0 }); }
function begin(k) {
  const d = MIS[k], W = G.w; G.mis = { k, n: 0, of: d.items ? d.items.length : 1, st: 0, t: 0, in: [] }; G.win = null; emptyBags(); if (k === 'noel') W.gifts = 0;
  if (k === 'sapin') W.tree = 0; if (k === 'bonhomme') W.snow = [0, 0, 0, 0, 0]; if (k === 'oiseaux') W.birds = 0; if (k === 'lettre') W.post = 0; if (k === 'chat') { W.cat = 1; W.catX = 11.3 * U; } if (k === 'voiture') W.car = 0; if (k === 'porte') W.door = 0;
  if (k === 'traces') { const h = bury('cadeau', 1, 1), s = G.map.snow[1], x = colX(s, h.i), q = x - s.x1 > s.x2 - x ? -1 : 1; G.tracks = { s: 1, a: Math.max(s.x1 + 14, Math.min(s.x2 - 14, x + q * grand(300, 420))), b: x, t: 0, on: 0 }; }
  else if (d.items) for (const o of d.items) bury(o, 1); else if (region[k]) inRegion((s, n, i) => { heap(n, i, s.cap * (.78 + .2 * Math.sin(i * .8))); return true; });
}
function finish() {
  if (G.mis.k === 'coupure') G.w.cuts = (G.w.cuts || 0) + 1;
  G.win = { k: G.mis.k, t: 0 }; G.misLast = G.mis.k; G.w.done++; G.mis = null; clearHid(); emptyBags(); G.misT = grand(...PAUSE); G.tracks = null;
  if (!MIS[G.win.k].big && !G.todo.length) { G.fete = { t: 0 }; G.nights = (G.nights || 0) + 1; G.stp = { k: STEPS.length, t: 0 }; for (const p of G.players) if (!p.bot) p.kg += NIGHT; }   // les neuf missions sont faites : petite fête, puis tout recommence
  for (const p of G.players) if (!p.bot) { p.kg += BONUS; p.val += MIS_PTS; burst(p.x + PW / 2, p.y - 6, ['#ffe27a', '#fff', '#ff9ae0']); }
}
const near = (p, x, y, r) => !p.out && Math.hypot(p.x + PW / 2 - x, p.y + PH / 2 - y) < r;
// la pelle vient de passer sur les colonnes a..b de la surface k : ce qui n'est presque plus couvert se découvre
export function dig(p, k, a, b) {
  if (p.bot) return;   // les trouvailles sont pour les joueurs : un bot passe dessus sans rien prendre
  for (const h of G.hid.slice()) {
    if (h.s !== k || h.i < a || h.i > b) continue; if (h.m && full(p)) continue; const q = spot(h); if (q.h > 8) continue; G.hid.splice(G.hid.indexOf(h), 1); snowPuff(q.x, q.y - 8, 8); const y = q.y - 14, M = G.mis;
    if (!h.m) { const v = VALUE[OBJ[h.o].r]; p.found++; p.val += v; p.finds = [...p.finds, h.o]; G.fly.push({ o: h.o, x: q.x, y, tx: q.x, ty: y - 64, t: 0, free: 1, val: v }); p.got = { o: h.o, v, n: '', t: 0 }; if (G.players.length > 1) say(`${p.name} a trouvé ${OBJ[h.o].un} !`, 4); continue; }
    if (!M) continue; M.q = 0; p.bag = [...p.bag, h.o]; p.got = { o: h.o, v: 0, n: M.of > 1 ? `${M.of - G.hid.filter(x => x.m).length} / ${M.of}` : '', t: 0 };   // on le porte jusqu'à sa place (deneige-porter.js)
  }
}
export function land(f) {   // l'objet arrive à sa place
  const M = G.mis; if (!M || f.free) return; M.n++; burst(f.tx, f.ty, ['#ffe27a', '#fff', '#ff9ae0']); arrived(M, f); if (M.n >= M.of && M.k !== 'coupure') finish();
}
// l'oiseau attend qu'on s'approche, puis marche jusqu'au cadeau ; si on traîne, il s'arrête et regarde derrière lui
export const PAS = 5, birdX = t => { const n = Math.floor(Math.abs(t.b - t.a) / 15); return t.a + (t.b - t.a) * Math.min(1, t.t * PAS / Math.max(1, n)); };
function guide(t, dt) { const x = birdX(t); t.on = G.players.some(p => !p.bot && !p.out && Math.abs(p.x + PW / 2 - x) < (t.t > 0 ? 330 : 250) && Math.abs(p.y - G.map.L(.3)) < 260) ? 1 : 0; if (t.on) t.t += dt; }
export function stepMissions(dt) {
  const W = G.w; for (const f of G.fly) f.t += dt / (f.val ? 1.9 : f.free ? 1.1 : .75);
  if (G.fly.some(f => f.t >= 1)) { const L = G.fly.filter(f => f.t >= 1); G.fly = G.fly.filter(f => f.t < 1); for (const f of L) land(f); }
  if (G.elapsed > 20 && !G.feve && feveDay() && !G.players.every(p => p.bot || p.finds.includes('feve')) && !snowBook().finds?.feve) { G.feve = 1; bury('feve', 0).f = 1; }
  if (G.hid.filter(h => !h.m && !h.f).length < room() && (G.lostT -= dt) <= 0) { G.lostT = grand(...LOST); lost(); }
  for (const p of G.players) if (p.got && (p.got.t += dt) > GOT[p.got.v || p.got.item ? 1 : 0]) p.got = null;
  if (G.fete && (G.fete.t += dt) > 9) G.fete = null;
  if (G.win && (G.win.t += dt) > 4.2) G.win = null;
  W.car = Math.max(0, W.car - dt); W.door = Math.max(0, W.door - dt); stepCarry(dt);
  const M = G.mis;
  if (G.kite) { if ((G.kite.t += dt) > KITE_T) { G.kite = null; const x = KITE[0] * U, y = G.map.L(KITE[1]); snowPuff(x, y - 20, 16); snowPuff(x - 20, y + 10, 10); begin('cerf'); } return; }   // il se promène au-dessus de nous, puis se prend dans l'arbre
  if (!M) {
    if (G.ev || (G.misT -= dt) > 0) return; if (G.sled) { G.sled = 0; begin('noel'); return; }   // le traîneau est passé : on cherche ses cadeaux
    // une mission, une pause, une surprise, une pause, une mission, une pause, un grand moment… et on recommence
    if (G.turn++ % 2) { const k = nextEvent(G.turn % 4 ? 0 : 1); G.misT = grand(...PAUSE); if (MIS[k] && k !== 'noel') begin(k); else { startEvent(k); if (k === 'noel') { G.misT = 0; G.sled = 1; } } return; }
    if (!G.todo.length) { G.todo = USUAL.slice(); Object.assign(W, { snow: [0, 0, 0, 0, 0], birds: 0, post: 0, cat: 0, gifts: 0 }); }   // tout est fait : la cour se remet à zéro, sans rien dire
    const f = G.todo.filter(k => k !== G.misLast), l = f.length ? f : G.todo, k = l[gint(l.length)]; G.todo = G.todo.filter(q => q !== k); if (k === 'cerf') { const p = G.players.find(p => !p.bot && !p.out) || G.players[0]; G.kite = { t: 0, x: Math.round(Math.max(3 * U, Math.min(G.map.W - 3 * U, p.x))) }; return; } begin(k); return;
  }
  M.t += dt; M.q = (M.q || 0) + dt; if (G.tracks) guide(G.tracks, dt);
  if (M.q > QUIT && !G.fly.length && !M.run) { clearHid(); if (!MIS[M.k].big) G.todo.push(M.k); G.misLast = M.k; if (M.k === 'sapin') W.tree = 5; if (M.k === 'bonhomme') W.snow = [1, 1, 1, 1, 1]; if (M.k === 'chat') W.cat = 0; if (M.k === 'cerf') { const x = KITE[0] * U, y = G.map.L(KITE[1]); G.fly.push({ o: 'cerf', x, y, tx: x + 420, ty: y - 420, t: 0, free: 1 }); } if (M.k === 'lettre') W.post = 0; emptyBags(); G.mis = null; G.tracks = null; G.misT = 12; return; }   // deux minutes sans avancer : elle s'efface, laisse passer un événement, et reviendra
  if (region[M.k]) { const n0 = M.n; M.n = Math.floor(Math.min(1, inRegion((s, k, i) => snowH(s, G.sn[k][i]) < 20) / .9) * 100) / 100; if (M.n > n0 + .02) M.q = 0; if (M.n >= 1) { if (M.k === 'voiture') W.car = 7; else W.door = 9; finish(); } }
  else if (M.k === 'coupure') { if (M.n >= M.of && (M.run = (M.run || 0) + dt) > 2.2) finish(); }   // le générateur tousse, puis tout se rallume
  else if (M.k === 'chat') { const y = slopeY(G.map.slopes[1], W.catX), p = W.cat === 1 && G.players.find(p => !p.bot && near(p, W.catX, y - 14, 46)); if (p) { W.cat = 2; M.q = 0; p.bag = ['chat']; } }
  else if (M.k === 'cerf') { const x = KITE[0] * U, y = G.map.L(KITE[1]); if (G.players.some(p => !p.bot && near(p, x, y, 48))) { G.fly.push({ o: 'cerf', x, y, tx: x + 420, ty: y - 420, t: 0, free: 1 }); finish(); } }
}
export const howTo = () => { const M = G.mis, l = MIS[M.k].how; return M.run ? 'Ça repart…' : carrying() && l[1] || l[0]; };
