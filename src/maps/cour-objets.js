import { rr } from '../core/util.js';
/* =========================================================
   Ce que l'on cherche et ce qui vit dans la cour (Déneigeuse) : dessins à la main, centrés sur (0, 0), dans un carré de 32 px
   ========================================================= */
const TAU = Math.PI * 2, K = '#3a2140';
const disc = (g, x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const box = (g, x, y, w, h, f, r = 0) => { g.fillStyle = f; rr(g, x, y, w, h, r); g.fill(); };
const sh = (g, d, f, s, w = 1.6) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } if (s) { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } };
// ce que l'on cherche pendant les missions
export const TOOL = {
  ampoule: (g, i = 0) => { const c = ['#ff5a5f', '#ffd04d', '#57d18c', '#5fb8ff', '#ff9ae0'][i % 5]; box(g, -4, -13, 8, 7, '#5b4a78', 2); sh(g, 'M-4-6C-13 0-8 13 0 13S13 0 4-6Z', c, K); sh(g, 'M-5 0Q-6 4-4 7', null, 'rgba(255,255,255,.85)', 2.2); },
  carotte: g => { sh(g, 'M-13 6L9-8Q14-4 11 0Z', '#ff8a3a', K); sh(g, 'M10-7L14-13M11-5L16-8', null, '#57b96a', 2.4); sh(g, 'M-3 1L-1 3M3-3L6 0', null, '#c95f1e', 1.4); },
  chapeau: g => { box(g, -9, -12, 18, 17, '#3c3350', 2); box(g, -9, -1, 18, 5, '#e2505a'); box(g, -15, 4, 30, 5, '#3c3350', 2.5); sh(g, 'M-6-9V-3', null, 'rgba(255,255,255,.35)', 2); },
  echarpe: g => { sh(g, 'M-13-7Q0 1 13-7L12-1Q0 7-12-1Z', '#e2505a', K); sh(g, 'M3 1L11 1L12 13L4 13Z', '#e2505a', K); box(g, 4.4, 6, 7, 3, '#fff3ec'); },
  graines: g => { sh(g, 'M-9-7Q0-3 9-7Q15 13 0 13T-9-7Z', '#d9b27a', K); sh(g, 'M-10-9Q0-5 10-9L8-13H-8Z', '#d9b27a', K); for (const [x, y] of [[-3, 3], [3, 2], [0, 7]]) { g.fillStyle = '#6b4423'; g.beginPath(); g.ellipse(x, y, 1.5, 2.6, .4, 0, TAU); g.fill(); } },
  lettre: g => { box(g, -14, -9, 28, 19, K, 3); box(g, -12.6, -7.6, 25.2, 16.2, '#fff8ec', 2); sh(g, 'M-12-7L0 3L12-7', null, '#c9a58a', 1.8); disc(g, 0, 3, 3.6, '#e2404c'); },
  cerfIc: g => { g.save(); g.translate(0, -3); g.scale(.8, .8); TOOL.cerf(g); g.restore(); },
  cerf: g => { sh(g, 'M0 14Q-9 18-4 24T-6 34', null, '#fff3ec', 1.8); for (const y of [20, 29]) sh(g, `M-9 ${y - 3}L0 ${y + 2}V${y - 4}L-9 ${y + 2}Z`, '#ffd04d', K, 1); sh(g, 'M0-17L13-2L0 14L-13-2Z', '#e2505a', K); sh(g, 'M0-17V14M-13-2H13', null, '#fff3ec', 1.6); },
  chat: g => { g.save(); g.scale(.68, .68); cat(g, 0, 17, 1, 1, 0); g.restore(); },
  voiture: g => { sh(g, 'M-15 7V1Q-14-3-9-3L-6-10H6L10-3Q15-2 15 3V7Z', '#35a0ae', K); sh(g, 'M-7-3L-4.6-8H-.6V-3ZM1-3V-8H5L7.6-3Z', '#ffe9c4'); disc(g, -8, 8, 4.2, K); disc(g, 8, 8, 4.2, K); disc(g, -8, 8, 1.7, '#fff'); disc(g, 8, 8, 1.7, '#fff'); },
  porte: g => { box(g, -10, -15, 20, 30, K, 3); box(g, -8.4, -13.4, 16.8, 27, '#2f7a70', 2); disc(g, 5, 2, 1.8, '#ffd98a'); disc(g, 0, -6, 3.8, '#2c8a55'); disc(g, 0, -6, 1.7, '#2f7a70'); },
  boite: g => { box(g, -2, 0, 4, 15, '#4a2d3a'); box(g, -13, -11, 26, 17, K, 6); box(g, -11.6, -9.6, 23.2, 14.2, '#d8404c', 5); box(g, -7, -5, 14, 3, '#7d1e30', 1); box(g, 9, -15, 3, 10, '#ffd04d'); },
  renard: g => { g.save(); g.translate(-3, 12); g.scale(.52, .52); fox(g, 0, 0, 1, 0); g.restore(); },
  plow: g => { g.save(); g.translate(0, 13); g.scale(.17, .17); plow(g, 0); g.restore(); },
  toit: g => { sh(g, 'M-15 2L0-11L15 2Z', '#a94244', K); sh(g, 'M-16 1L0-14L16 1L12 1L0-9L-12 1Z', '#fff', K, 1.2); for (const [x, y, r] of [[-13, 9, 3.4], [13, 8, 3], [-9, 13, 2.2], [10, 13, 2.6]]) disc(g, x, y, r, '#fff'); },
  vent: g => { for (const [y, l] of [[-8, 9], [0, 14], [8, 6]]) sh(g, `M-14 ${y}H${l - 6}Q${l} ${y} ${l} ${y - 4}T${l - 5} ${y - 7}`, null, '#dff1ff', 2.6); },
  aurore: g => { for (const [x, c] of [[-10, '#7dffc0'], [-3, '#7fd8ff'], [4, '#b79bff'], [11, '#ff9ad6']]) sh(g, `M${x} 12Q${x - 5} 2 ${x} -5T${x} -14`, null, c, 4.6); },
  fusible: g => { box(g, -13, -6, 26, 12, K, 4); box(g, -11.6, -4.6, 23.2, 9.2, 'rgba(255,240,190,.95)', 3); box(g, -13, -6, 7, 12, '#c98a4e', 2.5); box(g, 6, -6, 7, 12, '#c98a4e', 2.5); sh(g, 'M-6 0L-2-2L2 2L6 0', null, '#e2503c', 1.8); },
  cadeau: g => { box(g, -13, -5, 26, 18, K, 3); box(g, -11.6, -3.6, 23.2, 15.4, '#e2404c', 2); box(g, -14, -8, 28, 7, K, 2.5); box(g, -12.6, -6.8, 25.2, 4.6, '#f2606a', 1.5); box(g, -2.6, -7, 5.2, 19, '#ffd97a'); sh(g, 'M0-8C-10-18-14-8 0-8C14-8 10-18 0-8Z', '#ffd97a', K, 1.4); },
};
export function drawObj(g, id, x, y, s = 1, i = 0) { const f = TOOL[id]; if (!f) return; g.save(); g.translate(x, y); g.scale(s, s); f(g, i); g.restore(); }
/* ---------- ce qui change dans la cour quand une mission avance ---------- */
export function snowman(g, w, t) {   // (0, 0) : au sol ; w : [carotte, chapeau, écharpe]
  const ball = (y, r) => { disc(g, 0, y, r + 1.4, 'rgba(120,96,160,.55)'); const q = g.createRadialGradient(-r * .35, y - r * .4, 2, 0, y, r); q.addColorStop(0, '#fff'); q.addColorStop(1, '#d9cdee'); disc(g, 0, y, r, q); };
  sh(g, 'M-20-60L-46-82M-40-77L-48-76M-40-77L-39-86', null, '#6b4236', 4); g.save(); g.translate(20, -60); g.rotate(Math.sin(t * 2.6) * .14); sh(g, 'M0 0L26-22M20-17L28-16M20-17L19-26', null, '#6b4236', 4); g.restore(); ball(-22, 29); ball(-64, 21.5); ball(-97, 16.5);
  for (const y of [-70, -60, -30]) disc(g, 0, y, 2.4, '#3c3350'); if (t % 5 > .16) { disc(g, -6, -101, 2.6, '#2c2038'); disc(g, 6, -101, 2.6, '#2c2038'); disc(g, -5.2, -101.9, .8, '#fff'); disc(g, 6.8, -101.9, .8, '#fff'); } else sh(g, 'M-8.4-101H-3.6M3.6-101H8.4', null, '#2c2038', 1.8);
  // content dès le départ, joues roses et grand sourire de petits cailloux ; un clin d'œil de temps en temps
  for (const x of [-10.5, 10.5]) disc(g, x, -94, 3.4, 'rgba(255,120,140,.38)'); for (let i = -3; i <= 3; i++) disc(g, i * 2.7, -86.4 - i * i * .52, 1.25, '#2c2038');
  if (w[0]) sh(g, 'M-1-98.5L17-94.5L-1-91.5Z', '#ff8a3a', '#b5541a', 1.4); else disc(g, 0, -95, 1.9, '#8a7aa6');
  if (w[2]) { const k = Math.sin(t * 2.2) * 4; sh(g, 'M-17-86Q0-74 17-86L18-78Q0-66-18-78Z', '#e2505a', '#8d2438'); sh(g, `M8-78L17-79Q${22 + k}-64 ${20 + k * 1.5}-48L${10 + k * 1.5}-47Q${11 + k}-62 8-78Z`, '#e2505a', '#8d2438'); }
  if (w[1]) { box(g, -13, -136, 26, 26, '#3c3350', 3); box(g, -13, -118, 26, 6, '#e2505a'); box(g, -21, -113, 42, 6, '#3c3350', 3); }
}
export function feeder(g, full) {   // pendue au toit de la cabane : (0, 0) = l'accroche
  sh(g, 'M0 0V22', null, '#6b4236', 2.5); sh(g, 'M-20 36L0 20L20 36Z', '#a2503c', '#5c2f22'); box(g, -13, 36, 3, 22, '#8a5a44'); box(g, 10, 36, 3, 22, '#8a5a44'); box(g, -18, 57, 36, 5, '#8a5a44', 2); if (full) sh(g, 'M-10 57Q0 40 10 57Z', '#e0b56c', '#8a5a2c', 1.2);
}
export function bird(g, x, y, f, flap, col) { g.save(); g.translate(x, y); g.scale(f, 1); sh(g, 'M-6-6L-14-9L-12-3Z', '#4d3a5c'); g.fillStyle = '#6d5a80'; g.beginPath(); g.ellipse(0, -6, 8, 6.4, 0, 0, TAU); g.fill(); g.fillStyle = col; g.beginPath(); g.ellipse(2.4, -4.6, 5, 4.4, 0, 0, TAU); g.fill(); disc(g, 6, -11, 4.6, '#6d5a80'); disc(g, 7.4, -11.8, 1.1, '#fff'); disc(g, 7.8, -11.8, .7, '#1c1226'); sh(g, 'M10-11L14.5-10L10-8.6Z', '#ffb03a'); if (flap) sh(g, `M-3-8Q-6 ${-8 - 12 * flap} 5 ${-9 - 5 * flap}Z`, '#5a486c'); else sh(g, 'M-3-3H-1M2 0V2M-1 0V2', null, '#ffb03a', 1.2); g.restore(); }
export function cat(g, x, y, f, sit, t) {
  const tail = Math.sin(t * 2.4) * 5; g.save(); g.translate(x, y); g.scale(f, 1);
  sh(g, sit ? `M-10-4Q-24-4-20 ${-16 + tail}` : `M-13-12Q-25-14-23 ${-28 + tail}`, null, '#e0924a', 5);
  if (sit) { g.fillStyle = '#f0a55c'; g.beginPath(); g.ellipse(-1, -11, 11, 12, .1, 0, TAU); g.fill(); g.fillStyle = '#fff0dc'; g.beginPath(); g.ellipse(4, -9, 5, 8, .1, 0, TAU); g.fill(); } else { box(g, -14, -17, 26, 11, '#f0a55c', 5); const k = Math.sin(t * 18) * 3; for (const [a, b] of [[-11, k], [-6, -k], [5, k], [9, -k]]) sh(g, `M${a}-8L${a + b}-1`, null, '#e0924a', 3.4); }
  const hx = sit ? 5 : 14, hy = sit ? -26 : -21; sh(g, `M${hx - 8} ${hy - 4}L${hx - 7} ${hy - 14}L${hx - 1} ${hy - 7}ZM${hx + 8} ${hy - 4}L${hx + 7} ${hy - 14}L${hx + 1} ${hy - 7}Z`, '#e0924a'); disc(g, hx, hy, 8.4, '#f0a55c'); disc(g, hx + 3, hy + 3, 3.8, '#fff0dc'); disc(g, hx - 1, hy - 1, 1.4, '#2c1a2c'); disc(g, hx + 5, hy - 1, 1.4, '#2c1a2c'); disc(g, hx + 3.4, hy + 1.8, 1, '#d8606a'); g.restore();
}
// la porte ouverte et le voisin qui salue ; (0, 0) = pied de la maison, au milieu (mêmes repères que house())
export function neighbor(g, k, t) {   // k : 0 fermée, 1 grande ouverte
  g.save(); g.beginPath(); g.rect(-160, -130, 66, 130); g.clip(); const q = g.createLinearGradient(0, -130, 0, 0); q.addColorStop(0, '#ffe6a6'); q.addColorStop(1, '#ffb060'); g.fillStyle = q; g.fillRect(-160, -130, 66, 130);
  g.save(); g.translate(-124, 0); const wave = Math.sin(t * 7) * .35; g.save(); g.translate(17, -44); g.rotate(-.9 + wave); box(g, -4, -30, 9, 32, '#5a8a5c', 4); disc(g, .5, -32, 6, '#f2c9a8'); g.restore(); box(g, -20, -62, 40, 64, '#5a8a5c', 14); box(g, -20, -22, 40, 24, '#4a5a80'); disc(g, 0, -76, 17, '#f2c9a8'); sh(g, 'M-16-74Q-15-52 0-51T16-74Q8-66 0-68T-16-74Z', '#fff'); sh(g, 'M-18-81Q-8-103 6-98Q17-94 18-81Z', '#d8404c'); box(g, -19, -84, 38, 7, '#fff', 3); disc(g, 9, -99, 4.5, '#fff'); disc(g, -6, -76, 1.9, K); disc(g, 6, -76, 1.9, K); g.restore();
  g.restore(); const w = 66 * (1 - k * .86); g.fillStyle = '#28685f'; g.beginPath(); g.moveTo(-160, -130); g.lineTo(-160 + w, -130 + k * 7); g.lineTo(-160 + w, -k * 3); g.lineTo(-160, 0); g.fill(); g.strokeStyle = 'rgba(8,40,38,.6)'; g.lineWidth = 2; g.stroke(); if (k < .5) disc(g, -160 + w - 8, -62, 4, '#ffd98a');
}
/* ---------- les visiteurs ---------- */
export function fox(g, x, y, f, t, held) { g.save(); g.translate(x, y); g.scale(f, 1); const k = Math.sin(t * 20) * 5, b = Math.abs(Math.sin(t * 20)) * 2.5; g.translate(0, -b); for (const [a, d] of [[-13, k], [-8, -k], [8, k], [12, -k]]) sh(g, `M${a}-10L${a + d} 0`, null, '#4a2430', 3.8);
  sh(g, `M-14-17C-34-30-46-18-40-8C-32-6-20-6-14-12Z`, '#e8743a', '#7a3420', 1.3); sh(g, 'M-41-9C-44-14-42-19-37-20C-37-15-37-11-34-8Z', '#fff3e6'); g.fillStyle = '#e8743a'; g.beginPath(); g.ellipse(0, -15, 18, 8.4, 0, 0, TAU); g.fill(); sh(g, 'M10-14Q6-28 14-32L16-38L20-32L25-37L26-30Q30-27 36-22Q30-16 20-15Z', '#e8743a', '#7a3420', 1.3); sh(g, 'M36-22Q30-16 20-15Q22-21 28-22Z', '#fff3e6'); disc(g, 24, -26, 1.5, '#2c1a2c'); disc(g, 36, -22, 1.8, '#2c1a2c'); if (held) { sh(g, 'M14-19L50-24', null, '#5c2f22', 5); sh(g, 'M14-19L50-24', null, '#c98a55', 2.8); sh(g, 'M46-30L64-33Q69-24 66-17L48-18Z', '#d6404a', '#6b1a2c'); } g.restore(); }
export function plow(g, t) {   // (0, 0) : au sol, milieu ; roule vers la droite
  for (const x of [-52, 28]) { disc(g, x, -15, 17, '#241531'); disc(g, x, -15, 7.5, '#b9aac8'); } box(g, -86, -66, 92, 46, '#f0a92e', 5); box(g, -86, -48, 92, 6, '#fff3d6'); box(g, 4, -92, 52, 72, '#f0a92e', 7); box(g, 18, -84, 32, 28, '#d6eef4', 4); box(g, -90, -26, 152, 9, '#4b3a5c', 3); box(g, 22, -101, 14, 9, Math.sin(t * 14) > 0 ? '#ffcf4d' : '#a86a1e', 3); sh(g, 'M66-52Q92-30 96 0L76 0Q74-26 60-36Z', '#d6404a', '#6b1a2c'); disc(g, 59, -38, 5, '#fff2c0');
}
export function sleigh(g, t) {   // le traîneau va vers la gauche ; (0, 0) : le milieu du traîneau
  for (let i = 0; i < 3; i++) { const x = -92 - i * 58, y = Math.sin(t * 6 + i) * 4; g.save(); g.translate(x, y); g.scale(-1, 1); for (const [a, s] of [[-10, 1], [-5, -1], [9, 1], [14, -1]]) sh(g, `M${a} 2L${a + s * Math.sin(t * 11 + i) * 8} 18`, null, '#7a4a34', 3); g.fillStyle = '#a86a44'; g.beginPath(); g.ellipse(2, -2, 17, 8, 0, 0, TAU); g.fill(); sh(g, 'M14-4L22-22L34-20L34-14L26-12L21 0Z', '#a86a44'); sh(g, 'M23-22L18-34M20-29L13-31M27-22L29-34M28-30L34-33', null, '#6b4236', 2.2); disc(g, 34, -17, i === 2 ? 3 : 2, i === 2 ? '#ff4a4f' : '#3a2140'); disc(g, 28, -18, 1.2, '#2c1a2c'); g.restore(); }
  sh(g, 'M-34 2Q-120-4-236-2', null, '#c9a45a', 2); sh(g, 'M46 20H-30Q-46 20-46 8M-26 20V10M30 20V8', null, '#ffcf4d', 4); sh(g, 'M-38 8Q-42-14-28-14Q-22 0 0-2Q22-2 26-26Q46-30 44-2Q42 10 28 10H-26Q-36 10-38 8Z', '#c4303e', '#6b1a2c', 2);
  disc(g, 30, -30, 17, '#8a5a34'); for (const [x, y, c] of [[24, -44, '#5fb8ff'], [36, -45, '#57d18c']]) box(g, x - 6, y - 5, 12, 11, c, 2); sh(g, 'M-14-2Q-16-28 0-28T14-2Z', '#e2404c', '#7d1e30'); disc(g, -2, -36, 9, '#f2c9a8'); sh(g, 'M-11-35Q-12-20-2-19T8-34Q0-31-11-35Z', '#fff'); sh(g, 'M-12-39Q-4-54 8-46Q14-42 12-36L7-38Z', '#e2404c'); box(g, -13, -42, 21, 5, '#fff', 2.4); disc(g, 13, -35, 3.4, '#fff'); disc(g, -5, -37, 1.2, '#2c1a2c');
}
