import { U } from '../core/config.js';
import { lerp, mulberry32 } from '../core/util.js';
import { palmTree } from '../render/plants.js';
/* =========================================================
   ARRIÈRE-PLANS LOINTAINS (Favelas, Neige, Épave)
   Règle : plus c'est loin, plus c'est pâle et proche de la couleur du ciel (ou de l'eau) ;
   rien d'aussi contrasté que les plateformes, pour qu'on lise la carte d'un coup d'œil.
   ========================================================= */
const TAU = Math.PI * 2;
const lin = (g, x0, y0, x1, y1, st) => { const q = g.createLinearGradient(x0, y0, x1, y1); st.forEach(([k, c]) => q.addColorStop(k, c)); return q; };
const rad = (g, x, y, r, st) => { const q = g.createRadialGradient(x, y, 0, x, y, r); st.forEach(([k, c]) => q.addColorStop(k, c)); return q; };
const mix = (a, b, k) => { const p = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), A = p(a), B = p(b); return `rgb(${A.map((v, i) => Math.round(v + (B[i] - v) * k)).join(',')})`; };
// relief : ligne de crête en bruit doux (plusieurs vagues), remplie jusqu'en bas
const ridge = (base, amp, f, ph) => x => base - amp * (Math.sin(x * f + ph) * .6 + Math.sin(x * f * 2.3 + ph * 1.7) * .28 + Math.sin(x * f * 5.1 + ph * 3) * .12);
function fillRidge(g, m, y, fill) { g.fillStyle = fill; g.beginPath(); g.moveTo(0, m.H); for (let x = 0; x <= m.W + 8; x += 8) g.lineTo(x, y(x)); g.lineTo(m.W, m.H); g.closePath(); g.fill(); }
// nuage : bancs étirés, dessous coloré
function cloud(g, r, x, y, w, top, under) {
  for (const [c, dy] of [[under, 5], [top, 0]]) { g.fillStyle = c; g.beginPath(); const q = mulberry32(Math.round(x * 7 + y)); for (let i = 0; i < 9; i++) { const k = i / 8, e = Math.sin(Math.PI * (.12 + k * .76)), h = w * .095 * e * (.6 + q() * .7), cx = x + (k - .5) * w * .84, rx = w * .11 * e; g.moveTo(cx + rx, y + dy - h * .7); g.ellipse(cx, y + dy - h * .7, rx, h, 0, 0, TAU); } g.fill(); }
}

/* ---------------- FAVELAS : fin d'après-midi sur la baie, collines couvertes de maisons ---------------- */
export function farFavelas(g, m) {
  const { W, L } = m, r = mulberry32(12), y0 = L(0), sx = 10.4 * U, sy = 1.75 * U;
  g.fillStyle = lin(g, 0, 0, 0, y0, [[0, '#5e97cf'], [.3, '#a9c3d6'], [.55, '#f6d3a0'], [.8, '#f7ae78'], [1, '#ef8f6c']]); g.fillRect(0, 0, W, m.H);
  g.fillStyle = rad(g, sx, sy, 6.5 * U, [[0, 'rgba(255,248,222,1)'], [.07, 'rgba(255,240,200,.85)'], [.2, 'rgba(255,218,160,.42)'], [.55, 'rgba(255,190,140,.14)'], [1, 'rgba(255,190,140,0)']]); g.fillRect(0, 0, W, m.H);
  g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(sx, sy, 34, 0, TAU); g.fill();
  for (const [x, y, w] of [[1.7, .75, 300], [4.6, 1.25, 380], [8.2, .6, 260], [11.4, 1.05, 300], [6.4, 2.0, 240], [2.8, 2.05, 220]]) cloud(g, r, x * U, y * U, w, 'rgba(255,240,222,.62)', 'rgba(240,160,130,.4)');
  // la baie et les grands rochers, tout au loin
  const sea = L(2.35); g.fillStyle = lin(g, 0, sea, 0, L(1), [[0, '#f3c79c'], [1, '#c9a59c']]); g.fillRect(0, sea, W, y0 - sea);
  g.fillStyle = 'rgba(255,244,214,.55)'; for (let i = 0; i < 46; i++) { const y = sea + 3 + r() * 44, w = 8 + r() * 34; g.fillRect(sx - w / 2 + (r() - .5) * (40 + (y - sea) * 3.4), y, w, 1.6); }
  const rock = (x, k, w, lean, col) => { const yT = L(k), b = L(2.2); g.fillStyle = lin(g, x - w, 0, x + w, 0, [[0, mix(col, '#7f5f78', .22)], [.6, col], [1, mix(col, '#ffe2b0', .45)]]); g.beginPath(); g.moveTo(x - w * 1.5, b); g.bezierCurveTo(x - w * .85, b - 10, x - w * .75 + lean, yT, x + lean, yT); g.bezierCurveTo(x + w * .62 + lean, yT, x + w * .6, b - 30, x + w * 1.6, b); g.fill(); };
  rock(5.3 * U, 3.35, 70, 8, '#d9a596'); rock(6.35 * U, 2.95, 95, -10, '#d6a08f'); rock(8.55 * U, 4.05, 62, 14, '#cf988c'); rock(1.9 * U, 3.5, 120, 20, '#d9a898');
  g.fillStyle = lin(g, 0, L(4.2), 0, L(2.4), [[0, 'rgba(248,196,150,0)'], [1, 'rgba(248,196,150,.6)']]); g.fillRect(0, L(4.2), W, L(2) - L(4.2));
  // téléphérique : deux pylônes, câble, cabines
  // (chaque pylône descend jusqu'à la colline : aucun pied dans le vide)
  const pyl = (x, k, f) => { const y = L(k), b = f(x) + 16, w = 7 + (b - y) * .07; g.strokeStyle = 'rgba(120,75,75,.7)'; g.lineWidth = 2.6; g.lineJoin = 'round'; g.beginPath(); g.moveTo(x - w, b); g.lineTo(x - 3, y); g.lineTo(x + 3, y); g.lineTo(x + w, b); g.stroke(); g.lineWidth = 1.4; g.beginPath(); const n = Math.max(2, Math.round((b - y) / 26)); for (let i = 0; i < n; i++) { const t0 = i / n, t1 = (i + 1) / n, w0 = 3 + (w - 3) * t0, w1 = 3 + (w - 3) * t1, y0 = y + (b - y) * t0, y1 = y + (b - y) * t1; g.moveTo(x - w0, y0); g.lineTo(x + w1, y1); g.moveTo(x + w0, y0); g.lineTo(x - w1, y1); } g.stroke(); g.lineWidth = 3; g.beginPath(); g.moveTo(x - 13, y); g.lineTo(x + 13, y); g.stroke(); };
  // collines : de la plus pâle à la plus proche, les maisons empilées suivent la pente, fenêtres allumées
  const HOUSE = ['#e7a28c', '#f0c493', '#a7c3b4', '#d98d86', '#ecd9b4', '#c3a4b8', '#e5b06f', '#9fb6c9'];
  const slope = (y, haze, cell, seed, dens) => {
    const q = mulberry32(seed); fillRidge(g, m, y, mix('#b56f63', '#f5b98d', haze));
    for (let row = 0; row < 22; row++) for (let x = -10 + (row % 2) * cell * .5; x < W + 10; x += cell * (.82 + q() * .3)) {
      const yb = y(x) + cell * .75 * (row + .9) + (q() - .5) * cell * .3; if (yb > y0 + cell) continue;
      const patch = Math.sin(x * .021 + seed) + Math.sin(yb * .045 + x * .008);   // taches de verdure entre les quartiers : la colline respire
      if (patch > 1.05 || q() > dens) { if (q() < .8) { g.fillStyle = mix(q() < .5 ? '#7d8f63' : '#94a06c', '#f5b98d', haze); g.beginPath(); g.ellipse(x + cell * .5, yb - cell * .2, cell * (.55 + q() * .3), cell * (.4 + q() * .25), 0, 0, TAU); g.fill(); } continue; }
      const w = cell * (.72 + q() * .4), h = cell * (.62 + q() * .55), c = mix(HOUSE[Math.floor(q() * HOUSE.length)], '#f5b98d', haze);
      g.fillStyle = c; g.fillRect(x, yb - h, w, h);
      g.fillStyle = `rgba(110,50,55,${.3 * (1 - haze)})`; g.fillRect(x, yb - h, w * .3, h);                     // côté à l'ombre
      g.fillStyle = q() < .5 ? mix('#a5503f', '#f5b98d', haze) : mix('#e9ddd0', '#f5b98d', haze); g.fillRect(x - 1, yb - h - 2, w + 2, 2.6);   // toit
      const lit = q() < .3; g.fillStyle = lit ? `rgba(255,232,150,${.95 - haze * .5})` : `rgba(80,42,48,${.5 * (1 - haze)})`;
      g.fillRect(x + w * .42, yb - h * .68, w * .16, h * .28); if (w > 13) g.fillRect(x + w * .7, yb - h * .68, w * .16, h * .28);
    }
  };
  const farHill = ridge(L(2.75), 60, .0042, .4); slope(farHill, .68, 15, 21, .88);
  g.strokeStyle = 'rgba(95,60,65,.55)'; g.lineWidth = 1.6; pyl(4.1 * U, 3.55, farHill); pyl(8.9 * U, 3.75, farHill);
  g.beginPath(); g.moveTo(0, L(2.9)); g.quadraticCurveTo(2.2 * U, L(2.9), 4.1 * U, L(3.55)); g.quadraticCurveTo(6.5 * U, L(3.05), 8.9 * U, L(3.75)); g.quadraticCurveTo(10.6 * U, L(3.5), W, L(4.2)); g.stroke();
  for (const [x, k, c] of [[5.35, 3.27, '#d8685a'], [7.55, 3.34, '#e9c05a'], [2.6, 3.03, '#6aa5b4']]) { g.strokeStyle = 'rgba(95,60,65,.6)'; g.beginPath(); g.moveTo(x * U, L(k)); g.lineTo(x * U, L(k) + 9); g.stroke(); g.fillStyle = mix(c, '#f5b98d', .3); g.beginPath(); g.roundRect(x * U - 10, L(k) + 9, 20, 14, 4); g.fill(); g.fillStyle = 'rgba(255,246,220,.8)'; g.fillRect(x * U - 7, L(k) + 12, 14, 4.5); }
  slope(ridge(L(1.95), 46, .006, 2.6), .5, 25, 33, .84);
  // palmiers entre les maisons
  for (const [x, k, h, l] of [[2.95, 1.25, 112, .5], [4.35, 1.0, 88, -.4], [5.9, 1.3, 96, .3], [8.05, 1.1, 92, -.5], [11.75, 1.45, 104, -.4], [1.0, 1.5, 96, .4], [10.75, 1.2, 80, .3]]) palmTree(g, x * U, L(k) + 40, h, { trunk: '#a07d68', leaf: ['#8a8a68', '#97966f', '#aaa57a'], lean: l, seed: x });
  g.fillStyle = lin(g, 0, L(3), 0, y0, [[0, 'rgba(248,178,130,0)'], [1, 'rgba(248,178,130,.5)']]); g.fillRect(0, L(3), W, y0 - L(3));
  // cerfs-volants et oiseaux
  // chacun tient par son fil à un toit de la colline ; aucun ne passe derrière une maison du premier plan ni devant le soleil
  for (const [x, y, c, a, ax, ay] of [[4.95, .92, '#d9655c', .35, 4.55, 3.62], [5.55, 1.72, '#4f9db8', -.25, 5.2, 3.7], [8.45, 1.5, '#e6b64a', .3, 8.62, 3.66]]) {
    const X = x * U, Y = y * U, AX = ax * U, AY = ay * U; g.save(); g.strokeStyle = 'rgba(110,70,75,.5)'; g.lineWidth = 1; g.beginPath(); g.moveTo(X, Y + 3); g.quadraticCurveTo(X + (AX - X) * .25, Y + (AY - Y) * .7, AX, AY); g.stroke();
    g.translate(X, Y); g.rotate(a); const col = mix(c, '#f3d3a8', .18); g.strokeStyle = col; g.lineWidth = 1.6; g.beginPath(); g.moveTo(0, 17); g.bezierCurveTo(9, 27, -8, 36, 3, 48); g.stroke(); for (const [tx, ty] of [[3, 25], [-2, 35], [2, 46]]) { g.fillStyle = col; g.beginPath(); g.moveTo(tx - 4, ty - 3); g.lineTo(tx + 4, ty + 3); g.lineTo(tx + 4, ty - 3); g.lineTo(tx - 4, ty + 3); g.fill(); }
    g.beginPath(); g.moveTo(0, -15); g.lineTo(11, 0); g.lineTo(0, 17); g.lineTo(-11, 0); g.closePath(); g.fillStyle = col; g.fill(); g.fillStyle = 'rgba(255,255,255,.3)'; g.beginPath(); g.moveTo(0, -15); g.lineTo(0, 17); g.lineTo(-11, 0); g.fill(); g.strokeStyle = 'rgba(90,50,55,.55)'; g.lineWidth = 1; g.beginPath(); g.moveTo(0, -15); g.lineTo(0, 17); g.moveTo(-11, 0); g.lineTo(11, 0); g.stroke(); g.restore();
  }
  g.strokeStyle = 'rgba(110,75,85,.55)'; g.lineWidth = 1.8; for (let i = 0; i < 9; i++) { const x = (4.4 + r() * 2.2) * U, y = (.5 + r() * .7) * U, s = 4 + r() * 4; g.beginPath(); g.moveTo(x - s, y - s * .5); g.quadraticCurveTo(x - s * .3, y - s * .7, x, y); g.quadraticCurveTo(x + s * .3, y - s * .7, x + s, y - s * .5); g.stroke(); }
}

/* ---------------- NEIGE : nuit claire, aurore, montagnes taillées par la lune, vallée et village ---------------- */
export function farNeige(g, m) {
  const { W, H, L } = m, r = mulberry32(2), mx = 7.2 * U, my = 1.15 * U;
  g.fillStyle = lin(g, 0, 0, 0, L(1), [[0, '#26317c'], [.35, '#4a57ae'], [.65, '#8481cd'], [.85, '#c3a6da'], [1, '#efc0d8']]); g.fillRect(0, 0, W, H);
  for (let i = 0; i < 210; i++) { const x = r() * W, y = r() * L(5.2), s = r() < .06 ? 2.2 : .5 + r() * 1.1; g.fillStyle = `rgba(255,255,255,${.25 + r() * .6})`; g.beginPath(); g.arc(x, y, s, 0, TAU); g.fill(); if (s > 2) { g.fillRect(x - 6, y - .5, 12, 1); g.fillRect(x - .5, y - 6, 1, 12); } }
  // aurore : le large bandeau doux des débuts de la carte (Clément le préfère aux rideaux verticaux)
  g.save(); g.globalCompositeOperation = 'lighter';
  for (const [y0, amp, col] of [[1.6, .5, 'rgba(110,255,200,.11)'], [2.4, .4, 'rgba(150,200,255,.09)']]) for (let k = 0; k < 6; k++) { g.strokeStyle = col; g.lineWidth = 46 - k * 6; g.beginPath(); for (let x = -20; x <= W + 20; x += 10) g.lineTo(x, y0 * U + Math.sin(x * .004 + k * .4 + y0) * amp * U + k * 6); g.stroke(); }
  g.restore();
  g.fillStyle = rad(g, mx, my, 2.8 * U, [[0, 'rgba(255,248,220,.6)'], [.2, 'rgba(255,242,220,.2)'], [1, 'rgba(255,240,220,0)']]); g.fillRect(0, 0, W, H);
  g.fillStyle = rad(g, mx - 12, my - 12, 62, [[0, '#fffdf0'], [.7, '#fbf1d2'], [1, '#e8d9b4']]); g.beginPath(); g.arc(mx, my, 46, 0, TAU); g.fill();
  g.fillStyle = 'rgba(214,198,162,.42)'; for (const [dx, dy, q] of [[-14, -8, 9], [12, 10, 7], [6, -18, 5], [-6, 16, 6], [22, -8, 4]]) { g.beginPath(); g.arc(mx + dx, my + dy, q, 0, TAU); g.fill(); }
  // montagnes à facettes : versant éclairé (côté lune), versant à l'ombre, neige qui coule le long des arêtes
  const range = (pk, base, cL, cS, snow, seed) => { const q = mulberry32(seed);
    for (const [x, k, w] of pk) { const X = x * U, Y = L(k), B = L(base), side = X < mx ? 1 : -1, wl = w * U * (.9 + q() * .25), wr = w * U * (.9 + q() * .25);
      const edge = []; for (let i = 0; i <= 7; i++) edge.push([X + (i ? (q() - .5) * 26 * (i % 2 ? 1 : -1) + side * -i * 3 : 0), lerp(Y, B, i / 7)]);
      const face = (dx, c) => { g.fillStyle = lin(g, 0, Y, 0, B, [[0, c], [1, '#b7addc']]); g.beginPath(); g.moveTo(X, Y); let px = X, py = Y; for (let i = 1; i <= 6; i++) { px = X + dx * i / 6 + (q() - .5) * 14; py = lerp(Y, B, i / 6) + (q() - .5) * 12; g.lineTo(px, i === 6 ? B : py); } for (let i = 7; i >= 0; i--) g.lineTo(edge[i][0], edge[i][1]); g.fill(); };
      face(-wl, side > 0 ? cS : cL); face(wr, side > 0 ? cL : cS);
      // calotte de neige : bord inférieur en dents
      const cap = (B - Y) * snow, half = (dx, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(X, Y - 1); g.lineTo(X + dx * snow, Y + cap); for (let i = 1; i <= 6; i++) { const t = 1 - i / 6; g.lineTo(X + dx * snow * t * (.96 + q() * .06), Y + cap * (i % 2 ? .72 + q() * .12 : 1.02 + q() * .16)); } g.closePath(); g.fill(); };
      half(-wl, side > 0 ? '#cfd3f2' : '#fbfbff'); half(wr, side > 0 ? '#fbfbff' : '#cfd3f2');
      g.strokeStyle = 'rgba(255,255,255,.28)'; g.lineWidth = 2; for (let j = 0; j < 4; j++) { const t = snow + .08 + q() * .4, d = (q() < .5 ? -wl : wr) * t * (.3 + q() * .5); g.beginPath(); g.moveTo(X + d * .6, lerp(Y, B, t * .8)); g.lineTo(X + d, lerp(Y, B, t + .16)); g.stroke(); }
    } };
  range([[.2, 6.2, 1.9], [2.5, 6.9, 1.8], [5.6, 6.5, 1.9], [9.7, 6.8, 2], [12.6, 6.4, 1.8], [15.6, 6.9, 1.9]], 2.6, '#a7a5dd', '#8f8dcf', .24, 4);
  g.fillStyle = lin(g, 0, L(5.6), 0, L(3), [[0, 'rgba(200,188,230,0)'], [1, 'rgba(200,188,230,.45)']]); g.fillRect(0, L(5.6), W, H);
  range([[1.5, 6.2, 2], [4.3, 5.6, 1.7], [7.9, 5.9, 1.9], [11.1, 6.6, 2.1], [14.3, 5.8, 1.9]], 2, '#b3aee2', '#9691d2', .28, 9);
  const mist = (k, a) => { g.fillStyle = lin(g, 0, L(k + .8), 0, L(k - .5), [[0, 'rgba(228,214,240,0)'], [.6, `rgba(228,214,240,${a})`], [1, 'rgba(228,214,240,0)']]); g.fillRect(0, L(k + .8), W, 1.3 * U); };
  mist(3.6, .6);
  // forêt : sapins enneigés, deux rangées ; la plus proche est à peine plus foncée
  const pine = (x, y, h, c, s) => { for (let k = 0; k < 4; k++) { const w = h * (.3 - k * .06), yy = y - h * k * .22; g.fillStyle = c; g.beginPath(); g.moveTo(x - w, yy); g.quadraticCurveTo(x, yy - h * .06, x + w, yy); g.lineTo(x, yy - h * .36); g.fill(); g.fillStyle = s; g.beginPath(); g.moveTo(x - w * .62, yy - h * .13); g.lineTo(x, yy - h * .36); g.lineTo(x + w * .5, yy - h * .16); g.quadraticCurveTo(x, yy - h * .2, x - w * .62, yy - h * .13); g.fill(); } };
  const h1 = ridge(L(3.35), 38, .0052, .5), h2 = ridge(L(2.2), 26, .0068, 2.2);
  fillRidge(g, m, h1, lin(g, 0, L(4), 0, L(1.6), [[0, '#d6cff0'], [1, '#b9b3e2']]));
  for (let i = 0; i < 120; i++) { const x = r() * W; pine(x, h1(x) + 4 + r() * 16, 26 + r() * 26, '#8f8ecb', 'rgba(240,240,255,.6)'); }
  mist(2.7, .55);
  // le village : église, maisons aux fenêtres allumées, halo chaud, fumée, chemin
  fillRidge(g, m, h2, lin(g, 0, L(2.6), 0, L(.8), [[0, '#e6e0f7'], [1, '#c2bce8']]));
  const vx = 9.2 * U; g.fillStyle = rad(g, vx, h2(vx), 260, [[0, 'rgba(255,206,140,.42)'], [1, 'rgba(255,206,140,0)']]); g.fillRect(vx - 260, L(3.6), 520, 330);
  const house = (x, y, w, h, c) => { g.fillStyle = c; g.fillRect(x, y - h, w, h); g.fillStyle = 'rgba(70,60,120,.22)'; g.fillRect(x, y - h, w * .3, h); g.fillStyle = '#f8f7ff'; g.beginPath(); g.moveTo(x - 5, y - h + 2); g.lineTo(x + w / 2, y - h - w * .5); g.lineTo(x + w + 5, y - h + 2); g.closePath(); g.fill(); g.fillStyle = '#ffd98a'; for (const k of [.2, .58]) g.fillRect(x + w * k, y - h * .68, w * .2, h * .3); if (r() < .6) { g.fillStyle = 'rgba(245,240,255,.35)'; for (let j = 0; j < 5; j++) { g.beginPath(); g.arc(x + w * .75 + j * 4 + Math.sin(j) * 3, y - h - w * .4 - j * 9, 3 + j * 1.7, 0, TAU); g.fill(); } } };
  for (let i = 0; i < 24; i++) { const x = (6.4 + r() * 6.2) * U, y = h2(x) + 8 + r() * 26; house(x, y, 22 + r() * 14, 16 + r() * 8, ['#c0909f', '#a294c9', '#cfa57f', '#93adca'][i % 4]); }
  { const x = vx - 6, y = h2(vx) + 14; house(x - 34, y, 44, 26, '#a79ac6'); g.fillStyle = '#a79ac6'; g.fillRect(x + 8, y - 54, 18, 54); g.fillStyle = '#f8f7ff'; g.beginPath(); g.moveTo(x + 4, y - 52); g.lineTo(x + 17, y - 92); g.lineTo(x + 30, y - 52); g.fill(); g.fillStyle = '#ffd98a'; g.fillRect(x + 14, y - 44, 6, 10); }
  for (let i = 0; i < 70; i++) { const x = r() * W; if (Math.abs(x - vx) < 170 && r() < .75) continue; pine(x, h2(x) + 24 + r() * 26, 30 + r() * 26, '#8583c4', 'rgba(244,244,255,.7)'); }
  g.fillStyle = 'rgba(222,212,242,.22)'; g.fillRect(0, L(2.4), W, H);
}

/* ---------------- ÉPAVE : eau profonde, rayons doux, récifs en plusieurs plans, cité engloutie, baleine ---------------- */
export function farEpave(g, m) {
  const { W, H, L } = m, r = mulberry32(3);
  g.fillStyle = lin(g, 0, 0, 0, H, [[0, '#6db3ad'], [.12, '#5aa5a3'], [.38, '#3d9298'], [.7, '#1f7180'], [1, '#124d61']]); g.fillRect(0, 0, W, H);
  g.fillStyle = rad(g, 8.6 * U, -40, 7.5 * U, [[0, 'rgba(220,250,232,.2)'], [.35, 'rgba(200,245,230,.09)'], [1, 'rgba(180,240,225,0)']]); g.fillRect(0, 0, W, H);
  // baleine au loin, à peine visible
  { g.save(); g.translate(3.4 * U, 2.35 * U); g.rotate(-.1); g.scale(1.25, 1.25); g.fillStyle = 'rgba(38,122,130,.55)'; g.beginPath(); g.moveTo(-120, 6); g.bezierCurveTo(-100, -34, 10, -44, 70, -10); g.quadraticCurveTo(104, 2, 128, -20); g.quadraticCurveTo(152, -32, 168, -26); g.quadraticCurveTo(150, -12, 144, 0); g.quadraticCurveTo(152, 14, 166, 24); g.quadraticCurveTo(140, 24, 126, 8); g.quadraticCurveTo(80, 28, 20, 32); g.bezierCurveTo(-50, 38, -112, 30, -120, 6); g.fill(); g.beginPath(); g.moveTo(-40, 24); g.quadraticCurveTo(-20, 62, 12, 66); g.quadraticCurveTo(2, 42, -4, 26); g.fill(); g.strokeStyle = 'rgba(170,230,220,.22)'; g.lineWidth = 1.6; for (let i = 0; i < 6; i++) { g.beginPath(); g.moveTo(-112 + i * 4, 10 + i * 3.4); g.quadraticCurveTo(-60, 16 + i * 4, -6, 14 + i * 3.4); g.stroke(); } g.fillStyle = 'rgba(200,240,230,.4)'; g.beginPath(); g.arc(-86, -2, 2.4, 0, TAU); g.fill(); g.restore(); }
  // rayons de lumière : larges, fondus sur les bords
  g.save(); g.globalCompositeOperation = 'lighter';
  for (let i = 0; i < 13; i++) { const x = (2.2 + i * .95 + r() * .5) * U, a = (8.6 * U - x) * -.42, w = 34 + r() * 60, al = (.035 + r() * .055) * .42, h = (4.5 + r() * 3) * U; for (let k = 0; k < 4; k++) { const q = w * (1 - k * .22); g.fillStyle = lin(g, 0, 0, 0, h, [[0, `rgba(214,255,238,${al})`], [1, 'rgba(214,255,238,0)']]); g.beginPath(); g.moveTo(x - q * .35, 0); g.lineTo(x + q * .35, 0); g.lineTo(x + a + q, h); g.lineTo(x + a - q, h); g.fill(); } }
  g.restore();
  // plans successifs : falaises et arches de récif
  const reef = (y, c1, c2) => fillRidge(g, m, y, lin(g, 0, L(5), 0, H, [[0, c1], [1, c2]]));
  const pillar = (x, k, w, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x - w * 1.5, H); g.bezierCurveTo(x - w * .7, L(k * .5), x - w * 1.15, L(k) + 26, x - w * .5, L(k)); g.quadraticCurveTo(x, L(k) - 16, x + w * .55, L(k) + 6); g.bezierCurveTo(x + w * 1.2, L(k * .75), x + w * .5, L(k * .4), x + w * 1.6, H); g.fill(); };
  reef(ridge(L(2.9), 80, .0046, 2), 'rgba(58,150,152,.75)', 'rgba(30,108,120,.75)');
  pillar(1.1 * U, 5.1, 70, 'rgba(52,142,146,.7)'); pillar(12.9 * U, 5.6, 80, 'rgba(52,142,146,.7)');
  { g.strokeStyle = 'rgba(52,142,146,.7)'; g.lineWidth = 46; g.lineCap = 'round'; g.beginPath(); g.moveTo(12.85 * U, L(5.1)); g.quadraticCurveTo(11.9 * U, L(6.1), 10.9 * U, L(4.6)); g.quadraticCurveTo(10.55 * U, L(3.6), 10.7 * U, L(2)); g.stroke(); }
  // cité engloutie : colonnes, fronton brisé
  const ruin = 'rgba(44,132,138,.85)', lit = 'rgba(150,220,208,.28)';
  const col = (x, k, w) => { g.fillStyle = ruin; g.fillRect(x - w / 2, L(k), w, L(1.2) - L(k)); g.fillRect(x - w * .8, L(k) - 6, w * 1.6, 8); g.fillStyle = lit; g.fillRect(x + w * .12, L(k), w * .2, L(1.2) - L(k)); };
  for (const [x, k] of [[1.9, 3.05], [2.35, 3.05], [2.8, 3.05], [3.25, 2.3], [10.0, 2.4], [10.55, 2.9], [11.0, 2.9]]) col(x * U, k, 15);
  g.fillStyle = ruin; g.beginPath(); g.moveTo(1.7 * U, L(3.1)); g.lineTo(2.35 * U, L(3.5)); g.lineTo(2.7 * U, L(3.3)); g.lineTo(2.78 * U, L(3.36)); g.lineTo(3.0 * U, L(3.1)); g.fill(); g.fillRect(10.4 * U, L(3.08), .78 * U, 13);
  g.fillStyle = 'rgba(40,126,132,.3)'; g.fillRect(0, L(3.4), W, H);
  // bancs de poissons au loin
  const school = (cx, cy, n, sp, c) => { g.fillStyle = c; for (let i = 0; i < n; i++) { const a = r() * TAU, d = Math.sqrt(r()), x = cx + Math.cos(a) * d * sp, y = cy + Math.sin(a) * d * sp * .3, s = .7 + r() * .6; g.beginPath(); g.ellipse(x, y, 7 * s, 2.6 * s, 0, 0, TAU); g.fill(); g.beginPath(); g.moveTo(x + 5 * s, y); g.lineTo(x + 11 * s, y - 3.4 * s); g.lineTo(x + 11 * s, y + 3.4 * s); g.fill(); } };
  school(11.2 * U, 1.7 * U, 34, 95, 'rgba(30,104,112,.5)'); school(5.6 * U, 1.0 * U, 22, 70, 'rgba(40,120,125,.42)'); school(1.2 * U, 3.7 * U, 16, 60, 'rgba(24,92,102,.45)');
  // méduses pâles
  for (const [x, y, s] of [[4.9, 2.9, 1], [12.4, 2.6, .8], [9.6, .95, .7], [.7, 1.5, .75]]) { g.save(); g.translate(x * U, y * U); g.scale(s, s); g.strokeStyle = 'rgba(220,255,245,.26)'; g.lineWidth = 1.8; for (let i = -2; i <= 2; i++) { g.beginPath(); g.moveTo(i * 6, 2); g.bezierCurveTo(i * 6 + 6, 18, i * 6 - 7, 30, i * 7, 48); g.stroke(); } g.fillStyle = rad(g, 0, -4, 20, [[0, 'rgba(240,255,250,.55)'], [1, 'rgba(190,240,230,.22)']]); g.beginPath(); g.moveTo(-18, 3); g.bezierCurveTo(-18, -24, 18, -24, 18, 3); g.quadraticCurveTo(0, 9, -18, 3); g.fill(); g.restore(); }
  // forêt d'algues et premier récif, plus sombres vers le fond
  reef(ridge(L(1.35), 44, .0072, 1), 'rgba(28,100,112,.9)', 'rgba(16,72,88,.95)');
  const kelp = (x, h, c, w) => { const ph = r() * 6; g.strokeStyle = c; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, H); for (let y = 0; y <= h; y += 9) g.lineTo(x + Math.sin(y * .022 + ph) * 13, H - 40 - y); g.stroke(); g.fillStyle = c; for (let y = 30; y < h; y += 17) { const s = (y / 17 | 0) % 2 ? 1 : -1, xx = x + Math.sin(y * .022 + ph) * 13; g.beginPath(); g.ellipse(xx + s * 9, H - 40 - y - 4, 10, 3.2, s * -.55, 0, TAU); g.fill(); } };
  for (let i = 0; i < 30; i++) { const side = r() < .5 ? r() * 3.4 : 10.4 + r() * 3.6; kelp((r() < .25 ? r() * 14 : side) * U, 130 + r() * 330, 'rgba(24,104,102,.42)', 3 + r() * 2.5); }
  for (let i = 0; i < 26; i++) { const x = r() * W, y = L(.95 + r() * .5), s = 12 + r() * 20; g.strokeStyle = 'rgba(36,112,118,.75)'; g.lineWidth = 4.5; for (let j = -2; j <= 2; j++) { g.beginPath(); g.moveTo(x, y + 26); g.quadraticCurveTo(x + j * s * .25, y, x + j * s * .5, y - s * (1.2 - Math.abs(j) * .22)); g.stroke(); } }
  for (let i = 0; i < 90; i++) { g.fillStyle = `rgba(225,255,248,${.08 + r() * .2})`; g.beginPath(); g.arc(r() * W, r() * H, .8 + r() * 2.2, 0, TAU); g.fill(); }
}
