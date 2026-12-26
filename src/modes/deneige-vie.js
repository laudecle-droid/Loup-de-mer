import { BONUS, KITE, MIS, howTo, target } from './deneige-missions.js';
import { FONT, PW, U, VH, VW } from '../core/config.js';
import { G, cam } from '../core/state.js';
import { T } from '../game/loop.js';
import { bird, cat, drawObj, feeder, neighbor, snowman } from '../maps/cour-objets.js';
import { rr } from '../core/util.js';
import { slopeY } from '../engine/geometry.js';
// Déneigeuse : le dessin de ce qui vit dans la cour (bonhomme, mangeoire, chat, voisin, voiture qui démarre), de ce que la mission cherche et de sa carte.
const TAU = Math.PI * 2;
const glow = (c, x, y, r, col, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
const at = (c, x, y, f) => { c.save(); c.translate(x, y); f(c); c.restore(); };
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
export function drawLife(c) {
  const W = G.w, m = G.map, F = m.FLOOR; if (!W) return;
  at(c, 13.5 * U, F - 6, g => snowman(g, W.snow, T)); at(c, 6.28 * U, m.L(3) + 14, g => feeder(g, W.birds));
  if (W.birds) {   // trois oiseaux : deux sur le plateau, un qui va et vient
    const y = m.L(3) + 14 + 57; bird(c, 6.2 * U, y, 1, 0, '#e2605a'); bird(c, 6.38 * U, y + (Math.sin(T * 5) > .8 ? 2 : 0), -1, 0, '#5fb8ff'); const k = T * .7; bird(c, 6.28 * U + Math.cos(k) * 92, m.L(3.75) + Math.sin(k * 2) * 26, Math.sin(k) > 0 ? -1 : 1, .5 + .5 * Math.sin(T * 24), '#ffd04d');
  }
  if (W.door > 0) at(c, 10.7 * U, F, g => neighbor(g, Math.min(1, W.door * 2, (9 - W.door) * 2), T));
  if (W.post) { c.fillStyle = '#ffd04d'; c.fillRect(3.2 * U + 36, F - 108, 4, 20); c.fillRect(3.2 * U + 36, F - 108, 15, 9); }
  if (W.car > 0) { const k = Math.min(1, W.car), x = 2.15 * U; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x + 94, F - 42, 30, '255,226,150', .75 * k); c.fillStyle = `rgba(255,240,190,${.2 * k})`; c.beginPath(); c.moveTo(x + 96, F - 47); c.lineTo(x + 153, F - 62); c.lineTo(x + 153, F - 4); c.lineTo(x + 96, F - 36); c.fill(); c.restore(); for (let i = 0; i < 4; i++) { const q = (T * 1.4 + i / 4) % 1; c.fillStyle = `rgba(230,220,240,${.45 * (1 - q) * k})`; c.beginPath(); c.arc(x - 104 - q * 46, F - 20 - q * 22, 5 + q * 13, 0, TAU); c.fill(); } }
  if (W.cat === 1) { const s = m.slopes[1], y = slopeY(s, W.catX); cat(c, W.catX, y - 10, -1, 1, T); if (Math.sin(T * 1.7) > .2) { c.font = '900 15px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(40,18,60,.8)'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText('miaou', W.catX - 6, y - 58); c.fillText('miaou', W.catX - 6, y - 58); } }
  if (W.cat === 3 && !G.fly.some(f => f.o === 'chat')) cat(c, 11.2 * U, m.L(1), -1, 1, T);
}
// l'objet qui rejoint sa place
export function drawFly(c) {
  const M = G.mis; if (M && M.k === 'lettre' && M.st) { const p = G.players.find(q => q.id === M.by) || G.players[0]; glow(c, p.x + PW / 2, p.y - 24, 30, '255,226,122', .6); drawObj(c, 'lettre', p.x + PW / 2, p.y - 24 + Math.sin(T * 4) * 2, .95); }
  if (G.w && (!M || M.k !== 'cerf') && !G.todo.includes('cerf')) { /* décroché cette nuit */ } else if (G.w) at(c, KITE[0] * U, G.map.L(KITE[1]), g => { g.rotate(-.35 + Math.sin(T * 1.9) * .09); drawObj(g, 'cerf', 0, 0, 1.25); });
  for (const f of G.fly) {
    const k = Math.min(1, f.t), e = ease(k), x = f.x + (f.tx - f.x) * (f.free ? k : e), y = f.y + (f.ty - f.y) * (f.o === 'chat' ? k * k : e) - (f.free ? 0 : Math.sin(Math.PI * k) * 110);
    if (f.o === 'chat') cat(c, x, y - Math.sin(Math.PI * k) * 30, -1, 0, T); else { if (!f.free) glow(c, x, y, 40, '255,226,122', .7); drawObj(c, f.o, x, y + (f.free ? Math.sin(T * 5) * 8 : 0), 1.2, f.i || 0); }
  }
}
// là où il faut aller : une bulle qui montre ce qu'on cherche. En vue : juste au-dessus, avec sa pointe ; hors de l'écran (ou caché par la
// carte de mission) : au bord, du bon côté, avec une flèche vers le but
const zoom = () => Math.max(1, Math.min(1.45, 560 / innerHeight));   // petit écran : cartes et bulles plus grandes, pour rester lisibles
const place = () => { const q = target(); if (!q || G.state === 'over') return null; const X = (q.x - cam.x) * cam.z + VW / 2, Y = (q.y - cam.y) * cam.z + VH / 2; return { q, X, Y, top: 54 + 50 * zoom(), seen: X > 20 && X < VW - 20 && Y - 74 * cam.z > 50 + 50 * zoom() && Y < VH } ; };
export function drawTarget(c) {
  const l = place(); if (!l) return; const q = l.q; glow(c, q.x, q.y - 4, 40, '255,220,120', .55); if (!l.seen) return;
  c.save(); c.translate(q.x, q.y - 44 + Math.sin(T * 4) * 4); c.fillStyle = '#ffd97a'; c.beginPath(); c.arc(0, 0, 23, Math.PI * .72, Math.PI * .28); c.lineTo(0, 35); c.closePath(); c.fill(); c.fillStyle = '#12303d'; c.beginPath(); c.arc(0, 0, 19.5, 0, TAU); c.fill(); drawObj(c, q.ic, 0, 0, .92, q.i || 0); c.restore();
}
export function arrows(c) {
  const l = place(); if (!l || l.seen) return; const z = zoom(), m = 42 * z, x = Math.max(m, Math.min(VW - m, l.X)), y = Math.max(l.top + m, Math.min(VH - 90 * z, l.Y)), a = Math.atan2(l.Y - y, l.X - x), k = 3 * Math.sin(T * 5);
  c.save(); c.translate(x + Math.cos(a) * k, y + Math.sin(a) * k); c.scale(z, z); c.fillStyle = '#ffd97a'; c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.fill(); c.save(); c.rotate(a); c.beginPath(); c.moveTo(20, -13); c.lineTo(37, 0); c.lineTo(20, 13); c.fill(); c.restore(); c.fillStyle = '#12303d'; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); drawObj(c, l.q.ic, 0, 0, .95, l.q.i || 0); c.restore();
}
/* ---------- la carte de mission, en haut ---------- */
// à l'annonce : grande, trois secondes, au milieu ; ensuite : petite, sous les kilos, jusqu'à la fin ; réussie : verte, un instant
export function drawMission(c) {
  const M = G.mis, w = G.win; if ((!M && !w) || G.state === 'over') return; const d = MIS[M ? M.k : w.k], t = M ? M.t : w.t, k = M ? 1 - ease(Math.max(0, Math.min(1, (t - 3.4) / .5))) : 1, a = Math.min(1, t * 4, M ? 1 : (4.2 - t) * 3);
  const title = M ? d.t : 'Mission réussie !', line = M ? howTo() : `${d.end}  +${BONUS} kg`, slots = M && d.items && d.items.length > 1 ? d.items : null, z = zoom() * (1 + .3 * k);
  c.save(); c.globalAlpha = Math.max(0, a); c.font = `900 16px ${FONT}`; const w1 = c.measureText(title).width; c.font = `700 13.5px ${FONT}`; const ww = Math.max(w1, c.measureText(line).width) + 74 + (slots ? slots.length * 27 + 8 : M && MIS[M.k].items === undefined && M.n > 0 && M.n < 1 ? 0 : 0), hh = 50, y = 44 + 58 * k;
  c.translate(VW / 2, y); const f = Math.min(z, (VW - 30) / ww); c.scale(f, f); rr(c, -ww / 2, 0, ww, hh, 16); c.fillStyle = M ? 'rgba(9,26,38,.86)' : 'rgba(18,84,62,.92)'; c.fill(); c.strokeStyle = M ? '#ffd97a' : '#7fe8b0'; c.lineWidth = 2; c.stroke();
  drawObj(c, d.ic, -ww / 2 + 30, 25, 1.15); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `900 16px ${FONT}`; c.fillText(title, -ww / 2 + 58, 17); c.fillStyle = M ? '#ffe3a0' : '#d6ffe8'; c.font = `700 13.5px ${FONT}`; c.fillText(line, -ww / 2 + 58, 35);
  if (slots) slots.forEach((o, i) => { const x = ww / 2 - 20 - (slots.length - 1 - i) * 27; c.fillStyle = i < M.n ? 'rgba(127,232,176,.35)' : 'rgba(255,255,255,.1)'; c.beginPath(); c.arc(x, 25, 12, 0, TAU); c.fill(); c.globalAlpha = Math.max(0, a) * (i < M.n ? 1 : .5); drawObj(c, o, x, 25, .6, i); c.globalAlpha = Math.max(0, a); });
  if (M && !d.items && M.n > 0 && M.n < 1) { rr(c, -ww / 2 + 14, hh + 4, ww - 28, 7, 3.5); c.fillStyle = 'rgba(9,26,38,.8)'; c.fill(); rr(c, -ww / 2 + 14, hh + 4, Math.max(7, (ww - 28) * M.n), 7, 3.5); c.fillStyle = '#ffd97a'; c.fill(); }
  c.restore();
}
