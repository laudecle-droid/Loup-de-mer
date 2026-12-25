import { G, cam } from '../core/state.js';
import { T } from '../game/loop.js';
import { U, VH, VW } from '../core/config.js';
import { bird, cat, drawObj, feeder, neighbor, snowman } from '../maps/cour-objets.js';
import { slopeY } from '../engine/geometry.js';
import { spot, targets } from './deneige-missions.js';
// Déneigeuse : le dessin de ce qui vit dans la cour (bonhomme, mangeoire, chat, voisin, voiture qui démarre), des objets enfouis et de ceux qui volent.
const TAU = Math.PI * 2;
const glow = (c, x, y, r, col, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
const at = (c, x, y, f) => { c.save(); c.translate(x, y); f(c); c.restore(); };
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
const twinkle = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .22 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
export function drawLife(c) {
  const W = G.w, m = G.map, F = m.FLOOR; if (!W) return;
  at(c, 13.5 * U, F, g => snowman(g, W.snow, T)); at(c, 6.28 * U, m.L(3) + 14, g => feeder(g, W.birds));
  if (W.birds) {   // trois oiseaux : deux sur le plateau, un qui va et vient
    const y = m.L(3) + 14 + 57; bird(c, 6.2 * U, y, 1, 0, '#e2605a'); bird(c, 6.38 * U, y + (Math.sin(T * 5) > .8 ? 2 : 0), -1, 0, '#5fb8ff'); const k = T * .7; bird(c, 6.28 * U + Math.cos(k) * 92, m.L(3.75) + Math.sin(k * 2) * 26, Math.sin(k) > 0 ? -1 : 1, .5 + .5 * Math.sin(T * 24), '#ffd04d');
  }
  if (W.door > 0) at(c, 10.7 * U, F, g => neighbor(g, Math.min(1, W.door * 2, (9 - W.door) * 2), T));
  if (W.post) { c.fillStyle = '#ffd04d'; c.fillRect(3.2 * U + 36, F - 108, 4, 20); c.fillRect(3.2 * U + 36, F - 108, 15, 9); }
  if (W.car > 0) { const k = Math.min(1, W.car), x = 2.15 * U; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x + 94, F - 42, 30, '255,226,150', .75 * k); c.fillStyle = `rgba(255,240,190,${.2 * k})`; c.beginPath(); c.moveTo(x + 96, F - 47); c.lineTo(x + 153, F - 62); c.lineTo(x + 153, F - 4); c.lineTo(x + 96, F - 36); c.fill(); c.restore(); for (let i = 0; i < 4; i++) { const q = (T * 1.4 + i / 4) % 1; c.fillStyle = `rgba(230,220,240,${.45 * (1 - q) * k})`; c.beginPath(); c.arc(x - 104 - q * 46, F - 20 - q * 22, 5 + q * 13, 0, TAU); c.fill(); } }
  if (W.cat === 1) { const s = m.slopes[1], y = slopeY(s, W.catX); cat(c, W.catX, y - 10, -1, 1, T); if (Math.sin(T * 1.7) > .2) { c.font = '900 15px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(40,18,60,.8)'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText('miaou', W.catX - 6, y - 58); c.fillText('miaou', W.catX - 6, y - 58); } }
  if (W.cat === 3 && !G.fly.some(f => f.o === 'chat')) cat(c, 11.2 * U, m.L(1), -1, 1, T);
}
// un éclat blanc au-dessus d'une trouvaille ; une colonne de lueur dorée au-dessus de ce que la mission cherche
export function drawHidden(c) {
  if (!G.hid) return; c.save();
  G.hid.forEach((h, n) => {
    const q = spot(h), y = q.y - q.h - 3;
    if (!h.m) { const k = Math.sin(T * 2.1 + n * 1.9 + h.i); if (k > .25) { c.globalAlpha = (k - .25) / .75; c.fillStyle = 'rgba(255,255,255,.95)'; twinkle(c, q.x, y - 7, 10); c.fillStyle = '#8fd6ff'; twinkle(c, q.x, y - 7, 5.5); c.globalAlpha = 1; } return; }
    const a = .55 + .25 * Math.sin(T * 3 + n), col = h.m === 2 ? '255,150,190' : '255,214,110', g = c.createLinearGradient(0, y - 96, 0, y + 4); g.addColorStop(0, `rgba(${col},0)`); g.addColorStop(1, `rgba(${col},${a})`); c.fillStyle = g; c.beginPath(); c.moveTo(q.x - 20, y - 96); c.lineTo(q.x + 20, y - 96); c.lineTo(q.x + 9, y + 4); c.lineTo(q.x - 9, y + 4); c.fill(); glow(c, q.x, y, 34, col, .6 * a); c.fillStyle = '#fff6d0'; twinkle(c, q.x, y - 10 - 5 * Math.sin(T * 2.4 + n), 11);
  });
  c.restore();
}
export function drawFly(c) {
  if (!G.fly) return;
  for (const f of G.fly) {
    const k = Math.min(1, f.t), e = f.up ? 1 - Math.pow(1 - Math.min(1, k * 1.8), 3) : ease(k), x = f.x + (f.tx - f.x) * (f.o === 'chat' ? k : e), y = f.y + (f.ty - f.y) * (f.o === 'chat' ? k * k : e) - (f.up ? 0 : Math.sin(Math.PI * k) * 110);
    if (f.o === 'chat') { cat(c, x, y - Math.sin(Math.PI * k) * 30, -1, 0, T); continue; }
    c.save(); c.globalAlpha = f.up && k > .75 ? (1 - k) * 4 : 1; if (f.up) { glow(c, x, y, f.r > 2 ? 56 : 34, f.r > 3 ? '255,226,122' : f.r > 2 ? '150,225,255' : '255,255,255', .7); } drawObj(c, f.o, x, y, f.up ? Math.min(1.35, .5 + k * 4) : 1.1, f.i || 0); c.restore();
  }
}
// ce que la mission cherche est hors de l'écran : une flèche dorée au bord, du bon côté
export function arrows(c) {
  if (!G.hid || G.state === 'over') return; let L = null, R = null;
  for (const [x, y] of targets()) { const X = (x - cam.x) * cam.z + VW / 2, Y = Math.max(120, Math.min(VH - 120, (y - cam.y) * cam.z + VH / 2)); if (X < 14 && (!L || X > L[0])) L = [X, Y]; if (X > VW - 14 && (!R || X < R[0])) R = [X, Y]; }
  for (const [q, s] of [[L, -1], [R, 1]]) { if (!q) continue; const x = (s < 0 ? 32 : VW - 32) + s * 4 * Math.sin(T * 5); c.save(); c.translate(x, q[1]); c.scale(s, 1); c.fillStyle = 'rgba(8,22,30,.6)'; c.beginPath(); c.arc(0, 0, 18, 0, TAU); c.fill(); c.strokeStyle = '#ffd97a'; c.lineWidth = 5; c.lineCap = c.lineJoin = 'round'; c.beginPath(); c.moveTo(-3, -7); c.lineTo(4, 0); c.lineTo(-3, 7); c.stroke(); c.restore(); }
}
