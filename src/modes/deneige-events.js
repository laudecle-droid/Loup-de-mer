import { G } from '../core/state.js';
import { PH, PW, RUN, U } from '../core/config.js';
import { baseY, colX, heap, lostOne, say } from './deneige-missions.js';
import { burst, snowPuff } from '../engine/fx.js';
import { circleRect } from '../engine/geometry.js';
import { gint, grand } from '../core/rng.js';
import { snowH } from '../maps/cour.js';
/* =========================================================
   DÉNEIGEUSE : ce qui arrive tout seul, pendant les pauses. Jamais pendant une mission : une seule chose à la fois.
   G.ev : ce qui se passe { k, t (écoulé), d (durée), … }. Rien ne pousse ni n'accélère un joueur.
   (la coupure de courant et les cadeaux du Père Noël sont des missions : voir deneige-missions.js)
   ========================================================= */
export const EV = {
  toit: { d: 6.2, ic: 'toit', t: 'Ça gronde là-haut…', how: 'Toute la neige du toit va tomber' },
  chasse: { d: 7.5, ic: 'plow', t: 'Le chasse-neige passe', how: 'Il repousse un mur de neige dans la cour' },
  renard: { d: 15, ic: 'renard', t: 'Des renards !', how: 'Saute par-dessus, ou ils te volent ta pelle' },
  boule: { d: 9, ic: 'boules', t: 'Une boule géante !', how: 'Saute par-dessus, ou grimpe' },
  etoiles: { d: 28, ic: 'etoile', t: 'Des étoiles filantes', how: 'Ramasse-les avant qu’elles s’éteignent' },
  tempete: { d: 45, ic: 'vent', t: 'La tempête se lève', how: 'La neige va monter très haut', big: 'TEMPÊTE !' },
  aurore: { d: 42, ic: 'aurore', t: 'Une aurore', how: 'Tant qu’elle brille, chaque kilo compte double', big: 'AURORE' },
  noel: { d: 8, ic: 'cadeau', t: 'Lève la tête…', how: 'Quelqu’un passe dans le ciel' },
  yeti: { d: 14, ic: 'yeti', t: 'Le yéti !', how: 'Chaque pas fait tomber la neige. Il a perdu quelque chose…', big: 'LE YÉTI !' },
  bonshommes: { d: 40, ic: 'chapeau', t: 'Ils sont partout !', how: 'Fais-les éclater, à la boule de neige ou à la pelle', big: 'INVASION !' },
};
export const isEv = k => !!(G && G.ev && G.ev.k === k);
export function startEvent(k) {
  const e = G.ev = { k, t: 0, d: EV[k].d }, m = G.map; if (EV[k].big) G.banner = { text: EV[k].big, t: 2.2 };
  if (k === 'toit') { let v = 0; for (const s of [8, 9]) for (let i = 0; i < m.snow[s].n; i++) v += snowH(m.snow[s], G.sn[s][i]); e.v = Math.round(v / (m.snow[8].n + m.snow[9].n)); }
  if (k === 'renard') { const f = grand() < .5 ? 1 : -1; e.got = 0; e.who = 0; e.j = 0; e.l = [0, 1, 2].map(i => ({ x: (f > 0 ? 5.05 * U : m.W + 40) - f * i * 90, f, h: 0, v: 0, w: 0, c: 0 })); }
  if (k === 'tempete') raise(2.3, 60); if (k === 'chasse') raise(1.8, 20); if (k === 'yeti') { raise(2, 30); e.n = 0; }
  if (k === 'boule') { e.x = m.W + 70; e.r = 24; e.v = 0; }
  if (k === 'etoiles') e.l = Array.from({ length: 12 }, (_, i) => { const s = [0, 1, 1, 1, 2, 4, 5, 6, 7, 8, 9][gint(11)], n = gint(2, m.snow[s].n - 2); return { s, i: n, at: .8 + i * 1.35, on: 1 }; });
  if (k === 'bonshommes') e.l = [[0, .7], [1, 5.4], [1, 7.9], [1, 10.1], [1, 12.4], [4, 5.2], [5, 9.2], [7, 15]].map(([s, x], i) => ({ s, x: x * U, at: .5 + i * .28, on: 1 }));
}
// surprise ou grand moment : on épuise la liste avant de recommencer
const LISTS = [['toit', 'chasse', 'renard', 'boule', 'etoiles'], ['tempete', 'coupure', 'aurore', 'noel', 'yeti', 'bonshommes']];
export function nextEvent(big) { const b = G.bags[big] = G.bags[big].length ? G.bags[big] : LISTS[big].filter(k => k !== G.evLast[big]); return G.evLast[big] = b.splice(gint(b.length), 1)[0]; }
// la neige a le droit de monter bien plus haut pendant un moment, puis se tasse doucement. Les colonnes pleines repartent d'où elles en sont.
export function raise(k, hold) {
  const K = G.capK || 1; G.map.snow.forEach((s, n) => { const c = s.cap * K; if (G.sn[n].some(v => v + G.fall > c)) G.sn[n] = G.sn[n].map(v => v + G.fall > c ? Math.round((c - G.fall) * 100) / 100 : v); });
  G.capK = Math.max(K, k); G.capT = Math.max(G.capT || 0, hold);
}
// un gros tas autour de x : haut de h, large de w
function pile(k, x, h, w) { const S = G.map.snow[k]; for (let i = 0; i < S.n; i++) { const r = Math.abs(colX(S, i) - x) / w; if (r < 1) heap(k, i, snowH(S, G.sn[k][i]) * .5 + h * (1 - Math.pow(r, 1.7))); } }
const sweep = (k, a, b) => { const S = G.map.snow[k]; for (let i = 0; i < S.n; i++) { const x = colX(S, i); if (x > a && x < b) G.sn[k][i] = Math.round(-G.fall * 100) / 100; } };
export const quake = v => { G.quake = Math.max(G.quake || 0, v); };   // l'image tremble (rien d'autre : personne n'est poussé)
const freeze = (p, s) => { if (p.nbSafe > 0) return; p.frozenT = Math.max(p.frozenT, s); p.frozenMax = Math.max(.01, p.frozenT); p.snowy = 2; p.nbSafe = 3; };
// un bonhomme éclate : sa neige tombe autour, et celui qui l'a eu gagne 12 kg. Le dernier : 40 kg pour tout le monde
export function popMan(o, p) {
  const e = G.ev, s = G.map.snow[o.s], y = baseY(s, o.x); o.on = 0; snowPuff(o.x, y - 40, 22); snowPuff(o.x, y - 18, 16); pile(o.s, o.x, 46, 70); if (p) { p.kg += 12; e.hit = (e.hit || 0) + 1; }
  if (p && e.l.every(q => !q.on)) { for (const q of G.players) if (!q.bot) q.kg += 40; say('La cour est sauvée : +40 kg !', 4); e.t = Math.max(e.t, e.d - 1); }
}
export const manUp = (o, e) => o.on ? Math.max(0, Math.min(1, (e.t - o.at) * 2.6, (e.d - e.t) * 1.5)) : 0;
export const YSTEP = 1.75, yetiX = e => G.map.W + 150 - (G.map.W + 330) * e.t / e.d;
export const fallRate = () => isEv('tempete') ? 1 + 6 * Math.min(1, G.ev.t / 2, (G.ev.d - G.ev.t) / 2) : 1;
// contre le vent, en l'air, on avance un peu moins vite pendant la tempête ; dans l'autre sens rien ne change : le vent ne pousse jamais
export const windDrag = dir => dir > 0 && isEv('tempete') ? 1 - .14 * storm() : 1;
export const storm = () => isEv('tempete') ? Math.max(0, Math.min(1, G.ev.t / 2, (G.ev.d - G.ev.t) / 2)) : 0;
export const kgRate = () => isEv('aurore') ? 2 : 1;
/* ---------- les renards : ils tournent autour de nous tant qu'ils n'ont pas de pelle ; celui qui en a une s'enfuit, et il faut la lui reprendre ----------
   Un peu moins rapides que les joueurs, sauf le voleur dans sa première seconde (on les rattrape toujours), et ils sautent par-dessus nous. e.l : { x, f (sens), h (hauteur), v, w (à l'arrêt avant un demi-tour), c (avant le prochain saut) } */
const HUNT = [.9, .84, .78], FLEE = .84, KEEP = 34, HOP = 500, FOXG = 1500, mid = p => p.x + PW / 2;
function foxes(e, dt) {
  const y = G.map.FLOOR, A = 4.72 * U, B = G.map.W - 24, free = G.players.filter(p => !p.out && !p.bot && !p.travel && p.x > A - 40); e.since = (e.since || 0) + dt;
  for (const [j, f] of e.l.entries()) {
    if (f.gone) continue; f.w = Math.max(0, f.w - dt); f.c = Math.max(0, f.c - dt); if (f.h > 0 || f.v > 0) { f.v -= FOXG * dt; f.h = Math.max(0, f.h + f.v * dt); if (!f.h) f.v = 0; }
    const hold = e.got && j === e.j, near = free.reduce((a, p) => !a || Math.abs(mid(p) - f.x) < Math.abs(mid(a) - f.x) ? p : a, null), dx = near ? mid(near) - f.x : 0, ad = Math.abs(dx);
    if (e.out || e.got && !hold) {    // il a eu ce qu'il voulait, ou il a pris peur : il détale, puis plonge la tête la première dans la neige
      f.o = (f.o || 0) + dt; f.x += f.f * RUN * .9 * dt; if (f.x < A) f.f = 1; if (f.x > B) f.f = -1; if (!f.d && f.o > .6 + .3 * j) { f.d = 1; f.v = 440; } else if (f.d && !f.h && !f.v) { f.gone = 1; for (const k of [-14, 0, 14]) snowPuff(f.x + k, y - 8, 12); } continue;
    }
    if (hold) {
      const edge = f.x < A + 14 && f.f < 0 || f.x > B - 14 && f.f > 0; if (edge) f.f = -f.f; else if (near && f.c <= 0 && f.h <= 0 && ad < 150 && Math.sign(dx) === f.f && e.since > .6) f.f = -f.f;
      if (near && f.c <= 0 && f.h <= 0 && ad < 92 && Math.sign(dx) === f.f) { f.v = HOP; f.c = 2.2; }   // coincé : il saute par-dessus
      f.x += f.f * RUN * (e.since < 1.3 ? 1.45 : FLEE) * dt; const p = e.since > .8 && free.find(p => p.frozenT <= 0 && Math.hypot(mid(p) - f.x, p.y + PH / 2 - (y - 14 - f.h)) < 29); if (p || e.since > KEEP) giveBack(p); continue;
    }
    if (f.w <= 0) f.x += f.f * RUN * HUNT[j] * dt; const low = near && y - (near.y + PH) < 130;
    if (f.x < A && f.f < 0 || f.x > B && f.f > 0) { f.f = -f.f; f.w = .3; } else if (low && f.w <= 0 && Math.sign(dx) !== f.f && ad > 120 + 36 * j) { f.f = -f.f; f.w = .38; }
    const p = free.find(p => !p.fox && Math.abs(mid(p) - f.x) < 24 && y - (p.y + PH) < 24); if (p) { e.got = 1; e.who = p.id; e.j = j; e.since = 0; p.fox = 1; e.d = e.t + KEEP + 3; f.f = mid(p) > f.x ? -1 : 1; f.w = 0; f.c = 1; }
  }
  if (!e.got && !e.out && e.t > e.d - 2.4) scare(e); if (e.got && !G.players.some(p => p.id === e.who && !p.out)) giveBack(null);
}
function scare(e) { e.out = 1; e.d = e.t + 2.4; for (const f of e.l) f.f = f.x < 5.4 * U ? 1 : f.f; }
function giveBack(by) {
  const e = G.ev, o = G.players.find(p => p.id === e.who); for (const p of G.players) p.fox = 0; e.got = 0; scare(e); if (!by) return; by.kg += 15; burst(mid(by), by.y - 4, ['#ffe27a', '#fff', '#ff9a5a']);
  for (const p of [by, o]) if (p && !p.out) p.got = { o: 'pelle', v: 0, n: p === by ? '+15 kg' : `Merci ${by.name} !`, t: 0 };
}
export function hitFox(b) {   // une boule de neige bien placée : le voleur lâche la pelle, les autres prennent peur
  const e = G.ev; if (!isEv('renard') || e.out) return false; const f = e.l.find((f, j) => !f.gone && (!e.got || j === e.j) && Math.abs(b.x - f.x) < 25 && Math.abs(b.y - (G.map.FLOOR - 18 - f.h)) < 20); if (!f) return false;
  snowPuff(f.x, G.map.FLOOR - 18 - f.h, 14); f.f = Math.sign(b.vx) || 1; const p = G.players.find(q => q.id === b.o); if (e.got) giveBack(p); else scare(e); return true;
}
export function stepEvents(dt) {
  G.quake = Math.max(0, (G.quake || 0) - dt * .9);
  if ((G.capT = (G.capT || 0) - dt) < 0 && G.capK > 1) G.capK = Math.max(1, G.capK - dt * .035);
  const e = G.ev, m = G.map; if (!e) return; const t0 = e.t; e.t += dt; const at = v => t0 < v && e.t >= v;
  if (e.k === 'toit') {   // un grondement, puis tout glisse le long des deux pentes et s'écrase au pied des murs
    if (e.t < 2) quake(.16 + e.t * .12); const u = e.t - 2, q = Math.max(0, Math.min(1, u / 1.5)); if (u > 0) for (const s of [8, 9]) { const S = m.snow[s]; for (let i = 0; i < S.n; i++) { const top = s === 8 ? 1 - i / S.n : i / S.n; if (q * 1.15 > 1 - top && snowH(S, G.sn[s][i]) > 0) G.sn[s][i] = Math.round(-G.fall * 100) / 100; } }
    if (at(2.05)) raise(2.7, 30);
    for (const [t, h, w] of [[3.3, 62, 120], [3.8, 92, 160], [4.3, 112, 190]]) if (at(t)) { quake(.75); for (const c of [8.15, 13.25]) { pile(1, c * U, h, w); for (const y of [.2, .6, 1]) snowPuff((c + grand(-.6, .6)) * U, m.L(y), 18); } }
  }
  if (e.k === 'chasse') { const x = plowX(e.t) - 90, x0 = plowX(t0) - 90, S = m.snow; for (const s of [0, 1]) for (let i = 0; i < S[s].n; i++) { const q = colX(S[s], i); if (q <= x && q > x0) heap(s, i, snowH(S[s], G.sn[s][i]) + 36); } }
  if (e.k === 'renard') foxes(e, dt);
  if (e.k === 'tempete') quake((G.players.some(p => !p.bot && !p.out && !p.onGround) ? .13 : .05) * storm());   // un frisson, plus net en l'air
  if (e.k === 'boule') {   // elle avale la neige sur son passage, grossit, et éclate contre le muret
    if (!e.v) { e.x -= 235 * dt; e.r = Math.min(66, e.r + 9.5 * dt); quake(.22); sweep(1, e.x - e.r * .3, e.x + 26);
      for (const p of G.players) if (!p.out && !p.travel && p.frozenT <= 0 && circleRect(e.x, m.FLOOR - e.r, e.r * .78, p)) freeze(p, .9);
      if (e.x < 5.45 * U) { e.v = 1; e.t = e.d - 1.2; quake(1); raise(2.8, 30); pile(1, 5.5 * U, 118, 215); pile(3, 4.1 * U, 40, 60); for (let i = 0; i < 7; i++) snowPuff((5.5 + grand(-.9, .9)) * U, m.L(grand(.1, 1.3)), 18); } } }
  if (e.k === 'etoiles') for (const o of e.l) { if (!o.on || e.t < o.at + .8) continue; if (e.t > o.at + 11) { o.on = 0; continue; }
    const s = m.snow[o.s], x = colX(s, o.i), y = baseY(s, x); for (const p of G.players) if (!p.bot && !p.out && Math.hypot(p.x + PW / 2 - x, p.y + PH / 2 - y + 14) < 36) { o.on = 0; e.hit = (e.hit || 0) + 1; p.kg += 15; burst(x, y - 16, ['#ffe27a', '#fff', '#bfe6ff']); if (e.hit === 12) { say('Les douze étoiles : +60 kg !', 4); for (const q of G.players) if (!q.bot) q.kg += 60; } break; } }
  if (e.k === 'yeti') { const n = Math.floor((e.t - .6) / YSTEP); if (n >= 0 && n !== e.n - 1 && n < 8) { e.n = n + 1; quake(.85);   // un pas : tout ce qui est perché se secoue
      for (let i = 0; i < 3; i++) { const s = [0, 1, 1, 1][gint(4)], S = m.snow[s], x = grand(S.x1 + 40, S.x2 - 40); pile(s, x, grand(46, 78), grand(60, 95)); snowPuff(x, m.L(.5), 16); snowPuff(x, m.L(1.1), 10); } if (n === 3) lostOne(gint(4) ? 3 : 4); } }
  if (e.k === 'bonshommes') for (const o of e.l) { if (manUp(o, e) < .9) continue; const y = baseY(m.snow[o.s], o.x); for (const p of G.players) if (!p.out && p.onGround && Math.abs(p.mvx) > 60 && Math.abs(p.x + PW / 2 + Math.sign(p.mvx) * 18 - o.x) < 26 && Math.abs(p.y + PH - y) < 20) { popMan(o, p); break; } }
  if (e.t >= e.d) { G.ev = null; for (const p of G.players) p.fox = 0; }
}
export const plowX = t => -240 + t * 270, sleighX = e => G.map.W + 260 - (G.map.W + 700) * Math.max(0, (e.t - 1) / 7), sleighY = e => G.map.L(3.35) - Math.sin(Math.max(0, (e.t - 1) / 7) * Math.PI) * 16 + Math.sin(e.t * 2.4) * 8;
