import { BULBS, car, fir, house, lamp } from '../maps/cour.js';
import { TREE } from '../maps/epervier.js';
import { gear } from '../render/textures.js';
import { mulberry32, rr } from '../core/util.js';
import { palmTree } from '../render/plants.js';
/* =========================================================
   DÉCORS DU SALON ET MINIATURES : un vrai dessin par carte (pas une capture agrandie), net à toutes les tailles.
   Repère : x = 0 au centre, y = 0 à la ligne du sol (négatif vers le haut, 560 unités jusqu'en haut), demi-largeur w.
   back : le lointain et le monument de la carte ; floor : le sol, dans la matière de la carte, jusqu'à la profondeur D ;
   gloss : force du reflet du décor dans le sol ; air : ce qui flotte (neige, bulles, braises…).
   ========================================================= */
const TAU = Math.PI * 2, TOP = 560;
const lin = (g, x0, y0, x1, y1, st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([k, c]) => q.addColorStop(k, c)); return q; };
const rad = (g, x, y, r, st) => { const q = g.createRadialGradient(x, y, 0, x, y, r); st.forEach(([k, c]) => q.addColorStop(k, c)); return q; };
const box = (g, w, f) => { g.fillStyle = f; g.fillRect(-w, -TOP, 2 * w, TOP + 2); };
const glow = (g, x, y, r, c, a) => { g.fillStyle = rad(g, x, y, r, [[0, `rgba(${c},${a})`], [.35, `rgba(${c},${a * .4})`], [1, `rgba(${c},0)`]]); g.fillRect(x - r, y - r, 2 * r, 2 * r); };
const poly = (g, pts, f) => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); if (f) { g.fillStyle = f; g.fill(); } };
const line = (g, pts, col, lw) => { g.strokeStyle = col; g.lineWidth = lw; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.stroke(); };
const disc = (g, x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const wave = (base, amp, f, ph) => x => base - amp * (Math.sin(x * f + ph) * .6 + Math.sin(x * f * 2.3 + ph * 1.7) * .28 + Math.sin(x * f * 5.1 + ph * 3) * .12);
const hill = (g, w, y, f) => { g.fillStyle = f; g.beginPath(); g.moveTo(-w, 4); for (let x = -w; x <= w + 8; x += 8) g.lineTo(x, y(x)); g.lineTo(w, 4); g.closePath(); g.fill(); };
const cloud = (g, x, y, l, top, under) => { for (const [c, dy] of [[under, 6], [top, 0]]) { g.fillStyle = c; g.beginPath(); const q = mulberry32(Math.abs(Math.round(x * 7 + y)) + 5); for (let i = 0; i < 9; i++) { const k = i / 8, e = Math.sin(Math.PI * (.12 + k * .76)), h = l * .1 * e * (.6 + q() * .7), cx = x + (k - .5) * l * .84, rx = l * .11 * e; g.moveTo(cx + rx, y + dy - h * .7); g.ellipse(cx, y + dy - h * .7, rx, h, 0, 0, TAU); } g.fill(); } };
// sol en perspective : tout fuit vers un point situé 150 unités au-dessus de la ligne du sol
const VP = 150, at = (x, y) => [x * (1 + y / VP), y];
const depth = (D, i, n) => D * Math.pow(i / n, 2);
function ground(g, w, D, st) { g.fillStyle = lin(g, 0, 0, 0, D, st); g.fillRect(-w, 0, 2 * w, D + 2); }
// lames ou dalles qui fuient : bandes de teintes proches, joints fins
function lanes(g, w, D, step, cols, joint, lw, r) {
  const n = Math.ceil(w / step) + 1;
  for (let i = -n; i < n; i++) { const a = i * step, b = a + step; poly(g, [at(a, 0), at(b, 0), at(b, D), at(a, D)], cols[Math.floor(r() * cols.length)]); }
  for (let i = -n; i <= n; i++) line(g, [at(i * step, 0), at(i * step, D)], joint, lw);
}
const shade = (g, w, h, c) => { g.fillStyle = lin(g, 0, 0, 0, h, [[0, c], [1, c.replace(/[\d.]+\)$/, '0)')]]); g.fillRect(-w, 0, 2 * w, h); };

const S = {
  /* ---------------- LA COUR : la maison allumée, le sapin, la rue ---------------- */
  cour: {
    gloss: .16, air: 'snow',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#231650'], [.45, '#5a3a86'], [.8, '#b0668f'], [1, '#f0a58c']])); for (let i = 0; i < 120; i++) disc(g, (r() - .5) * 2 * w, -TOP + r() * 300, .7 + r() * 1.4, `rgba(255,255,255,${.3 + r() * .6})`);
      glow(g, -120, -430, 190, '255,232,214', .5); disc(g, -120, -430, 38, '#fff0df'); hill(g, w, wave(-150, 40, .006, 2), '#8a5790'); hill(g, w, wave(-70, 24, .009, 1), '#c9a3c2');
      const put = (x, k, f) => { g.save(); g.translate(x, 6); g.scale(k, k); f(g); g.restore(); };
      put(310, 1.02, house); g.save(); g.translate(310, -300); for (const s of [-1, 1]) { g.fillStyle = '#fff'; g.beginPath(); g.moveTo(s * 262, 14); g.lineTo(0, -156); g.lineTo(0, -182); g.quadraticCurveTo(s * 130, -94, s * 270, -6); g.closePath(); g.fill(); } g.restore();
      put(-40, 1.15, q => fir(q, 262)); BULBS.forEach(([x, y], i) => { const c = ['255,90,95', '255,208,77', '87,209,140', '95,184,255', '255,154,224'][i % 5], X = -40 + x * 1.15, Y = y * 1.15 + 6; glow(g, X, Y, 26, c, .7); disc(g, X, Y, 5, `rgb(${c})`); }); glow(g, -40, -330, 80, '255,226,122', .7); disc(g, -40, -330, 9, '#ffe27a');
      put(-330, 1.1, car); put(-w * .5 - 190, 1.35, lamp); glow(g, -w * .5 - 138, -298, 190, '255,196,120', .6);
    },
    floor(g, w, D, r) { ground(g, w, D, [[0, '#fff'], [.4, '#ece2f6'], [1, '#b79fd0']]); for (let i = 0; i < 26; i++) { const y = depth(D, 1 + r() * 9, 10), x = (r() - .5) * 2 * w; g.fillStyle = 'rgba(150,120,190,.16)'; g.beginPath(); g.ellipse(x, y, 60 + y * .5, 5 + y * .05, 0, 0, TAU); g.fill(); } } },
  /* ---------------- L'ÉPAVE : le navire couché sur le sable, mâts et voiles déchirées dans les rayons ---------------- */
  epave: {
    gloss: .12, air: 'bubbles',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#aeeedd'], [.22, '#66c4bb'], [.6, '#2b8e96'], [1, '#17606f']])); glow(g, 90, -TOP - 30, 620, '236,255,240', .8);
      // baleine au loin
      g.save(); g.translate(-w * .55 - 40, -395); g.scale(1.25, 1.25); g.fillStyle = 'rgba(30,110,120,.5)'; g.beginPath(); g.moveTo(-120, 6); g.bezierCurveTo(-100, -34, 10, -44, 70, -10); g.quadraticCurveTo(104, 2, 128, -20); g.quadraticCurveTo(152, -32, 168, -26); g.quadraticCurveTo(150, -12, 144, 0); g.quadraticCurveTo(152, 14, 166, 24); g.quadraticCurveTo(140, 24, 126, 8); g.quadraticCurveTo(80, 28, 20, 32); g.bezierCurveTo(-50, 38, -112, 30, -120, 6); g.fill(); g.beginPath(); g.moveTo(-40, 24); g.quadraticCurveTo(-20, 62, 12, 66); g.quadraticCurveTo(2, 42, -4, 26); g.fill(); g.restore();
      hill(g, w, wave(-150, 60, .006, 2), 'rgba(44,132,140,.75)');
      for (const x of [-w + 60, w - 90]) for (let i = 0; i < 3; i++) { const h = 250 - i * 45, X = x + i * 44 * Math.sign(x) * -1; g.fillStyle = 'rgba(34,114,124,.8)'; g.fillRect(X - 11, -h, 22, h); g.fillRect(X - 19, -h - 8, 38, 11); g.fillStyle = 'rgba(160,228,214,.22)'; g.fillRect(X + 3, -h, 4, h); }
      hill(g, w, wave(-70, 40, .009, 1), 'rgba(28,98,110,.85)');
      // rayons
      g.save(); g.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 12; i++) { const x = 90 + (i - 5.5) * 85 + r() * 40, a = (x - 90) * .75, q = 22 + r() * 34; g.fillStyle = lin(g, 0, -TOP, 0, -20, [[0, 'rgba(214,255,238,.17)'], [1, 'rgba(214,255,238,0)']]); poly(g, [[x - q * .3, -TOP], [x + q * .3, -TOP], [x + a + q, 0], [x + a - q, 0]]); g.fill(); }
      g.restore();
      // le navire : mâts, vergues et voiles d'abord, coque devant
      const mast = (x, top, lw) => { g.fillStyle = lin(g, x - lw, 0, x + lw, 0, [[0, '#2f2a26'], [.4, '#76583c'], [1, '#33271f']]); poly(g, [[x - lw / 2, -120], [x - lw * .34, top], [x + lw * .34, top], [x + lw / 2, -120]]); g.fill(); };
      const yard = (x, y, l) => { g.fillStyle = lin(g, 0, y - 5, 0, y + 6, [[0, '#9a6e44'], [1, '#4b3322']]); rr(g, x - l, y - 5, 2 * l, 11, 5); g.fill(); };
      const sail = (x, y, l, h, k) => { g.fillStyle = lin(g, x - l, y, x + l, y + h, [[0, '#e3ead6'], [.5, '#c3d3c2'], [1, '#86aaa2']]); g.beginPath(); g.moveTo(x - l * .92, y); g.lineTo(x + l * .92, y); g.quadraticCurveTo(x + l * .8, y + h * .5, x + l * .98, y + h * .82); for (let i = 1; i <= 8; i++) g.lineTo(x + l * (.98 - i * .235), y + h * (i % 2 ? .98 - (i * k % .3) : .74 + (i * k % .16))); g.quadraticCurveTo(x - l * .8, y + h * .5, x - l * .92, y); g.fill(); g.strokeStyle = 'rgba(70,110,108,.35)'; g.lineWidth = 2; for (const q of [-.45, 0, .45]) { g.beginPath(); g.moveTo(x + l * q, y + 4); g.quadraticCurveTo(x + l * q * .9, y + h * .4, x + l * q, y + h * .68); g.stroke(); } g.fillStyle = 'rgba(38,110,118,.75)'; g.beginPath(); g.ellipse(x + l * .3, y + h * .36, l * .1, h * .12, .5, 0, TAU); g.fill(); };
      for (const [a, b] of [[[-150, -505], [-440, -170]], [[-150, -505], [130, -200]], [[130, -470], [470, -290]], [[130, -470], [-150, -200]]]) line(g, [a, b], 'rgba(24,60,64,.6)', 2);
      mast(-150, -520, 24); mast(130, -485, 21);
      sail(-150, -432, 112, 170, .37); sail(130, -398, 98, 150, .61); yard(-150, -436, 124); yard(130, -402, 108); yard(-150, -490, 58);
      g.fillStyle = '#5b4029'; poly(g, [[-184, -470], [-116, -470], [-124, -448], [-176, -448]]); g.fill();
      g.fillStyle = '#f2f6ee'; g.beginPath(); g.moveTo(130, -484); g.quadraticCurveTo(158, -498, 186, -482); g.lineTo(184, -448); g.quadraticCurveTo(156, -462, 130, -448); g.fill();
      const hull = () => { g.beginPath(); g.moveTo(-500, 4); g.lineTo(-478, -150); g.lineTo(-440, -196); g.lineTo(-410, -168); g.lineTo(-372, -206); g.lineTo(-330, -176); g.quadraticCurveTo(0, -160, 250, -196); g.quadraticCurveTo(410, -226, 520, -318); g.quadraticCurveTo(480, -140, 330, 4); g.closePath(); };
      hull(); g.fillStyle = lin(g, 0, -300, 0, 0, [[0, '#6c4c35'], [.45, '#4a3a33'], [1, '#22424b']]); g.fill();
      g.save(); hull(); g.clip(); for (let i = 0; i < 9; i++) { g.strokeStyle = 'rgba(12,26,32,.45)'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(-520, -175 + i * 24); g.quadraticCurveTo(80, -150 + i * 23, 540, -300 + i * 40); g.stroke(); }
      for (let i = 0; i < 26; i++) { g.fillStyle = 'rgba(86,150,110,.32)'; g.beginPath(); g.ellipse(-480 + r() * 960, -r() * 170, 8 + r() * 18, 4 + r() * 7, 0, 0, TAU); g.fill(); } g.restore();
      g.strokeStyle = '#8a6040'; g.lineWidth = 11; g.lineJoin = 'round'; g.beginPath(); g.moveTo(-330, -178); g.quadraticCurveTo(0, -162, 250, -198); g.quadraticCurveTo(410, -228, 520, -320); g.stroke();
      for (const x of [-360, -230, -100, 30, 160, 290]) { const y = -104 - Math.max(0, x) * .1; g.fillStyle = '#0f2a32'; rr(g, x - 17, y - 14, 34, 28, 4); g.fill(); g.strokeStyle = '#8a6040'; g.lineWidth = 4; g.stroke(); }
      // coraux et algues au premier plan, de chaque côté
      const coral = (x, h, c) => { g.strokeStyle = c; g.lineCap = 'round'; const br = (X, Y, a, l, lw) => { if (l < 13) return; const x2 = X + Math.cos(a) * l, y2 = Y + Math.sin(a) * l; g.lineWidth = lw; g.beginPath(); g.moveTo(X, Y); g.lineTo(x2, y2); g.stroke(); br(x2, y2, a - .45, l * .72, lw * .74); br(x2, y2, a + .4, l * .68, lw * .74); }; br(x, 6, -Math.PI / 2, h, h * .24); };
      const kelp = (x, h, c) => { const ph = r() * 6; g.strokeStyle = c; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, 6); for (let y = 0; y <= h; y += 8) g.lineTo(x + Math.sin(y * .022 + ph) * 13, -y); g.stroke(); g.fillStyle = c; for (let y = 22; y < h; y += 16) { const s = (y / 16 | 0) % 2 ? 1 : -1; g.beginPath(); g.ellipse(x + Math.sin(y * .022 + ph) * 13 + s * 10, -y - 4, 12, 4, s * -.55, 0, TAU); g.fill(); } };
      for (let i = 0; i < 9; i++) { kelp(-w + 10 + r() * w * .3, 130 + r() * 220, i % 2 ? '#1f7f68' : '#176655'); kelp(w - 10 - r() * w * .26, 110 + r() * 190, i % 2 ? '#1f7f68' : '#176655'); }
      coral(w * .72, 58, '#d8574f'); coral(w * .86, 42, '#f08a5d'); coral(-w * .8, 48, '#d8574f'); coral(-w * .64, 34, '#e9a45f');
    },
    floor(g, w, D, r) {
      ground(g, w, D, [[0, '#d9cf9c'], [.16, '#c0c096'], [.5, '#6f9688'], [1, '#1d4c58']]);
      for (let i = 0; i < 22; i++) { const y = depth(D, i + 1, 23), a = 3 + y * .03; g.strokeStyle = `rgba(226,240,200,${.2 - i * .004})`; g.lineWidth = 1.5 + y * .012; g.beginPath(); for (let x = -w; x <= w; x += 14) g.lineTo(x, y + Math.sin(x * (.03 - i * .0009) + i * 1.9) * a); g.stroke(); }
      for (let i = 0; i < 26; i++) { const y = depth(D, 1 + r() * 9, 10), x = (r() - .5) * 2 * w, s = 2 + y * .02; g.fillStyle = r() < .5 ? 'rgba(240,235,205,.55)' : 'rgba(30,70,78,.5)'; g.beginPath(); g.ellipse(x, y, s * 1.5, s * .7, 0, 0, TAU); g.fill(); }
      const x = Math.min(w * .62, 560), s = 1.15; g.save(); g.translate(x, 26); g.scale(s, s);   // le coffre
      g.fillStyle = 'rgba(8,34,40,.4)'; g.beginPath(); g.ellipse(0, 4, 62, 10, 0, 0, TAU); g.fill(); g.fillStyle = '#6b4327'; g.beginPath(); g.moveTo(-46, -34); g.quadraticCurveTo(-40, -76, 6, -74); g.quadraticCurveTo(48, -72, 46, -38); g.fill(); g.fillStyle = '#ffd45e'; for (let i = 0; i < 15; i++) { g.beginPath(); g.ellipse(-38 + i * 5.6, -36 - Math.sin(i / 14 * Math.PI) * 13, 8, 5.5, 0, 0, TAU); g.fill(); } g.fillStyle = '#8a5833'; rr(g, -48, -36, 96, 40, 5); g.fill(); g.fillStyle = '#d9a83e'; for (const q of [-40, -5, 30]) g.fillRect(q, -36, 10, 40); g.restore();
    } },

  /* ---------------- LES FAVELAS : promenade en mosaïque, maisons empilées, baie et grands rochers au couchant ---------------- */
  favelas: {
    gloss: .1, air: 'birds',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#4f8fcf'], [.32, '#a9c8d8'], [.58, '#fbd7a0'], [.82, '#f9ab75'], [1, '#ee8a6a']])); glow(g, 120, -300, 460, '255,236,190', .95); disc(g, 120, -300, 44, '#fff6dc');
      for (const [x, y, l] of [[-.8, -470, 330], [-.25, -505, 260], [.5, -480, 360], [.95, -410, 280], [-.5, -395, 210]]) cloud(g, x * w, y, l, 'rgba(255,244,228,.85)', 'rgba(244,160,130,.55)');
      g.fillStyle = lin(g, 0, -190, 0, -40, [[0, '#f7cf9e'], [1, '#c98f8e']]); g.fillRect(-w, -190, 2 * w, 190); g.fillStyle = 'rgba(255,246,214,.75)'; for (let i = 0; i < 40; i++) { const y = -186 + r() * 80, l = 10 + r() * 40; g.fillRect(120 - l / 2 + (r() - .5) * (40 + (y + 190) * 2.4), y, l, 2.2); }
      // les grands rochers de la baie
      const rock = (x, h, l, lean, c, d) => { g.fillStyle = lin(g, x - l, 0, x + l, 0, [[0, d], [.65, c], [1, '#f2b893']]); g.beginPath(); g.moveTo(x - l * 1.5, -170); g.bezierCurveTo(x - l * .85, -180, x - l * .75 + lean, -h, x + lean, -h); g.bezierCurveTo(x + l * .62 + lean, -h, x + l * .6, -200, x + l * 1.6, -170); g.fill(); };
      rock(330, 250, 130, -8, '#c98b80', '#a96f74'); rock(230, 385, 68, 14, '#bf7d76', '#935d69'); rock(-60, 235, 110, 10, '#cf9486', '#b27b7c');
      const HO = ['#e8604f', '#f2b23f', '#3fa39a', '#e98a4a', '#f4dca4', '#8d6cb0', '#5a9fc4', '#e27a94'], hz = (c, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(c), B = p('#f5b98d'); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };
      // la colline habitée : des maisons serrées, du plus pâle au plus vif, qui descendent vers le milieu
      const slope = (y, haze, s, seed) => { const q = mulberry32(seed); hill(g, w, y, hz('#9c5a55', haze)); for (let row = 0; row < 16; row++) for (let x = -w - 10; x < w + 10; x += s * (.8 + q() * .3)) {
        const yb = y(x) + s * .7 * (row + 1); if (yb > 10) continue; if (q() < .1) { g.fillStyle = hz('#5f8f57', haze); g.beginPath(); g.ellipse(x + s * .4, yb - s * .3, s * .6, s * .45, 0, 0, TAU); g.fill(); continue; }
        const a = s * (.72 + q() * .35), h = s * (.65 + q() * .5); g.fillStyle = hz(HO[q() * HO.length | 0], haze); g.fillRect(x, yb - h, a, h); g.fillStyle = `rgba(90,35,50,${.32 * (1 - haze)})`; g.fillRect(x, yb - h, a * .28, h); g.fillStyle = hz(q() < .5 ? '#8f4638' : '#efe2d2', haze); g.fillRect(x - 1, yb - h - 3, a + 2, 4); g.fillStyle = q() < .4 ? '#ffe89a' : `rgba(70,35,48,${.6 * (1 - haze)})`; g.fillRect(x + a * .42, yb - h * .7, a * .18, h * .3); if (s > 20) g.fillRect(x + a * .7, yb - h * .7, a * .16, h * .3); } };
      const V = (a, b, k) => x => -a - b * Math.pow(Math.min(1.2, Math.abs(x - 110) / Math.max(w, 420)), k) - 10 * Math.sin(x * .02);
      slope(V(96, 300, 1.2), .52, 20, 21);
      // téléphérique
      const hillY = V(96, 300, 1.2); for (const [k, y] of [[-.3, -330], [.55, -372]]) { const x = k * w, b = Math.max(y + 60, hillY(x) + 14), l = 8 + (b - y) * .06; line(g, [[x - l, b], [x - 3, y], [x + 3, y], [x + l, b]], '#6b4350', 3.4); for (let q = 1; q < 6; q++) { const t = q / 6, z = 3 + (l - 3) * t; line(g, [[x - z, y + (b - y) * t], [x + z, y + (b - y) * (t - .12)]], '#6b4350', 1.8); } line(g, [[x - 16, y], [x + 16, y]], '#6b4350', 4); }
      line(g, [[-w, -430], [-w * .3, -330], [w * .55, -372], [w, -470]], 'rgba(80,45,58,.75)', 2.4); for (const [x, y, c] of [[-.58, -370, '#e8604f'], [.12, -350, '#f2b23f'], [.8, -426, '#3fa39a']]) { line(g, [[x * w, y], [x * w, y + 13]], '#503040', 2.4); g.fillStyle = c; rr(g, x * w - 20, y + 13, 40, 27, 7); g.fill(); g.fillStyle = '#fff3cf'; g.fillRect(x * w - 14, y + 18, 28, 9); }
      slope(V(44, 235, 1.5), .22, 34, 33);
      // les deux façades du premier plan, comme sur la carte : étages décalés, dalles de béton, escalier de tuiles, linge
      const front = (sx) => { g.save(); g.scale(sx, 1); const x0 = Math.min(w, 960), fl = [[x0 - 270, 300, 0, 128, sx > 0 ? '#e8604f' : '#f2b23f'], [x0 - 210, 300, 128, 112, sx > 0 ? '#f0a24c' : '#5a9fc4'], [x0 - 140, 260, 240, 104, sx > 0 ? '#3fa39a' : '#e27a94'], [x0 - 90, 220, 344, 84, sx > 0 ? '#f4dca4' : '#e8604f']];
        for (const [x, l, y, h, c] of fl) { const L = l + w - x0 + 60; g.fillStyle = c; g.fillRect(x, -y - h, L, h); g.fillStyle = lin(g, x, 0, x + 120, 0, [[0, 'rgba(255,240,200,.28)'], [1, 'rgba(60,20,40,.2)']]); g.fillRect(x, -y - h, L, h); g.fillStyle = '#8d8781'; g.fillRect(x - 16, -y - h - 8, L + 20, 15); g.fillStyle = '#d8d0c4'; g.fillRect(x - 16, -y - h - 8, L + 20, 5);
          for (const k of [28, 112]) { g.fillStyle = '#5a3340'; rr(g, x + k, -y - h + 28, 44, y ? 46 : 72, k === 28 && !y ? 20 : 3); g.fill(); g.fillStyle = k === 28 ? '#ffd98a' : '#7fb8c9'; rr(g, x + k + 5, -y - h + 33, 34, y ? 36 : 62, k === 28 && !y ? 16 : 2); g.fill(); g.fillStyle = 'rgba(70,35,48,.75)'; g.fillRect(x + k + 20, -y - h + 33, 4, y ? 36 : 62); if (y) { g.fillStyle = '#efe6d8'; g.fillRect(x + k - 5, -y - h + 75, 54, 6); } } }
        g.fillStyle = '#4d86b8'; rr(g, x0 - 70, -484, 58, 48, 6); g.fill(); g.fillStyle = '#7db4dc'; g.fillRect(x0 - 70, -476, 58, 6); g.restore(); };
      if (w > 430) { front(1); front(-1); } else { g.save(); g.translate(w - 330, 0); g.restore(); }
      if (w > 640) { const a = -Math.min(w, 960) + 206, b = Math.min(w, 960) - 214; g.strokeStyle = '#2f2430'; g.lineWidth = 4; g.beginPath(); g.moveTo(a, -250); g.quadraticCurveTo((a + b) / 2, -168, b, -250); g.stroke(); const n = 11; for (let i = 1; i < n; i++) { const t = i / n, x = a + (b - a) * t, y = -250 + 82 * 2 * t * (1 - t); if (i % 2) { g.fillStyle = ['#e8604f', '#f2b23f', '#5a9fc4', '#fff6e6', '#3fa39a'][i % 5]; poly(g, [[x - 20, y + 1], [x + 20, y + 1], [x + 18, y + 36], [x + 4, y + 33], [x - 17, y + 37]]); g.fill(); } } }
      // palmiers et cactus
      palmTree(g, -Math.min(w * .5, 430), 6, 290, { trunk: '#8a5a42', lean: .5, rib: 'rgba(190,230,150,.45)', nuts: '#6b3d2a' }); palmTree(g, Math.min(w * .47, 400), 6, 240, { trunk: '#8a5a42', lean: -.5, seed: 3, rib: 'rgba(190,230,150,.45)', nuts: '#6b3d2a' });
      for (const [x, y, c, a] of [[-.33, -440, '#e8604f', .4], [.36, -455, '#f2b23f', -.3]]) { g.save(); g.translate(x * w, y); line(g, [[0, 0], [-26, 70], [-14, 130]], 'rgba(120,70,80,.5)', 1.5); g.rotate(a); poly(g, [[0, -24], [16, 0], [0, 27], [-16, 0]], c); poly(g, [[0, -24], [0, 27], [-16, 0]], 'rgba(255,255,255,.3)'); g.restore(); }
      g.fillStyle = '#c9a98a'; g.fillRect(-w, -30, 2 * w, 32); g.fillStyle = '#ead2ae'; g.fillRect(-w, -34, 2 * w, 8); for (let x = -Math.ceil(w / 30) * 30; x < w; x += 30) { g.fillStyle = 'rgba(110,60,60,.45)'; g.fillRect(x, -24, 12, 22); }
    },
    floor(g, w, D) {   // la promenade : vagues noires et blanches
      ground(g, w, D, [[0, '#f0e2cb'], [.4, '#e0cbb2'], [1, '#8c6c6a']]);
      const n = 11; for (let i = 0; i < n; i += 1) { if (i % 2) continue; const y0 = depth(D, i + .3, n), y1 = depth(D, i + 1.3, n), k = 1 + (y0 + y1) / 2 / VP, A = (y1 - y0) * .42; g.fillStyle = `rgba(104,70,82,${.6 - i * .03})`; g.beginPath(); for (let x = -w - 20; x <= w + 20; x += 8) g.lineTo(x, y0 + Math.sin(x / k * .05) * A); for (let x = w + 20; x >= -w - 20; x -= 8) g.lineTo(x, y1 + Math.sin(x / k * .05) * A); g.closePath(); g.fill(); }
      shade(g, w, 26, 'rgba(80,40,50,.45)');
    } },

  /* ---------------- LA NEIGE : lac gelé, château, bonhomme, sapins lumineux, aurore ---------------- */
  neige: {
    gloss: .26, air: 'snow',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#1e2a78'], [.4, '#4a57ae'], [.72, '#8f86d2'], [1, '#efc0d8']]));
      for (let i = 0; i < 170; i++) disc(g, (r() - .5) * 2 * w, -TOP + r() * 330, r() < .07 ? 2.3 : .6 + r() * 1.1, `rgba(255,255,255,${.3 + r() * .6})`);
      g.save(); g.globalCompositeOperation = 'lighter';
      for (const [y0, amp, col] of [[-400, 40, 'rgba(110,255,200,.12)'], [-335, 32, 'rgba(150,200,255,.1)']]) for (let k = 0; k < 6; k++) { g.strokeStyle = col; g.lineWidth = 46 - k * 6; g.beginPath(); for (let x = -w - 20; x <= w + 20; x += 10) g.lineTo(x, y0 + Math.sin(x * .0045 + k * .4 + y0) * amp + k * 6); g.stroke(); }
      g.restore();
      const mx = 40; glow(g, mx, -440, 250, '255,246,216', .6); disc(g, mx, -440, 46, '#fdf5d8'); for (const [a, b, q] of [[-14, -8, 9], [12, 10, 7], [6, -18, 5], [-6, 18, 6]]) disc(g, mx + a, -440 + b, q, 'rgba(214,198,162,.45)');
      // montagnes à facettes
      const peak = (x, h, l, cl, cs) => { const s = x < mx ? 1 : -1, sn = .34; poly(g, [[x, -h], [x - l, 4], [x + 12 * s, 4]], s > 0 ? cs : cl); poly(g, [[x, -h], [x + l, 4], [x + 12 * s, 4]], s > 0 ? cl : cs); const cap = (d, c) => { const p = [[x, -h - 1], [x + d * sn, -h + h * sn]]; for (let i = 1; i <= 5; i++) p.push([x + d * sn * (1 - i / 5), -h + h * sn * (i % 2 ? .74 : 1.12)]); poly(g, p, c); }; cap(-l, s > 0 ? '#cdd2f2' : '#fff'); cap(l, s > 0 ? '#fff' : '#cdd2f2'); };
      for (let i = Math.ceil(w / 230); i >= -Math.ceil(w / 230); i--) peak(i * 230 + 60, 250 + 60 * Math.sin(i * 2.1), 210, '#a9a6de', '#8c89cc'); g.fillStyle = lin(g, 0, -330, 0, -120, [[0, 'rgba(214,200,236,0)'], [1, 'rgba(214,200,236,.4)']]); g.fillRect(-w, -330, 2 * w, 334);
      for (let i = Math.ceil(w / 280); i >= -Math.ceil(w / 280); i--) peak(i * 280 - 70, 190 + 50 * Math.sin(i * 3.3 + 1), 200, '#b9b3e6', '#9590d3');
      const pine = (x, y, h, c, s, lit) => { g.fillStyle = '#5b4152'; g.fillRect(x - h * .035, y - h * .1, h * .07, h * .12); for (let k = 0; k < 4; k++) { const a = h * (.3 - k * .06), yy = y - h * .07 - h * k * .21; g.fillStyle = c; g.beginPath(); g.moveTo(x - a, yy); g.quadraticCurveTo(x, yy + h * .06, x + a, yy); g.lineTo(x, yy - h * .36); g.fill(); g.fillStyle = s; g.beginPath(); g.moveTo(x - a * .66, yy - h * .13); g.lineTo(x, yy - h * .36); g.lineTo(x + a * .55, yy - h * .16); g.quadraticCurveTo(x + a * .2, yy - h * .06, x, yy - h * .15); g.quadraticCurveTo(x - a * .3, yy - h * .05, x - a * .66, yy - h * .13); g.fill(); if (lit) for (let j = -2; j <= 2; j++) { const X = x + a * j * .4, Y = yy - 3 - Math.abs(j) * 1.5, col = ['255,120,110', '255,214,100', '120,230,160', '130,200,255'][(j + k + 4) % 4]; glow(g, X, Y, h * .06, col, .8); disc(g, X, Y, h * .017, `rgb(${col})`); } } };
      const hy = wave(-74, 20, .007, 2.2); hill(g, w, hy, lin(g, 0, -110, 0, 0, [[0, '#e9e4f9'], [1, '#c4bfeb']]));
      for (let i = 0; i < 46; i++) { const x = (r() - .5) * 2 * w; pine(x, hy(x) + 8 + r() * 22, 44 + r() * 34, '#7e80c4', '#e6e6fb'); }
      // le village
      glow(g, 60, -80, 230, '255,206,140', .5); for (let i = 0; i < 9; i++) { const x = -70 + i * 33, y = -48 + (i * 7 % 13), h = 24 + (i * 5 % 9), l = 28; g.fillStyle = ['#b98398', '#9a8cc6', '#cfa57f', '#86a4c8'][i % 4]; g.fillRect(x, y - h, l, h); poly(g, [[x - 5, y - h + 2], [x + l / 2, y - h - 17], [x + l + 5, y - h + 2]], '#fbfaff'); g.fillStyle = '#ffdc8a'; g.fillRect(x + 6, y - h * .7, 6, 8); g.fillRect(x + 17, y - h * .7, 6, 8); }
      // le château de pierre, à gauche
      const cx = -Math.max(w * .66, 215), tower = (x, l, h) => { g.fillStyle = lin(g, x, 0, x + l, 0, [[0, '#8583bd'], [.6, '#a9a6d8'], [1, '#c3c0ea']]); g.fillRect(x, -h, l, h + 4); g.strokeStyle = 'rgba(74,70,130,.35)'; g.lineWidth = 1.6; for (let y = 12, k = 0; y < h; y += 17, k++) { g.beginPath(); g.moveTo(x, -h + y); g.lineTo(x + l, -h + y); for (let q = (k % 2) * 15 + 8; q < l; q += 30) { g.moveTo(x + q, -h + y); g.lineTo(x + q, -h + y + 17); } g.stroke(); } for (let q = 0; q < l; q += 30) { g.fillStyle = '#a9a6d8'; g.fillRect(x + q, -h - 18, 18, 20); g.fillStyle = '#fff'; rr(g, x + q - 2, -h - 25, 22, 10, 5); g.fill(); } };
      const win = (x, y) => { glow(g, x, y, 40, '255,205,110', .55); g.fillStyle = '#4b4585'; rr(g, x - 13, y - 21, 26, 40, 13); g.fill(); g.fillStyle = '#ffd677'; rr(g, x - 9, y - 17, 18, 33, 9); g.fill(); g.fillStyle = '#4b4585'; g.fillRect(x - 1.5, y - 17, 3, 33); g.fillRect(x - 9, y - 2, 18, 3); };
      tower(cx - 330, 260, 210); tower(cx - 90, 170, 330); win(cx - 5, -262); win(cx - 5, -170); win(cx - 160, -140); win(cx - 250, -140);
      g.fillStyle = '#4b4585'; rr(g, cx - 38, -96, 66, 110, 33); g.fill(); g.fillStyle = '#b06a3c'; rr(g, cx - 32, -90, 54, 100, 27); g.fill(); g.strokeStyle = '#6d3d28'; g.lineWidth = 3; for (const q of [-18, -4, 10]) line(g, [[cx + q, -84], [cx + q, 2]], '#6d3d28', 3);
      for (const x of [cx - 74, cx + 44]) { poly(g, [[x, -232], [x + 26, -232], [x + 26, -150], [x + 13, -164], [x, -150]], '#cf3f4d'); disc(g, x + 13, -202, 6, '#ffd677'); }
      poly(g, [[cx - 102, -348], [cx - 5, -470], [cx + 92, -348]], '#6a62ad'); poly(g, [[cx - 5, -470], [cx + 92, -348], [cx + 26, -352]], '#867ec4'); poly(g, [[cx - 45, -420], [cx - 5, -472], [cx + 38, -418], [cx + 16, -428], [cx - 4, -414], [cx - 24, -430]], '#fff'); line(g, [[cx - 5, -468], [cx - 5, -512]], '#4b4585', 4); poly(g, [[cx - 5, -512], [cx + 34, -500], [cx - 5, -488]], '#cf3f4d');
      // le grand bonhomme de neige, à droite
      const sx = Math.max(w * .6, 205); g.save(); g.translate(sx, 4); g.scale(1.18, 1.18); const ball = (y, q) => { disc(g, 0, y, q, rad(g, -q * .3, y - q * .35, q * 1.5, [[0, '#fff'], [.55, '#eef0ff'], [1, '#a9b0e2']])); };
      g.strokeStyle = '#6d4a3c'; g.lineCap = 'round'; g.lineWidth = 9; for (const s of [-1, 1]) { g.beginPath(); g.moveTo(s * 62, -190); g.lineTo(s * 128, -250); g.moveTo(s * 104, -229); g.lineTo(s * 108, -264); g.stroke(); }
      ball(-74, 88); ball(-196, 66); ball(-292, 50); for (const [x, y] of [[4, -216], [6, -190], [4, -112]]) disc(g, x, y, 6, '#23294f'); disc(g, -18, -304, 6.5, '#23294f'); disc(g, 18, -304, 6.5, '#23294f'); poly(g, [[-2, -298], [-2, -284], [-44, -286]], '#f28a35'); for (let i = 0; i < 6; i++) disc(g, -22 + i * 9, -268 + Math.sin(i / 5 * Math.PI) * 9, 3, '#23294f');
      g.strokeStyle = '#d53f4a'; g.lineWidth = 21; g.beginPath(); g.moveTo(-42, -252); g.quadraticCurveTo(0, -226, 42, -252); g.stroke(); g.lineWidth = 17; g.lineCap = 'butt'; g.beginPath(); g.moveTo(28, -244); g.lineTo(42, -172); g.stroke(); g.strokeStyle = '#ffd36b'; g.lineWidth = 6; for (const [a, b] of [[-24, -243], [4, -236], [28, -243]]) { g.beginPath(); g.moveTo(a - 3, b - 10); g.lineTo(a + 3, b + 10); g.stroke(); } g.fillStyle = '#2b2f5e'; rr(g, -58, -344, 116, 12, 6); g.fill(); rr(g, -36, -398, 72, 60, 7); g.fill(); g.fillStyle = '#d53f4a'; g.fillRect(-36, -356, 72, 12); g.fillStyle = '#fff'; rr(g, -38, -404, 76, 13, 6); g.fill(); g.restore();
      pine(sx + 205, 6, 250, '#2f7a63', '#f4f7ff', 1); if (w > 560) { pine(cx + 190, 8, 170, '#2f7a63', '#f4f7ff', 1); pine(sx - 200, 6, 130, '#3a8a70', '#f4f7ff', 1); pine(-w + 40, 10, 270, '#2f7a63', '#f4f7ff', 1); }
      g.fillStyle = '#fbfaff'; g.beginPath(); g.moveTo(-w, 6); for (let x = -w; x <= w + 20; x += 20) g.lineTo(x, -7 - 7 * Math.sin(x * .021) - 4 * Math.sin(x * .06)); g.lineTo(w, 6); g.fill();
    },
    floor(g, w, D, r) {
      ground(g, w, D, [[0, '#cfe6fb'], [.25, '#8fc0ee'], [.65, '#4a7fc6'], [1, '#25427f']]);
      for (let i = 0; i < 20; i++) { const y = depth(D, 1 + r() * 9, 10); let x = (r() - .5) * 2 * w; const p = [[x, y]]; for (let k = 0; k < 5; k++) p.push([x += (18 + r() * 42) * (1 + y / 200), y + (r() - .5) * (6 + y * .12)]); line(g, p, 'rgba(255,255,255,.5)', 1 + y * .006); }
      for (let i = 0; i < 13; i++) { const y = depth(D, 1 + r() * 8, 10), l = 60 + r() * 160; g.fillStyle = 'rgba(255,255,255,.17)'; g.beginPath(); g.ellipse((r() - .5) * 2 * w, y, l, 4 + y * .05, 0, 0, TAU); g.fill(); }
      g.fillStyle = '#fbfaff'; g.beginPath(); g.moveTo(-w, -2); g.lineTo(w, -2); for (let x = w; x >= -w; x -= 16) g.lineTo(x, 9 + 6 * Math.sin(x * .03) + 3 * Math.sin(x * .11)); g.fill();
    } },

  /* ---------------- LES NUAGES : plein ciel, îles de nuages, courants d'air ---------------- */
  nuages: {
    gloss: .06, air: '',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#2478d4'], [.5, '#5caef0'], [1, '#c4e8fc']])); const sx = Math.min(w * .5, 380); glow(g, sx, -430, 460, '255,248,206', .95); disc(g, sx, -430, 46, '#fffbe6');
      for (const [x, y, l] of [[-.72, -440, 330], [.12, -480, 260], [.78, -300, 330], [-.35, -290, 300], [-.95, -210, 300], [.4, -200, 360]]) cloud(g, x * w, y, l, 'rgba(232,246,255,.75)', 'rgba(150,200,240,.6)');
      // îles qui portent : dessus droit, dessous en boules, cernées de bleu
      const isle = (x, y, l, h) => { const n = Math.max(3, Math.round(l / 46)), s = l / n; g.beginPath(); g.moveTo(x - l / 2 + 10, y); g.lineTo(x + l / 2 - 10, y); g.quadraticCurveTo(x + l / 2 + 6, y, x + l / 2 + 3, y + h * .5); for (let i = n - 1; i >= 0; i--) { const a = x - l / 2 + (i + 1) * s, b = x - l / 2 + i * s, d = y + h * (.85 + r() * .55); g.bezierCurveTo(a + 2, d, b - 2, d, b, y + h * .5); } g.quadraticCurveTo(x - l / 2 - 6, y, x - l / 2 + 10, y); g.closePath(); g.fillStyle = lin(g, 0, y, 0, y + h * 1.3, [[0, '#fff'], [.5, '#eef7ff'], [1, '#a3caf0']]); g.fill(); g.lineJoin = 'round'; g.strokeStyle = '#2f62a3'; g.lineWidth = 3.4; g.stroke(); line(g, [[x - l / 2 + 14, y + 6], [x + l / 2 - 14, y + 6]], '#fff', 4); };
      const e = Math.min(w * .8, 620); isle(-e * .82, -330, e * .5, 44); isle(e * .74, -258, e * .5, 44); isle(-e * .5, -168, e * .42, 40); isle(e * .1, -372, e * .3, 38); isle(e * 1.02, -120, e * .4, 42); isle(-e * 1.1, -84, e * .34, 40);
      // le nid de l'épervier sur son île
      for (let i = 0; i < 34; i++) { const a = r() * Math.PI, x = e * .1 + Math.cos(a) * 44, y = -374 + Math.sin(a) * 13 - 6; line(g, [[x - 12, y + (r() - .5) * 8], [x + 12, y + (r() - .5) * 8]], ['#a9743f', '#7d5128', '#c99556'][i % 3], 3.4); }
      // courants d'air
      g.lineCap = 'round'; for (const [x, y, l, d] of [[-.45, -400, 230, 1], [.5, -330, 210, 1], [-.1, -230, 250, -1], [.72, -190, 170, 1], [-.85, -140, 190, 1]]) { g.strokeStyle = 'rgba(255,255,255,.85)'; g.lineWidth = 4; g.beginPath(); for (let k = 0; k <= 16; k++) g.lineTo(x * w - d * l * (1 - k / 16), y + Math.sin(k * .35) * 9); const ey = y + Math.sin(5.6) * 9; for (let k = 1; k <= 16; k++) { const t = k / 16 * 4.4, R = 21 * (1 - k / 24); g.lineTo(x * w + d * Math.sin(t) * R, ey - 21 + Math.cos(t) * R); } g.stroke(); line(g, [[x * w - d * l * .8, y + 18], [x * w - d * l * .2, y + 20]], 'rgba(255,255,255,.55)', 2.6); }
      for (let i = 0; i < 12; i++) disc(g, -w + (i + r()) * w / 5.5, 6, 46 + r() * 34, `rgba(236,247,255,${.55 + r() * .4})`);
    },
    floor(g, w, D, r) {
      ground(g, w, D, [[0, '#f4faff'], [.4, '#dcedfc'], [1, '#a9cef2']]); for (let i = 0; i < 46; i++) { const y = depth(D, r() * 10, 10), k = 1 + y / VP, x = (r() * 2 - 1) * w * 1.2, q = (26 + r() * 46) * k; g.fillStyle = `rgba(255,255,255,${.3 + r() * .4})`; g.beginPath(); g.ellipse(x, y, q, q * .28, 0, 0, TAU); g.fill(); g.strokeStyle = 'rgba(110,160,215,.22)'; g.lineWidth = 2.4 * k; g.beginPath(); g.ellipse(x, y, q, q * .28, 0, .3, 2.6); g.stroke(); }
    } },

  /* ---------------- LE GRAND ARBRE : le tronc de la chouette, les branches, les nids, le couchant ---------------- */
  epervier: {
    gloss: .07, air: 'fireflies',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#3d2f78'], [.3, '#7a4a92'], [.58, '#e0708a'], [.8, '#fba56e'], [1, '#ffd08a']])); const sx = -Math.min(w * .42, 330); glow(g, sx, -170, 430, '255,226,150', .95); disc(g, sx, -170, 56, '#fff3c2');
      for (const [x, y, l] of [[-.7, -330, 300], [.65, -300, 340], [.1, -260, 220]]) cloud(g, x * w, y, l, 'rgba(255,170,160,.55)', 'rgba(190,90,130,.4)');
      // chaînes de montagnes continues, douces, de plus en plus proches ; leur pied se perd dans la brume du lac
      const rg = (base, pk, col, haze, sd) => { const n = wave(0, 7, .05, sd), y = x => { let h = base; for (const [c, l, a] of pk) h += a * Math.exp(-(((x / w - c) / l) ** 2)); return -h + n(x) + 5 * Math.sin(x * .019 + sd); }; hill(g, w, y, lin(g, 0, -260, 0, -60, [[0, col], [1, haze]])); };
      rg(96, [[.55, .2, 120], [-.85, .22, 90], [-.1, .3, 30]], '#a8709e', '#eda996', 1); rg(80, [[.86, .16, 100], [.28, .14, 46], [-.6, .18, 60]], '#8a5b94', '#d8929a', 4);
      const jungle = (y, c, s, gap) => { g.fillStyle = c; g.beginPath(); for (let x = -w - 20; x < w + 20; x += s * .62) { const d = Math.max(0, Math.min(1, (Math.abs(x - sx) - gap) / 90)); if (!d) continue; const q = s * (.55 + r() * .75) * (.35 + .65 * d), Y = y + (r() - .5) * 10; g.moveTo(x + q, Y); g.arc(x, Y, q, 0, TAU); } g.fill(); };
      const palm = (x, y, h, c, l) => palmTree(g, x * w, y, h, { trunk: c, leaf: [c, c, c], lean: l, seed: x * 9 });
      jungle(-84, '#93608f', 17, 60); for (const [x, h, l] of [[-.93, 62, .4], [-.12, 52, -.3], [.3, 66, .5], [.47, 50, -.4]]) palm(x, -80, h, '#93608f', l);
      // le lac, et le chemin de lumière du soleil
      g.fillStyle = lin(g, 0, -82, 0, 0, [[0, '#ffcf96'], [1, '#c9718f']]); g.fillRect(-w, -82, 2 * w, 84); g.fillStyle = 'rgba(255,246,206,.8)'; for (let i = 0; i < 34; i++) { const y = -80 + r() * 66, l = 12 + r() * 46; g.beginPath(); g.ellipse(sx + (r() - .5) * (60 + (y + 82) * 1.8), y, l / 2, 1.3, 0, 0, TAU); g.fill(); }
      g.fillStyle = lin(g, 0, -130, 0, -50, [[0, 'rgba(255,214,184,0)'], [.5, 'rgba(255,214,184,.4)'], [1, 'rgba(255,214,184,0)']]); g.fillRect(-w, -130, 2 * w, 80);
      jungle(-16, '#6a4480', 30, 130); for (const [x, h, l] of [[-.72, 150, .5], [-.84, 112, -.4], [.44, 128, -.5], [.72, 168, .4], [.86, 118, -.3]]) palm(x, -4, h, '#6a4480', l); jungle(6, '#55396f', 36, 190);
      const { bough, foliage } = TREE, leaf = (x, y, l, a, c) => TREE.leaf(g, x, y, l, a, c), B = (p, a, b, c = '#8a5748') => bough(g, p, a, b, c, r), LG = ['#5f963e', '#477a36', '#7fb04a', '#35622f'], LD = ['#3f6a3c', '#325633', '#4d7d42', '#28472c'];
      const moss = (x, y, l) => { g.fillStyle = lin(g, 0, y, 0, y + 24, [[0, '#a8713f'], [1, '#62391f']]); rr(g, x - l / 2, y, l, 23, 11); g.fill(); g.strokeStyle = '#3d2417'; g.lineWidth = 2.5; g.stroke(); g.fillStyle = '#8fc94a'; g.beginPath(); g.moveTo(x - l / 2 + 2, y + 9); g.quadraticCurveTo(x - l / 2 + 2, y - 5, x - l / 2 + 15, y - 5); g.lineTo(x + l / 2 - 15, y - 5); g.quadraticCurveTo(x + l / 2 - 2, y - 5, x + l / 2 - 2, y + 9); for (let q = l - 4; q > 0; q -= 13) g.quadraticCurveTo(x - l / 2 + q - 4, y + 15, x - l / 2 + Math.max(2, q - 11), y + 6); g.fill(); g.strokeStyle = '#d3f08a'; g.lineWidth = 2.5; g.beginPath(); g.moveTo(x - l / 2 + 14, y - 3); g.lineTo(x + l / 2 - 14, y - 3); g.stroke(); };
      const vine = (x, y, h) => { const ph = r() * 6; g.strokeStyle = '#3f7f49'; g.lineWidth = 2.6; g.beginPath(); for (let k = 0; k <= h; k += 7) g.lineTo(x + Math.sin(k * .04 + ph) * 5, y + k); g.stroke(); for (let k = 9; k < h; k += 12) leaf(x + Math.sin(k * .04 + ph) * 5, y + k, 14, k % 24 < 12 ? .5 : 2.6, k % 24 < 12 ? '#5fae52' : '#4a9650'); };
      const e = Math.min(w * .82, 640);
      // feuillage de fond, puis les grosses branches, qui naissent dans le tronc et s'affinent
      for (const [x, y, q, z, n] of [[-.62, -500, .3, 62, 130], [.62, -510, .3, 62, 130], [0, -545, .5, 50, 130], [-1.02, -400, .2, 62, 80], [1.04, -430, .2, 62, 80]]) foliage(g, r, x * e, y, q * e, z, n, LD, 40);
      B([[-20, -270], [-e * .28, -300], [-e * .5, -350], [-e, -318]], 74, 16); B([[20, -300], [e * .28, -330], [e * .5, -400], [e, -362]], 72, 16); B([[-20, -400], [-e * .2, -450], [-e * .35, -500], [-e * .66, -492]], 48, 12, '#7a4c46'); B([[20, -420], [e * .2, -470], [e * .35, -520], [e * .66, -505]], 46, 12, '#7a4c46');
      B([[-e * .5, -335], [-e * .6, -375], [-e * .7, -400], [-e * .86, -402]], 20, 7); B([[e * .52, -385], [e * .62, -420], [e * .74, -446], [e * .9, -444]], 20, 7);
      for (const [x, y, q, z, n] of [[-1, -345, .13, 40, 46], [1, -388, .13, 40, 46], [-.88, -415, .12, 32, 34], [.92, -458, .12, 32, 34]]) foliage(g, r, x * e, y, q * e, z, n, LG, 34);
      // le tronc : évasé, ses racines s'enfoncent dans la mousse
      for (const [x, l, a] of [[-60, -230, 40], [62, 236, 42], [-34, -120, 34], [36, 128, 34]]) B([[x * .7, -92], [x * 1.1, -40], [l * .7, -14], [l, 8]], a, 9, '#7d4c40');
      const tr = () => { g.beginPath(); g.moveTo(-132, 8); g.bezierCurveTo(-96, -30, -84, -120, -78, -250); g.bezierCurveTo(-74, -380, -84, -480, -118, -TOP - 10); g.lineTo(112, -TOP - 10); g.bezierCurveTo(84, -480, 72, -380, 78, -250); g.bezierCurveTo(84, -120, 98, -30, 136, 8); g.closePath(); };
      tr(); g.fillStyle = lin(g, -110, 0, 120, 0, [[0, '#6b3f3c'], [.28, '#b9794b'], [.6, '#96603f'], [1, '#4f2c38']]); g.fill(); g.save(); tr(); g.clip();
      for (let i = 0; i < 26; i++) { const x = -112 + i * 9 + r() * 5, a = r() * 260, l = 120 + r() * 240; g.strokeStyle = i % 3 ? 'rgba(66,32,34,.45)' : 'rgba(255,210,155,.24)'; g.lineWidth = 1.6 + r() * 3; g.beginPath(); for (let y = a; y < a + l; y += 14) g.lineTo(x * (1 + Math.max(0, 90 - y) * .004) + Math.sin(y * .03 + i * 2) * 5, -y); g.stroke(); }
      for (const [x, y, q] of [[-38, -150, 15], [44, -205, 12], [-30, -492, 12]]) for (const [k, c] of [[1.5, 'rgba(66,32,34,.35)'], [1, 'rgba(48,22,28,.6)']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, q * k * .72, q * k, .1, 0, TAU); g.fill(); }
      foliage(g, r, -10, 10, 160, 22, 60, ['#6fa044', '#54843a', '#8fc05a', '#406b33'], 20); g.restore();
      const oy = -372; g.fillStyle = '#5b3326'; g.beginPath(); g.ellipse(0, oy, 60, 73, 0, 0, TAU); g.fill(); g.fillStyle = '#1e1018'; g.beginPath(); g.ellipse(0, oy + 3, 49, 62, 0, 0, TAU); g.fill();
      g.save(); g.beginPath(); g.ellipse(0, oy + 3, 49, 62, 0, 0, TAU); g.clip(); g.fillStyle = '#8b6248'; g.beginPath(); g.ellipse(0, oy + 38, 38, 58, 0, 0, TAU); g.fill(); poly(g, [[-34, oy - 6], [-38, oy - 36], [-12, oy - 18]], '#8b6248'); poly(g, [[34, oy - 6], [38, oy - 36], [12, oy - 18]], '#8b6248'); g.fillStyle = '#d9b58c'; g.beginPath(); g.ellipse(0, oy + 56, 24, 30, 0, 0, TAU); g.fill(); for (const s of [-1, 1]) { disc(g, s * 16, oy + 4, 17, '#e8cfa6'); disc(g, s * 16, oy + 4, 12, '#ffc83d'); disc(g, s * 14, oy + 4, 6.5, '#1b1020'); disc(g, s * 14 + 2, oy + 1.5, 2.2, '#fff'); } poly(g, [[-6, oy + 14], [6, oy + 14], [0, oy + 26]], '#e8902a'); g.restore();
      moss(-e * .5, -352, 190); moss(e * .5, -402, 180);
      for (const [x, y, h] of [[-.6, -330, 90], [-.4, -330, 60], [.4, -380, 80], [.6, -380, 110], [.96, -372, 70], [-.94, -330, 60]]) vine(x * e, y, h);
      // les nids, un de chaque côté
      for (const s of w > 520 ? [-1, 1] : []) { const x = s * (w - 95), y = -128; B([[s * (w + 60), y + 84], [s * (w - 40), y + 70], [s * (w - 130), y + 58], [s * (w - 235), y + 20]], 54, 10); foliage(g, r, s * (w - 228), y + 14, 40, 24, 26, LG, 28); g.save(); g.translate(x, y); g.fillStyle = '#a8752f'; g.beginPath(); g.moveTo(-90, 0); g.quadraticCurveTo(-76, 58, 0, 58); g.quadraticCurveTo(76, 58, 90, 0); g.fill(); for (let i = 0; i < 46; i++) { const a = r() * Math.PI, q = .5 + r() * .5; g.strokeStyle = ['#d9a24c', '#f0c677', '#7d5220'][i % 3]; g.lineWidth = 3; g.beginPath(); g.moveTo(Math.cos(a) * 86 * q - 18, Math.sin(a) * 52 * q); g.lineTo(Math.cos(a) * 86 * q + 18, Math.sin(a) * 52 * q + (r() - .5) * 12); g.stroke(); } g.fillStyle = '#e2b362'; rr(g, -98, -9, 196, 18, 9); g.fill(); g.strokeStyle = '#8a5d25'; g.lineWidth = 2.5; for (let q = -86; q < 90; q += 15) { g.beginPath(); g.moveTo(q, 7); g.lineTo(q + 10, -7); g.stroke(); } g.restore(); }
      // feuillage : voûte en haut, rideaux sur les bords, plus clair vers l'avant
      for (const [n, c, y, s] of [[230, ['#24543f', '#2c6144'], 74, 46], [210, ['#3a7d45', '#468f4b'], 50, 42], [130, ['#63ad4c', '#7cc255'], 26, 38]]) for (let i = 0; i < n * w / 700; i++) { const x = (r() - .5) * 2.1 * w, ed = Math.pow(Math.abs(x) / w, 3) * 130; leaf(x, -TOP - 12 + r() * (y + ed), s * (.7 + r() * .6), .5 + r() * 2.1, c[r() * c.length | 0]); }
      for (let i = 0; i < Math.ceil(w / 95); i++) { const x = (r() - .5) * 1.9 * w; vine(Math.abs(x) < 85 ? 120 * (Math.sign(x) || 1) : x, -TOP + 40, 70 + r() * 110); }
    },
    floor(g, w, D, r) {   // une énorme branche couverte de mousse
      ground(g, w, D, [[0, '#7d9c3f'], [.12, '#5d8038'], [.42, '#4d5a32'], [1, '#241d2c']]);
      for (let i = 0; i < 17; i++) { const y = depth(D, i + 1.5, 18); g.strokeStyle = i % 2 ? 'rgba(38,40,28,.4)' : 'rgba(180,214,110,.17)'; g.lineWidth = 2 + y * .02; g.beginPath(); for (let x = -w; x <= w; x += 18) g.lineTo(x, y + Math.sin(x * .008 + i * 1.3) * (3 + y * .035)); g.stroke(); }
      for (let i = 0; i < 300; i++) { const q = r(), y = D * q * q * .8, x = (r() - .5) * 2 * w, s = 5 + y * .05; g.strokeStyle = ['rgba(176,220,92,.75)', 'rgba(110,164,66,.8)', 'rgba(60,98,48,.8)'][i % 3]; g.lineWidth = 1.6 + y * .006; g.beginPath(); g.moveTo(x, y); g.lineTo(x + (r() - .5) * s, y - s); g.stroke(); }
      for (let i = 0; i < 16; i++) { const y = depth(D, 1 + r() * 6, 10), x = (r() - .5) * 2 * w, s = 3 + y * .03; for (let k = 0; k < 5; k++) { const a = k / 5 * TAU; g.fillStyle = i % 2 ? '#ffc4dc' : '#fff0b8'; g.beginPath(); g.ellipse(x + Math.cos(a) * s, y + Math.sin(a) * s * .6, s * .75, s * .5, a, 0, TAU); g.fill(); } disc(g, x, y, s * .5, '#f2a33a'); }
      g.fillStyle = '#b9e05f'; g.fillRect(-w, -3, 2 * w, 5);
    } },

  /* ---------------- LE CHÂTEAU : la salle des machines, engrenages et bloc tournant ---------------- */
  drapeau: {
    gloss: .24, air: 'dust',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#2b2a33'], [.6, '#4b4247'], [1, '#5d4c48']]));
      for (let y = 0, k = 0; y < TOP; y += 28, k++) for (let x = -Math.ceil(w / 58) * 58 - (k % 2) * 29; x < w; x += 58) { const q = r(); g.fillStyle = `rgba(${150 + q * 40},${112 + q * 26},${92 + q * 20},${.13 + q * .1})`; rr(g, x + 2, -y - 26, 54, 24, 3); g.fill(); }
      // grandes fenêtres en ogive : nuit bleue, lune
      for (const x of w > 520 ? [-w * .52, w * .52] : [-w * .62, w * .62]) { glow(g, x, -330, 260, '120,180,255', .35); const arch = (a, h, y) => { g.beginPath(); g.moveTo(x - a, y); g.lineTo(x - a, y - h + a); g.quadraticCurveTo(x - a, y - h - a * .1, x, y - h - a * .5); g.quadraticCurveTo(x + a, y - h - a * .1, x + a, y - h + a); g.lineTo(x + a, y); g.closePath(); }; arch(76, 210, -205); g.fillStyle = '#7d828c'; g.fill(); arch(62, 194, -215); g.fillStyle = lin(g, 0, -460, 0, -215, [[0, '#1b2b63'], [1, '#6f9ad8']]); g.fill(); g.save(); arch(62, 194, -215); g.clip(); disc(g, x + 18, -372, 22, '#fff4cf'); poly(g, [[x - 70, -215], [x - 30, -262], [x + 4, -232], [x + 40, -276], [x + 80, -215]], '#2c447f'); g.restore(); line(g, [[x, -215], [x, -440]], '#5d626c', 7); line(g, [[x - 62, -300], [x + 62, -300]], '#5d626c', 7); }
      // engrenages, tuyaux, poutre en treillis
      gear(g, -w * .22, -395, 104, 14, .3, '#7d6a58', '#3a3232'); gear(g, -w * .22 - 142, -318, 60, 9, .1, '#94795a', '#3a3232'); gear(g, w * .24, -245, 82, 12, .2, '#7d6a58', '#3a3232'); gear(g, w * .24 + 118, -305, 52, 8, .55, '#94795a', '#3a3232');
      const pipe = p => { g.lineCap = 'round'; g.lineJoin = 'round'; line(g, p, '#3b261d', 30); line(g, p, '#a8693c', 23); line(g, p.map(([x, y]) => [x - 4, y - 4]), 'rgba(255,215,165,.5)', 5); }; pipe([[-w * .82, 0], [-w * .82, -250], [-w * .97, -250], [-w * .97, -TOP]]); pipe([[w * .8, 0], [w * .8, -180], [w * .94, -180], [w * .94, -TOP]]);
      for (const [x, y] of [[-w * .82, -130], [w * .8, -100]]) { g.strokeStyle = '#d8442f'; g.lineWidth = 7; g.beginPath(); g.arc(x, y, 21, 0, TAU); g.moveTo(x - 21, y); g.lineTo(x + 21, y); g.moveTo(x, y - 21); g.lineTo(x, y + 21); g.stroke(); disc(g, x, y, 7, '#7a2a1e'); }
      g.fillStyle = '#3a3a44'; g.fillRect(-w, -TOP, 2 * w, 34); for (let x = -Math.ceil(w / 50) * 50; x < w; x += 50) line(g, [[x, -TOP + 34], [x + 25, -TOP + 62], [x + 50, -TOP + 34]], '#3a3a44', 6); g.fillRect(-w, -TOP + 60, 2 * w, 9);
      // le grand bloc d'acier tournant, au centre
      const cy = -345; line(g, [[0, -TOP], [0, cy]], '#2a2b33', 16); g.save(); g.translate(0, cy); g.rotate(.62); const q = 104; g.fillStyle = 'rgba(0,0,0,.35)'; g.fillRect(-q + 10, -q + 14, 2 * q, 2 * q); g.fillStyle = lin(g, -q, -q, q, q, [[0, '#dbe3ea'], [.5, '#9aa5b1'], [1, '#66707c']]); g.fillRect(-q, -q, 2 * q, 2 * q); g.strokeStyle = '#2a2f37'; g.lineWidth = 5; g.strokeRect(-q, -q, 2 * q, 2 * q); g.lineWidth = 2.5; for (const k of [-.33, .33]) { g.beginPath(); g.moveTo(-q, k * q); g.lineTo(q, k * q); g.stroke(); } for (const a of [-1, 1]) for (const b of [-1, 1]) disc(g, a * (q - 17), b * (q - 17), 7, '#4c555f'); disc(g, 0, 0, 22, '#4c555f'); disc(g, 0, 0, 10, '#c98b4a'); g.restore();
      // drapeau rouge et blanc sur chaque bord, lampes
      for (const s of [-1, 1]) { const x = s * Math.min(w * .36, 330); g.fillStyle = 'rgba(255,220,130,.16)'; poly(g, [[x - 16, -478], [x + 16, -478], [x + 190, 0], [x - 190, 0]]); g.fill(); line(g, [[x, -TOP + 60], [x, -500]], '#22232a', 5); poly(g, [[x - 34, -474], [x - 14, -506], [x + 14, -506], [x + 34, -474]], '#d8a63a'); g.fillStyle = '#fff3c4'; g.beginPath(); g.ellipse(x, -474, 27, 8, 0, 0, TAU); g.fill(); glow(g, x, -470, 90, '255,224,140', .7); }
      // paroi basse rivetée et bande de danger
      g.fillStyle = lin(g, 0, -96, 0, 0, [[0, '#77828e'], [1, '#4a535e']]); g.fillRect(-w, -96, 2 * w, 98); g.fillStyle = '#aab4bf'; g.fillRect(-w, -99, 2 * w, 6); for (let x = -Math.ceil(w / 130) * 130; x < w; x += 130) { line(g, [[x, -94], [x, -24]], '#2f363e', 4); for (const y of [-84, -36]) for (const d of [14, 116]) disc(g, x + d, y, 4, '#39424b'); }
      g.save(); g.beginPath(); g.rect(-w, -24, 2 * w, 25); g.clip(); g.fillStyle = '#25272d'; g.fillRect(-w, -24, 2 * w, 25); for (let x = -Math.ceil(w / 52) * 52; x < w + 40; x += 52) poly(g, [[x, 2], [x + 26, 2], [x + 50, -24], [x + 24, -24]], '#f0bb2f'); g.restore();
    },
    floor(g, w, D, r) {
      ground(g, w, D, [[0, '#8a95a1'], [.35, '#626d79'], [1, '#23282f']]); lanes(g, w, D, 92, ['rgba(255,255,255,.05)', 'rgba(0,0,0,.05)', 'rgba(255,255,255,.1)'], 'rgba(28,33,40,.75)', 3, r);
      const n = 6; for (let i = 1; i <= n; i++) { const y = depth(D, i, n); line(g, [[-w, y], [w, y]], 'rgba(28,33,40,.75)', 2 + y * .008); line(g, [[-w, y + 2 + y * .006], [w, y + 2 + y * .006]], 'rgba(255,255,255,.16)', 1.5); const m = Math.ceil(w / 92) + 1; for (let k = -m; k < m; k++) for (const d of [12, 80]) { const [x] = at(k * 92 + d, y); g.fillStyle = 'rgba(30,36,43,.8)'; g.beginPath(); g.ellipse(x, y - 5 - y * .05, 2.5 + y * .012, 1.6 + y * .007, 0, 0, TAU); g.fill(); } }
      shade(g, w, 30, 'rgba(10,12,18,.5)');
    } },

  /* ---------------- LA MAISON : le salon vu par la souris ---------------- */
  parcours: {
    gloss: .2, air: 'dust',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#d9b98a'], [.6, '#f3dfb6'], [1, '#e9cf9f']])); for (let y = 0, k = 0; y < TOP - 150; y += 52, k++) for (let x = -Math.ceil(w / 64) * 64 + (k % 2) * 32; x < w; x += 64) { const Y = -170 - y; g.fillStyle = 'rgba(186,120,82,.3)'; g.beginPath(); g.moveTo(x, Y - 13); g.quadraticCurveTo(x + 11, Y, x, Y + 13); g.quadraticCurveTo(x - 11, Y, x, Y - 13); g.fill(); disc(g, x, Y + 18, 2.4, 'rgba(186,120,82,.35)'); }
      // la fenêtre, la nuit, les rideaux
      const fw = 150, ft = -500, fb = -250; g.fillStyle = '#7a4d2c'; rr(g, -fw - 15, ft - 15, 2 * fw + 30, fb - ft + 30, 9); g.fill(); g.fillStyle = lin(g, 0, ft, 0, fb, [[0, '#1c2b61'], [1, '#6a86c9']]); g.fillRect(-fw, ft, 2 * fw, fb - ft); for (let i = 0; i < 36; i++) disc(g, (r() - .5) * 2 * fw, ft + r() * 170, .8 + r() * 1.3, 'rgba(255,255,255,.85)'); glow(g, 62, -430, 120, '255,240,190', .6); disc(g, 62, -430, 31, '#fff3c6'); disc(g, 54, -438, 6, 'rgba(210,190,140,.5)'); disc(g, 72, -420, 5, 'rgba(210,190,140,.5)');
      g.save(); g.beginPath(); g.rect(-fw, ft, 2 * fw, fb - ft); g.clip(); g.fillStyle = '#26386f'; g.beginPath(); g.moveTo(-fw, fb); for (let x = -fw; x <= fw; x += 10) g.lineTo(x, fb - 30 - 16 * Math.sin(x * .03)); g.lineTo(fw, fb); g.fill(); for (const [x, h] of [[-112, 44], [-60, 56], [92, 48]]) { g.fillStyle = '#1b2a58'; g.fillRect(x, fb - h, 38, h); poly(g, [[x - 5, fb - h], [x + 19, fb - h - 22], [x + 43, fb - h]], '#1b2a58'); g.fillStyle = '#ffd677'; g.fillRect(x + 8, fb - h + 10, 8, 9); g.fillRect(x + 23, fb - h + 10, 8, 9); } g.restore();
      g.fillStyle = '#7a4d2c'; g.fillRect(-5, ft, 10, fb - ft); g.fillRect(-fw, (ft + fb) / 2 - 5, 2 * fw, 10); g.fillStyle = '#9c683e'; rr(g, -fw - 28, fb + 10, 2 * fw + 56, 15, 4); g.fill();
      for (const s of [-1, 1]) { g.save(); g.scale(s, 1); g.fillStyle = lin(g, fw - 20, 0, fw + 78, 0, [[0, '#8f2f3b'], [.3, '#cf5359'], [.5, '#a33a45'], [.75, '#d65c60'], [1, '#8f2f3b']]); g.beginPath(); g.moveTo(fw - 46, ft - 26); g.lineTo(fw + 80, ft - 26); g.lineTo(fw + 84, fb + 52); g.lineTo(fw + 14, fb + 52); g.quadraticCurveTo(fw + 34, -350, fw - 46, ft - 26); g.fill(); g.fillStyle = '#f0c060'; g.fillRect(fw + 10, -338, 76, 9); g.restore(); } g.fillStyle = '#5f3a20'; rr(g, -fw - 104, ft - 35, 2 * fw + 208, 13, 6); g.fill(); disc(g, -fw - 106, ft - 29, 11, '#f0c060'); disc(g, fw + 106, ft - 29, 11, '#f0c060');
      // cadres, boiseries
      const frame = (x, y, a, b, c, d) => { g.fillStyle = '#8a5a30'; rr(g, x - a - 10, y - b - 10, 2 * a + 20, 2 * b + 20, 4); g.fill(); g.fillStyle = '#e7b75c'; g.fillRect(x - a - 4, y - b - 4, 2 * a + 8, 2 * b + 8); g.fillStyle = lin(g, 0, y - b, 0, y + b, [[0, c], [1, d]]); g.fillRect(x - a, y - b, 2 * a, 2 * b); };
      g.fillStyle = '#b98a58'; g.fillRect(-w, -150, 2 * w, 152); for (let x = -Math.ceil(w / 110) * 110; x < w; x += 110) { g.fillStyle = '#a67646'; rr(g, x + 11, -132, 88, 100, 4); g.fill(); g.fillStyle = '#c99a66'; rr(g, x + 17, -126, 76, 88, 3); g.fill(); } g.fillStyle = '#8a5a34'; g.fillRect(-w, -158, 2 * w, 13); g.fillStyle = '#d6a970'; g.fillRect(-w, -158, 2 * w, 4); g.fillStyle = '#7d5030'; g.fillRect(-w, -26, 2 * w, 28); g.fillStyle = '#a87446'; g.fillRect(-w, -26, 2 * w, 5);
      if (w > 520) {
        const cx = -Math.min(w * .5, 400), bx = Math.min(w * .56, 440);
        // l'horloge comtoise
        g.save(); g.translate(cx, 4); g.fillStyle = '#6d3f22'; g.fillRect(-62, -36, 124, 36); g.fillRect(-46, -330, 92, 300); rr(g, -62, -452, 124, 128, 8); g.fill(); g.beginPath(); g.moveTo(-68, -448); g.quadraticCurveTo(0, -512, 68, -448); g.fill(); g.fillStyle = '#8f5830'; g.fillRect(-52, -444, 104, 112); disc(g, 0, -388, 46, '#f0c060'); disc(g, 0, -388, 39, '#fff6dc'); for (let i = 0; i < 12; i++) disc(g, Math.sin(i / 12 * TAU) * 31, -388 + Math.cos(i / 12 * TAU) * 31, 2.6, '#4a2c18'); g.lineCap = 'round'; line(g, [[0, -388], [0, -415]], '#3a2114', 4); line(g, [[0, -388], [17, -379]], '#3a2114', 4); g.fillStyle = '#2f1a10'; rr(g, -30, -308, 60, 190, 5); g.fill(); line(g, [[0, -306], [9, -170]], '#f0c060', 4); disc(g, 10, -160, 17, '#ffd677'); g.restore();
        // la bibliothèque
        g.save(); g.translate(bx, 4); g.fillStyle = '#6d3f22'; rr(g, -112, -424, 224, 424, 6); g.fill(); for (let k = 0; k < 4; k++) { const y = -408 + k * 102; g.fillStyle = '#3c2214'; g.fillRect(-98, y, 196, 86); let x = -94; while (x < 78) { const a = 13 + r() * 12, h = 54 + r() * 24; g.fillStyle = ['#c9483c', '#3a72b0', '#e0ab3e', '#4a9460', '#8d56a0', '#e8d6b0'][r() * 6 | 0]; g.fillRect(x, y + 86 - h, a, h); g.fillStyle = 'rgba(255,240,200,.55)'; g.fillRect(x, y + 86 - h + 10, a, 4); x += a + 1.5; } } g.restore();
        frame(-w * .8, -370, 62, 48, '#8cc2e0', '#5b9a68'); frame(w * .87, -360, 50, 64, '#f2b27c', '#c9605a');
        // la lampe et le fauteuil
        const lx = -w * .78; glow(g, lx, -238, 250, '255,220,130', .6); line(g, [[lx, 0], [lx, -210]], '#5f3a20', 8); g.fillStyle = '#5f3a20'; g.beginPath(); g.ellipse(lx, 0, 38, 8, 0, 0, TAU); g.fill(); poly(g, [[lx - 58, -196], [lx - 30, -276], [lx + 30, -276], [lx + 58, -196]], lin(g, 0, -276, 0, -196, [[0, '#f0c060'], [1, '#fff0b4']]));
        const ax = w * .86; g.fillStyle = '#94424a'; rr(g, ax - 84, -190, 168, 180, 36); g.fill(); g.fillStyle = '#b95760'; rr(g, ax - 66, -172, 132, 116, 26); g.fill(); g.fillStyle = '#a84c55'; rr(g, ax - 108, -106, 52, 100, 22); g.fill(); rr(g, ax + 56, -106, 52, 100, 22); g.fill(); g.fillStyle = '#c8656d'; rr(g, ax - 60, -78, 120, 42, 14); g.fill();
      } else frame(-w * .84, -380, 34, 44, '#8cc2e0', '#5b9a68');
      const hx = Math.min(w * .3, 230); g.fillStyle = '#2b1710'; g.beginPath(); g.moveTo(hx - 27, 2); g.lineTo(hx - 27, -30); g.arc(hx, -30, 27, Math.PI, 0); g.lineTo(hx + 27, 2); g.fill(); g.strokeStyle = '#e0b078'; g.lineWidth = 5; g.stroke();   // le trou de la souris
    },
    floor(g, w, D, r) {
      ground(g, w, D, [[0, '#b9773f'], [.4, '#93562c'], [1, '#3a1f16']]); lanes(g, w, D, 46, ['rgba(255,210,150,.1)', 'rgba(70,30,10,.1)', 'rgba(255,225,170,.17)', 'rgba(0,0,0,0)'], 'rgba(62,28,14,.6)', 2.2, r);
      const m = Math.ceil(w / 46) + 1; for (let i = -m; i < m; i++) for (let k = 0; k < 3; k++) { const y = depth(D, 1 + r() * 9, 10); line(g, [at(i * 46, y), at(i * 46 + 46, y)], 'rgba(62,28,14,.6)', 1.6 + y * .005); }
      const ov = (a, b, c) => { g.fillStyle = c; g.beginPath(); g.ellipse(0, D * .27, a, b, 0, 0, TAU); g.fill(); }, a = Math.min(w * .82, 620), b = D * .21;   // le tapis
      ov(a, b, '#f0d79a'); ov(a * .97, b * .95, '#a23b48'); ov(a * .86, b * .82, '#f0c060'); ov(a * .84, b * .79, '#7f2c3c'); ov(a * .6, b * .54, '#c4575a'); shade(g, w, 24, 'rgba(50,20,10,.45)');
    } },

  /* ---------------- LE VOLCAN : éruption au crépuscule, orgues de basalte, lave au sol ---------------- */
  zone: {
    gloss: .16, air: 'embers',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#33244f'], [.34, '#7d3f66'], [.68, '#e0653f'], [1, '#ffb85e']])); glow(g, 0, -405, 520, '255,140,60', .85);
      for (let i = 0; i < 90; i++) { const t = r(), x = (r() - .5) * (60 + t * 420) + t * 170, y = -410 - t * 170, q = (24 + t * 80) * (.6 + r() * .6); g.fillStyle = rad(g, x, y, q, [[0, `rgba(${70 + 60 * (1 - t)},44,62,${.42 * (1 - t * .5)})`], [1, 'rgba(70,44,62,0)']]); g.beginPath(); g.arc(x, y, q, 0, TAU); g.fill(); }
      hill(g, w, wave(-120, 70, .008, 1), '#a34e55'); hill(g, w, wave(-70, 46, .013, 3), '#7d3a4b');
      const L = Math.min(560, w * .95 + 120), side = s => [[s * 52, -418], [s * 92, -352], [s * 128, -318], [s * 185, -222], [s * 262, -150], [s * L * .74, -66], [s * L, 4]], vol = () => poly(g, [[-52, -418], [-28, -404], [0, -410], [26, -402], ...side(1), ...side(-1).reverse()]);
      vol(); g.fillStyle = lin(g, -300, 0, 300, 0, [[0, '#8f4a50'], [.45, '#6b3445'], [1, '#432338']]); g.fill(); g.save(); vol(); g.clip();
      for (let i = 0; i < 26; i++) { const s = r() < .5 ? -1 : 1, x = s * r() * 60, d = s * (60 + r() * 380); line(g, [[x, -410], [x + d * .35, -270], [x + d * .62, -140], [x + d, 4]], i % 2 ? 'rgba(255,190,140,.12)' : 'rgba(30,12,26,.28)', 3 + r() * 6); }
      const flow = (p, a) => { g.lineCap = 'round'; g.lineJoin = 'round'; line(g, p, 'rgba(255,80,20,.35)', a * 2.3); line(g, p, '#ff6a1f', a); line(g, p, '#ffc24a', a * .5); line(g, p, '#fff3b0', a * .18); }; flow([[-14, -412], [-34, -350], [-22, -290], [-78, -210], [-70, -150], [-150, -70], [-166, 4]], 25); flow([[18, -410], [40, -345], [84, -282], [78, -220], [150, -140], [226, -84], [262, 4]], 22); flow([[2, -410], [6, -330], [32, -250], [14, -180], [44, -90], [30, 4]], 17); g.restore();
      g.fillStyle = '#ffd25e'; g.beginPath(); g.ellipse(0, -410, 48, 9, 0, 0, TAU); g.fill();
      for (let i = 0; i < 15; i++) { const a = -Math.PI * (.2 + i / 14 * .6), l = 60 + r() * 100, p = [[Math.cos(a) * 14, -414]]; for (let k = 1; k < 7; k++) p.push([Math.cos(a) * l * k / 6, -414 + Math.sin(a) * l * 1.1 * k / 6 + k * k * 2.4]); line(g, p, '#ffb13d', 3.4); disc(g, ...p[6], 4 + r() * 4, '#fff0a0'); }
      // orgues de basalte de chaque côté
      for (const s of [-1, 1]) { const n = Math.max(3, Math.min(9, Math.round(w * .36 / 40))); for (let i = n; i >= 0; i--) { const x = s * (w - i * 40 + 6), h = 372 * Math.pow(1 - i / (n + 1), .75) + 26 + r() * 44, q = 23; g.fillStyle = lin(g, x - q, 0, x + q, 0, s < 0 ? [[0, '#2b1c2c'], [.6, '#4d3344'], [1, '#8a5054']] : [[0, '#8a5054'], [.4, '#4d3344'], [1, '#2b1c2c']]); g.fillRect(x - q, -h, 2 * q, h + 4); poly(g, [[x - q, -h], [x - q * .5, -h - 10], [x + q * .5, -h - 10], [x + q, -h], [x + q * .5, -h + 8], [x - q * .5, -h + 8]], '#9a646a'); if (r() < .4) line(g, [[x - 6, -h * .7], [x + 4, -h * .6], [x - 3, -h * .5], [x + 7, -h * .4]], '#ff8a35', 3); } }
      // blocs sur chaînes, comme sur la carte
      if (w > 520) for (const [x, y] of [[-w * .44, -330], [w * .44, -375]]) { line(g, [[x, -TOP], [x, y]], '#21141f', 6); g.fillStyle = lin(g, 0, y, 0, y + 84, [[0, '#594053'], [1, '#2a1a28']]); rr(g, x - 46, y, 92, 84, 7); g.fill(); g.strokeStyle = '#1b0f18'; g.lineWidth = 4; g.stroke(); line(g, [[x - 24, y + 26], [x - 8, y + 34]], '#ffb13d', 7); line(g, [[x + 24, y + 26], [x + 8, y + 34]], '#ffb13d', 7); for (let k = 0; k < 4; k++) poly(g, [[x - 40 + k * 21, y + 83], [x - 23 + k * 21, y + 83], [x - 31 + k * 21, y + 102]], '#b98f92'); }
    },
    floor(g, w, D, r) {
      ground(g, w, D, [[0, '#6b4450'], [.35, '#47303d'], [1, '#170f18']]); g.fillStyle = '#ff7a26'; g.fillRect(-w, -3, 2 * w, 7); g.fillStyle = '#ffd25e'; g.fillRect(-w, -1, 2 * w, 2.5);
      // dalles de basalte à six côtés, joints incandescents
      const n = 8; for (let i = 0; i < n; i++) { const y0 = depth(D, i + .25, n), y1 = depth(D, i + 1.2, n), y = (y0 + y1) / 2, k = 1 + y / VP, a = 46 * k, m = Math.ceil(w / (a * 1.5)) + 1; for (let j = -m; j <= m; j++) { const x = (j + (i % 2) * .5) * a * 1.72, h = (y1 - y0) * .66; const p = [[x - a, y], [x - a * .5, y - h], [x + a * .5, y - h], [x + a, y], [x + a * .5, y + h], [x - a * .5, y + h]].map(([X, Y]) => [X + (r() - .5) * a * .1, Y]); poly(g, p, `rgba(${62 + r() * 26},${40 + r() * 16},${52 + r() * 16},.9)`); const hot = r() < .3; g.lineJoin = 'round'; if (hot) { g.strokeStyle = 'rgba(255,90,20,.3)'; g.lineWidth = 8 * k * .6; g.stroke(); } g.strokeStyle = hot ? '#ff9a3c' : 'rgba(22,12,20,.85)'; g.lineWidth = hot ? 2.6 : 3; g.stroke(); } }
    } },

  /* ---------------- LA FOSSE : le fond du gouffre, vu d'en bas, parois, méduses et ancres ---------------- */
  dropper: {
    gloss: .12, air: 'bubbles',
    back(g, w, r) {
      box(g, w, lin(g, 0, -TOP, 0, 0, [[0, '#9ff0e6'], [.2, '#3fb3c6'], [.6, '#1c6b99'], [1, '#133f70']])); glow(g, 0, -TOP, 420, '240,255,240', .95); g.save(); g.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const x = (i - 4) * 38, q = 16 + r() * 22; g.fillStyle = lin(g, 0, -TOP, 0, 0, [[0, 'rgba(220,255,240,.24)'], [1, 'rgba(180,240,255,0)']]); poly(g, [[x - q * .4, -TOP], [x + q * .4, -TOP], [x * 2.1 + q * 1.5, 0], [x * 2.1 - q * 1.5, 0]]); g.fill(); } g.restore();
      // parois : trois plans qui se resserrent vers la lumière
      const wall = (s, a, amp, c1, c2, f) => { const X = y => s * (a * w + amp * (Math.sin(y * f + s) * .6 + Math.sin(y * f * 2.7 + s * 2) * .3) + (-y / TOP) * -w * .08); g.fillStyle = lin(g, s * a * w, 0, s * w, 0, [[0, c1], [1, c2]]); g.beginPath(); g.moveTo(s * w * 1.02, 4); g.lineTo(X(0) - s * 34, 4); for (let y = -6; y >= -TOP - 10; y -= 12) g.lineTo(X(y) + s * (r() * 7), y); g.lineTo(s * w * 1.02, -TOP - 10); g.fill(); return X; };
      for (const s of [-1, 1]) { wall(s, .5, 40, '#2a80a6', '#205f8c', .011); wall(s, .66, 44, '#1d6288', '#164a72', .014); }
      const jelly = (x, y, s, c) => { glow(g, x, y, 74 * s, c, .5); g.save(); g.translate(x, y); g.scale(s, s); g.strokeStyle = `rgba(${c},.75)`; g.lineWidth = 3; g.lineCap = 'round'; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 9, 3); g.bezierCurveTo(i * 9 + 11, 28, i * 9 - 12, 48, i * 12, 80); g.stroke(); } g.fillStyle = rad(g, -6, -14, 40, [[0, '#fff'], [.4, `rgba(${c},.95)`], [1, `rgba(${c},.55)`]]); g.beginPath(); g.moveTo(-31, 5); g.bezierCurveTo(-31, -42, 31, -42, 31, 5); g.quadraticCurveTo(21, 13, 15, 5); g.quadraticCurveTo(0, 14, -15, 5); g.quadraticCurveTo(-21, 13, -31, 5); g.fill(); g.restore(); };
      const wx = w > 520 ? .4 : .46; jelly(-w * wx, -400, 1.15, '255,150,205'); jelly(w * .2, -462, .8, '180,190,255'); jelly(w * wx, -330, 1, '255,205,140');
      // l'ancre suspendue, au centre
      g.save(); g.translate(0, -395); g.strokeStyle = '#173a52'; for (let y = -170, k = 0; y < -58; y += 19, k++) { g.lineWidth = 5; g.beginPath(); g.ellipse(0, y, k % 2 ? 4 : 8, 12, 0, 0, TAU); g.stroke(); } g.lineCap = 'round'; g.lineJoin = 'round'; for (const [c, l] of [['#12304a', 25], ['#7f97a8', 17], ['#c3d4dc', 5]]) { g.strokeStyle = c; g.lineWidth = l; g.beginPath(); g.arc(0, -44, 13, 0, TAU); g.moveTo(0, -30); g.lineTo(0, 88); g.moveTo(-36, -8); g.lineTo(36, -8); g.moveTo(-76, 34); g.quadraticCurveTo(-62, 88, 0, 92); g.quadraticCurveTo(62, 88, 76, 34); g.stroke(); } for (const s of [-1, 1]) poly(g, [[s * 92, 42], [s * 74, 8], [s * 52, 40]], '#7f97a8'); g.restore();
      for (const s of [-1, 1]) { const X = wall(s, .82, 40, '#0f3f5e', '#071f38', .017); g.strokeStyle = 'rgba(110,215,225,.35)'; g.lineWidth = 4; g.stroke();   // paroi proche : barres de corail, algues, murène
        for (const y of w > 520 ? [-150, -330, -470] : [-330]) { const x = X(y), l = w > 520 ? 130 - Math.abs(y + 330) * .25 : 60; g.fillStyle = lin(g, 0, y - 14, 0, y + 16, [[0, '#ff8f7c'], [1, '#b8384f']]); rr(g, s > 0 ? x - l : x - 30, y - 13, l + 30, 26, 13); g.fill(); for (let k = 14; k < l; k += 20) for (const d of [-1, 1]) poly(g, [[x - s * k - 8, y + d * 11], [x - s * k + 8, y + d * 11], [x - s * k, y + d * 30]], d < 0 ? '#ff9c86' : '#c9455a'); }
        for (let i = 0; i < 6; i++) { const y = -30 - i * 88, x = X(y) + s * 20; g.strokeStyle = i % 2 ? '#2fa07a' : '#1f7f6c'; g.lineWidth = 6; g.lineCap = 'round'; for (const d of [0, 13]) { g.beginPath(); g.moveTo(x + s * d, y); g.quadraticCurveTo(x - s * (34 - d), y - 26, x - s * (12 - d), y - 64 + d); g.stroke(); } }
        for (let i = 0; i < 22; i++) { const y = -r() * TOP; glow(g, X(y) + s * (14 + r() * w * .14), y, 15, '130,255,230', .8); } }
    },
    floor(g, w, D, r) {   // le lit de sable et de perles
      ground(g, w, D, [[0, '#e6dbae'], [.2, '#bcc3a4'], [.6, '#3f7590'], [1, '#12304f']]); for (let i = 0; i < 18; i++) { const y = depth(D, i + 1, 19); g.strokeStyle = 'rgba(255,250,215,.17)'; g.lineWidth = 1.6 + y * .012; g.beginPath(); for (let x = -w; x <= w; x += 14) g.lineTo(x, y + Math.sin(x * (.028 - i * .0009) + i * 2.3) * (3 + y * .03)); g.stroke(); }
      for (let i = 0; i < 34; i++) { const y = depth(D, .8 + r() * 8, 10), x = (r() - .5) * 2 * w, q = 4 + y * .045; if (Math.abs(x) < w * .2 && r() < .6) continue; g.fillStyle = 'rgba(20,50,80,.3)'; g.beginPath(); g.ellipse(x + 2, y + q * .8, q * 1.2, q * .4, 0, 0, TAU); g.fill(); disc(g, x, y, q, rad(g, x - q * .35, y - q * .4, q * 1.5, [[0, '#fff'], [.5, '#fbe6ea'], [1, '#c39ab6']])); }
    } },
};

// Peint le décor d'une carte dans un canvas : W × H en pixels d'écran, hz = hauteur de la ligne du sol.
export function paintScene(c, id, W, H, hz) {
  const s = S[id] || S.epave, k = hz / TOP, w = W / 2 / k, D = (H - hz) / k;
  c.save(); c.beginPath(); c.rect(0, 0, W, H); c.clip(); c.translate(W / 2, hz); c.scale(k, k); c.lineCap = 'butt'; c.lineJoin = 'miter';
  c.save(); s.back(c, w, mulberry32(7)); c.restore(); c.save(); s.floor(c, w, D, mulberry32(11)); c.restore(); c.restore();
  // le sol renvoie un peu le décor : copie retournée, de plus en plus effacée
  const cv = c.canvas, t = c.getTransform(), h = Math.min(H - hz, hz) * .8, m = document.createElement('canvas'); m.width = Math.max(1, Math.round(W * t.a / 2)); m.height = Math.max(1, Math.round(h * t.d / 2));
  const g = m.getContext('2d'); g.translate(0, m.height); g.scale(1, -1); g.drawImage(cv, t.e, t.f + (hz - h) * t.d, W * t.a, h * t.d, 0, 0, m.width, m.height); g.setTransform(1, 0, 0, 1, 0, 0);
  g.globalCompositeOperation = 'destination-in'; g.fillStyle = lin(g, 0, 0, 0, m.height, [[0, `rgba(0,0,0,${s.gloss * 1.6})`], [1, 'rgba(0,0,0,0)']]); g.fillRect(0, 0, m.width, m.height); c.drawImage(m, 0, hz, W, h);
}

// Ce qui flotte dans l'air, dessiné à chaque image par-dessus le décor (positions calculées : rien à garder en mémoire)
export function paintAir(c, id, W, H, hz, t) {
  const kind = (S[id] || S.epave).air, u = hz / TOP, f = (a, b) => ((a % b) + b) % b;
  const n = Math.round(Math.min(kind === 'snow' ? 90 : 34, W / 11));
  for (let i = 0; i < n; i++) {
    const a = f(i * 127.13, 97) / 97, b = f(i * 71.7, 53) / 53, q = f(i * 31.3, 17) / 17;
    if (kind === 'snow') { const y = f(b * H + t * (26 + 34 * q) * u * 1.6, H), x = f(a * W + Math.sin(t * .7 + i) * 16 * u, W); c.fillStyle = `rgba(255,255,255,${.45 + .45 * q})`; c.beginPath(); c.arc(x, y, (1.4 + 2.8 * q) * u, 0, TAU); c.fill(); }
    else if (kind === 'bubbles') { const y = H - f(b * H + t * (30 + 40 * q) * u, H * 1.02), x = a * W + Math.sin(t * 1.4 + i) * 9 * u, r = (2 + 6 * q) * u; c.strokeStyle = 'rgba(232,255,252,.6)'; c.lineWidth = 1.3 * u; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke(); c.fillStyle = 'rgba(255,255,255,.75)'; c.beginPath(); c.arc(x - r * .35, y - r * .35, r * .22, 0, TAU); c.fill(); }
    else if (kind === 'embers') { const y = H * .95 - f(b * H + t * (34 + 46 * q) * u, H), x = a * W + Math.sin(t * .9 + i) * 22 * u; c.fillStyle = `rgba(255,${150 + 80 * q | 0},70,${.45 + .45 * Math.sin(t * 3 + i)})`; c.beginPath(); c.arc(x, y, (1.4 + 2 * q) * u, 0, TAU); c.fill(); }
    else if (kind === 'fireflies') { const x = f(a * W + Math.sin(t * .33 + i * 2) * 46 * u, W), y = H * (.24 + .58 * b) + Math.cos(t * .45 + i) * 24 * u, l = .5 + .5 * Math.sin(t * 1.7 + i * 1.9), r = 11 * u; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(250,255,170,${.9 * l})`); g.addColorStop(.25, `rgba(230,255,120,${.4 * l})`); g.addColorStop(1, 'rgba(230,255,120,0)'); c.fillStyle = g; c.fillRect(x - r, y - r, 2 * r, 2 * r); }
    else if (kind === 'dust') { const x = f(a * W + t * 5 * u * (q - .5), W), y = H * (.08 + .7 * b) + Math.sin(t * .4 + i) * 13 * u; c.fillStyle = `rgba(255,240,205,${.12 + .26 * (.5 + .5 * Math.sin(t * .8 + i * 1.3))})`; c.beginPath(); c.arc(x, y, (1 + 1.5 * q) * u, 0, TAU); c.fill(); }
    else if (i < 7) { const x = f(a * W + t * (16 + 9 * q) * u, W * 1.1) - W * .05, y = hz * (.16 + .2 * b) + Math.sin(t * .8 + i) * 6 * u, s = (9 + 5 * q) * u, z = Math.sin(t * 5 + i * 2) * s * .45; c.strokeStyle = 'rgba(80,45,70,.7)'; c.lineWidth = 2 * u; c.beginPath(); c.moveTo(x - s, y - z); c.quadraticCurveTo(x - s * .35, y - s * .3, x, y); c.quadraticCurveTo(x + s * .35, y - s * .3, x + s, y - z); c.stroke(); }
  }
}
