import { BONUS, KITE, MIS, howTo, spot, target } from './deneige-missions.js';
import { EV, isEv, plowX, sleighX, sleighY } from './deneige-events.js';
import { FONT, PW, U, VH, VW } from '../core/config.js';
import { G, cam } from '../core/state.js';
import { T } from '../game/loop.js';
import { bird, cat, drawObj, feeder, fox, neighbor, plow, sleigh, snowman } from '../maps/cour-objets.js';
import { rr } from '../core/util.js';
import { slopeY } from '../engine/geometry.js';
import { snowH } from '../maps/cour.js';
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
const twinkle = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .22 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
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
  const l = place(); if (!l) return; const q = l.q; if (q.edge) return; glow(c, q.x, q.y - 4, 40, '255,220,120', .55); if (!l.seen) return;
  c.save(); c.translate(q.x, q.y - 44 + Math.sin(T * 4) * 4); c.fillStyle = '#ffd97a'; c.beginPath(); c.arc(0, 0, 23, Math.PI * .72, Math.PI * .28); c.lineTo(0, 35); c.closePath(); c.fill(); c.fillStyle = '#12303d'; c.beginPath(); c.arc(0, 0, 19.5, 0, TAU); c.fill(); drawObj(c, q.ic, 0, 0, .92, q.i || 0); c.restore();
}
export function arrows(c) {
  const l = place(); if (!l || l.seen) return; const z = zoom(), m = 42 * z, x = Math.max(m, Math.min(VW - m, l.X)), y = Math.max(l.top + m, Math.min(VH - 90 * z, l.Y)), a = Math.atan2(l.Y - y, l.X - x), k = 3 * Math.sin(T * 5);
  c.save(); c.translate(x + Math.cos(a) * k, y + Math.sin(a) * k); c.scale(z, z); c.fillStyle = '#ffd97a'; c.beginPath(); c.arc(0, 0, 24, 0, TAU); c.fill(); c.save(); c.rotate(a); c.beginPath(); c.moveTo(20, -13); c.lineTo(37, 0); c.lineTo(20, 13); c.fill(); c.restore(); c.fillStyle = '#12303d'; c.beginPath(); c.arc(0, 0, 20, 0, TAU); c.fill(); drawObj(c, l.q.ic, 0, 0, .95, l.q.i || 0); c.restore();
}
/* ---------- la carte de mission, en haut ---------- */
// à l'annonce : grande, trois secondes, au milieu ; ensuite : petite, sous les kilos, jusqu'à la fin ; réussie : verte, un instant
export function drawMission(c) {
  const M = G.mis, e = !M && G.ev && G.ev.t < (G.ev.k === 'noel' ? 2.4 : 5) ? G.ev : null, w = G.win; if ((!M && !w && !e) || G.state === 'over') return; const d = M ? MIS[M.k] : e ? EV[e.k] : MIS[w.k], t = M ? M.t : e ? e.t : w.t, k = M || e ? 1 - ease(Math.max(0, Math.min(1, (t - (M ? 3.4 : 2)) / .5))) : 1, a = Math.min(1, t * 4, M ? 1 : ((e ? e.k === 'noel' ? 2.4 : Math.min(5, e.d) : 4.2) - t) * 3);
  const title = M || e ? d.t : 'Mission réussie !', line = M ? howTo() : e ? (e.got ? 'Il file avec une pelle ! Il la rend tout de suite' : d.how) : `${d.end}  +${BONUS} kg`, slots = M && d.items && d.items.length > 1 ? d.items : null, z = zoom() * (1 + .3 * k);
  c.save(); c.globalAlpha = Math.max(0, a); c.font = `900 16px ${FONT}`; const w1 = c.measureText(title).width; c.font = `700 13.5px ${FONT}`; const ww = Math.max(w1, c.measureText(line).width) + 74 + (slots ? slots.length * 27 + 8 : M && MIS[M.k].items === undefined && M.n > 0 && M.n < 1 ? 0 : 0), hh = 50, y = 44 + 58 * k;
  c.translate(VW / 2, y); const f = Math.min(z, (VW - 30) / ww); c.scale(f, f); rr(c, -ww / 2, 0, ww, hh, 16); c.fillStyle = M || e ? 'rgba(9,26,38,.86)' : 'rgba(18,84,62,.92)'; c.fill(); c.strokeStyle = M ? '#ffd97a' : e ? '#9fd8ff' : '#7fe8b0'; c.lineWidth = 2; c.stroke();
  drawObj(c, d.ic, -ww / 2 + 30, 25, 1.15); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `900 16px ${FONT}`; c.fillText(title, -ww / 2 + 58, 17); c.fillStyle = M ? '#ffe3a0' : e ? '#d4ecff' : '#d6ffe8'; c.font = `700 13.5px ${FONT}`; c.fillText(line, -ww / 2 + 58, 35);
  if (slots) slots.forEach((o, i) => { const x = ww / 2 - 20 - (slots.length - 1 - i) * 27; c.fillStyle = i < M.n ? 'rgba(127,232,176,.35)' : 'rgba(255,255,255,.1)'; c.beginPath(); c.arc(x, 25, 12, 0, TAU); c.fill(); c.globalAlpha = Math.max(0, a) * (i < M.n ? 1 : .5); drawObj(c, o, x, 25, .6, i); c.globalAlpha = Math.max(0, a); });
  if (M && !d.items && M.n > 0 && M.n < 1) { rr(c, -ww / 2 + 14, hh + 4, ww - 28, 7, 3.5); c.fillStyle = 'rgba(9,26,38,.8)'; c.fill(); rr(c, -ww / 2 + 14, hh + 4, Math.max(7, (ww - 28) * M.n), 7, 3.5); c.fillStyle = '#ffd97a'; c.fill(); }
  c.restore();
}
/* ---------- les événements ---------- */
export function drawPlow(c) { if (!isEv('chasse')) return; const x = plowX(G.ev.t), y = G.map.FLOOR - 30; c.save(); c.translate(x, y + Math.sin(T * 30) * .8); c.scale(.86, .86); plow(c, T); c.restore(); c.fillStyle = 'rgba(255,255,255,.92)'; for (let i = 0; i < 16; i++) { const k = (T * 1.9 + i / 16) % 1; c.beginPath(); c.arc(x + 78 - k * 60 + Math.sin(i * 7) * 14, y - 14 - Math.sin(k * Math.PI) * (46 + i % 5 * 9), 4 + (i % 4) * 1.8, 0, TAU); c.fill(); } }
export function drawSleigh(c) { const e = G.ev; if (!isEv('noel') || e.t < 1) return; const x = sleighX(e), y = sleighY(e); c.save(); c.fillStyle = 'rgba(255,230,150,.9)'; for (let i = 0; i < 26; i++) { const k = (T * .8 + i / 26) % 1; c.globalAlpha = 1 - k; twinkle(c, x + 50 + k * 240, y + 10 + Math.sin(i * 3.7) * 22 + k * 40, 3 + (i % 3) * 2); } c.restore(); at(c, x, y, g => { g.scale(1.05, 1.05); sleigh(g, T); }); }
export function drawTracks(c) {   // petites pattes d'oiseau, dessinées une à une
  for (const t of G.tracks ? [G.tracks] : []) { const s = G.map.snow[t.s], n = Math.floor(Math.abs(t.b - t.a) / 15), d = Math.sign(t.b - t.a); c.save(); c.globalAlpha = 1; c.strokeStyle = 'rgba(110,84,160,.85)'; c.lineWidth = 2.2; c.lineCap = 'round'; for (let i = 0; i < Math.min(n, t.t * 7); i++) { const x = t.a + d * i * 15, k = Math.max(0, Math.min(s.n - 1, Math.floor((x - s.x1) / (s.x2 - s.x1) * s.n))), h = snowH(s, G.sn[t.s][k]); if (h < 5) continue; const y = s.y1 - h * .9 + 6 + (i % 2) * 4; c.beginPath(); c.moveTo(x + d * 5, y); c.lineTo(x - d * 3, y - 3); c.moveTo(x + d * 5, y); c.lineTo(x - d * 4, y); c.moveTo(x + d * 5, y); c.lineTo(x - d * 3, y + 3); c.stroke(); }
    c.restore(); const k = Math.min(1, t.t * 7 / Math.max(1, n)); if (k < 1) bird(c, t.a + (t.b - t.a) * k, s.y1 - 26 - Math.abs(Math.sin(t.t * 11)) * 8, d, 0, '#e2605a'); else if (t.t * 7 / n < 1.7) { const q = (t.t * 7 / n - 1) / .7; bird(c, t.b + d * q * 260, s.y1 - 30 - q * 330, d, .5 + .5 * Math.sin(T * 26), '#e2605a'); } }
}
export function drawFox(c) { const e = G.ev; if (!isEv('renard')) return; const p = G.players.find(q => q.id === e.got), a = Math.min(1, Math.abs(e.x - 5.05 * U) / 50); c.save(); c.globalAlpha = a; fox(c, e.x, G.map.FLOOR - 2, e.f, T, !!(p && p.fox > 0)); c.restore(); }
// la neige du toit : des paquets qui glissent le long de la pente puis tombent
export function drawSlide(c) { const e = G.ev; if (!isEv('toit')) return; c.fillStyle = '#fff'; for (const [n, s] of G.map.slopes.entries()) for (let i = 0; i < 20; i++) { const u0 = (i + .5) / 20, sp = .5 + (i % 5) * .06, k = u0 + e.t * sp * (.6 + e.t * .5), r = (5 + (i * 7) % 6) * (1 + (e.v || 0) / 40); let x, y; if (k < 1) { x = n ? s.x1 + (s.x2 - s.x1) * k : s.x2 - (s.x2 - s.x1) * k; y = slopeY(s, x) - r * .7; } else { const q = (k - 1) * 1.6; x = n ? s.x2 + q * 26 : s.x1 - q * 26; y = (n ? s.y2 : s.y1) + q * q * 330; if (y > G.map.FLOOR - 6) continue; } c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } }
// tempête : voile et traits de neige, par-dessus tout, sans cacher le jeu
export function drawStorm(c) {
  if (!isEv('tempete')) return; const e = G.ev, a = Math.min(1, e.t / 2, (e.d - e.t) / 2); if (a <= 0) return; c.save(); c.fillStyle = `rgba(226,220,246,${.2 * a})`; c.fillRect(0, 0, VW, VH); c.strokeStyle = '#fff'; c.lineCap = 'round';
  for (let i = 0; i < 130; i++) { const v = 620 + (i * 53) % 420, x = VW + 60 - ((i * 197.3 + T * v) % (VW + 120)), y = ((i * 91.7 + T * v * .34) % (VH + 40)) - 20, l = 10 + i % 14; c.globalAlpha = (.3 + (i % 5) * .13) * a; c.lineWidth = 1.4 + (i % 3) * .9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l * .34); c.stroke(); } c.restore();
}
// coupure : la nuit, percée par la lanterne de chaque joueur et par le fusible à trouver (calque au quart de la taille)
let dark = null;
export function drawDark(c) {
  const M = G.mis && G.mis.k === 'coupure' ? G.mis : null, w0 = G.win && G.win.k === 'coupure' ? G.win : null; if (!M && !w0) return; const t = M ? M.t : 0, a = w0 ? Math.max(0, 1 - w0.t / 1.2) : t < .1 ? 0 : t < .25 ? .7 : t < .45 ? .1 : t < .7 ? .75 : t < .9 ? .2 : 1; if (a <= 0) return;
  const w = Math.ceil(VW / 4), h = Math.ceil(VH / 4); if (!dark || dark.width !== w || dark.height !== h) { dark = document.createElement('canvas'); dark.width = w; dark.height = h; } const g = dark.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.fillStyle = `rgba(9,6,30,${.84 * a})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, k) => { const X = ((x - cam.x) * cam.z + VW / 2) / 4, Y = ((y - cam.y) * cam.z + VH / 2) / 4, R = r * cam.z / 4; if (X < -R || X > w + R) return; const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(.5, `rgba(0,0,0,${k * .72})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X - R, Y - R, 2 * R, 2 * R); };
  for (const p of G.players) if (!p.out) hole(p.x + PW / 2, p.y, 210 + 6 * Math.sin(T * 9 + p.id), 1); for (const q of G.hid) { const s = spot(q); hole(s.x, s.y - s.h - 24, 84, .9); } for (const f of G.fly) hole(f.x + (f.tx - f.x) * Math.min(1, f.t), f.y + (f.ty - f.y) * Math.min(1, f.t), 90, .8);
  c.save(); c.imageSmoothingEnabled = true; c.drawImage(dark, 0, 0, w, h, 0, 0, w * 4, h * 4);
  c.globalCompositeOperation = 'lighter'; for (const p of G.players) if (!p.out) glow(c, (p.x + PW / 2 - cam.x) * cam.z + VW / 2, (p.y - cam.y) * cam.z + VH / 2, 150 * cam.z, '255,180,90', .2 * a); c.restore();
}
