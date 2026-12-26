import { car, fir } from './cour.js';
import { sleigh, snowman } from './cour-objets.js';
/* =========================================================
   Déneigeuse : à quoi équivaut la neige pelletée. Dessins à la main, tournés vers la droite ; (0, 0) : au sol, au milieu ; environ 120 px de large
   ========================================================= */
const TAU = Math.PI * 2, K = '#2c1a3c';
const disc = (g, x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
const sh = (g, d, f, s = K, w = 2.4) => { const p = new Path2D(d); if (f) { g.fillStyle = f; g.fill(p); } if (s) { g.strokeStyle = s; g.lineWidth = w; g.lineJoin = g.lineCap = 'round'; g.stroke(p); } };
const eye = (g, x, y, r = 2.4) => { disc(g, x, y, r, K); disc(g, x + r * .35, y - r * .4, r * .38, '#fff'); };
const wheel = (g, x, r) => { disc(g, x, -r, r, K); disc(g, x, -r, r * .52, '#b9aac8'); disc(g, x, -r, r * .2, '#5d4a70'); };
const scaled = (g, k, x, f) => { g.save(); g.translate(x, 0); g.scale(k, k); f(g); g.restore(); };
const renne = g => {
  for (const x of [-26, -14, 17, 28]) sh(g, `M${x} -34L${x - 1} -2`, null, '#7c4a2e', 7); for (const x of [-27, -15, 16, 27]) sh(g, `M${x - 1} -3H${x + 3}`, null, K, 6);
  sh(g, 'M-36-50Q-38-66-18-65H14Q24-66 28-82L42-80Q44-58 34-42Q26-30 8-32H-20Q-34-34-36-50Z', '#b5764a'); sh(g, 'M-18-35Q0-28 14-35Q2-44-18-35Z', '#e8c9a2', null); sh(g, 'M-35-58Q-44-60-42-50Q-38-48-35-51Z', '#f6e6d2');
  sh(g, 'M34-96Q30-110 18-114M26-109Q26-118 20-124M42-97Q48-110 60-113M52-109Q52-118 58-124', null, '#7c4a2e', 4); sh(g, 'M28-82Q24-98 38-98Q52-98 62-84Q64-74 52-73Q40-72 36-76Z', '#c88a5a'); sh(g, 'M30-92Q18-96 17-90Q22-84 30-87Z', '#b5764a'); disc(g, 62, -82, 5.4, '#ff4a4f'); disc(g, 60.5, -84, 1.6, '#ffc2c4'); eye(g, 45, -87);
  sh(g, 'M27-76L41-69', null, '#e2404c', 5); disc(g, 35, -68, 3.4, '#ffcf4d');
};
const ours = g => {
  const F = '#f4f6ff', S = '#cfd8ee', O = '#7f8cb8'; for (const [x, c] of [[-20, S], [30, S]]) sh(g, `M${x - 11}-34L${x - 9} 0H${x + 12}L${x + 11}-34Z`, c, O);
  sh(g, 'M-54-34Q-62-72-24-76Q6-82 28-72L36-26Q10-16-24-20Q-50-22-54-34Z', F, O); for (const x of [-38, 16]) { sh(g, `M${x - 12}-34L${x - 10} 0H${x + 14}L${x + 12}-34`, F, O); sh(g, `M${x + 3}-1V-5M${x + 9}-1V-5`, null, O, 1.8); }
  disc(g, 34, -86, 6.6, O); disc(g, 34, -86, 4.4, F); sh(g, 'M22-70Q20-92 42-90Q54-90 62-76L72-70Q74-60 60-58Q42-48 28-54Z', F, O); sh(g, 'M66-72Q74-74 74-68Q70-64 66-67Z', K, null); eye(g, 50, -76); sh(g, 'M70-63Q62-58 56-62', null, O, 2); disc(g, 44, -67, 3.6, 'rgba(255,140,150,.35)');
};
const orque = g => {
  sh(g, 'M-68-20Q-74-34-88-38Q-80-26-84-20Q-82-12-90-4Q-74-6-66-16Z', '#241c38'); sh(g, 'M-6-62Q-8-88 10-98Q8-78 18-60Z', '#241c38'); sh(g, 'M-72-20Q-48-60 6-64Q56-64 70-38Q74-26 60-20Q20-6-30-10Q-56-12-72-20Z', '#2f2548');
  sh(g, 'M70-34Q72-26 60-20Q20-6-16-9Q8-22 38-24Q56-26 70-34Z', '#fff', null); sh(g, 'M34-48Q46-56 54-46Q44-40 34-48Z', '#fff', null); sh(g, 'M-22-52Q-6-60 6-54Q-8-48-22-52Z', '#8d84ad', null); eye(g, 56, -38, 2.6); sh(g, 'M68-30Q58-26 48-29', null, '#241c38', 2); sh(g, 'M14-18Q8 2-10 4Q-6-10 0-18Z', '#241c38');
  for (const [x, y, r] of [[-20, 2, 4], [28, 0, 5], [44, 4, 3]]) disc(g, x, y, r, 'rgba(191,234,255,.8)');
};
const rhino = g => {
  const F = '#a39ab8', S = '#847a9e'; for (const x of [-22, 24]) sh(g, `M${x - 9}-30V0H${x + 9}V-30Z`, S); sh(g, 'M-52-40Q-58-76-20-78Q8-80 26-70L34-26Q0-16-38-22Q-52-26-52-40Z', F); for (const x of [-38, 10]) { sh(g, `M${x - 10}-30V0H${x + 10}V-30`, F); sh(g, `M${x - 5}-2V-6M${x + 1}-2V-6M${x + 6}-2V-6`, null, '#f0e6da', 2.6); }
  sh(g, 'M16-72Q26-84 40-72Q54-66 66-46Q72-34 60-30Q40-28 24-38Z', F); sh(g, 'M58-50Q60-72 74-78Q74-58 68-42Z', '#fff3df'); sh(g, 'M47-62Q48-72 55-75Q56-66 54-57Z', '#fff3df'); sh(g, 'M24-74Q20-90 30-92Q36-84 33-73Z', S); eye(g, 45, -52); sh(g, 'M64-36Q56-33 50-36', null, K, 2); sh(g, 'M-52-52Q-62-48-60-36', null, S, 4); sh(g, 'M-6-76Q-12-48-4-22', null, S, 2.4);
};
const elephant = g => {
  const F = '#9aa6c4', S = '#7b86a8'; for (const x of [-20, 20]) sh(g, `M${x - 10}-34V0H${x + 11}V-34Z`, S); sh(g, 'M-54-42Q-60-92-16-96Q22-98 30-70L28-28Q0-20-36-26Q-52-30-54-42Z', F); for (const x of [-38, 6]) { sh(g, `M${x - 11}-34V0H${x + 12}V-34`, F); sh(g, `M${x - 6}-2V-6M${x}-2V-6M${x + 6}-2V-6`, null, '#eef1fb', 2.6); }
  sh(g, 'M20-84Q26-108 48-102Q66-96 64-70Q64-44 70-30Q74-18 84-24L88-18Q76-4 62-16Q52-30 50-50Q30-46 20-84Z', F); sh(g, 'M46-52Q52-38 66-42Q58-52 52-60Z', '#fff8ea'); sh(g, 'M30-100Q-2-110-2-78Q2-54 20-52Q34-66 34-86Z', S); sh(g, 'M24-92Q6-96 6-78Q8-66 18-62', null, '#c3cbe2', 2.4); eye(g, 48, -80, 2.8); sh(g, 'M-54-58Q-66-50-62-34', null, S, 4); disc(g, -62, -32, 3.6, K);
};
const trex = g => {
  const F = '#6fae72', S = '#4f8a5c'; sh(g, 'M8-40Q18-24 8-12L18-2H-6Q-6-14-4-20Q-14-30-10-42Z', S); sh(g, 'M-22-60Q-60-62-90-34Q-60-36-34-28Q-8-20 14-40Q30-56 34-82L14-96Q4-76-22-60Z', F); sh(g, 'M-26-46Q-34-26-20-16L-26-2H2Q0-12-8-16Q2-28 0-42Z', F);
  sh(g, 'M10-92Q8-116 32-118Q62-120 74-102Q78-92 70-88H46Q44-80 36-78Q18-76 10-92Z', F); sh(g, 'M46-88L74-82Q70-74 54-74Q42-74 38-80Z', S); sh(g, 'M50-88L52-83L55-88L58-83L61-88L64-83L67-88L69-84', '#fff', '#fff', 1.4); eye(g, 38, -105, 3); sh(g, 'M32-112Q38-115 44-110', null, K, 2.4); disc(g, 68, -104, 1.6, K); sh(g, 'M30-62Q42-62 44-52M44-52L49-54M44-52L45-46', null, S, 4); for (const [x, y] of [[-48, -48], [-30, -52], [-12, -56], [4, -72]]) disc(g, x, y, 3.4, S);
};
const camion = g => {
  sh(g, 'M-72-24V-92H28V-24Z', '#5b8fd0'); sh(g, 'M-72-84H28', null, '#dcecff', 4); for (const x of [-52, -32, -12, 8]) sh(g, `M${x}-78V-30`, null, 'rgba(20,40,90,.3)', 3); sh(g, 'M30-20V-74H56Q64-74 68-62L74-44Q80-42 80-34V-20Z', '#e2504a'); sh(g, 'M42-48V-66H55Q59-66 61-60L65-48Z', '#d6eef4'); sh(g, 'M-76-24H80V-14H-76Z', '#3c3350'); disc(g, 76, -31, 3.6, '#fff2c0'); for (const x of [-54, -28, 52]) wheel(g, x, 13); sh(g, 'M34-74V-98', null, K, 5);
};
const baleine = g => {
  sh(g, 'M-62-44Q-70-74-92-80Q-86-66-90-60Q-100-58-104-48Q-84-44-70-28Z', '#3f6fa8'); sh(g, 'M-76-34Q-52-52-14-74Q40-96 76-62Q92-38 72-16Q30 6-20-6Q-58-14-76-34Z', '#4d82bf'); sh(g, 'M88-40Q88-24 72-16Q30 6-14-4Q26-14 50-32Q68-40 88-40Z', '#eaf3ff', '#a9c6e4', 1.6); for (const d of ['M80-28Q46-14 16-3', 'M74-20Q50-8 30-2', 'M86-34Q58-26 34-16']) sh(g, d, null, '#a9c6e4', 2); eye(g, 64, -46, 3); sh(g, 'M88-42Q72-34 54-36', null, '#2f5686', 2.4); sh(g, 'M22-22Q12 2-10 8Q-6-12 4-24Z', '#3f6fa8');
  sh(g, 'M30-84Q28-104 14-110M32-84Q34-106 48-110M31-86V-112', null, '#bfeaff', 4);
};
const loco = g => {
  sh(g, 'M-72-26V-98H-30V-26Z', '#a93442'); sh(g, 'M-78-98H-24L-28-107H-74Z', K); sh(g, 'M-62-86H-42V-62H-62Z', '#ffe6a6'); sh(g, 'M-30-72H54Q64-72 64-50Q64-30 54-30H-30Z', '#2f3f58'); for (const x of [-14, 12, 38]) sh(g, `M${x}-72V-30`, null, '#ffcf4d', 3.4); sh(g, 'M36-72V-96H31L28-108H56L53-96H48V-72Z', '#241c38'); sh(g, 'M2-72Q2-86 11-86T20-72Z', '#ffcf4d'); disc(g, 66, -54, 5, '#fff2c0'); sh(g, 'M-76-26H62L84-4H58L46-18H-76Z', '#a93442');
  for (const x of [-56, -28, 0]) wheel(g, x, 13); for (const x of [26, 44]) wheel(g, x, 8); sh(g, 'M-56-13H0', null, '#ffcf4d', 3.6); for (const [x, y, r] of [[36, -118, 7], [24, -126, 10], [6, -130, 13]]) disc(g, x, y, r, 'rgba(240,234,250,.85)');
};
// [kilos, nom, dessin]
export const STEPS = [[60, 'un bonhomme de neige', g => scaled(g, .92, 0, q => snowman(q, [1, 1, 1, 1, 1], 1))], [150, 'un renne', renne], [320, 'un ours polaire', ours], [650, 'un traîneau chargé', g => { g.save(); g.translate(0, -34); g.scale(-1.45, 1.45); g.beginPath(); g.rect(-52, -70, 110, 110); g.clip(); sleigh(g, 0); g.restore(); }], [1100, 'une voiture', g => scaled(g, .74, 0, car)], [1800, 'un rhinocéros', rhino], [2500, 'une orque', orque], [5000, 'un éléphant', elephant], [8000, 'un tyrannosaure', trex], [12000, 'un camion', camion], [30000, 'une baleine', baleine], [80000, 'une locomotive', loco]];
// la nuit réussie : les neuf missions faites (même carte que les paliers)
export const nuit = g => { const q = g.createRadialGradient(34, -104, 4, 34, -104, 46); q.addColorStop(0, 'rgba(255,240,190,.8)'); q.addColorStop(1, 'rgba(255,230,160,0)'); g.fillStyle = q; g.fillRect(-14, -152, 96, 96); disc(g, 34, -104, 17, '#fff0c8'); disc(g, 42, -109, 15, '#1c3160'); g.save(); g.translate(-16, 2); fir(g, 118); for (const [x, y, c] of [[-24, -22, '#ff5a5f'], [6, -30, '#ffd04d'], [22, -20, '#57d18c'], [-10, -58, '#5fb8ff'], [12, -66, '#ff9ae0'], [0, -96, '#ff5a5f']]) disc(g, x, y, 3.4, c); g.restore(); for (const [x, y] of [[-52, -112], [-34, -132], [68, -70], [4, -138]]) disc(g, x, y, 1.8, '#fff'); };
