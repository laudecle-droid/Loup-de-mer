import { rr } from '../core/util.js';
/* =========================================================
   Ce que l'on cherche et ce qui vit dans la cour (Déneigeuse) : dessins à la main, centrés sur (0, 0), dans un carré de 32 px
   ========================================================= */
const TAU = Math.PI * 2, K = '#3a2140';
const disc = (g, x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const ring = (g, x, y, r, s, w) => { g.strokeStyle = s; g.lineWidth = w; g.beginPath(); g.arc(x, y, r, 0, TAU); g.stroke(); };
const box = (g, x, y, w, h, f, r = 0) => { g.fillStyle = f; rr(g, x, y, w, h, r); g.fill(); };
const sh = (g, d, f, s, w = 1.6) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } if (s) { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } };
const star = (g, r, q, f, s, n = 5) => { g.beginPath(); for (let i = 0; i < 2 * n; i++) { const a = -Math.PI / 2 + i * Math.PI / n, k = i % 2 ? q : r; g.lineTo(Math.cos(a) * k, Math.sin(a) * k); } g.closePath(); g.fillStyle = f; g.fill(); if (s) { g.strokeStyle = s; g.lineWidth = 1.6; g.lineJoin = 'round'; g.stroke(); } };
// les objets perdus dans la neige, rares : r = 1 courant (1 point), 2 (2 points), 3 rare (3 points), 4 très rare (5 points)
export const OBJ = {
  moufle: { n: 'Moufle perdue', un: 'une moufle perdue', r: 1, d: g => { sh(g, 'M-8 6V-5C-8-15 6-15 6-5V-2C9-7 14-4 11 1L6 7V8Z', '#e2505a', K); box(g, -10, 6, 18, 7, '#fff3ec', 3); sh(g, 'M-4-4L2-4M-1-7V-1', null, '#fff', 1.8); } },
  sucre: { n: 'Sucre d’orge', un: 'un sucre d’orge', r: 1, d: g => { g.lineCap = 'round'; const p = 'M-4 13V-5C-4-15 9-15 9-5'; sh(g, p, null, K, 8); sh(g, p, null, '#fff', 5.4); g.save(); g.setLineDash([4, 5]); sh(g, p, null, '#e2404c', 5.4); g.restore(); } },
  pomme: { n: 'Pomme de pin', un: 'une pomme de pin', r: 1, d: g => { sh(g, 'M0-14C9-8 11 2 6 11Q0 15-6 11C-11 2-9-8 0-14Z', '#8a5638', K); for (const [y, w] of [[-6, 5], [0, 8], [6, 7]]) for (let i = -1; i < 2; i++) sh(g, `M${i * w * .8 - 3} ${y}q3 5 6 0`, '#c08a5c', '#5c3524', 1); } },
  biscuit: { n: 'Bonhomme en pain d’épices', un: 'un bonhomme en pain d’épices', r: 1, d: g => { sh(g, 'M-4-2C-9-8-5-14 0-14S9-8 4-2L11 0Q13 5 8 5L5 5L8 12Q5 15 2 13L0 8L-2 13Q-5 15-8 12L-5 5L-8 5Q-13 5-11 0Z', '#c98148', K); disc(g, -2.4, -8, 1.1, K); disc(g, 2.4, -8, 1.1, K); sh(g, 'M-2.5-5Q0-3 2.5-5', null, '#fff', 1.4); disc(g, 0, 0, 1.4, '#ff5a5f'); disc(g, 0, 4, 1.4, '#57d18c'); } },
  bouton: { n: 'Gros bouton', un: 'un gros bouton', r: 1, d: g => { disc(g, 0, 0, 12.5, K); disc(g, 0, 0, 11, '#4aa8c8'); ring(g, 0, 0, 7.6, '#2c7894', 1.8); for (const [x, y] of [[-3, -3], [3, -3], [-3, 3], [3, 3]]) disc(g, x, y, 1.6, '#173f52'); sh(g, 'M-7-6Q-4-9 0-9', null, 'rgba(255,255,255,.7)', 2); } },
  noisette: { n: 'Noisette d’écureuil', un: 'une noisette d’écureuil', r: 1, d: g => { sh(g, 'M-10-1C-9 8-4 13 0 14C4 13 9 8 10-1Z', '#c98a4e', K); sh(g, 'M-12-1Q-12-10 0-10T12-1Q6 3 3-1Q0 3-3-1Q-6 3-12-1Z', '#7d9a4e', K); sh(g, 'M0-10V-14', null, K, 2.4); sh(g, 'M-5 3Q-4 8-1 10', null, 'rgba(255,240,215,.7)', 1.8); } },
  clochette: { n: 'Clochette', un: 'une clochette', r: 1, d: g => { sh(g, 'M-11 8Q-7 5-7-3C-7-12 7-12 7-3Q7 5 11 8Z', '#ffcf4d', K); disc(g, 0, 11, 3.2, '#d99a22'); ring(g, 0, -12, 2.6, K, 1.8); sh(g, 'M-3-6Q-4-2-4 3', null, 'rgba(255,255,255,.8)', 2); } },
  chaussette: { n: 'Chaussette rayée', un: 'une chaussette rayée', r: 1, d: g => { sh(g, 'M-6-13H6V2L12 7Q13 14 5 13L-4 9Q-7 7-6 2Z', '#57b98a', K); g.save(); g.clip(new Path2D('M-6-13H6V2L12 7Q13 14 5 13L-4 9Q-7 7-6 2Z')); for (const y of [-6, 0]) box(g, -9, y, 20, 3, '#fff3ec'); g.restore(); box(g, -8, -14, 16, 6, '#e2505a', 2.5); } },
  boule: { n: 'Boule de Noël', un: 'une boule de Noël', r: 2, d: g => { disc(g, 0, 2, 12, K); disc(g, 0, 2, 10.6, '#8f5bd6'); g.save(); g.beginPath(); g.arc(0, 2, 10.6, 0, TAU); g.clip(); sh(g, 'M-12 3L-6-1L0 3L6-1L12 3', null, '#ffd97a', 3); g.restore(); box(g, -3.5, -13, 7, 4.5, '#ffd04d', 1.5); disc(g, -4, -3, 2.4, 'rgba(255,255,255,.75)'); } },
  tasse: { n: 'Chocolat encore chaud', un: 'un chocolat encore chaud', r: 2, d: g => { ring(g, 9, 5, 4.6, K, 4.6); ring(g, 9, 5, 4.6, '#fff3ec', 2); sh(g, 'M-10-2H8V8Q8 13 3 13H-5Q-10 13-10 8Z', '#fff3ec', K); box(g, -8, -1, 14, 3.4, '#8a4b2c', 1.6); disc(g, -3, .4, 2, '#fff'); disc(g, 2, .4, 1.8, '#fff'); sh(g, 'M-5-6Q-8-9-5-12M2-6Q-1-9 2-13', null, 'rgba(255,255,255,.85)', 1.8); } },
  cle: { n: 'Clé rouillée', un: 'une clé rouillée', r: 2, d: g => { ring(g, -7, 0, 5, K, 6.2); sh(g, 'M-2 0H13M8 0V6M12 0V5', null, K, 5.4); ring(g, -7, 0, 5, '#d08a4a', 3); sh(g, 'M-2 0H13M8 0V6M12 0V5', null, '#d08a4a', 2.6); } },
  patin: { n: 'Patin à glace', un: 'un patin à glace', r: 2, d: g => { sh(g, 'M-7-13H1L2-3Q11-2 11 5H-7Z', '#fff3ec', K); sh(g, 'M-9 11H11Q14 11 14 8M-5 5V11M7 5V11', null, '#9fb6cc', 2.4); sh(g, 'M-1-9H3M0-5H4', null, '#e2505a', 1.8); box(g, -8, -14, 10, 4, '#e2505a', 1.6); } },
  montre: { n: 'Montre à gousset', un: 'une montre à gousset', r: 2, d: g => { ring(g, 0, -11, 2.8, K, 2.2); disc(g, 0, 2, 11.8, K); disc(g, 0, 2, 10.2, '#ffcf4d'); disc(g, 0, 2, 7.6, '#fffaf0'); sh(g, 'M0 2V-3M0 2L4 4', null, K, 1.8); } },
  avion: { n: 'Avion en papier', un: 'un avion en papier', r: 2, d: g => { sh(g, 'M-14 0L14-9L2 12L-2 4Z', '#fff', K); sh(g, 'M14-9L-2 4L-4 11L2 6Z', '#c9d8ee', K, 1.3); } },
  globe: { n: 'Boule à neige', un: 'une boule à neige', r: 3, d: g => { disc(g, 0, -2, 12, K); disc(g, 0, -2, 10.6, '#a9dcf2'); g.save(); g.beginPath(); g.arc(0, -2, 10.6, 0, TAU); g.clip(); box(g, -12, 4, 24, 9, '#fff'); sh(g, 'M-6 5L-1-7L4 5Z', '#2f8a68'); for (const [x, y] of [[5, -6], [-6, -5], [6, 0], [2, -9]]) disc(g, x, y, 1.1, '#fff'); g.restore(); sh(g, 'M-9 8H9L11 14H-11Z', '#a2503c', K); disc(g, -5, -7, 2, 'rgba(255,255,255,.85)'); } },
  ours: { n: 'Ourson oublié', un: 'un ourson oublié', r: 3, d: g => { for (const s of [-1, 1]) { disc(g, s * 8, -9, 5, K); disc(g, s * 8, -9, 3.6, '#c98a58'); } disc(g, 0, -1, 12.4, K); disc(g, 0, -1, 11, '#c98a58'); g.fillStyle = '#f2d3ad'; g.beginPath(); g.ellipse(0, 3, 5.6, 4.4, 0, 0, TAU); g.fill(); disc(g, -4, -3, 1.5, K); disc(g, 4, -3, 1.5, K); disc(g, 0, 1.4, 1.8, K); sh(g, 'M-6 12L0 9L6 12L6 7L0 9L-6 7Z', '#e2505a', K, 1.2); } },
  renne: { n: 'Renne en bois', un: 'un renne en bois', r: 3, d: g => { sh(g, 'M-9 13V3Q-9-1-4-1H2L4-7Q6-10 11-7L9-3L6-2V13H3V5H-6V13Z', '#c4854f', K); sh(g, 'M6-9L4-14M6-9L9-14M5-12L2-13M8-12L12-13', null, '#7a4a34', 1.8); disc(g, 11, -6, 1.8, '#ff4a4f'); disc(g, 7, -6, .9, K); } },
  lanterne: { n: 'Vieille lanterne', un: 'une vieille lanterne', r: 3, d: g => { sh(g, 'M-6-9Q0-17 6-9', null, K, 2); sh(g, 'M-8-6L-5-10H5L8-6Z', '#5b4a78', K); box(g, -7, -6, 14, 16, '#ffd97a', 2); sh(g, 'M0 8C-5 4-1 1 0-4C4 1 5 5 0 8Z', '#ff8a3a'); sh(g, 'M-7-6V10M7-6V10M-7 2H7', null, '#5b4a78', 2); box(g, -9, 10, 18, 4, '#5b4a78', 1.5); } },
  couronne: { n: 'Couronne du roi des neiges', un: 'la couronne du roi des neiges', r: 4, d: g => { sh(g, 'M-13 9L-13-6L-6 0L0-12L6 0L13-6L13 9Z', '#bfeaff', K); box(g, -13, 7, 26, 5.5, '#5fb8ff', 2); for (const [x, y] of [[-13, -7], [0, -13], [13, -7]]) disc(g, x, y, 2.4, '#fff'); for (const x of [-7, 0, 7]) disc(g, x, 9.7, 1.6, '#fff'); } },
  etoile: { n: 'Étoile tombée du ciel', un: 'une étoile tombée du ciel', r: 4, d: g => { const q = g.createRadialGradient(0, 0, 2, 0, 0, 19); q.addColorStop(0, 'rgba(255,240,170,.9)'); q.addColorStop(1, 'rgba(255,220,120,0)'); g.fillStyle = q; g.fillRect(-19, -19, 38, 38); star(g, 14, 6.6, '#ffe27a', '#a86a1e'); disc(g, -3, -3, 2, '#fff'); } },
};
export const VALUE = [0, 1, 2, 3, 5];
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
  boules: g => { disc(g, 2, 1, 12.5, K); disc(g, 2, 1, 11, '#fff'); sh(g, 'M-6-3Q2-9 9-3M-4 6Q3 2 9 7', null, '#c3b4e0', 2); sh(g, 'M-16-6H-12M-17 1H-13M-16 8H-12', null, '#dff1ff', 2.2); },
  yeti: g => { g.save(); g.translate(0, 27); g.scale(.17, .17); yeti(g, 0); g.restore(); },
  vent: g => { for (const [y, l] of [[-8, 9], [0, 14], [8, 6]]) sh(g, `M-14 ${y}H${l - 6}Q${l} ${y} ${l} ${y - 4}T${l - 5} ${y - 7}`, null, '#dff1ff', 2.6); },
  aurore: g => { for (const [x, c] of [[-10, '#7dffc0'], [-3, '#7fd8ff'], [4, '#b79bff'], [11, '#ff9ad6']]) sh(g, `M${x} 12Q${x - 5} 2 ${x} -5T${x} -14`, null, c, 4.6); },
  fusible: g => { box(g, -13, -6, 26, 12, K, 4); box(g, -11.6, -4.6, 23.2, 9.2, 'rgba(255,240,190,.95)', 3); box(g, -13, -6, 7, 12, '#c98a4e', 2.5); box(g, 6, -6, 7, 12, '#c98a4e', 2.5); sh(g, 'M-6 0L-2-2L2 2L6 0', null, '#e2503c', 1.8); },
  cadeau: g => { box(g, -13, -5, 26, 18, K, 3); box(g, -11.6, -3.6, 23.2, 15.4, '#e2404c', 2); box(g, -14, -8, 28, 7, K, 2.5); box(g, -12.6, -6.8, 25.2, 4.6, '#f2606a', 1.5); box(g, -2.6, -7, 5.2, 19, '#ffd97a'); sh(g, 'M0-8C-10-18-14-8 0-8C14-8 10-18 0-8Z', '#ffd97a', K, 1.4); },
};
export function drawObj(g, id, x, y, s = 1, i = 0) { const f = OBJ[id] ? OBJ[id].d : TOOL[id]; if (!f) return; g.save(); g.translate(x, y); g.scale(s, s); f(g, i); g.restore(); }
/* ---------- ce qui change dans la cour quand une mission avance ---------- */
export function snowman(g, w, t) {   // (0, 0) : au sol ; w : [carotte, chapeau, écharpe, bouton, bouton]
  const ball = (y, r) => { disc(g, 0, y, r + 1.4, 'rgba(120,96,160,.55)'); const q = g.createRadialGradient(-r * .35, y - r * .4, 2, 0, y, r); q.addColorStop(0, '#fff'); q.addColorStop(1, '#d9cdee'); disc(g, 0, y, r, q); };
  sh(g, 'M-20-60L-46-82M-40-77L-48-76M-40-77L-39-86', null, '#6b4236', 4); g.save(); g.translate(20, -60); g.rotate(Math.sin(t * 2.6) * .14); sh(g, 'M0 0L26-22M20-17L28-16M20-17L19-26', null, '#6b4236', 4); g.restore(); ball(-22, 29); ball(-64, 21.5); ball(-97, 16.5);
  if (w[3]) disc(g, 0, -70, 4, '#4aa8c8'); if (w[4]) disc(g, 0, -58, 4, '#4aa8c8'); if (w[3]) disc(g, 0, -70, 1.4, '#173f52'); if (w[4]) disc(g, 0, -58, 1.4, '#173f52'); disc(g, 0, -30, 2.4, '#3c3350'); if (t % 5 > .16) { disc(g, -6, -101, 2.6, '#2c2038'); disc(g, 6, -101, 2.6, '#2c2038'); disc(g, -5.2, -101.9, .8, '#fff'); disc(g, 6.8, -101.9, .8, '#fff'); } else sh(g, 'M-8.4-101H-3.6M3.6-101H8.4', null, '#2c2038', 1.8);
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
// le yéti, de trois quarts, tourné vers la gauche ; (0, 0) : au sol ; w : avancée de la marche (radians)
export function yeti(g, w) {
  const F = '#eef2ff', S = '#c5cdec', P = '#5f8fc4', l = Math.sin(w) * 20, arm = Math.sin(w) * .42, fur = (d, f) => sh(g, d, f, '#8c93bd', 3);
  g.save(); g.translate(30, -168); g.rotate(-arm); fur('M-16-14Q26-20 34 14Q42 66 26 104Q8 116-8 102Q-2 60-16-14Z', S); g.restore();
  for (const [x, d] of [[26, -l], [-24, l]]) { fur(`M${x - 24}-86Q${x - 32}-34 ${x - 26 + d}-10L${x + 24 + d}-10Q${x + 32}-40 ${x + 26}-86Z`, x > 0 ? S : F); sh(g, `M${x - 40 + d} 0Q${x - 42 + d}-20 ${x - 14 + d}-20H${x + 20 + d}Q${x + 30 + d}-18 ${x + 28 + d} 0Z`, P, '#34557f', 3); }
  fur('M-66-120Q-82-196-40-226Q4-250 46-222Q82-190 66-116Q58-66 0-64Q-58-66-66-120Z', F); sh(g, 'M-30-96Q-14-84 6-92M4-120Q20-110 36-118M-44-140Q-32-130-18-136M14-160Q28-150 44-158', null, S, 5);
  sh(g, 'M-34-238Q-60-250-62-282Q-46-268-24-262ZM30-240Q56-250 60-282Q42-270 20-262Z', '#d9c39a', '#7c6844', 3); fur('M-50-222Q-56-274 0-276Q52-274 48-222Q44-190 0-188Q-46-190-50-222Z', F);
  sh(g, 'M-44-226Q-46-254-14-254Q16-254 14-226Q12-200-16-200Q-42-202-44-226Z', P, '#34557f', 2.5); for (const x of [-30, -2]) { disc(g, x, -234, 7.5, '#fff'); disc(g, x - 2, -233, 3.8, '#241531'); } sh(g, 'M-42-246L-24-243M8-246L-8-243', null, '#e4eaff', 6); disc(g, -18, -222, 4.4, '#34557f'); sh(g, 'M-32-211Q-16-203 0-211', null, '#241531', 3.4); sh(g, 'M-26-209L-23-202L-20-208M-12-208L-9-202L-6-209', '#fff');
  g.save(); g.translate(-46, -178); g.rotate(arm); fur('M18-12Q-26-22-34 14Q-46 68-30 108Q-12 122 6 106Q-2 62 18-12Z', F); sh(g, 'M-32 104Q-34 128-12 130Q10 128 6 104Z', P, '#34557f', 3); g.restore();
}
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
