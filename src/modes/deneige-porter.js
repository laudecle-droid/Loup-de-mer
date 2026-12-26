import { BULBS, shown, snowH } from '../maps/cour.js';
import { G } from '../core/state.js';
import { MIS, bury, land } from './deneige-missions.js';
import { OBJ, cat, drawObj } from '../maps/cour-objets.js';
import { PH, PW, U } from '../core/config.js';
import { T } from '../game/loop.js';
import { mine } from '../game/sounds.js';
/* =========================================================
   DÉNEIGEUSE : prendre et rapporter. Ce que l'on trouve pour une mission nous suit à la file (p.bag, une liste de noms), et s'installe quand on arrive au bon endroit, une chose après l'autre.
   ========================================================= */
export const DROP = { sapin: [7.35, .35, 74], noel: [7.35, .35, 74], traces: [7.35, .35, 74], bonhomme: [13.5, .45, 66], oiseaux: [5.95, 2.25, 72], lettre: [3.38, .5, 62], coupure: [12.45, .4, 62], chat: [11, 1.2, 74] };   // x, étage, rayon
const CAP = { coupure: 1 };   // un seul fusible à la fois : on fait des allers et retours dans le noir
export const GEN = [12.45, -84];   // le générateur : x, et hauteur du milieu de sa boîte
const BODY = { chapeau: -128, carotte: -101, echarpe: -86, bouton: -55 };
// posé sur la neige telle qu'on la voit (un peu enfoncé), ou au sol quand elle est pelletée
export const giftAt = i => { const x = 7.35 * U + [-46, 38, -18, 68, -74, 12][i % 6], s = G.map.snow[1], k = Math.max(0, Math.min(s.n - 1, Math.floor((x - s.x1) / (s.x2 - s.x1) * s.n))), h = shown(s, k, snowH(s, G.sn[1][k])); return [x, G.map.FLOOR - 12.5 * giftS(i) - Math.max(0, h - 5)]; };
const giftS = i => 1 + (i % 3) * .14;
export const slotAt = i => [GEN[0] * U - 24 + i * 12, G.map.FLOOR + GEN[1] + 5];
// où va l'objet que l'on pose, le n-ième
function aim(k, o, n) {
  const F = G.map.FLOOR, L = G.map.L;
  if (k === 'sapin') { const b = BULBS[5 + n % 5]; return [7.35 * U + b[0], F + b[1]]; } if (k === 'noel' || k === 'traces') return giftAt(Math.min(5, G.w.gifts + n - G.mis.n));
  if (k === 'bonhomme') return [13.5 * U, F - 6 + BODY[o]]; if (k === 'oiseaux') return [6.28 * U, L(3) + 62]; if (k === 'lettre') return [3.39 * U, F - 76]; if (k === 'coupure') return slotAt(n); return [11.2 * U, L(1)];
}
export const full = p => p.bag.length >= (G.mis && CAP[G.mis.k] || 9);
export const carrying = () => G.players.some((p, i) => p.bag && p.bag.length && !p.bot && mine(i));
export const emptyBags = () => { for (const p of G.players) if (p.bag && p.bag.length) p.bag = []; };
export function stepCarry(dt) {
  const M = G.mis; if (G.put && (G.put.t += dt) > .8) G.put = null; if (!M || !DROP[M.k]) return; const [x, y, r] = DROP[M.k];
  for (const p of G.players) {
    p.dropT = Math.max(0, (p.dropT || 0) - dt); if (!p.bag.length) continue; if (p.out || p.bot) { p.bag = []; continue; }
    if (p.dropT > 0 || Math.hypot(p.x + PW / 2 - x * U, p.y + PH / 2 - G.map.L(y)) > r) continue;
    const o = p.bag[0], n = M.n + G.fly.filter(f => !f.free).length, [tx, ty] = aim(M.k, o, n); p.bag = p.bag.slice(1); p.dropT = .3; M.q = 0; G.fly.push({ o, x: p.x + PW / 2, y: p.y - 6, tx, ty, t: 0, i: M.k === 'sapin' ? n : 0 });
  }
  // rien ne se perd : ce que portait un joueur parti retourne sous la neige
  if (M.k === 'chat') { if (G.w.cat === 2 && !G.fly.length && !G.players.some(p => p.bag.length)) G.w.cat = 1; return; }
  const left = MIS[M.k].items.slice(), took = o => { const i = left.indexOf(o); if (i >= 0) left.splice(i, 1); }; (M.in || []).forEach(took); G.hid.forEach(h => h.m && took(h.o)); G.fly.forEach(f => f.free || took(f.o)); for (const p of G.players) p.bag.forEach(took);
  if (M.in) for (const o of left) bury(o, 1);
}
export function arrived(M, f) {   // il s'installe : la cour change sous les yeux, et un anneau de lumière le souligne
  const W = G.w; M.in = [...(M.in || []), f.o]; G.put = { x: f.tx, y: f.ty, t: 0 };
  if (M.k === 'sapin') W.tree = M.n; if (M.k === 'bonhomme') W.snow[f.o === 'bouton' ? (W.snow[3] ? 4 : 3) : MIS.bonhomme.items.indexOf(f.o)] = 1; if (M.k === 'oiseaux') W.birds = M.n >= M.of ? 1 : 0;
  if (M.k === 'noel' || M.k === 'traces') W.gifts = Math.min(6, W.gifts + 1); if (M.k === 'lettre') W.post = 1; if (M.k === 'chat') W.cat = 3;
}
/* ---------- dessin ---------- */
const trail = new Map(); let last = 0, game = null;   // où en est chaque objet de la file (seulement pour l'œil, chacun chez soi)
export function drawCarry(c) {
  const dt = Math.min(.1, Math.max(0, T - last)); last = T; if (game !== G) { trail.clear(); game = G; }
  for (const p of G.players) {
    const B = p.bag || []; let l = trail.get(p.id); if (!B.length || p.out) { if (l) trail.delete(p.id); continue; } if (!l) trail.set(p.id, l = []);
    let x = (p.rx ?? p.x) + PW / 2, y = (p.ry ?? p.y); if (B[0] === 'chat') { cat(c, x - 2 * (p.face || 1), y + 5, p.face || 1, 1, T); continue; }
    l.length = Math.min(l.length, B.length); B.forEach((o, i) => {
      const tx = x - (p.face || 1) * (i ? 0 : 6), ty = y + (i ? 0 : 6); let q = l[i]; if (!q) q = l[i] = { x: tx, y: ty - 10 }; const dx = q.x - tx, dy = q.y - ty, d = Math.hypot(dx, dy) || 1, gap = 23; if (d > gap) { const k = (1 - Math.exp(-14 * dt)) * (d - gap) / d; q.x -= dx * k; q.y -= dy * k; } else if (d < gap * .8) q.x -= (p.face || 1) * 60 * dt;
      const X = q.x, Y = q.y + Math.sin(T * 5 + i * 1.1) * 2.5, g = c.createRadialGradient(X, Y, 0, X, Y, 24); g.addColorStop(0, 'rgba(255,226,122,.55)'); g.addColorStop(1, 'rgba(255,226,122,0)'); c.fillStyle = g; c.fillRect(X - 24, Y - 24, 48, 48); drawObj(c, o, X, Y, .82, i); x = q.x; y = q.y;
    });
  }
  // là où le poser : un halo qui respire, pour celui qui porte quelque chose
  const M = G.mis; if (M && DROP[M.k] && carrying()) { const [x, y] = M.k === 'coupure' ? [GEN[0] * U, G.map.FLOOR - 70] : M.k === 'chat' ? [11.2 * U, G.map.L(1.1)] : M.k === 'oiseaux' ? [6.28 * U, G.map.L(2.5)] : [DROP[M.k][0] * U, G.map.L(DROP[M.k][1] + .2)], k = .5 + .5 * Math.sin(T * 3.4), r = 62 + 12 * k, g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,236,160,${.3 + .16 * k})`); g.addColorStop(1, 'rgba(255,236,160,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
  const P = G.put; if (P) { const k = P.t / .8; c.save(); c.globalAlpha = 1 - k; c.strokeStyle = '#ffe9a8'; c.lineWidth = 5 * (1 - k) + 1; c.beginPath(); c.arc(P.x, P.y, 10 + 46 * (1 - Math.pow(1 - k, 3)), 0, 7); c.stroke(); c.fillStyle = '#fff6d8'; for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4 + .3, d = 14 + 44 * (1 - Math.pow(1 - k, 2)); c.beginPath(); c.arc(P.x + Math.cos(a) * d, P.y + Math.sin(a) * d, 3.4 * (1 - k), 0, 7); c.fill(); } c.restore(); }
  void OBJ; void land;
}
const box = (c, x, y, w, h, f, r = 0) => { c.fillStyle = f; c.beginPath(); c.roundRect(x, y, w, h, r); c.fill(); };
export function drawGen(c) {   // le générateur, sur ses pieds, contre le mur : cinq logements pour les fusibles, un voyant
  const M = G.mis && G.mis.k === 'coupure' ? G.mis : null, F = G.map.FLOOR, run = M && M.run > 0, on = !M || run, sh = run ? Math.sin(T * 70) * 1.6 : on ? Math.sin(T * 40) * .25 : 0; c.save(); c.translate(GEN[0] * U + sh, F + GEN[1]);
  box(c, 17, -46, 8, 28, '#2b2038', 3); if (on) for (let i = 0; i < 3; i++) { const k = (T * (run ? 1.6 : .5) + i / 3) % 1; c.fillStyle = `rgba(228,220,240,${(run ? .6 : .28) * (1 - k)})`; c.beginPath(); c.arc(21 + k * 12, -50 - k * 34, 4 + k * 8, 0, 7); c.fill(); }
  c.strokeStyle = '#2b2038'; c.lineWidth = 3.5; c.beginPath(); c.moveTo(-34, 8); c.quadraticCurveTo(-52, 20, -48, -30); c.lineTo(-48, -62); c.stroke();
  for (const x of [-27, 21]) box(c, x, 20, 7, 66, '#2b2038', 2); box(c, -38, -26, 76, 54, '#2b2038', 8); box(c, -35, -23, 70, 48, '#4d7f86', 6); box(c, -35, -23, 70, 11, '#6ba3a6', 6); box(c, -31, -6, 62, 22, '#21303d', 4);
  for (let i = 0; i < 3; i++) box(c, -28 + i * 9, -19, 5, 4, '#2f5560', 1.5); c.fillStyle = on ? '#7dffa8' : Math.sin(T * 6) > 0 ? '#ff5a5f' : '#6b2a35'; c.beginPath(); c.arc(25, -17, 4, 0, 7); c.fill();
  for (let i = 0; i < 5; i++) { const x = -24 + i * 12; box(c, x - 4, -3, 8, 16, '#0f1820', 2); if (!M || i < M.n) { box(c, x - 3, -2, 6, 14, '#c98a4e', 2); box(c, x - 2.4, 1.6, 4.8, 7, '#ffe9a8', 1); } } c.restore();
}
export function drawGifts(c) { for (let i = 0; i < (G.w.gifts || 0); i++) { const [x, y] = giftAt(i); c.save(); c.translate(x, y); c.rotate((i % 3 - 1) * .07); drawObj(c, 'cadeau', 0, 0, giftS(i)); c.restore(); } }
