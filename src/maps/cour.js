import { G, cam } from '../core/state.js';
import { P, S, newMap } from './kit.js';
import { T } from '../game/loop.js';
import { TH, U, VW } from '../core/config.js';
import { glow } from '../render/glow.js';
import { mulberry32, rr } from '../core/util.js';
import { slopeY } from '../engine/geometry.js';
/* =========================================================
   LA COUR (Déneigeuse) : un bout de rue, un jardin, une cabane dans l'arbre, une maison et son toit
   ========================================================= */
const TAU = Math.PI * 2, W = 16.2, INK = '#2c1a3c', LIT = '#ffd58a';
export const STEP_X = 12;   // largeur d'une colonne de neige
export function mapCour() {
  const m = newMap({ id: 'cour', name: 'La Cour', skin: 'snow', W: W * U, H: 7.7 * U, FLOOR: 7.15 * U, edge: '#1b1030', parallax: .93 });
  const L = m.L, hid = { noPaint: true };   // dessinés à la main dans le décor
  P(m, 0, W, 0, 'stone', { h: .55 * U, ...hid });
  P(m, 1.55, 2.75, 1, 'steel', hid);                       // toit de la voiture
  P(m, 3.7, 4.55, 1, 'stone', { h: U, ...hid });           // muret du jardin : on monte dessus, on ne passe pas derrière
  P(m, 4.15, 6.05, 2, 'wood', hid);                        // plancher de la cabane
  P(m, 3.95, 6.45, 3, 'wood', hid);                        // son toit, et la branche
  P(m, 10.35, 11.55, 1, 'shelf', hid);                     // banc sous la fenêtre
  P(m, 8.45, 9.95, 2, 'wood', hid);                        // auvent de la porte
  P(m, 14.05, 15.95, 1, 'wood', hid);                      // le tas de bûches : on monte dessus
  P(m, 13.95, 16.05, 2, 'wood', hid);                      // toit de l'abri
  S(m, 8.2, 3, 10.7, 4.55, 'roof'); S(m, 10.7, 4.55, 13.2, 3, 'roof');
  m.spawns = [{ x: 3.3 * U, y: L(0) }, { x: 6.6 * U, y: L(0) }, { x: .6 * U, y: L(0) }, { x: 8 * U, y: L(0) }, { x: 13.5 * U, y: L(0) }, { x: 5.1 * U, y: L(2) }];
  // où la neige se dépose : [x1, y1, x2, y2, épaisseur au plus]
  m.snow = [[0, L(0), 3.7 * U, L(0), 44], [4.55 * U, L(0), W * U, L(0), 44], [1.55 * U, L(1), 2.75 * U, L(1), 24], [3.7 * U, L(1), 4.55 * U, L(1), 26], [3.95 * U, L(3), 6.45 * U, L(3), 30], [8.45 * U, L(2), 9.95 * U, L(2), 24], [10.35 * U, L(1), 11.55 * U, L(1), 18], [13.95 * U, L(2), 16.05 * U, L(2), 28], [8.2 * U, L(3), 10.7 * U, L(4.55), 30], [10.7 * U, L(4.55), 13.2 * U, L(3), 30]]
    .map(([x1, y1, x2, y2, cap]) => ({ x1, y1, x2, y2, cap, n: Math.max(2, Math.round((x2 - x1) / STEP_X)) })); m.snow.forEach((s, k) => { s.f = shape(s, k); });
  m.paintFar = g => sky(g, m); m.paintBack = g => { hills(g, m); }; m.paintFore = g => yard(g, m);
  m.dynBack = c => { aurora(c, m); }; m.dynFront = c => { lights(c, m); flakes(c, m); };
  return m;
}
// la forme naturelle du tapis de neige : une part de hasard (jamais deux fois le même motif) et ce qui l'abrite. Sous un toit ou sous l'arbre il en tombe moins, à découvert et contre un mur elle s'entasse.
// [de, à, part de neige, largeur du passage]
const SHELTER = { 0: [[1.02, 3.28, .5, .22], [.5, .74, .72, .12]], 1: [[4.5, 6.4, .42, .3], [6.62, 8.08, .5, .3], [8.42, 9.98, .5, .16], [10.4, 11.5, .66, .16], [13.95, 16.2, .55, .22]] };
const DRIFT = { 0: [[3.55, .22, .3], [.95, .16, .16]], 1: [[4.66, .16, .25], [6.52, .2, .2], [8.2, .16, .22], [10.18, .2, .14], [12.2, .55, .12], [13.42, .4, .34]] };   // congères : [où, largeur, hauteur en plus]
function shape(s, k) {
  const r = mulberry32(41 + k * 7), noise = step => { const v = Array.from({ length: Math.ceil(s.n / step) + 3 }, () => r() * 2 - 1), o = r(); return i => { const q = i / step + o, a = Math.floor(q), u = q - a, w = u * u * (3 - 2 * u); return v[a] + (v[a + 1] - v[a]) * w; }; }, A = noise(17), B = noise(7), C = noise(3.2), st = (a, b, x) => { const u = Math.max(0, Math.min(1, (x - a) / (b - a))); return u * u * (3 - 2 * u); };
  return Array.from({ length: s.n }, (_, i) => { const x = (s.x1 + (i + .5) * (s.x2 - s.x1) / s.n) / U; let f = k < 2 ? 1 + .17 * A(i) + .1 * B(i) + .045 * C(i) : .9 + .1 * B(i) + .05 * C(i); for (const [a, b, q, w] of SHELTER[k] || []) f *= 1 - (1 - q) * st(a - w, a + w, x) * (1 - st(b - w, b + w, x)); for (const [a, w, h] of DRIFT[k] || []) f += h * Math.exp(-(((x - a) / w) ** 2)); return Math.max(.28, Math.min(1.35, f)); });
}
const lin = (g, y0, y1, st) => { const q = g.createLinearGradient(0, y0, 0, y1); st.forEach(([k, c]) => q.addColorStop(k, c)); return q; };
const pl = (g, f, p) => { g.fillStyle = f; g.beginPath(); p.forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fill(); };
const box = (g, x, y, w, h, f, r = 0) => { g.fillStyle = f; if (r) { rr(g, x, y, w, h, r); g.fill(); } else g.fillRect(x, y, w, h); };
const disc = (g, x, y, r, f) => { g.fillStyle = f; g.beginPath(); g.arc(x, y, r, 0, TAU); g.fill(); };
function sky(g, m) {
  g.fillStyle = lin(g, 0, m.FLOOR, [[0, '#231650'], [.45, '#5a3a86'], [.78, '#b0668f'], [1, '#f0a58c']]); g.fillRect(0, 0, m.W, m.H);
  const r = mulberry32(5); for (let i = 0; i < 120; i++) disc(g, r() * m.W, r() * m.H * .5, r() < .1 ? 2.4 : .7 + r(), `rgba(255,255,255,${.3 + r() * .6})`);
  glow(g, 6.9 * U, 1.05 * U, 210, '255,232,214', .45); disc(g, 6.9 * U, 1.05 * U, 46, '#fff0df'); disc(g, 6.75 * U, .95 * U, 9, 'rgba(226,196,190,.6)'); disc(g, 7.08 * U, 1.2 * U, 6, 'rgba(226,196,190,.6)');
}
// les collines, le village au loin avec ses fenêtres allumées, la rangée de sapins
function hills(g, m) {
  const F = m.FLOOR, hill = (y, a, k, ph, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(0, m.H); for (let x = 0; x <= m.W; x += 12) g.lineTo(x, F - y - Math.sin(x * k + ph) * a - Math.sin(x * k * 2.3 + ph) * a * .35); g.lineTo(m.W, m.H); g.fill(); };
  hill(250, 60, .0035, 1, '#8a5790'); hill(165, 44, .005, 3.1, '#c9a3c2');
  const r = mulberry32(8); for (let i = 0; i < 13; i++) { const x = (.4 + i * 1.08) * U + r() * 40, y = F - 165 - Math.sin(x * .005 + 3.1) * 44, w = 34 + r() * 18, h = 24 + r() * 14; box(g, x, y - h, w, h + 40, '#6b4276'); pl(g, '#fbeef4', [[x - 6, y - h + 2], [x + w / 2, y - h - 22], [x + w + 6, y - h + 2]]); box(g, x + 7, y - h + 9, 8, 9, LIT); if (r() > .4) box(g, x + w - 16, y - h + 9, 8, 9, LIT); }
  hill(92, 18, .008, .6, '#a883b3');
  for (let i = 0; i < 26; i++) { const x = i * 58 + r() * 26, h = 90 + r() * 70, y = F - 60; for (const [a, b, k] of [[0, 1, 1], [.3, .8, .78], [.56, .56, .56]]) { pl(g, '#4d3566', [[x - 34 * k, y - h * a], [x, y - h * (a + .46)], [x + 34 * k, y - h * a]]); void b; } pl(g, '#e8d6ea', [[x - 9, y - h * .86], [x, y - h * 1.02], [x + 9, y - h * .86]]); }
}
// maison, réutilisée au salon : (0, 0) = pied de la façade, au milieu. Unités : U = 100
export function house(g) {
  const w = 232, h = 300;
  box(g, -w, -h, 2 * w, h, lin(g, -h, 0, [[0, '#c4504a'], [1, '#8f3440']])); g.fillStyle = 'rgba(60,15,40,.16)'; for (let y = -h + 20; y < 0; y += 22) g.fillRect(-w, y, 2 * w, 2.5);
  pl(g, '#a94244', [[-w, -h + 1], [-w, -h - 6], [0, -h - 150], [w, -h - 6], [w, -h + 1]]); box(g, -w, -h, 11, h, '#f3dcd4'); box(g, w - 11, -h, 11, h, '#f3dcd4'); box(g, -w - 4, -14, 2 * w + 8, 14, '#6d4a62');
  const win = (x, y, W, H) => { box(g, x - 7, y - 7, W + 14, H + 14, '#f6e6de', 4); box(g, x, y, W, H, lin(g, y, y + H, [[0, '#ffe6a6'], [1, '#ffb866']])); box(g, x + W / 2 - 3, y, 6, H, '#f6e6de'); box(g, x, y + H / 2 - 3, W, 6, '#f6e6de'); g.fillStyle = 'rgba(200,70,80,.55)'; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 4, y + H * .6, x + 16, y + H); g.lineTo(x, y + H); g.fill(); g.beginPath(); g.moveTo(x + W, y); g.quadraticCurveTo(x + W - 4, y + H * .6, x + W - 16, y + H); g.lineTo(x + W, y + H); g.fill(); box(g, x - 13, y + H + 7, W + 26, 9, '#e0c4be', 3); };
  win(-20, -196, 96, 78); win(-160, -272, 62, 54); win(98, -272, 62, 54);
  disc(g, 0, -h - 58, 23, '#f6e6de'); disc(g, 0, -h - 58, 17, '#ffd58a'); box(g, -2.5, -h - 75, 5, 34, '#f6e6de'); box(g, -17, -h - 60, 34, 5, '#f6e6de');
  // porte, couronne, perron
  box(g, -168, -138, 82, 138, '#f6e6de', 5); box(g, -160, -130, 66, 130, lin(g, -130, 0, [[0, '#2f7a70'], [1, '#1f554f']]), 3); for (const [a, b] of [[-120, 40], [-66, 48]]) for (const x of [-153, -123]) { g.strokeStyle = 'rgba(8,40,38,.5)'; g.lineWidth = 2.5; g.strokeRect(x, a, 22, b); } disc(g, -102, -62, 4.5, '#ffd98a');
  g.strokeStyle = '#2c8a55'; g.lineWidth = 8; g.beginPath(); g.arc(-127, -100, 15, 0, TAU); g.stroke(); for (let i = 0; i < 6; i++) disc(g, -127 + Math.cos(i * 1.05) * 15, -100 + Math.sin(i * 1.05) * 15, 2.6, i % 2 ? '#ff5a5f' : '#ffd04d'); pl(g, '#e23b45', [[-127, -87], [-137, -78], [-135, -92]]); pl(g, '#e23b45', [[-127, -87], [-117, -78], [-119, -92]]);
}
export function fir(g, h, bare) {   // sapin du jardin
  box(g, -11, -34, 22, 36, '#5a3427'); const L = [[-26, 92], [-88, 76], [-146, 58], [-196, 38]]; const k = h / 260; g.save(); g.scale(k, k);
  for (const [y, w] of L) { const t = y - 86; pl(g, '#164c42', [[-w, y], [0, t], [w, y]]); g.fillStyle = '#23705c'; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(-w * .4, y - 26, 0, t); g.quadraticCurveTo(w * .1, y - 30, w * .22, y); for (let i = 0; i < 5; i++) g.quadraticCurveTo(w * .22 - (i + .5) * w * .244, y + 9, w * .22 - (i + 1) * w * .244, y); g.fill(); if (!bare) { g.fillStyle = 'rgba(255,255,255,.85)'; g.beginPath(); g.moveTo(-w, y); g.quadraticCurveTo(-w * .55, y - 26, -w * .3, y - 34); g.quadraticCurveTo(-w * .5, y - 12, -w, y); g.fill(); } }
  g.restore();
}
export const BULBS = [[-56, -62], [-6, -55], [50, -64], [-44, -84], [18, -78], [50, -92], [-24, -128], [32, -140], [-26, -178], [10, -186], [0, -232]];
const COL = ['#ff5a5f', '#ffd04d', '#57d18c', '#5fb8ff', '#ff9ae0'], RGB = ['255,90,95', '255,208,77', '87,209,140', '95,184,255', '255,154,224'];
export function car(g) {   // (0,0) = au sol, milieu
  g.fillStyle = 'rgba(30,14,46,.3)'; g.beginPath(); g.ellipse(0, 1, 104, 7, 0, 0, TAU); g.fill();
  g.fillStyle = lin(g, -100, -14, [[0, '#41b3c0'], [1, '#1f6f80']]); g.beginPath(); g.moveTo(-98, -18); g.lineTo(-98, -44); g.quadraticCurveTo(-94, -57, -74, -59); g.lineTo(-62, -92); g.quadraticCurveTo(-58, -100, -48, -100); g.lineTo(48, -100); g.quadraticCurveTo(58, -100, 63, -90); g.lineTo(76, -58); g.quadraticCurveTo(98, -55, 99, -40); g.lineTo(99, -18); g.closePath(); g.fill();
  pl(g, '#ffe9c4', [[-55, -60], [-47, -88], [-6, -88], [-6, -60]]); pl(g, '#d6eef4', [[4, -60], [4, -88], [46, -88], [60, -60]]); box(g, -2, -56, 2.5, 34, 'rgba(8,46,56,.4)'); box(g, -98, -30, 197, 5, 'rgba(8,46,56,.28)'); box(g, 8, -50, 14, 4, '#d6eef4', 2); disc(g, 92, -42, 7, '#fff2c0'); box(g, -98, -47, 7, 12, '#ff5a5f', 2);
  for (const x of [-58, 58]) { disc(g, x, -15, 19, '#241531'); disc(g, x, -15, 9, '#b9aac8'); disc(g, x, -15, 3.5, '#5d4a70'); }
}
export function lamp(g) { box(g, -5, -250, 10, 250, '#33204a'); box(g, -13, -14, 26, 14, '#33204a', 3); box(g, -5, -252, 46, 7, '#33204a', 3); g.strokeStyle = '#33204a'; g.lineWidth = 4; g.beginPath(); g.arc(8, -236, 14, Math.PI, Math.PI * 1.5); g.stroke(); pl(g, '#33204a', [[24, -246], [52, -246], [47, -234], [29, -234]]); pl(g, '#ffe6ae', [[29, -234], [47, -234], [51, -208], [25, -208]]); box(g, 23, -209, 30, 5, '#33204a'); }
function yard(g, m) {
  const F = m.FLOOR, L = m.L, at = (x, y, f) => { g.save(); g.translate(x * U, y); f(g); g.restore(); };
  // sol : route, trottoir, jardin
  // vu en coupe : la terre d'un seul tenant, le bitume, la bordure et les dalles du trottoir jusqu'au pied du muret, puis l'herbe
  box(g, 0, F, m.W, m.H - F, lin(g, F, m.H, [[0, '#6d4a6b'], [1, '#432b52']])); { const r = mulberry32(12); for (let i = 0; i < 46; i++) { const x = r() * m.W, y = F + 24 + r() * 28, w = 5 + r() * 9; g.fillStyle = r() < .5 ? 'rgba(255,225,235,.13)' : 'rgba(30,10,45,.2)'; g.beginPath(); g.ellipse(x, y, w, w * .55, 0, 0, TAU); g.fill(); } }
  box(g, 0, F, 3.2 * U, 17, '#574766'); box(g, 0, F, 3.2 * U, 4, '#7d6b8e'); box(g, 0, F + 17, 3.2 * U, 4, 'rgba(30,10,45,.28)');
  box(g, 3.2 * U, F, 1.4 * U, 13, '#a893b4'); box(g, 3.2 * U, F, 1.4 * U, 3.5, '#cbb8d2'); for (let x = 3.42; x < 4.58; x += .29) box(g, x * U, F, 2, 13, 'rgba(70,44,92,.4)'); box(g, 3.2 * U, F, 13, 20, '#d3c2da', 3);
  box(g, 4.6 * U, F, m.W, 9, '#4f7a66'); box(g, 4.6 * U, F, m.W, 3.5, '#7da58a');
  // arbre et cabane
  const X = 5.05 * U; pl(g, '#4a2d3a', [[X - 34, F], [X - 20, L(2)], [X - 26, L(3.4)], [X + 14, L(3.4)], [X + 18, L(2)], [X + 40, F]]); pl(g, '#613c47', [[X - 34, F], [X - 20, L(2)], [X - 26, L(3.4)], [X - 14, L(3.4)], [X - 8, L(2)], [X - 14, F]]);
  g.strokeStyle = '#4a2d3a'; g.lineCap = 'round'; for (const [a, b, c, d, e] of [[0, 3.3, 1.35, 3.02, 20], [-.1, 3.3, -.9, 4.35, 16], [0, 3.4, .3, 4.75, 18], [.15, 3.9, .95, 4.45, 10], [-.5, 3.9, -.35, 4.6, 8]]) { g.lineWidth = e; g.beginPath(); g.moveTo(X + a * U, L(b)); g.quadraticCurveTo(X + (a + c) / 2 * U, L(b + .1), X + c * U, L(d)); g.stroke(); }
  g.strokeStyle = 'rgba(255,255,255,.9)'; g.lineWidth = 6; for (const [a, b, c, d] of [[-.55, 3.98, -.9, 4.4], [.16, 4.2, .28, 4.78], [.5, 4.24, .95, 4.5]]) { g.beginPath(); g.moveTo(X + a * U - 4, L(b) - 6); g.lineTo(X + c * U - 4, L(d) - 7); g.stroke(); }
  box(g, 4.3 * U, L(3) + TH, 1.6 * U, U - TH, lin(g, L(3), L(2), [[0, '#8a5a44'], [1, '#a9714f']])); g.fillStyle = 'rgba(50,20,30,.28)'; for (let x = 4.3; x < 5.9; x += .2) g.fillRect(x * U, L(3) + TH, 2.5, U - TH); box(g, 4.45 * U, L(2.72), 44, 38, '#5c3a34', 3); box(g, 4.45 * U + 5, L(2.72) + 5, 34, 28, LIT); box(g, 4.45 * U + 20, L(2.72) + 5, 4, 28, '#5c3a34'); box(g, 5.25 * U, L(2.78), 46, 78, '#4b2c30', 4); box(g, 5.25 * U + 5, L(2.78) + 5, 36, 73, '#2f1a2a', 3);
  const plank = (a, b, y, c = '#b57a52') => { box(g, a * U + 3, y + TH, (b - a) * U - 3, 6, 'rgba(20,8,30,.35)'); box(g, a * U, y, (b - a) * U, TH, lin(g, y, y + TH, [[0, c], [1, '#6e4433']]), 3); for (let x = a * U + 34; x < b * U - 8; x += 44) box(g, x, y + 2, 2, TH - 4, 'rgba(50,20,30,.4)'); };
  plank(4.15, 6.05, L(2)); plank(3.95, 6.45, L(3), '#9a5f4a'); g.strokeStyle = '#c9a489'; g.lineWidth = 4; for (const d of [0, 26]) { g.beginPath(); g.moveTo(5.8 * U + d, L(2) + TH); g.lineTo(5.8 * U + d, F); g.stroke(); } for (let y = L(1.8); y < F - 8; y += 26) box(g, 5.8 * U - 4, y, 34, 5, '#a9714f', 2);
  // muret, portail, boîte aux lettres
  box(g, 3.7 * U, L(1), .85 * U, U, lin(g, L(1), F, [[0, '#b7a0b5'], [1, '#80688a']])); g.fillStyle = 'rgba(60,34,76,.32)'; for (let i = 0; i < 5; i++) { g.fillRect(3.7 * U, L(1) + 18 + i * 18, .85 * U, 2.5); for (let x = (i % 2) * 14 + 10; x < 84; x += 28) g.fillRect(3.7 * U + x, L(1) + i * 18, 2.5, 18); } box(g, 3.66 * U, L(1), .93 * U, 11, '#d3bfd0', 3); box(g, 3.66 * U, F - 9, .93 * U, 9, '#75608a', 2);
  box(g, 3.35 * U, F - 62, 6, 62, '#4a2d3a'); box(g, 3.2 * U, F - 88, 38, 28, '#d8404c', 8); box(g, 3.2 * U + 7, F - 78, 24, 4, '#7d1e30'); box(g, 3.2 * U + 36, F - 92, 4, 16, '#ffd04d');
  at(2.15, F, car); at(.62, F, lamp); at(7.35, F, q => fir(q, 262)); at(10.7, F, house);
  // auvent, banc, toit, cheminée, abri à bois
  for (const x of [8.52, 9.8]) box(g, x * U, L(2) + TH, 9, 2 * U - TH, '#f3dcd4', 2); plank(8.45, 9.95, L(2), '#c4504a'); box(g, 10.35 * U, L(1), 1.2 * U, TH, lin(g, L(1), L(1) + TH, [[0, '#d79a6c'], [1, '#8d5638']]), 3); for (const x of [10.5, 11.3]) box(g, x * U, L(1) + TH, 9, U - TH, '#7a4a34'); box(g, 10.45 * U, F - 48, U, 7, '#a9714f');
  box(g, 11.75 * U, L(4.75), 46, 105, lin(g, L(4.75), L(3.7), [[0, '#a5484a'], [1, '#7f2f3a']])); g.fillStyle = 'rgba(60,15,40,.3)'; for (let i = 1; i < 6; i++) g.fillRect(11.75 * U, L(4.75) + i * 17, 46, 2.5); box(g, 11.75 * U - 6, L(4.75) - 9, 58, 12, '#e9d2cc', 3);
  // le toit : l'avant-toit est habillé (lambris et corbeaux) jusqu'au mur, la planche de rive suit la pente
  for (const [s, e, w] of [[1, 8.2, 8.38], [-1, 13.2, 13.02]]) { const y = L(3) + TH + 6, x = e * U + s * 5, q = w * U + s * 12; pl(g, '#e9cfc8', [[x, y], [q, y - 12], [q, y + 20], [x, y + 12]]); pl(g, 'rgba(70,24,52,.3)', [[x, y + 12], [q, y + 20], [q, y + 26], [x, y + 16]]); pl(g, '#d9b9b4', [[q, y + 20], [q, y + 58], [x + s * 6, y + 13]]); }
  for (const sl of m.slopes) { const t = TH + 12; pl(g, 'rgba(50,14,44,.35)', [[sl.x1, sl.y1 + t], [sl.x2, sl.y2 + t], [sl.x2, sl.y2 + t + 9], [sl.x1, sl.y1 + t + 9]]); pl(g, '#5b3350', [[sl.x1, sl.y1], [sl.x2, sl.y2], [sl.x2, sl.y2 + t], [sl.x1, sl.y1 + t]]); pl(g, '#efd8d1', [[sl.x1, sl.y1 + t - 9], [sl.x2, sl.y2 + t - 9], [sl.x2, sl.y2 + t], [sl.x1, sl.y1 + t]]); g.strokeStyle = '#7d4a68'; g.lineWidth = 4; g.beginPath(); g.moveTo(sl.x1, sl.y1 + 2); g.lineTo(sl.x2, sl.y2 + 2); g.stroke(); }
  // abri à bois : un fond de planches, deux poteaux, et un vrai tas de bûches qui le remplit jusqu'au premier étage
  { const a = 14.05 * U, b = 15.95 * U, y1 = L(1); box(g, a, L(2) + TH, b - a, 2 * U - TH, lin(g, L(2), F, [[0, '#4a2a40'], [1, '#2c1728']])); g.fillStyle = 'rgba(255,200,180,.06)'; for (let x = a + 24; x < b; x += 24) g.fillRect(x, L(2) + TH, 2, U - TH);
    for (const l of pile(a + 4, b - 4, y1, F)) logEnd(g, l);
    for (const x of [a - 2, b - 11]) box(g, x, L(2) + TH, 13, 2 * U - TH, lin(g, L(2), F, [[0, '#9a5f44'], [1, '#6a3d2b']]), 2); for (const [x, s] of [[a + 11, 1], [b - 11, -1]]) pl(g, '#8a543c', [[x, L(2) + TH], [x + s * 30, L(2) + TH], [x, L(2) + TH + 30]]); plank(13.95, 16.05, L(2)); }
}
// les bûches tombent l'une après l'autre et se calent (petit calcul, une fois, à la construction de la carte) : elles se touchent, sans être rangées au cordeau
let stack = null;
function pile(a, b, top, bot) {
  if (stack) return stack; const r = mulberry32(21), l = [], w = b - a;
  let area = 0; while (area < w * (bot - top) * .93) { const q = r(), R = q < .22 ? 7 + r() * 3 : q < .75 ? 11.5 + r() * 4 : 16 + r() * 4.5; l.push({ x: a + R + r() * (w - 2 * R), y: top + R + r() * (bot - top - 2 * R), R, k: r(), t: r() * TAU }); area += Math.PI * R * R; }
  for (let n = 0; n < 420; n++) {
    for (const p of l) p.y += n < 330 ? .5 : 0;
    for (let i = 0; i < l.length; i++) for (let j = i + 1; j < l.length; j++) { const p = l[i], q = l[j], dx = q.x - p.x, dy = q.y - p.y, d = Math.hypot(dx, dy) || .01, o = p.R + q.R - d; if (o > 0) { const m = p.R * p.R + q.R * q.R, u = dx / d * o * .9, v = dy / d * o * .9; p.x -= u * q.R * q.R / m; p.y -= v * q.R * q.R / m; q.x += u * p.R * p.R / m; q.y += v * p.R * p.R / m; } }
    for (const p of l) { p.x = Math.max(a + p.R, Math.min(b - p.R, p.x)); p.y = Math.max(top + p.R, Math.min(bot - p.R, p.y)); }
  }
  return stack = l;
}
// une bûche vue de bout : l'écorce irrégulière, l'aubier clair, les cernes décentrés, une ou deux fentes
function logEnd(g, l) {
  const { x, y, R, k, t } = l, blob = (rr0, ox = 0, oy = 0) => { g.beginPath(); for (let i = 0; i <= 18; i++) { const a = i / 18 * TAU, q = rr0 * (1 + .035 * Math.sin(a * 3 + t) + .025 * Math.sin(a * 5 + t * 2)); g.lineTo(x + ox + Math.cos(a) * q, y + oy + Math.sin(a) * q); } g.closePath(); };
  g.fillStyle = 'rgba(20,8,24,.5)'; blob(R + 1.2, 0, 1.6); g.fill(); g.fillStyle = ['#5e3a2c', '#6d4634', '#4f3128'][k * 3 | 0]; blob(R + .6); g.fill(); g.strokeStyle = 'rgba(30,12,20,.45)'; g.lineWidth = 1; g.stroke();
  const e = R * .84, q = g.createRadialGradient(x - R * .2, y - R * .3, 1, x, y, e), [h, m] = [['#f0cd9c', '#c99762'], ['#e6bb86', '#b98452'], ['#f4d8ae', '#d3a570'], ['#dcae7c', '#a9764a']][k * 97 % 4 | 0]; q.addColorStop(0, h); q.addColorStop(1, m); g.fillStyle = q; blob(e); g.fill();
  const cx = Math.cos(t) * R * .14, cy = Math.sin(t) * R * .14; g.strokeStyle = 'rgba(128,78,46,.42)'; g.lineWidth = .9; for (let z = .24; z < .95; z += R > 14 ? .17 : .25) { blob(e * z, cx * (1 - z), cy * (1 - z)); g.stroke(); } disc(g, x + cx, y + cy, Math.max(1, R * .08), '#8f5a38');
  g.strokeStyle = 'rgba(92,50,32,.75)'; g.lineWidth = 1.3; g.lineCap = 'round'; for (const [d, z] of R > 11 ? [[0, .8], [2.3, .55]] : [[0, .7]]) { g.beginPath(); g.moveTo(x + cx, y + cy); g.lineTo(x + Math.cos(t + d) * e * z, y + Math.sin(t + d) * e * z); g.stroke(); }
}
function aurora(c, m) {
  c.save(); c.globalCompositeOperation = 'lighter'; const ev = G && G.ev && G.ev.k === 'aurore' ? Math.min(1, G.ev.t / 3, (G.ev.d - G.ev.t) / 3) : 0, a = .5 + .5 * Math.sin(T * .11);
  for (let j = 0; j < 3; j++) { c.strokeStyle = [`rgba(110,255,200,${.10 * a})`, `rgba(130,205,255,${.09 * a})`, `rgba(230,150,255,${.08 * a})`][j]; c.lineWidth = 52; c.beginPath(); for (let x = -40; x <= m.W + 40; x += 40) c.lineTo(x, 95 + j * 44 + Math.sin(x * .006 + T * .3 + j * 1.7) * 30); c.stroke(); }
  if (ev > 0) curtains(c, m, ev); c.restore();
}
// la grande aurore : trois rideaux de lumière, faits de bandes verticales qui s'effacent vers le haut
let bands = null, veil = null, veilN = 0;
function curtains(c, m, ev) {
  if (!bands) bands = [['120,255,190', '90,200,255'], ['110,220,255', '170,130,255'], ['225,140,255', '255,120,190']].map(([a, b]) => { const v = document.createElement('canvas'); v.width = 1; v.height = 96; const g = v.getContext('2d'), q = g.createLinearGradient(0, 0, 0, 96); q.addColorStop(0, `rgba(${b},0)`); q.addColorStop(.6, `rgba(${b},.34)`); q.addColorStop(.9, `rgba(${a},.8)`); q.addColorStop(1, `rgba(${a},0)`); g.fillStyle = q; g.fillRect(0, 0, 1, 96); return v; });
  // calculée en petit (un sixième) puis agrandie : douce, et légère même sur un téléphone
  const Z = 6, w = Math.ceil(m.W / Z), hh = 100; if (!veil) { veil = document.createElement('canvas'); veil.width = w; veil.height = hh; } if (veilN++ % 3 === 0) { const g = veil.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, hh); g.globalCompositeOperation = 'lighter';
  bands.forEach((b, j) => { for (let x = -30; x < m.W + 20; x += 12) { const k = Math.sin(x * .0042 + T * .22 + j * 2.1), y = 330 + j * 46 + k * 58 + Math.sin(x * .013 - T * .4 + j) * 16, h = 210 + 60 * Math.sin(x * .021 + T * .9 + j * 1.3); g.globalAlpha = .085 + .05 * Math.sin(x * .034 + T * 1.3 + j * 2); g.drawImage(b, x / Z, (y - h) / Z, 12, h / Z); } }); }
  c.globalAlpha = ev; c.imageSmoothingEnabled = true; c.drawImage(veil, 0, 0, w, hh, 0, 0, w * Z, hh * Z); c.globalAlpha = 1;
}
// lumières vivantes : lampadaire, guirlandes, fenêtres, fumée
function lights(c, m) {
  const F = m.FLOOR, L = m.L, E = G && G.mis, off = E && E.k === 'coupure' && (E.t > .9 || (E.t > .1 && E.t < .25) || (E.t > .45 && E.t < .7)); c.save();   // la coupure : deux clignotements, puis plus rien
  for (let i = 0; i < 5; i++) { const k = (T * .16 + i / 5) % 1; c.globalAlpha = .34 * (1 - k); disc(c, 11.98 * U + Math.sin(T * .7 + i * 2) * 10 * k + 40 * k, L(4.85) - k * 150, 11 + k * 24, '#efe2f2'); } c.globalAlpha = 1;
  if (off) { for (const [x, y] of BULBS) disc(c, 7.35 * U + x, F + y, 4.2, '#4c4460'); disc(c, 7.35 * U, F - 292, 9, '#6d6380'); for (const sl of m.slopes) for (let x = sl.x1 + 16; x < sl.x2; x += 31) disc(c, x, slopeY(sl, x) + 41 + Math.abs(Math.sin(x * .1)) * 5, 3.6, '#4c4460'); c.restore(); return; }
  c.globalCompositeOperation = 'lighter';
  glow(c, 1.0 * U, F - 221, 190, '255,196,120', .42 + .03 * Math.sin(T * 7)); for (const [x, y, r, a] of [[10.98, 1.57, 120, .2], [9.4, 2.45, 95, .2], [11.95, 2.45, 95, .2], [4.7, 2.55, 90, .24]]) glow(c, x * U, L(y), r, '255,186,110', a + .02 * Math.sin(T * 2 + x));
  const ph = Math.floor(T / 9) % 4, lum = i => ph === 0 ? .55 + .45 * Math.sin(T * 2.2 + i * 1.7) : ph === 1 ? ((Math.floor(T * 2.5) + i) % 3 ? .25 : 1) : ph === 2 ? .5 + .5 * Math.sin(T * 1.6 - i * .6) : .9;   // la guirlande change de jeu toutes les 9 s
  const bulb = (x, y, i, r = 4.6) => { const v = Math.max(.12, lum(i)); glow(c, x, y, r * 5.5, RGB[i % 5], .5 * v); c.globalCompositeOperation = 'source-over'; c.globalAlpha = .45 + .55 * v; disc(c, x, y, r, COL[i % 5]); c.globalAlpha = 1; disc(c, x - r * .3, y - r * .3, r * .32, 'rgba(255,255,255,.9)'); c.globalCompositeOperation = 'lighter'; };
  const tree = G && G.w ? G.w.tree : 5;   // ampoules du sapin : elles s'éteignent et se rallument pendant une mission
  BULBS.forEach(([x, y], i) => { if (i % 5 < tree) bulb(7.35 * U + x, F + y, i); else { c.globalCompositeOperation = 'source-over'; disc(c, 7.35 * U + x, F + y, 4.2, '#5d5470'); c.globalCompositeOperation = 'lighter'; } }); { const x = 7.35 * U, y = F - 292; if (tree > 4) glow(c, x, y, 74, '255,226,122', .5 + .12 * Math.sin(T * 3)); c.globalCompositeOperation = 'source-over'; c.fillStyle = tree > 4 ? '#ffe27a' : '#8d7f96'; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 8 : 19, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(x + Math.cos(a) * r, y + Math.sin(a) * r); } c.fill(); c.globalCompositeOperation = 'lighter'; }
  let n = 0; for (const sl of m.slopes) for (let x = sl.x1 + 16; x < sl.x2; x += 31) bulb(x, slopeY(sl, x) + 41 + Math.abs(Math.sin(x * .1)) * 5, n++, 3.8);
  c.restore();
}
function flakes(c, m) {
  c.fillStyle = 'rgba(255,255,255,.85)'; const w = 26 + 22 * Math.sin(T * .13);
  for (let i = 0; i < 95; i++) { const v = 38 + (i * 37 % 41), y = (i * 131.7 + T * v) % m.H, x = ((i * 211.3 + T * w * (.5 + (i % 5) * .18) + Math.sin(T * .9 + i) * 14) % m.W + m.W) % m.W; c.beginPath(); c.arc(x, y, 1.3 + (i % 4) * .55, 0, TAU); c.fill(); }
}
/* ---------- la neige au sol (état dans G.sn : une liste de colonnes par surface) ---------- */
// l'épaisseur au plus monte pour un temps pendant les grands événements (G.capK, voir raise() dans deneige-events.js)
export const snowCap = s => s.cap * (G.capK || 1);
export const snowH = (s, v) => Math.max(0, Math.min(snowCap(s), v + (G.fall || 0)));
// l'épaisseur que l'on voit : la forme naturelle jusqu'à l'épaisseur ordinaire ; les gros tas des événements s'ajoutent par-dessus
export const shown = (s, i, h) => h <= s.cap ? h * s.f[i] : s.cap * s.f[i] + h - s.cap;
const SOFT = [1, 3, 5, 6, 5, 3, 1];   // chaque colonne se fond dans ses voisines : de longues vagues, pas des dents de scie
// les hauteurs à dessiner, calculées une fois par image pour les deux passages (derrière et devant les joueurs)
let memo = null, memoT = -1, memoG = null;
function heights(m) {
  if (memoT === T && memoG === G && G.state === 'play') return memo; memoT = T; memoG = G;
  const raw = m.snow.map((s, k) => { const V = G.sn[k], n = s.n, a = new Float32Array(n), out = new Float32Array(n); for (let i = 0; i < n; i++) a[i] = snowH(s, V[i]) * (k > 1 && ((i < 2 && k !== 9) || (i > n - 3 && k !== 8)) ? (i === 0 || i === n - 1 ? .45 : .82) : 1);
    for (let i = 0; i < n; i++) { let q = 0, b = 0; for (let j = -3; j <= 3; j++) { const z = i + j; if (z < 0 || z >= n) continue; q += a[z] * SOFT[j + 3]; b += SOFT[j + 3]; } out[i] = shown(s, i, q / b); } return out; });
  // au faîte, les deux pans se rejoignent à la même hauteur, en arrondi
  const L = raw[8], R = raw[9], n = L.length, a = shown(m.snow[8], n - 1, snowH(m.snow[8], G.sn[8][n - 1])), b = shown(m.snow[9], 0, snowH(m.snow[9], G.sn[9][0]));
  for (let d = 0; d < 7; d++) { const w = Math.exp(-((d / 3) ** 2)); L[n - 1 - d] += ((L[n - 1 - d] + b) / 2 * .72 - L[n - 1 - d]) * w; R[d] += ((R[d] + a) / 2 * .72 - R[d]) * w; }
  return memo = raw;
}
export function drawSnow(c, front) {
  if (!G || !G.sn) return; const m = G.map, Q = heights(m), hw = VW / 2 / cam.z + 30;
  m.snow.forEach((s, k) => {
    if (s.x2 < cam.x - hw || s.x1 > cam.x + hw) return;   // hors de l'écran
    const q = Q[k], w = (s.x2 - s.x1) / s.n, base = x => s.y1 + (s.y2 - s.y1) * (x - s.x1) / (s.x2 - s.x1), H = front ? i => Math.min(q[i] * .42, 11 * Math.min(1, .35 + .65 * s.f[i])) : i => q[i];
    const A = k === 9 ? s.x1 - 1.5 : s.x1, Z = k === 8 ? s.x2 + 1.5 : s.x2;   // et se chevauchent un peu : pas de fente entre eux
    c.beginPath(); c.moveTo(A, base(s.x1) + 3); let x0 = A, y0 = base(s.x1) - H(0); c.lineTo(x0, y0 + (k === 9 ? 0 : 3)); for (let i = 0; i < s.n; i++) { const x = s.x1 + (i + .5) * w, y = base(x) - H(i); c.quadraticCurveTo(x0, y0, (x0 + x) / 2, (y0 + y) / 2); x0 = x; y0 = y; } c.lineTo(Z, base(s.x2) - H(s.n - 1) + (k === 8 ? 0 : 3)); c.lineTo(Z, base(s.x2) + 3); c.closePath();
    c.fillStyle = front ? 'rgba(236,228,250,.96)' : '#fff'; c.fill(); if (front) return;
    c.save(); c.clip(); c.strokeStyle = 'rgba(168,140,205,.38)'; c.lineWidth = 9; c.beginPath(); { const e = 20 / (s.x2 - s.x1), ex = 20, ey = (s.y2 - s.y1) * e; c.moveTo(s.x1 - ex, s.y1 - ey + 1); c.lineTo(s.x2 + ex, s.y2 + ey + 1); } c.stroke(); c.restore();   // ombre au pied : la neige a une épaisseur
  });
}
export const MAP_COUR = { id: 'cour', name: 'La Cour', skin: 'snow', thumbY: .5, build: mapCour };
void INK;
