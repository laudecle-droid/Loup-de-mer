import { ITEMS, RAR } from './catalog.js';
import { drawFit, drawPet } from './draw.js';
import { mulberry32, rr } from '../core/util.js';
// Le reste de la personnalisation : danses, traînées, blasons, cadres, coffres, icône d'un objet.
const TAU = Math.PI * 2, RED = '#d8343f', SNOW = '#f7fbff', GOLD = '#ffcf4a';
const disc = (c, x, y, r, f) => { c.fillStyle = f; c.beginPath(); c.arc(x, y, Math.max(0, r), 0, TAU); c.fill(); };
const starP = (c, x, y, r, f, n = 5, k = .45, rot = 0) => { c.fillStyle = f; c.beginPath(); for (let i = 0; i < n * 2; i++) { const a = rot - Math.PI / 2 + i * Math.PI / n, q = i % 2 ? r * k : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.fill(); };
const flake = (c, x, y, r, col, lw, rot = 0) => { c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.beginPath(); for (let i = 0; i < 3; i++) { const a = rot + i * Math.PI / 3, X = Math.cos(a) * r, Y = Math.sin(a) * r; c.moveTo(x - X, y - Y); c.lineTo(x + X, y + Y); } c.stroke(); };
const cl = v => Math.max(0, Math.min(1, v)), ease = k => 1 - (1 - k) ** 3, hopY = k => 4 * k * (1 - k);

/* ---------- danses : pose du perso à l'instant t (en secondes, en boucle) ; unités : celles du perso ---------- */
// { x, y, rot, sx, sy, face, hat (chapeau envolé), under / over : dessin derrière / devant }
export const DANCE_T = { 'd-saut': 1.1, 'd-salto': 1.5, 'd-coucou': 1.6, 'd-toupie': 1.4, 'd-chapeau': 1.9, 'd-ange': 2.4, 'd-glisse': 2.2, 'd-boule': 2.8, 'd-feu': 2.4, 'd-fonte': 3.4 };
export function dance(id, t) {
  const D = DANCE_T[id] || 1.1, k = (t % D) / D, sq = v => ({ sx: 1 + v, sy: 1 - v });
  switch (id) {
    case 'd-salto': { const q = cl((k - .15) / .6), w = k < .15 ? Math.sin(k / .15 * Math.PI) * .2 : k > .75 ? Math.sin((k - .75) / .25 * Math.PI) * .16 : 0; return { y: -hopY(q) * 34, rot: ease(q) * TAU, ...sq(w) }; }
    case 'd-coucou': return { rot: Math.sin(k * TAU * 2) * .16, y: -Math.abs(Math.sin(k * TAU * 2)) * 3, over: c => { const a = Math.sin(t * 13) * .5; c.save(); c.translate(11, -13); c.rotate(-.7 + a); c.strokeStyle = '#fff'; c.lineWidth = 3.4; c.lineCap = 'round'; c.beginPath(); c.moveTo(0, 0); c.lineTo(7, 0); c.stroke(); disc(c, 8.5, 0, 2.7, '#fff'); c.restore(); } };
    case 'd-toupie': { const a = ease(k) * TAU * 3, s = Math.cos(a); return { y: -hopY(cl(k * 1.2)) * 9, sx: Math.max(.12, Math.abs(s)), face: s < 0 ? -1 : 1, under: c => { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.2; for (const [y, r] of [[-5, 13], [-14, 16]]) { c.beginPath(); c.ellipse(1, y, r, 3.4, 0, a, a + 3.4); c.stroke(); } } }; }
    case 'd-chapeau': { const q = cl((k - .12) / .7); return { y: k < .12 ? 0 : k > .82 ? -hopY((k - .82) / .18) * 4 : 0, ...sq(k < .12 ? .16 : 0), hat: { y: -hopY(q) * 46, rot: q * TAU * 2 } }; }
    case 'd-ange': { const a = cl(k / .18) * (1 - cl((k - .82) / .18)); return { rot: -a * 1.5, y: -a * 4, x: a * 10, under: c => { c.globalAlpha *= a; const w = Math.sin(t * 9) * .5; for (const s of [-1, 1]) { c.save(); c.translate(9, -16); c.rotate(s * w * .45); c.fillStyle = 'rgba(240,248,255,.9)'; c.beginPath(); c.ellipse(0, s * 12, 7, 11, 0, 0, TAU); c.fill(); c.restore(); } for (let i = 0; i < 6; i++) disc(c, 9 + Math.cos(i * 1.3 + t * 3) * 19, -16 + Math.sin(i * 2 + t * 4) * 21, 1.1, '#fff'); c.globalAlpha /= a || 1; } }; }
    case 'd-glisse': { const x = Math.sin(k * TAU) * 17, v = Math.cos(k * TAU); return { x, rot: v * -.22, face: v < 0 ? -1 : 1, under: c => { c.strokeStyle = 'rgba(210,240,255,.85)'; c.lineWidth = 2; c.beginPath(); c.moveTo(-26, 0); c.lineTo(26, 0); c.stroke(); for (let i = 0; i < 4; i++) disc(c, x - v * (8 + i * 4), -1.5 - i * Math.abs(v) * 1.6, 1.5 - i * .25, '#fff'); } }; }
    case 'd-boule': { const x = Math.sin(k * TAU) * 16, r = cl(k * 4) * cl((1 - k) * 4); return { x, y: -r * 1.5, rot: x * .16 * r, over: c => { if (r < .05) return; c.globalAlpha *= .92; const g = c.createRadialGradient(-3, -17, 2, 1, -13, 17 * r); g.addColorStop(0, 'rgba(255,255,255,.35)'); g.addColorStop(.62, 'rgba(240,247,255,.8)'); g.addColorStop(1, '#c9daf5'); c.fillStyle = g; c.beginPath(); c.arc(1, -13, 16 * r, 0, TAU); c.fill(); c.globalAlpha /= .92; } }; }
    case 'd-feu': { const h = hopY(cl(k / .35)); return { y: -h * 12, ...sq(k > .35 && k < .45 ? .14 : 0), under: c => { for (let j = 0; j < 3; j++) { const q = (k * 3 - j * .8); if (q < 0) continue; const X = [0, -24, 25][j], Y = [-62, -50, -46][j], u = cl(q / .45), b = cl((q - .45) / 1.1); if (u < 1) { c.strokeStyle = GOLD; c.lineWidth = 1.4; c.beginPath(); c.moveTo(X * u * .8, -18 + (Y + 18) * u * .85); c.lineTo(X * u, -18 + (Y + 18) * u); c.stroke(); } else if (b < 1) for (let i = 0; i < 14; i++) { const a = i / 14 * TAU, r = ease(b) * 17; c.globalAlpha *= 1 - b; disc(c, X + Math.cos(a) * r, Y + Math.sin(a) * r + b * b * 8, 1.6 * (1 - b * .5), ['#ff5a5a', GOLD, '#5fe08a', '#5fb8ff', '#ff8ad6'][(i + j) % 5]); c.globalAlpha /= 1 - b; } } } }; }
    case 'd-fonte': { const m = k < .42 ? ease(cl(k / .42)) : 1 - ease(cl((k - .6) / .3)), b = k > .9 ? Math.sin((k - .9) / .1 * Math.PI) * .16 : 0; return { sx: 1 + m * .75 - b, sy: Math.max(.1, 1 - m * .88 + b), under: c => { c.fillStyle = 'rgba(150,215,250,.75)'; c.beginPath(); c.ellipse(1, 0, 13 + m * 13, 2 + m * 2.2, 0, 0, TAU); c.fill(); }, over: c => { for (let i = 0; i < 9; i++) { const q = (t * 1.1 + i / 9) % 1; if (k > .42) { c.globalAlpha *= (1 - q) * .9; flake(c, 1 + Math.cos(i * 2.4) * (24 - q * 18), -6 - q * 24, 2.2, '#dff4ff', .9, q * 3); c.globalAlpha /= (1 - q) * .9 || 1; } } } }; }
    default: { const q = cl((k - .18) / .55); return { y: -hopY(q) * 15, ...sq(k < .18 ? Math.sin(k / .18 * Math.PI) * .16 : k > .73 ? Math.sin((k - .73) / .27 * Math.PI) * .14 : 0) }; }
  }
}
// le personnage avec sa tenue, sa danse et son animal, pieds en (0, 0), à l'échelle s
export function drawLook(c, look, face, s, t, o = {}) {
  const L = look || {}, f = L.fit || {}, p = o.dance ? dance(o.dance, o.dt || 0) : null;
  if (L.pet && o.pet) { c.save(); c.translate(-face * 24 * s, 0); c.scale(s * .95, s * .95); drawPet(c, L.pet, t, face, 0); c.restore(); }
  c.save();
  if (p) { c.scale(s, s); if (p.under) p.under(c); c.scale(1 / s, 1 / s); c.translate((p.x || 0) * s, (p.y || 0) * s); if (p.rot) { c.translate(0, -13 * s); c.rotate(p.rot * face); c.translate(0, 13 * s); } }
  const g = p && p.face ? face * p.face : face, sx = s * (p && p.sx || 1) * (o.sx || 1), sy = s * (p && p.sy || 1) * (o.sy || 1), flyHat = p && p.hat && f.head;
  drawFit(c, flyHat ? { ...f, head: null } : f, L.color, L.dark, g, { sx, sy, wag: o.wag, wolf: o.wolf, t });
  if (flyHat) { c.translate(0, p.hat.y * s - 26 * s); c.rotate(p.hat.rot); c.translate(0, 26 * s); drawFit(c, { head: f.head, ghost: true }, L.color, L.dark, g, { sx: s, sy: s, t }); }
  if (p && p.over) { c.scale(s * face, s); p.over(c); }
  c.restore();
}

/* ---------- traînées : une bouffée posée derrière les pieds ; k : 0 (naissance) → 1 (fin) ; q : hasard fixe de la particule ---------- */
export const TRAIL_LIFE = { 't-flocon': .9, 't-bulle': 1, 't-miettes': .8, 't-confettis': .85, 't-rubans': .8, 't-pas': 1.6 };
export function drawPuff(c, id, k, q, dir) {
  const a = 1 - k; c.save(); c.globalAlpha *= a * .85;
  if (id === 't-flocon') flake(c, (q - .5) * 8, -3 - q * 9 + k * 6, 2.4, '#fff', 1, k * 2 + q * 6);
  else if (id === 't-bulle') { c.strokeStyle = '#e6fbff'; c.lineWidth = 1; c.beginPath(); c.arc((q - .5) * 8, -4 - k * 16, 1.6 + q * 1.6, 0, TAU); c.stroke(); disc(c, (q - .5) * 8 - .6, -4.6 - k * 16, .5, '#fff'); }
  else if (id === 't-miettes') disc(c, (q - .5) * 9, -1.4 - hopY(cl(k * 1.4)) * 5, 1.1 + q * .7, q < .5 ? '#c07a3c' : '#e8b27a');
  else if (id === 't-confettis') { c.translate((q - .5) * 12, -3 - hopY(cl(k * 1.2)) * 9 * (.5 + q)); c.rotate(k * 6 + q * 6); c.fillStyle = ['#ff5a5a', GOLD, '#5fe08a', '#5fb8ff'][q * 4 | 0]; c.fillRect(-1.3, -.8, 2.6, 1.6); }
  else if (id === 't-rubans') { c.strokeStyle = q < .5 ? RED : GOLD; c.lineWidth = 1.5; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(-dir * i * 1.7, -5 - q * 8 + Math.sin(i * 1.1 + k * 6) * 1.8); c.stroke(); }
  else if (id === 't-pas') { c.fillStyle = 'rgba(235,245,255,.9)'; c.beginPath(); c.ellipse(0, -.4, 3, 1, 0, 0, TAU); c.fill(); }
  c.restore();
}

/* ---------- blasons : fond de l'étiquette du prénom ---------- */
export function drawBadge(c, id, x, y, w, h, t) {
  c.save(); rr(c, x, y, w, h, h / 2); c.clip(); const r = mulberry32(9);
  if (id === 'b-neige') { const g = c.createLinearGradient(0, y, 0, y + h); g.addColorStop(0, '#2f57a8'); g.addColorStop(1, '#6fa3e6'); c.fillStyle = g; c.fillRect(x, y, w, h); for (let i = 0; i < w / 7; i++) disc(c, x + (r() * w + Math.sin(t + i) * 3) % w, y + (r() * h + t * (4 + r() * 5)) % h, .8 + r() * 1.3, 'rgba(255,255,255,.75)'); c.fillStyle = SNOW; c.beginPath(); c.ellipse(x + w / 2, y + h, w * .55, h * .2, 0, 0, TAU); c.fill(); }
  else if (id === 'b-sucre') { c.fillStyle = '#fff'; c.fillRect(x, y, w, h); c.fillStyle = RED; for (let q = -h; q < w + h; q += h * .62) { c.beginPath(); c.moveTo(x + q, y + h); c.lineTo(x + q + h * .31, y + h); c.lineTo(x + q + h * 1.0, y); c.lineTo(x + q + h * .69, y); c.fill(); } c.fillStyle = 'rgba(70,8,20,.45)'; c.fillRect(x, y, w, h); }
  else if (id === 'b-etoiles') { c.fillStyle = '#1b2358'; c.fillRect(x, y, w, h); for (let i = 0; i < w / 8; i++) { c.globalAlpha = .4 + .6 * Math.abs(Math.sin(t * 1.5 + i * 2)); starP(c, x + r() * w, y + r() * h, 1.2 + r() * 1.6, '#ffe9a0'); } }
  else if (id === 'b-aurore') { c.fillStyle = '#101b45'; c.fillRect(x, y, w, h); for (const [f, col] of [[0, '80,255,190'], [2, '120,150,255'], [4, '230,120,255']]) for (let q = 0; q < w; q += 3) { const a = .3 + .3 * Math.sin(q * .06 + t + f); c.fillStyle = `rgba(${col},${a * .6})`; const yy = y + h * (.35 + .25 * Math.sin(q * .04 + f + t * .6)); c.fillRect(x + q, yy - h * .4, 3, h * .7); } }
  c.restore();
}

/* ---------- cadres : autour de l'écran, seulement chez leur propriétaire ; e : épaisseur ---------- */
export function drawFrame(c, id, W, H, e, t) {
  const bar = (f) => { c.fillStyle = f; c.fillRect(0, 0, W, e); c.fillRect(0, H - e, W, e); c.fillRect(0, 0, e, H); c.fillRect(W - e, 0, e, H); }; c.save();
  if (id === 'c-bois') { bar('#8a5a30'); c.strokeStyle = 'rgba(60,34,14,.5)'; c.lineWidth = e * .09; for (const k of [.3, .62]) c.strokeRect(e * k, e * k, W - 2 * e * k, H - 2 * e * k); c.strokeStyle = '#4a2c14'; c.lineWidth = e * .14; c.strokeRect(e, e, W - 2 * e, H - 2 * e); for (const [x, y] of [[0, 0], [W, 0], [0, H], [W, H]]) disc(c, x + (x ? -e * .5 : e * .5), y + (y ? -e * .5 : e * .5), e * .2, GOLD); }
  else if (id === 'c-rouge') { bar(RED); c.strokeStyle = GOLD; c.lineWidth = e * .16; c.strokeRect(e * .86, e * .86, W - 1.72 * e, H - 1.72 * e); const n = Math.round(W / (e * 4)); for (let i = 0; i <= n; i++) for (const y of [e * .42, H - e * .42]) flake(c, i / n * (W - e) + e * .5, y, e * .22, '#fff', e * .07); }
  else if (id === 'c-givre') { const r = mulberry32(6); bar('rgba(205,236,255,.75)'); c.fillStyle = 'rgba(236,249,255,.92)'; const spike = (x, y, dx, dy) => { const l = e * (.35 + r() * .95), w = e * .34; c.beginPath(); c.moveTo(x - dy * w, y - dx * w); c.lineTo(x + dx * l, y + dy * l); c.lineTo(x + dy * w, y + dx * w); c.fill(); }; for (let x = 0; x < W; x += e * .6) { spike(x, e * .9, 0, 1); spike(x, H - e * .9, 0, -.6); } for (let y = 0; y < H; y += e * .7) { spike(e * .9, y, .7, 0); spike(W - e * .9, y, -.7, 0); } }
  else if (id === 'c-kraft') { bar('#c79a62'); c.fillStyle = 'rgba(110,72,34,.28)'; const r = mulberry32(3); for (let i = 0; i < 160; i++) { const s = r() < .5; c.fillRect(s ? r() * W : (r() < .5 ? 0 : W - e) + r() * e, s ? (r() < .5 ? 0 : H - e) + r() * e : r() * H, e * .12, e * .05); } c.setLineDash([e * .5, e * .28]); c.lineCap = 'round'; c.strokeStyle = '#fff'; c.lineWidth = e * .18; c.strokeRect(e * .5, e * .5, W - e, H - e); c.setLineDash([e * .16, e * .62]); c.strokeStyle = RED; c.strokeRect(e * .5, e * .5, W - e, H - e); }
  c.restore();
}

/* ---------- coffre : à la couleur de sa rareté ; open : 0 → 1 ; posé en (0, 0), large de 64 ---------- */
export function drawChest(c, rank, open, t) {
  const r = RAR[rank], g = c.createLinearGradient(0, -30, 0, 0); g.addColorStop(0, r.color); g.addColorStop(1, r.dark); c.save(); c.lineJoin = 'round';
  c.fillStyle = 'rgba(0,10,18,.4)'; c.beginPath(); c.ellipse(0, 1, 38, 5, 0, 0, TAU); c.fill();
  if (open > 0) { const b = c.createLinearGradient(0, -90, 0, -26); b.addColorStop(0, 'rgba(255,255,255,0)'); b.addColorStop(1, r.color); c.globalAlpha = open * .75; c.fillStyle = b; c.beginPath(); c.moveTo(-26, -27); c.lineTo(-58, -100); c.lineTo(58, -100); c.lineTo(26, -27); c.fill(); c.globalAlpha = 1; }
  c.save(); c.translate(0, -28); c.translate(0, -open * 9); c.scale(1, 1 - open * .35);   // le couvercle se lève
  c.beginPath(); c.moveTo(-32, 0); c.quadraticCurveTo(-32, -22, 0, -22); c.quadraticCurveTo(32, -22, 32, 0); c.closePath(); const q = c.createLinearGradient(0, -22, 0, 0); q.addColorStop(0, '#fff'); q.addColorStop(.25, r.color); q.addColorStop(1, r.dark); c.fillStyle = q; c.fill(); c.strokeStyle = 'rgba(6,16,26,.85)'; c.lineWidth = 2.4; c.stroke(); c.fillStyle = GOLD; c.fillRect(-20, -19.4, 6, 19.4); c.fillRect(14, -19.4, 6, 19.4); c.fillStyle = SNOW; c.beginPath(); c.moveTo(-27, -11); c.quadraticCurveTo(-22, -25, 0, -25.4); c.quadraticCurveTo(22, -25, 27, -11); c.quadraticCurveTo(20, -15, 14, -11); c.quadraticCurveTo(6, -17, -2, -12); c.quadraticCurveTo(-12, -17, -17, -10); c.quadraticCurveTo(-22, -14, -27, -11); c.fill(); c.restore();
  rr(c, -32, -28, 64, 28, 5); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(6,16,26,.85)'; c.lineWidth = 2.4; c.stroke(); c.fillStyle = GOLD; c.fillRect(-20, -27, 6, 26); c.fillRect(14, -27, 6, 26); rr(c, -7, -33, 14, 15, 3.4); c.fill(); c.stroke(); disc(c, 0, -27, 2.4, '#4a3208'); c.fillStyle = '#4a3208'; c.fillRect(-1, -26, 2, 5);
  const k = (t * .6) % 1; starP(c, -25, -20, 3.4 * Math.sin(k * Math.PI), '#fff', 4, .25); c.restore();
}
// le corail, monnaie du jeu
export function coralIcon(c, x, y, s) {
  c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = 'round'; c.lineJoin = 'round';
  for (const [col, w] of [['#8f1f35', 5.4], ['#ff6b6b', 3.5], ['#ffb3a6', 1.1]]) { c.strokeStyle = col; c.lineWidth = w; c.beginPath(); c.moveTo(0, 9); c.lineTo(0, -7); c.moveTo(0, 4); c.quadraticCurveTo(-7, 3, -7, -4); c.moveTo(0, 1); c.quadraticCurveTo(7, 0, 7, -6); c.moveTo(-7, 0); c.lineTo(-10, -3); c.moveTo(7, -2); c.lineTo(10, -4); c.stroke(); } c.restore();
}

/* ---------- vignette d'un objet (casier, boutique, pass) : dessinée au centre d'une case W × H ---------- */
export function drawItem(c, id, W, H, t, base = { color: '#5fb8ff', dark: '#1d5a92' }) {
  const it = ITEMS[id], k = Math.min(W, H); if (!it || k < 2) return; c.save();
  const me = (fit, s = k / 46, y = .84, o = {}) => { c.translate(W / 2 - s, H * y); drawLook(c, { ...base, ...o.look, fit }, 1, s, t, o); };
  if (it.slot === 'color') me({}, k / 40, .84, { look: { color: it.hex, dark: it.dk } });
  else if (it.slot === 'pet') { const z = k / (id === 'p-renne' ? 25 : id === 'p-mini' ? 22 : 20); c.translate(W / 2, H * .82); c.scale(z, z); drawPet(c, id, t, 1, 0); }
  else if (it.slot === 'dance') me({ head: id === 'd-chapeau' ? 'a-bonnet' : null }, k / 74, .86, { dance: id, dt: t });
  else if (it.slot === 'badge') { const w = W * .86, h = Math.min(H * .34, w * .3), x = (W - w) / 2, y = (H - h) / 2; drawBadge(c, id, x, y, w, h, t); rr(c, x, y, w, h, h / 2); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.5, h * .06); c.stroke(); }
  else if (it.slot === 'frame') { const w = W * .82, h = Math.min(H * .74, w * .7); c.translate((W - w) / 2, (H - h) / 2); c.fillStyle = '#2b8e96'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9cf9c'; c.fillRect(0, h * .72, w, h * .28); drawFrame(c, id, w, h, k * .09, t); }
  else if (it.slot === 'trail') { const s = k / 52; c.translate(W * .64, H * .8); for (let i = 0; i < 7; i++) { const a = ((t * .9 + i / 7) % 1); c.save(); c.translate(-(8 + a * 34) * s, 0); c.scale(s * 1.25, s * 1.25); drawPuff(c, id, a, (i * .37) % 1, 1); c.restore(); } drawLook(c, { ...base, fit: {} }, 1, s, t, { wag: Math.sin(t * 8) * 3 }); }
  else if (it.slot === 'body') me({ body: id }, k / (it.id === 's-casse' ? 50 : 40), .88);
  else me({ [it.slot]: id }, k / (it.slot === 'head' ? 48 : 38), it.slot === 'head' ? .92 : .88);
  c.restore();
}
