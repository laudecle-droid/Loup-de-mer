import { G, cam } from '../core/state.js';
import { PW, U, VH, VW } from '../core/config.js';
import { T } from '../game/loop.js';
import { bird, cat, drawObj, feeder, fox, neighbor, plow, sleigh, snowman } from '../maps/cour-objets.js';
import { isEv, plowX, sleighX, sleighY } from './deneige-events.js';
import { slopeY } from '../engine/geometry.js';
import { snowH } from '../maps/cour.js';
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

/* ---------- les événements ---------- */
export function drawPlow(c) { if (!isEv('chasse')) return; const x = plowX(G.ev.t), y = G.map.FLOOR - 30; c.save(); c.translate(x, y + Math.sin(T * 30) * .8); c.scale(.86, .86); plow(c, T); c.restore(); c.fillStyle = 'rgba(255,255,255,.92)'; for (let i = 0; i < 16; i++) { const k = (T * 1.9 + i / 16) % 1; c.beginPath(); c.arc(x + 78 - k * 60 + Math.sin(i * 7) * 14, y - 14 - Math.sin(k * Math.PI) * (46 + i % 5 * 9), 4 + (i % 4) * 1.8, 0, TAU); c.fill(); } }
export function drawSleigh(c) { const e = G.ev; if (!isEv('noel') || e.t < 2) return; const x = sleighX(e), y = sleighY(e); c.save(); c.fillStyle = 'rgba(255,230,150,.9)'; for (let i = 0; i < 26; i++) { const k = (T * .8 + i / 26) % 1; c.globalAlpha = 1 - k; twinkle(c, x + 50 + k * 240, y + 10 + Math.sin(i * 3.7) * 22 + k * 40, 3 + (i % 3) * 2); } c.restore(); at(c, x, y, g => { g.scale(1.05, 1.05); sleigh(g, T); }); }
export function drawTracks(c) {   // petites pattes d'oiseau, dessinées une à une
  for (const t of G.tracks || []) { const s = G.map.snow[t.s], n = Math.floor(Math.abs(t.b - t.a) / 15), d = Math.sign(t.b - t.a); c.save(); c.globalAlpha = Math.min(1, (45 - t.t) / 4); c.strokeStyle = 'rgba(110,84,160,.85)'; c.lineWidth = 2.2; c.lineCap = 'round'; for (let i = 0; i < Math.min(n, t.t * 7); i++) { const x = t.a + d * i * 15, k = Math.max(0, Math.min(s.n - 1, Math.floor((x - s.x1) / (s.x2 - s.x1) * s.n))), h = snowH(s, G.sn[t.s][k]); if (h < 5) continue; const y = s.y1 - h * .9 + 6 + (i % 2) * 4; c.beginPath(); c.moveTo(x + d * 5, y); c.lineTo(x - d * 3, y - 3); c.moveTo(x + d * 5, y); c.lineTo(x - d * 4, y); c.moveTo(x + d * 5, y); c.lineTo(x - d * 3, y + 3); c.stroke(); }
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
// coupure : la nuit, percée par la lanterne de chaque joueur, la lune et les fusibles (calque au quart de la taille)
let dark = null;
export function drawDark(c) {
  if (!isEv('coupure')) return; const e = G.ev, a = e.back ? Math.max(0, (e.d - e.t) / 2.2 - .35) : e.t < .1 ? 0 : e.t < .25 ? .7 : e.t < .45 ? .1 : e.t < .7 ? .75 : e.t < .9 ? .2 : 1; if (a <= 0) return;
  const w = Math.ceil(VW / 4), h = Math.ceil(VH / 4); if (!dark || dark.width !== w || dark.height !== h) { dark = document.createElement('canvas'); dark.width = w; dark.height = h; } const g = dark.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.fillStyle = `rgba(9,6,30,${.84 * a})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, k) => { const X = ((x - cam.x) * cam.z + VW / 2) / 4, Y = ((y - cam.y) * cam.z + VH / 2) / 4, R = r * cam.z / 4; if (X < -R || X > w + R) return; const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(.5, `rgba(0,0,0,${k * .72})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X - R, Y - R, 2 * R, 2 * R); };
  for (const p of G.players) if (!p.out) hole(p.x + PW / 2, p.y, 210 + 6 * Math.sin(T * 9 + p.id), 1); for (const q of G.hid) if (q.m === 3) { const s = spot(q); hole(s.x, s.y - s.h, 74, .85); } for (const f of G.fly) hole(f.x + (f.tx - f.x) * Math.min(1, f.t), f.y + (f.ty - f.y) * Math.min(1, f.t), 90, .8);
  c.save(); c.imageSmoothingEnabled = true; c.drawImage(dark, 0, 0, w, h, 0, 0, w * 4, h * 4);
  c.globalCompositeOperation = 'lighter'; for (const p of G.players) if (!p.out) glow(c, (p.x + PW / 2 - cam.x) * cam.z + VW / 2, (p.y - cam.y) * cam.z + VH / 2, 150 * cam.z, '255,180,90', .2 * a); c.restore();
}
