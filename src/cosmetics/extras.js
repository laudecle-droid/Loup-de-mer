import { CARTES, ITEMS, MAP_SKIN, RAR } from './catalog.js';
import { drawFit, drawPet, form, mix } from './draw.js';
import { mulberry32, rr } from '../core/util.js';
// Le reste de la personnalisation : danses, traînées, blasons, cadres, coffres, icône d'un objet.
const TAU = Math.PI * 2, RED = '#d8343f', SNOW = '#f7fbff', GOLD = '#ffc93d';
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
  drawFit(c, flyHat ? { ...f, head: null } : f, L.color, L.dark, g, { sx, sy, wag: o.wag, t, game: o.game });
  if (flyHat) { c.translate(0, p.hat.y * s - 26 * s); c.rotate(p.hat.rot); c.translate(0, 26 * s); drawFit(c, { head: f.head, ghost: true }, L.color, L.dark, g, { sx: s, sy: s, t }); }
  if (p && p.over) { c.scale(s * face, s); p.over(c); }
  c.restore();
}

/* ---------- traînées : des petites choses lâchées derrière les pieds, avec leur poids. Elles partent vers le haut et l'arrière, l'air les
   freine, elles retombent et se posent. t : âge en secondes ; q : hasard fixe ; dir : sens de la course ; drop : distance jusqu'au sol ---------- */
// v : départ (négatif = vers le haut), g : pesanteur, vt : vitesse de chute maximale, vx : recul, sw : balancement, life : durée
const BIT = { 't-flocon': { v: -55, g: 320, vt: 46, vx: 26, sw: 5, life: 1.5 }, 't-bulle': { v: -8, g: -70, vt: -46, vx: 14, sw: 3, life: 1.2 }, 't-miettes': { v: -150, g: 1000, vt: 420, vx: 60, sw: 0, life: 1.1 },
  't-confettis': { v: -205, g: 950, vt: 92, vx: 54, sw: 6, life: 1.6 }, 't-rubans': { v: -165, g: 800, vt: 120, vx: 48, sw: 4, life: 1.5 }, 't-givre': { v: -70, g: 260, vt: 30, vx: 34, sw: 3, life: 1.7 }, 't-pas': { v: 0, g: 1, vt: 1, vx: 0, sw: 0, life: 1.6 } };
export const TRAIL_LIFE = Object.fromEntries(Object.entries(BIT).map(([k, o]) => [k, o.life]));
export function drawPuff(c, id, t, q, dir, drop = 0) {
  const o = BIT[id]; if (!o || t < 0 || t >= o.life) return;
  const k = t / o.life, e = o.g / o.vt, v0 = o.v * (.65 + q * .7), fall = u => o.vt * u + (v0 - o.vt) * (1 - Math.exp(-e * u)) / e; let y = id === 't-pas' ? 0 : fall(t) - 2, x = -dir * o.vx * (.5 + ((q * 7) % 1)) * (1 - Math.exp(-3 * t)) / 3 + Math.sin(t * 7 + q * 9) * o.sw * Math.min(1, t * 2), still = false;
  if (y >= drop) {   // au sol : on cherche quand il s'est posé, il n'y bouge plus (la miette rebondit une fois)
    let u = t; for (let i = 0; i < 40 && u > 0 && fall(u) - 2 > drop; i++) u -= o.life / 40; still = true; const n = t - u; x += Math.sin(u * 7 + q * 9) * o.sw * Math.min(1, u * 2) - Math.sin(t * 7 + q * 9) * o.sw * Math.min(1, t * 2);
    y = drop - (id === 't-miettes' && n < .16 ? Math.sin(n / .16 * Math.PI) * 4 : 0); t = u;
  }
  c.save(); c.globalAlpha *= Math.min(1, (1 - k) * 3); c.translate(x, y);
  if (id === 't-flocon') { flake(c, 0, -2, 2.9, 'rgba(60,120,190,.55)', 2.1, t * 1.6 + q * 6); flake(c, 0, -2, 2.9, '#fff', 1.1, t * 1.6 + q * 6); }
  else if (id === 't-givre') { const r = 2 + q * 2.4, a = t * 2.2 * (q < .5 ? 1 : -1) + q * 6; c.translate(0, -2); c.save(); c.globalAlpha *= .4; disc(c, 0, 0, r * 1.5, '#9fe2ff'); c.restore(); c.rotate(a); c.fillStyle = q < .4 ? '#d9b6ff' : '#e8fbff'; c.strokeStyle = 'rgba(60,140,210,.8)'; c.lineWidth = .5; c.beginPath(); for (let i = 0; i < 8; i++) { const R = i % 2 ? r * .34 : r * 1.25; c.lineTo(Math.cos(i * Math.PI / 4) * R, Math.sin(i * Math.PI / 4) * R); } c.closePath(); c.fill(); c.stroke(); }
  else if (id === 't-bulle') { const R = 1.8 + q * 2 + k; disc(c, 0, 0, R, 'rgba(150,225,255,.4)'); c.strokeStyle = '#eafcff'; c.lineWidth = .9; c.beginPath(); c.arc(0, 0, R, 0, TAU); c.stroke(); disc(c, -R * .35, -R * .4, R * .26, '#fff'); }
  else if (id === 't-miettes') disc(c, 0, -1.2, 1.4 + q * .9, q < .5 ? '#b56a2c' : '#f0bd85');
  else if (id === 't-confettis') { c.translate(0, -1); if (still) c.scale(1, .45); c.rotate(t * 7 * (q < .5 ? 1 : -1) + q * 6); c.scale(1, still ? 1 : .35 + .65 * Math.abs(Math.cos(t * 9 + q * 5))); c.fillStyle = ['#ff5a5a', GOLD, '#5fe08a', '#5fb8ff'][q * 4 | 0]; c.fillRect(-2, -1.3, 4, 2.6); }
  else if (id === 't-rubans') { c.strokeStyle = q < .5 ? RED : GOLD; c.lineWidth = 1.6; c.lineCap = 'round'; c.rotate(still ? 0 : -dir * (.9 - k)); c.beginPath(); for (let i = 0; i <= 7; i++) c.lineTo((i - 3.5) * 1.6, -1 + Math.sin(i * 1.15 + t * 8 + q * 4) * (still ? .7 : 2)); c.stroke(); }
  else if (id === 't-pas') { c.fillStyle = 'rgba(235,245,255,.9)'; c.beginPath(); c.ellipse(0, -.4, 3, 1, 0, 0, TAU); c.fill(); }
  c.restore();
}
// aperçu (casier, boutique) : une traînée qui coule de droite à gauche, sol à 0
export function drawTrail(c, id, t, far = 30) { const L = BIT[id].life; for (let i = 0; i < 9; i++) { const a = (t / L + i / 9) % 1, n = Math.floor(t / L + i / 9); c.save(); c.translate(-6 - a * far, 0); drawPuff(c, id, a * L, ((i * .37 + n * .61) % 1), 1); c.restore(); } }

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
  const r = RAR[rank], W = { w: 7, lw: 2.2 }, gold = (d, w = 3) => form(c, d, GOLD, { w, lw: 1.6 }); c.save();
  c.fillStyle = 'rgba(0,10,18,.4)'; c.beginPath(); c.ellipse(0, 1, 40, 5.5, 0, 0, TAU); c.fill();
  if (open > 0) { const b = c.createLinearGradient(0, -96, 0, -24); b.addColorStop(0, r.color + '00'); b.addColorStop(1, r.color); c.globalAlpha = open * .8; c.fillStyle = b; c.beginPath(); c.moveTo(-28, -26); c.lineTo(-60, -104); c.lineTo(60, -104); c.lineTo(28, -26); c.fill(); c.globalAlpha = 1; form(c, 'M-31 -30 L31 -30 L27 -20 L-27 -20 Z', '#2a1a10', { lw: 0, lo: 0 }); for (let i = 0; i < 9; i++) disc(c, -24 + i * 6, -27 - (i % 3) * 2, 3.4, i % 2 ? '#ffe08a' : GOLD); }
  c.save(); c.translate(0, -26 - open * 15); c.scale(1, 1 - open * .3);   // le couvercle se lève
  form(c, 'M-34 1 L-34 -7 Q-33 -25 -14 -25 L14 -25 Q33 -25 34 -7 L34 1 Z', r.color, W); line2(c, 'M-33 -8 Q0 -13 33 -8', mix(r.color, -.3), 1.4);
  gold('M-23 1 L-23 -23.6 L-15 -25 L-15 1 Z M15 1 L15 -25 L23 -23.6 L23 1 Z'); for (const x of [-19, 19]) for (const y of [-19, -4]) disc(c, x, y, 1.3, '#8a5a08');
  form(c, 'M-31 -12 Q-33 -28 -14 -29.4 Q0 -32 14 -29.4 Q33 -28 31 -12 Q28 -8.6 24.4 -13 Q21 -18 17 -12.6 Q13.6 -7 9.6 -13.4 Q5 -18.6 1 -13 Q-3.4 -6.6 -8 -13.6 Q-12 -19 -16 -13 Q-20 -8 -23.6 -13 Q-27.6 -17.6 -31 -12 Z', SNOW, { w: 5, lw: 1.5, lo: .12, hi: .9, line: '#8c9cc2' }); c.restore();
  form(c, 'M-33 -26 L33 -26 L31 -3 Q30.6 0 27.6 0 L-27.6 0 Q-30.6 0 -31 -3 Z', r.color, W); line2(c, 'M-31.6 -13 H31.6', mix(r.color, -.3), 1.4);
  gold('M-23 -26 L-15 -26 L-15 0 L-22 0 Z M15 -26 L23 -26 L22 0 L15 0 Z'); for (const x of [-19, 19]) for (const y of [-21, -5]) disc(c, x, y, 1.3, '#8a5a08');
  gold('M-33.6 -28 H33.6 V-23.4 H-33.6 Z', 2.4); gold('M-8 -32 Q-8 -34 -6 -34 L6 -34 Q8 -34 8 -32 L8 -20 Q7 -14.6 0 -13 Q-7 -14.6 -8 -20 Z', 3); disc(c, 0, -26, 3, '#4a2f06'); c.fillStyle = '#4a2f06'; c.beginPath(); c.moveTo(-1.4, -25); c.lineTo(1.4, -25); c.lineTo(2.2, -18.6); c.lineTo(-2.2, -18.6); c.fill();
  const k = (t * .6) % 1; starP(c, -26, -20, 4 * Math.sin(k * Math.PI), '#fff', 4, .2); c.restore();
}
const line2 = (c, d, s, w) => { c.strokeStyle = s; c.lineWidth = w; c.stroke(new Path2D(d)); };

/* ---------- la monnaie : une pièce émaillée bleue, un corail orange en relief ; rayon ≈ 11 × s ---------- */
const CORAL = 'M.2 8.2 C.6 4 -.4 1.6 .1 -1.4 C.4 -4 .2 -5.6 .6 -7.4 M.1 3.8 C-2.6 3.4 -5 2.2 -5.2 -.8 C-5.3 -2.6 -5 -3.6 -5.8 -5 M-5 .4 C-6.4 .2 -7.2 -.6 -7.6 -1.8 M.1 1 C2.8 .8 4.8 -.4 5 -3 C5 -4.4 4.8 -5 5.4 -6.2 M4.6 -1.2 C6.2 -1.2 7.2 -1.8 7.7 -3.2 M.4 -3 C-1 -3.6 -1.9 -4.4 -2.1 -5.8 M.4 -4.4 C1.6 -5 2.2 -5.8 2.4 -6.8';
let coralP = null;
export function coralIcon(c, x, y, s, t = 0) {
  coralP = coralP || new Path2D(CORAL); c.save(); c.translate(x, y); c.scale(s, s); c.lineCap = c.lineJoin = 'round';
  disc(c, 0, .9, 11.6, '#7a3d06'); let g = c.createLinearGradient(-8, -11, 8, 11); g.addColorStop(0, '#fff0b0'); g.addColorStop(.45, '#ffc93d'); g.addColorStop(1, '#c87a12'); disc(c, 0, 0, 11.6, g);   // tranche et bord doré
  disc(c, 0, 0, 9.9, '#0a2f78'); g = c.createRadialGradient(-3, -4.4, 1, 0, 0, 10.4); g.addColorStop(0, '#49b8ff'); g.addColorStop(.55, '#1668d8'); g.addColorStop(1, '#0c3a96'); disc(c, 0, .25, 9.4, g);   // émail bleu
  c.save(); c.translate(0, .1); c.scale(.9, .9);
  for (const [dx, dy, col, w] of [[.5, .9, 'rgba(3,18,60,.55)', 3.7], [0, 0, '#8e2406', 3.5], [0, 0, '#ff7a2b', 2.35], [-.35, -.4, '#ffb169', .85]]) { c.save(); c.translate(dx, dy); c.strokeStyle = col; c.lineWidth = w; c.stroke(coralP); c.restore(); }
  c.restore(); c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = .8; c.beginPath(); c.arc(0, 0, 10.75, Math.PI * 1.08, Math.PI * 1.5); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.5)'; c.lineWidth = 1.1; c.beginPath(); c.arc(0, .2, 8.3, Math.PI * 1.12, Math.PI * 1.42); c.stroke();
  if (t) { c.beginPath(); c.arc(0, 0, 11.6, 0, TAU); c.clip(); const X = -26 + (t * 16) % 74; c.fillStyle = 'rgba(255,255,255,.32)'; c.beginPath(); c.moveTo(X, -12); c.lineTo(X + 5, -12); c.lineTo(X - 3, 12); c.lineTo(X - 8, 12); c.fill(); }
  c.restore();
}
// un tas de pièces, d'autant plus haut que le gain est gros
export function drawCoins(c, n, x, y, s, t) {
  const L = n >= 30 ? [[-8.4, 5], [8.4, 5], [0, 7.4], [-4.4, -5.6], [4.6, -5.8], [0, -1]] : n >= 10 ? [[-5.6, -2.4], [5.8, -1.6], [0, 4]] : [[0, 0]], k = n >= 30 ? .6 : n >= 10 ? .72 : 1; L.forEach(([a, b], i) => coralIcon(c, x + a * s, y + b * s, s * k, i === L.length - 1 ? t : 0));
}

/* ---------- la pelle de la Déneigeuse : manche de (-14, 0) à (21, 0), lame au bout ; id : la dorée, sinon la rouge ---------- */
export function drawSpade(c, id, t) {
  const or = id === 'l-or', [ln, hd, bl] = or ? ['#7a4a05', '#ffe28a', '#ffc93d'] : ['#5c2f22', '#c98a55', '#d6404a'];
  c.lineCap = 'round'; c.strokeStyle = ln; c.lineWidth = 5.4; c.beginPath(); c.moveTo(-13, 0); c.lineTo(21, 0); c.stroke(); c.strokeStyle = hd; c.lineWidth = 3; c.stroke(); c.strokeStyle = ln; c.lineWidth = 3.4; c.beginPath(); c.moveTo(-14, -4); c.lineTo(-14, 4); c.stroke();
  if (or) { const g = c.createLinearGradient(18, -8, 38, 9); g.addColorStop(0, '#fff3b8'); g.addColorStop(.5, bl); g.addColorStop(1, '#d98a12'); c.fillStyle = g; } else c.fillStyle = bl;
  c.strokeStyle = or ? ln : '#6b1a2c'; c.lineWidth = 1.8; c.beginPath(); c.moveTo(17, -5); c.lineTo(35, -8); c.quadraticCurveTo(40, 1, 37, 9); c.lineTo(19, 6); c.closePath(); c.fill(); c.stroke(); c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(21, -2.5); c.lineTo(34, -4.5); c.stroke();
  if (or) { const k = (t * .7) % 2; if (k < 1) { c.save(); c.translate(24 + k * 9, -3 + k * 4); c.rotate(k * 2); c.fillStyle = '#fff'; const r = Math.sin(k * Math.PI) * 5; c.beginPath(); for (let i = 0; i < 8; i++) c.lineTo(Math.cos(i * Math.PI / 4) * (i % 2 ? r * .22 : r), Math.sin(i * Math.PI / 4) * (i % 2 ? r * .22 : r)); c.fill(); c.restore(); } }
}
/* ---------- vignette d'un objet (casier, boutique, pass) : dessinée au centre d'une case W × H ---------- */
export function drawItem(c, id, W, H, t, base = { color: '#5fb8ff', dark: '#1d5a92' }) {
  if (id === MAP_SKIN.id) id = CARTES[Math.floor(t / 1.5) % 3];   // ses trois modèles, tour à tour
  const it = ITEMS[id], k = Math.min(W, H); if (!it || k < 2) return; c.save();
  const me = (fit, s = k / 46, y = .84, o = {}) => { c.translate(W / 2 - s * (it.slot === 'neck' || it.slot === 'head' && id !== 'a-casquette' ? 0 : 1), H * y); drawLook(c, { ...base, ...o.look, fit }, 1, s, t, o); };
  if (it.slot === 'color') me({}, k / 40, .84, { look: { color: it.hex, dark: it.dk } });
  else if (it.slot === 'pelle') { const z = k / 66; c.translate(W * .5, H * .52); c.rotate(-.7); c.scale(z, z); c.translate(-10, 0); drawSpade(c, id, t); }
  else if (it.slot === 'pet') { const z = k / (id === 'p-renne' ? 27 : id === 'p-mini' ? 23 : 22); c.translate(W / 2, H * .82); c.scale(z, z); drawPet(c, id, t, 1, 0); }
  else if (it.slot === 'dance') me({ head: id === 'd-chapeau' ? 'a-bonnet' : null }, k / (id === 'd-feu' || id === 'd-chapeau' ? 72 : 56), .88, { dance: id, dt: t });
  else if (it.slot === 'badge') { const w = W * .86, h = Math.min(H * .34, w * .3), x = (W - w) / 2, y = (H - h) / 2; drawBadge(c, id, x, y, w, h, t); rr(c, x, y, w, h, h / 2); c.strokeStyle = '#fff'; c.lineWidth = Math.max(1.5, h * .06); c.stroke(); }
  else if (it.slot === 'frame') { const w = W * .82, h = Math.min(H * .74, w * .7); c.translate((W - w) / 2, (H - h) / 2); c.fillStyle = '#2b8e96'; c.fillRect(0, 0, w, h); c.fillStyle = '#d9cf9c'; c.fillRect(0, h * .72, w, h * .28); drawFrame(c, id, w, h, k * .09, t); }
  else if (it.slot === 'trail') { const s = k / 52; c.save(); c.translate(W * .74, H * .72); c.scale(s * 1.25, s * 1.25); drawTrail(c, id, t, 34); c.restore(); c.translate(W * .74, H * .72); drawLook(c, { ...base, fit: {} }, 1, s, t, { wag: Math.sin(t * 8) * 3 }); }
  else if (it.slot === 'body') me({ body: id }, k / (it.id === 's-casse' ? 50 : it.skin ? 43 : 38), .9);
  else me({ [it.slot]: id }, k / (['a-berger', 'a-aureole', 'a-persapin', 'a-cheminee'].includes(id) ? 51 : it.slot === 'head' ? 45 : 36), it.slot === 'head' ? .94 : .9);
  c.restore();
}
