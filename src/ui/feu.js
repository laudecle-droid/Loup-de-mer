import { $, esc, mulberry32, rr } from '../core/util.js';
import { ACC, rpc } from '../account/account.js';
import { MUS, setVol, toggle } from '../core/music.js';
import { PEOPLE } from './online.js';
import { coralIcon } from '../cosmetics/extras.js';
import { current, show, showHooks } from './screens.js';
import { drawWho } from '../cosmetics/looks.js';
import { loadSeason } from '../account/season.js';
import { openAccount } from '../account/ui.js';
import { openMusic } from './musicpanel.js';
import { pack, sapin } from './noel.js';
import { saveSettings } from '../core/storage.js';
import { settings } from '../core/state.js';
import { sfx } from '../core/sfx.js';
// Au coin du feu : un salon, la nuit, la neige derrière la vitre, et le feu qui crépite. Rester là rapporte de temps en temps 1, 2 ou
// 3 points, très rarement un corail. Le serveur décide du moment et du lot (fire_sit, supabase/4-defis.sql) ; ici on dit seulement
// « je suis là », on montre et on fait tinter.
const TAU = Math.PI * 2;
let cv = null, bg = null, key = '', raf = 0, snd = null, tmr = 0, lock = null, st = null, fly = [], bits = [], glow = 0, spr = null, flakes = null, err = '', cam = 0, camT0 = 0, leaving = 0;

/* ---------- le décor fixe : repère de 0 à 1000 en largeur, plancher à 800 ---------- */
// La cheminée est dessinée plus grande que ses cotes (HK), autour du milieu de l'âtre, posée au sol.
const HK = 1.32, hearth = (c, f) => { c.save(); c.translate(500, 800); c.scale(HK, HK); c.translate(-500, -800); f(); c.restore(); }, HY = y => 800 + (y - 800) * HK, WX = [-385, 1385], TREE = -80;
// la caméra : q = 0, toute la pièce ; q = 1, tout près du feu. On avance en entrant, on recule en sortant
function view(W, H, q = cam) {
  const a = Math.min(H / 1010, W / 1000), b = Math.max(Math.min(H / 690, W / 700), W / 1400), s = a * (b / a) ** q, tall = H / b > 900, k = a === b ? q : (1 / a - 1 / s) / (1 / a - 1 / b);
  const y0 = 560, y1 = tall ? 1150 - H / b / 2 : 1008 - H / b / 2; return { s, x: W / 2 - 500 * s, y: H / 2 - (y0 + (y1 - y0) * k) * s };
}
const ease = p => p < .5 ? 4 * p ** 3 : 1 - (2 - 2 * p) ** 3 / 2, IN = 2300, OUT = 850;
// le fauteuil à oreilles : velours capitonné, accoudoirs roulés, passepoil, coussin et plaid ; le feu l'éclaire par la gauche
function armchair(c) {
  const P = (f, fill, edge) => { c.beginPath(); f(); c.closePath(); c.fillStyle = fill; c.fill(); if (edge) { c.strokeStyle = edge; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke(); } }, lin = (x0, y0, x1, y1, ...k) => { const g = c.createLinearGradient(x0, y0, x1, y1); k.forEach((q, n) => g.addColorStop(n / (k.length - 1), q)); return g; };
  const A = '#5fae92', M = '#2f7d69', D = '#17493f', E = '#0f332d', PIP = 'rgba(255,214,150,.55)';
  c.fillStyle = 'rgba(15,4,6,.5)'; c.beginPath(); c.ellipse(955, 868, 178, 20, 0, 0, TAU); c.fill();
  for (const [x, m] of [[838, -1], [1062, 1]]) { P(() => { c.moveTo(x - 11, 832); c.lineTo(x + 11, 832); c.bezierCurveTo(x + 13, 846, x + 4 + m * 4, 850, x + 5 + m * 6, 868); c.lineTo(x - 5 + m * 6, 868); c.bezierCurveTo(x - 4 + m * 4, 850, x - 13, 846, x - 11, 832); }, lin(x - 12, 0, x + 12, 0, '#a5602f', '#4a2212')); c.fillStyle = '#d9a24a'; c.fillRect(x - 6 + m * 6, 864, 12, 5); }
  // dossier et oreilles
  P(() => { c.moveTo(836, 740); c.bezierCurveTo(826, 660, 832, 590, 850, 560); c.bezierCurveTo(866, 528, 905, 532, 950, 522); c.bezierCurveTo(995, 532, 1034, 528, 1050, 560); c.bezierCurveTo(1068, 590, 1074, 660, 1064, 740); }, lin(830, 0, 1070, 0, M, D, E), E);
  P(() => { c.moveTo(872, 760); c.bezierCurveTo(866, 680, 866, 600, 884, 566); c.bezierCurveTo(910, 552, 990, 552, 1016, 566); c.bezierCurveTo(1034, 600, 1034, 680, 1028, 760); }, lin(866, 540, 1040, 760, A, M, D));
  c.save(); c.beginPath(); c.moveTo(872, 760); c.bezierCurveTo(866, 680, 866, 600, 884, 566); c.bezierCurveTo(910, 552, 990, 552, 1016, 566); c.bezierCurveTo(1034, 600, 1034, 680, 1028, 760); c.clip();
  const dots = []; for (let q = 0; q < 6; q++) for (let n = -3; n <= 3; n++) dots.push([950 + n * 44 + (q % 2) * 22, 582 + q * 30]);   // capitons : plis en losange, chaque carreau bombé
  for (const [x, y] of dots) { const g = c.createRadialGradient(x - 5, y + 23, 2, x, y + 30, 27); g.addColorStop(0, 'rgba(180,240,215,.24)'); g.addColorStop(1, 'rgba(180,240,215,0)'); c.fillStyle = g; c.fillRect(x - 24, y, 48, 60); }
  c.lineWidth = 2.6; for (const [x, y] of dots) for (const m of [-1, 1]) { c.strokeStyle = 'rgba(8,38,33,.5)'; c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + m * 13, y + 12, x + m * 22, y + 30); c.stroke(); } for (const [x, y] of dots) { c.fillStyle = '#0f332d'; c.beginPath(); c.arc(x, y + 1, 4.6, 0, TAU); c.fill(); c.fillStyle = '#8fd0b6'; c.beginPath(); c.arc(x - .8, y - .4, 2.9, 0, TAU); c.fill(); } c.restore();
  c.strokeStyle = PIP; c.lineWidth = 2.4; c.beginPath(); c.moveTo(872, 748); c.bezierCurveTo(866, 680, 866, 600, 884, 566); c.bezierCurveTo(910, 552, 990, 552, 1016, 566); c.bezierCurveTo(1034, 600, 1034, 680, 1028, 748); c.stroke();
  P(() => { c.moveTo(850, 562); c.bezierCurveTo(818, 590, 812, 660, 824, 724); c.lineTo(866, 734); c.bezierCurveTo(874, 680, 860, 610, 884, 566); c.bezierCurveTo(872, 554, 860, 554, 850, 562); }, lin(812, 0, 884, 0, '#83cdb0', M, D)); P(() => { c.moveTo(1050, 562); c.bezierCurveTo(1082, 590, 1088, 660, 1076, 724); c.lineTo(1034, 734); c.bezierCurveTo(1026, 680, 1040, 610, 1016, 566); c.bezierCurveTo(1028, 554, 1040, 554, 1050, 562); }, lin(1016, 0, 1088, 0, M, D, E));
  // assise : caisse, puis gros coussin moelleux
  P(() => { c.moveTo(846, 772); c.lineTo(1054, 772); c.lineTo(1054, 838); c.quadraticCurveTo(950, 848, 846, 838); }, lin(0, 772, 0, 842, D, E)); c.strokeStyle = PIP; c.lineWidth = 2; c.beginPath(); c.moveTo(850, 830); c.quadraticCurveTo(950, 840, 1050, 830); c.stroke();
  P(() => { c.moveTo(862, 748); c.bezierCurveTo(900, 732, 1000, 732, 1038, 748); c.bezierCurveTo(1054, 760, 1052, 786, 1038, 794); c.bezierCurveTo(990, 806, 910, 806, 862, 794); c.bezierCurveTo(848, 786, 846, 760, 862, 748); }, lin(0, 734, 0, 804, '#74c2a5', M, D)); c.strokeStyle = PIP; c.beginPath(); c.moveTo(856, 772); c.bezierCurveTo(900, 782, 1000, 782, 1044, 772); c.stroke();
  // coussin rouge à flocon, posé de travers
  c.save(); c.translate(972, 712); c.rotate(.16); P(() => { c.moveTo(-42, -38); c.quadraticCurveTo(0, -30, 42, -38); c.quadraticCurveTo(35, 0, 42, 38); c.quadraticCurveTo(0, 31, -42, 38); c.quadraticCurveTo(-35, 0, -42, -38); }, lin(-42, -38, 42, 38, '#e2574a', '#b52c34', '#7c1826'), '#f2dcb4'); c.strokeStyle = '#fbeed6'; c.lineWidth = 3; c.lineCap = 'round'; for (let n = 0; n < 6; n++) { c.save(); c.rotate(n * TAU / 6); c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -21); c.moveTo(-5, -18); c.lineTo(0, -13); c.lineTo(5, -18); c.stroke(); c.restore(); } c.restore();
  // accoudoirs roulés
  for (const m of [-1, 1]) { const X = 950 + m * 126, w = m < 0; P(() => { c.moveTo(X - 27, 716); c.bezierCurveTo(X - 30, 760, X - 22, 800, X - 24, 842); c.quadraticCurveTo(X, 850, X + 24, 842); c.bezierCurveTo(X + 22, 800, X + 30, 760, X + 27, 716); }, lin(X - 28, 0, X + 28, 0, ...(w ? ['#6fbd9f', M, D] : [M, D, E])));
    c.fillStyle = lin(X - 34, 680, X + 34, 740, ...(w ? ['#93dabd', M, D] : ['#4f9d83', D, E])); c.beginPath(); c.arc(X, 710, 34, 0, TAU); c.fill(); c.strokeStyle = PIP; c.lineWidth = 2.4; c.beginPath(); c.arc(X, 710, 30, 0, TAU); c.stroke(); c.strokeStyle = 'rgba(8,38,33,.6)'; c.lineWidth = 3; c.beginPath(); for (let a = 0; a < 9; a += .2) c.lineTo(X + Math.cos(a * m + 1) * (24 - a * 2.4), 710 + Math.sin(a * m + 1) * (24 - a * 2.4)); c.stroke(); c.strokeStyle = PIP; c.lineWidth = 2; c.beginPath(); c.moveTo(X - 21, 740); c.bezierCurveTo(X - 23, 780, X - 17, 806, X - 18, 834); c.moveTo(X + 21, 740); c.bezierCurveTo(X + 23, 780, X + 17, 806, X + 18, 834); c.stroke(); }
  // plaid écossais jeté sur l'accoudoir droit
  c.save(); c.beginPath(); c.moveTo(1034, 694); c.quadraticCurveTo(1074, 660, 1116, 692); c.bezierCurveTo(1120, 740, 1112, 770, 1118, 806); c.quadraticCurveTo(1078, 818, 1038, 804); c.bezierCurveTo(1044, 770, 1032, 736, 1034, 694); c.fillStyle = lin(1034, 0, 1118, 0, '#f0dfbd', '#d9bd8c', '#a88656'); c.fill(); c.clip(); for (const [x, w, k] of [[1050, 9, '190,52,48'], [1066, 3, '40,90,70'], [1086, 9, '190,52,48'], [1102, 3, '40,90,70']]) { c.strokeStyle = `rgba(${k},.62)`; c.lineWidth = w; c.beginPath(); c.moveTo(x, 664); c.bezierCurveTo(x + 4, 730, x - 4, 770, x + 2, 822); c.stroke(); } for (const [y, w, k] of [[706, 9, '190,52,48'], [724, 3, '40,90,70'], [750, 9, '190,52,48'], [768, 3, '40,90,70'], [792, 9, '190,52,48']]) { c.strokeStyle = `rgba(${k},.5)`; c.lineWidth = w; c.beginPath(); c.moveTo(1026, y + 4); c.quadraticCurveTo(1076, y - 14, 1126, y + 2); c.stroke(); } c.fillStyle = 'rgba(40,14,6,.2)'; c.beginPath(); c.moveTo(1070, 690); c.quadraticCurveTo(1062, 750, 1072, 820); c.lineTo(1084, 820); c.quadraticCurveTo(1074, 750, 1080, 690); c.fill(); c.restore(); c.strokeStyle = '#e6cfa2'; c.lineWidth = 2.6; for (let x = 1041; x < 1118; x += 6) { const y = 806 + Math.sin((x - 1038) / 80 * Math.PI) * 7; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.sin(x) * 2, y + 13); c.stroke(); }
}
function room(c, L, R, T, B) {
  const r = mulberry32(12); let g = c.createLinearGradient(0, 100, 0, 800); g.addColorStop(0, '#3a1a12'); g.addColorStop(1, '#713619'); c.fillStyle = g; c.fillRect(L, T, R - L, 800 - T);
  for (let y = 632, q = 0; y > T - 66; y -= 66, q++) { c.fillStyle = `rgba(${q % 2 ? '255,170,90' : '30,8,4'},${.05 + r() * .05})`; c.fillRect(L, y - 66, R - L, 66); c.fillStyle = 'rgba(20,6,3,.5)'; c.fillRect(L, y - 3, R - L, 4); c.fillStyle = 'rgba(255,190,120,.12)'; c.fillRect(L, y + 1, R - L, 3); c.strokeStyle = 'rgba(30,8,3,.22)'; c.lineWidth = 1.5; for (let x = L; x < R; x += 260) { const a = x + r() * 160, b = y - 16 - r() * 36; c.beginPath(); c.moveTo(a, b); c.bezierCurveTo(a + 40, b - 6, a + 90, b + 6, a + 150, b); c.stroke(); } }
  // lambris
  c.fillStyle = '#4a2012'; c.fillRect(L, 640, R - L, 160); c.fillStyle = '#8a4a26'; c.fillRect(L, 632, R - L, 12); for (let x = Math.floor(L / 120) * 120; x < R; x += 120) { c.strokeStyle = 'rgba(0,0,0,.28)'; c.lineWidth = 3; rr(c, x + 12, 660, 96, 108, 5); c.stroke(); c.strokeStyle = 'rgba(255,200,160,.08)'; rr(c, x + 14, 662, 96, 108, 5); c.stroke(); } c.fillStyle = '#2c1620'; c.fillRect(L, 782, R - L, 18);
  // plancher
  g = c.createLinearGradient(0, 800, 0, Math.max(1050, B)); g.addColorStop(0, '#4a2a20'); g.addColorStop(1, '#7a4a2e'); c.fillStyle = g; c.fillRect(L, 800, R - L, B - 800); c.strokeStyle = 'rgba(30,12,8,.45)'; c.lineWidth = 2; for (let i = -26; i <= 26; i++) { c.beginPath(); c.moveTo(500 + i * 66, 800); c.lineTo(500 + i * 66 * (1 + (B - 800) / 180), B); c.stroke(); }
  // fenêtre (la neige et la nuit derrière sont animées)
  for (const wx of WX) { g = c.createLinearGradient(0, 170, 0, 520); g.addColorStop(0, '#0d1740'); g.addColorStop(1, '#3d4f95'); c.fillStyle = '#7a4c33'; rr(c, wx - 122, 158, 244, 374, 14); c.fill(); c.fillStyle = g; c.fillRect(wx - 104, 176, 208, 338); c.fillStyle = '#f2f4ff'; c.beginPath(); c.arc(wx + 46, 236, 24, 0, TAU); c.fill(); c.fillStyle = '#16245a'; c.beginPath(); c.arc(wx + 36, 230, 21, 0, TAU); c.fill();
    c.fillStyle = '#cfdcff'; c.beginPath(); c.moveTo(wx - 104, 470); c.quadraticCurveTo(wx - 30, 420, wx + 40, 462); c.quadraticCurveTo(wx + 80, 480, wx + 104, 452); c.lineTo(wx + 104, 514); c.lineTo(wx - 104, 514); c.fill();
    c.fillStyle = '#1d3a55'; for (const [q, h] of [[-60, 84], [66, 66]]) for (let k = 0; k < 3; k++) { const w = h * (.32 - k * .07), y = 466 - k * h * .27; c.beginPath(); c.moveTo(wx + q - w, y); c.quadraticCurveTo(wx + q, y + 6, wx + q + w, y); c.lineTo(wx + q, y - h * .44); c.fill(); } }
  hearth(c, () => {
  // la cheminée : pierres rondes, linteau de bois, foyer noirci
  const stone = (x, y, w, h) => { const q = r(); c.fillStyle = `hsl(${22 + q * 12},${24 + r() * 10}%,${36 + r() * 12}%)`; rr(c, x + 2, y + 2, w - 4, h - 4, 9); c.fill(); c.fillStyle = 'rgba(255,225,195,.10)'; rr(c, x + 5, y + 4, w - 12, 5, 3); c.fill(); };
  T = 800 + (T - 800) / HK; c.fillStyle = '#231620'; c.fillRect(268, T, 464, 460 - T); for (let y = Math.floor(T / 46) * 46 + 46 * .3; y < 440; y += 46) for (let x = 270, k = Math.round(y / 46); x < 728;) { const w = Math.min(730 - x, 52 + r() * 44 + (k % 2 && x < 280 ? -20 : 0)); if (y > T - 46) stone(x, y, w, 46); x += w; }
  c.fillStyle = '#231620'; c.fillRect(232, 440, 536, 360); for (let y = 452, k = 0; y < 790; y += 58, k++) for (const s of [0, 1]) { const x0 = s ? 662 : 236, a = k % 2 ? 40 : 62; stone(x0, y, a, 58); stone(x0 + a, y, 102 - a, 58); } for (let x = 338; x < 660; x += 54) stone(x, 452, 54, 44);
  g = c.createLinearGradient(0, 490, 0, 800); g.addColorStop(0, '#0c0508'); g.addColorStop(1, '#2b0f0a'); c.fillStyle = g; c.beginPath(); c.moveTo(338, 800); c.lineTo(338, 580); c.quadraticCurveTo(340, 498, 500, 494); c.quadraticCurveTo(660, 498, 662, 580); c.lineTo(662, 800); c.fill(); c.strokeStyle = 'rgba(255,150,80,.18)'; c.lineWidth = 5; c.stroke();
  c.fillStyle = 'rgba(0,0,0,.4)'; c.fillRect(236, 448, 528, 14); g = c.createLinearGradient(0, 404, 0, 448); g.addColorStop(0, '#a86a3c'); g.addColorStop(1, '#5f3620'); c.fillStyle = g; rr(c, 206, 404, 588, 44, 8); c.fill(); c.fillStyle = 'rgba(255,225,180,.3)'; rr(c, 212, 407, 576, 5, 2); c.fill(); c.strokeStyle = 'rgba(50,22,12,.35)'; c.lineWidth = 2; for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(226, 418 + i * 7); c.bezierCurveTo(360, 414 + i * 8, 600, 424 + i * 6, 776, 417 + i * 7); c.stroke(); }
  c.fillStyle = '#57424a'; rr(c, 196, 790, 608, 34, 10); c.fill(); c.fillStyle = '#7b626a'; rr(c, 196, 790, 608, 11, 6); c.fill();
  // tableau au-dessus : la banquise ; bougies, livre
  c.fillStyle = '#c4933f'; rr(c, 398, 196, 204, 150, 6); c.fill(); c.fillStyle = '#7d5620'; rr(c, 406, 204, 188, 134, 4); c.fill(); g = c.createLinearGradient(0, 210, 0, 332); g.addColorStop(0, '#ffb98a'); g.addColorStop(1, '#ffe8c8'); c.fillStyle = g; c.fillRect(412, 210, 176, 122); c.fillStyle = '#5a9fd0'; c.fillRect(412, 288, 176, 44); c.fillStyle = '#fff'; c.beginPath(); c.moveTo(440, 296); c.lineTo(470, 244); c.lineTo(490, 266); c.lineTo(512, 236); c.lineTo(552, 296); c.fill(); c.fillStyle = '#b9dcf2'; c.beginPath(); c.moveTo(512, 236); c.lineTo(552, 296); c.lineTo(520, 296); c.fill();
  });
  // sapin à gauche, avec ses paquets
  c.save(); c.translate(TREE - 400, 88); c.scale(.8, .8); sapin(c, mulberry32(25)); c.restore(); for (const [x, y, w, h, a, b] of [[14, 836, 92, 70, '#2f6fd0', '#fff'], [196, 842, 84, 52, '#ffcb45', '#d8344c'], [62, 852, 66, 48, '#d8344c', '#ffe08a']]) pack(c, x + TREE - 102, y, w, h, a, b, 0);
  // fauteuil et lampe à droite
  c.save(); c.translate(150, 0);
  c.save(); c.translate(-72, 0); c.translate(816, 868); c.scale(.92, .92); c.translate(-816, -868); armchair(c); c.restore();
  c.fillStyle = '#b98a3e'; c.fillRect(1093, 520, 7, 314); c.beginPath(); c.ellipse(1096, 836, 40, 9, 0, 0, TAU); c.fill(); c.fillStyle = '#ffdf9e'; c.beginPath(); c.moveTo(1061, 428); c.lineTo(1131, 428); c.lineTo(1157, 526); c.lineTo(1035, 526); c.fill(); c.fillStyle = 'rgba(190,110,40,.35)'; c.fillRect(1035, 518, 122, 8);
  c.restore();
  // tapis
  c.fillStyle = '#5d1728'; c.beginPath(); c.ellipse(500, 922, 590, 92, 0, 0, TAU); c.fill(); c.strokeStyle = '#e6c58e'; c.lineWidth = 6; c.beginPath(); c.ellipse(500, 922, 552, 79, 0, 0, TAU); c.stroke(); c.lineWidth = 2; c.beginPath(); c.ellipse(500, 922, 528, 71, 0, 0, TAU); c.stroke(); c.fillStyle = '#e6c58e'; for (let i = 0; i < 26; i++) { const a = i / 26 * TAU; c.beginPath(); c.ellipse(500 + Math.cos(a) * 470, 922 + Math.sin(a) * 60, 9, 3.5, 0, 0, TAU); c.fill(); }
}
// ce qui bouge sur le linteau : guirlande, chaussettes, flammes des bougies
function mantel(c, t) {
  c.strokeStyle = '#1f5a40'; c.lineWidth = 15; c.lineCap = 'round'; const sag = k => { const n = k * 4 % 1; return Math.sin(n * Math.PI) * 26; }; c.beginPath(); for (let i = 0; i <= 64; i++) { const k = i / 64; c.lineTo(214 + k * 572, 414 + sag(k)); } c.stroke(); c.strokeStyle = '#2f8258'; c.lineWidth = 3; for (let i = 0; i < 74; i++) { const k = i / 74, x = 214 + k * 572, y = 414 + sag(k), a = i * 2.4; c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a) * 12, y + Math.sin(a) * 9 + 3); c.stroke(); }
  for (let i = 0; i < 25; i++) { const k = (i + .5) / 25, x = 214 + k * 572, y = 418 + sag(k), on = .55 + .45 * Math.sin(t * 1.7 + i * 1.9), col = ['255,214,90', '255,110,110', '120,205,255', '150,255,170'][i % 4]; const g = c.createRadialGradient(x, y, 0, x, y, 15); g.addColorStop(0, `rgba(${col},${on})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - 15, y - 15, 30, 30); c.fillStyle = `rgba(255,255,255,${.35 + on * .6})`; c.beginPath(); c.arc(x, y, 2.6, 0, TAU); c.fill(); }
  for (const [x, a, b, p] of [[262, '#c4303f', '#fff', 0], [738, '#2c7a56', '#ffe6b0', 1.4]]) { c.save(); c.translate(x, 440); c.rotate(Math.sin(t * .8 + p) * .03); c.fillStyle = a; c.beginPath(); c.moveTo(-19, 8); c.lineTo(19, 8); c.lineTo(19, 62); c.quadraticCurveTo(46, 66, 44, 84); c.quadraticCurveTo(42, 98, 16, 96); c.lineTo(-6, 92); c.quadraticCurveTo(-20, 88, -19, 66); c.fill(); c.fillStyle = b; rr(c, -24, 0, 48, 19, 8); c.fill(); c.beginPath(); c.arc(36, 85, 10, 0, TAU); c.fill(); c.restore(); }
  for (const [x, h] of [[322, 44], [350, 30], [676, 36]]) { c.fillStyle = '#f4e8d4'; rr(c, x - 9, 404 - h, 18, h, 4); c.fill(); c.fillStyle = 'rgba(150,90,50,.2)'; c.fillRect(x + 3, 406 - h, 6, h - 4); const f = 1 + Math.sin(t * 9 + x) * .1; let g = c.createRadialGradient(x, 392 - h, 0, x, 392 - h, 46); g.addColorStop(0, 'rgba(255,200,110,.45)'); g.addColorStop(1, 'rgba(255,170,80,0)'); c.fillStyle = g; c.fillRect(x - 46, 346 - h, 92, 92); c.fillStyle = '#ffb038'; c.beginPath(); c.moveTo(x, 380 - h - 8 * f); c.quadraticCurveTo(x + 7, 396 - h, x, 402 - h); c.quadraticCurveTo(x - 7, 396 - h, x, 380 - h - 8 * f); c.fill(); c.fillStyle = '#fff6cf'; c.beginPath(); c.ellipse(x, 397 - h, 2, 4.5, 0, 0, TAU); c.fill(); }
}
/* ---------- le feu : un lit de petites flammes fines et lumineuses sur une grille en fer (référence de Clément), devant des briques dorées.
   Calculé par la carte graphique ; sans elle, des langues souples superposées. ---------- */
const FW = 560, FH = 400, FRAG = `precision highp float; uniform float t, k, s; varying vec2 u;
float h(vec2 p) { p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * f * (f * (f * 6. - 15.) + 10.); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fb(vec2 p) { float a = .5, r = 0.; for (int i = 0; i < 5; i++) { r += a * n(p); p = mat2(1.6, 1.2, -1.2, 1.6) * p + 3.7; a *= .5; } return r; }
void main() {
  vec2 p = vec2(u.x * 2. - 1., u.y); float T = t * 1.0 + s * 17.;
  // l'air chaud tire les flammes vers le haut et les fait serpenter
  float wx = fb(vec2(p.x * 2.6 + s, p.y * 2.4 - T * 1.5)) - .48, wy = fb(vec2(p.x * 5. + 5.2, p.y * 3. - T * 2.)) - .48; vec2 q = p + vec2(wx * .42 * smoothstep(0., .8, p.y) + wy * .10 * smoothstep(0., .3, p.y), wy * .12);
  // hauteur de chaque flamme : des larges, des fines, qui naissent et retombent
  float H = .16 + .52 * n(vec2(q.x * 3.2 + s * 5., T * .8)) + .34 * n(vec2(q.x * 7.5 - s * 3., T * 1.5)) + .13 * n(vec2(q.x * 17., T * 2.4)); H *= k * (1. - .62 * p.x * p.x);
  float y = q.y / max(H, .04), veil = fb(vec2(q.x * 7.5 + s, q.y * 2.7 - T * 2.6)), fil = 1. - abs(2. * fb(vec2(q.x * 10.5 - s, q.y * 2.3 - T * 2.2)) - .96);   // voiles et filaments
  float d = (1. - y) * 1.25 + (veil - .52) * 1.7 * smoothstep(0., .9, y) + (fil - .80) * .85 * smoothstep(.05, .7, y); d *= smoothstep(1., .80, abs(p.x)) * smoothstep(1., .82, p.y);
  float c = clamp(d, 0., 1.), z = clamp(c * (.98 - .55 * p.y) + (fil - .8) * .40, 0., 1.);
  vec3 col = mix(vec3(.95, .23, .03), vec3(1., .46, .06), smoothstep(.0, .32, z)); col = mix(col, vec3(1., .70, .18), smoothstep(.26, .58, z)); col = mix(col, vec3(1., .90, .52), smoothstep(.55, .85, z)); col = mix(col, vec3(1., .98, .86), smoothstep(.84, 1., z));
  float a = smoothstep(.0, .46, c); a *= .35 + .65 * smoothstep(.05, .5, z); a *= smoothstep(-.01, .05, p.y); gl_FragColor = vec4(col * a, a * .94); }`;   // un peu additif : le cœur reste lumineux, les bords transparents
let gl = null, glc = null, gU = null, halo = null;
function flames() {   // une seule fois : si la carte graphique refuse, on garde les langues dessinées
  if (gl !== null) return gl; gl = false; try {
    glc = document.createElement('canvas'); glc.width = FW; glc.height = FH; halo = document.createElement('canvas'); halo.width = halo.height = 40; const g = glc.getContext('webgl', { premultipliedAlpha: true, alpha: true, antialias: false, depth: false }); if (!g) return gl; const P = g.createProgram();
    for (const [k, src] of [[g.VERTEX_SHADER, 'attribute vec2 a; varying vec2 u; void main() { u = a * .5 + .5; gl_Position = vec4(a, 0., 1.); }'], [g.FRAGMENT_SHADER, FRAG]]) { const q = g.createShader(k); g.shaderSource(q, src); g.compileShader(q); if (!g.getShaderParameter(q, g.COMPILE_STATUS)) return gl; g.attachShader(P, q); }
    g.linkProgram(P); if (!g.getProgramParameter(P, g.LINK_STATUS)) return gl; g.useProgram(P); g.bindBuffer(g.ARRAY_BUFFER, g.createBuffer()); g.bufferData(g.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), g.STATIC_DRAW); g.bindAttribLocation(P, 0, 'a'); const a = g.getAttribLocation(P, 'a'); g.enableVertexAttribArray(a); g.vertexAttribPointer(a, 2, g.FLOAT, false, 0, 0);
    gU = [g.getUniformLocation(P, 't'), g.getUniformLocation(P, 'k'), g.getUniformLocation(P, 's')]; glc.addEventListener('webglcontextlost', () => { gl = false; }); gl = g;
  } catch (e) { gl = false; } return gl;
}
function sprite() { spr = document.createElement('canvas'); spr.width = 128 * 4; spr.height = 128; const c = spr.getContext('2d'); [['255,70,20', .55], ['255,135,30', .6], ['255,205,80', .65], ['255,246,205', .75]].forEach(([k, a], i) => { const g = c.createRadialGradient(64 + i * 128, 64, 0, 64 + i * 128, 64, 62); g.addColorStop(0, `rgba(${k},${a})`); g.addColorStop(.45, `rgba(${k},${a * .45})`); g.addColorStop(1, `rgba(${k},0)`); c.fillStyle = g; c.fillRect(i * 128, 0, 128, 128); }); }
// une bûche qui brûle : écorce noircie, veines de braise qui respirent, dessus éclairé
function log(c, x, y, l, a, w, t, q) {
  c.save(); c.translate(x, y); c.rotate(a); let g = c.createLinearGradient(0, -w, 0, w); g.addColorStop(0, '#a85a22'); g.addColorStop(.28, '#5a2a14'); g.addColorStop(.7, '#2a120c'); g.addColorStop(1, '#8a3410'); c.fillStyle = g; c.beginPath(); c.moveTo(-l / 2 + 5, -w); for (let i = 1; i <= 12; i++) c.lineTo(-l / 2 + 5 + i * (l - 10) / 12, -w + Math.sin(i * 2.7 + q) * w * .13); c.quadraticCurveTo(l / 2 + 4, 0, l / 2 - 5, w); for (let i = 11; i >= 0; i--) c.lineTo(-l / 2 + 5 + i * (l - 10) / 12, w + Math.sin(i * 1.9 + q) * w * .1); c.quadraticCurveTo(-l / 2 - 4, 0, -l / 2 + 5, -w); c.fill(); c.save(); c.clip();
  for (let i = 0; i < 15; i++) { const X = -l / 2 + (i + .5) * l / 15 + Math.sin(i * 7 + q) * 5, Y = Math.sin(i * 4.3 + q) * w * .55, b = .5 + .5 * Math.sin(t * 1.6 + i * 1.9 + q); c.strokeStyle = `rgba(255,${90 + b * 90 | 0},30,${.35 + b * .55})`; c.lineWidth = 1.1 + b * 1.1; c.beginPath(); c.moveTo(X - 9, Y - 2); c.lineTo(X - 2, Y + 2); c.lineTo(X + 4, Y - 1); c.lineTo(X + 10, Y + 3); c.stroke(); if (i % 3 === 0) { c.beginPath(); c.moveTo(X, Y - w * .5); c.lineTo(X + 3, Y + w * .5); c.stroke(); } }
  c.restore(); g = c.createRadialGradient(l / 2 - 5, 0, 1, l / 2 - 5, 0, w); g.addColorStop(0, '#ffb35a'); g.addColorStop(.5, '#b8571c'); g.addColorStop(1, '#4a1d0e'); c.fillStyle = g; c.beginPath(); c.ellipse(l / 2 - 5, 0, w * .5, w * .93, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(60,20,8,.6)'; c.lineWidth = 1.2; c.beginPath(); c.ellipse(l / 2 - 5, 0, w * .28, w * .55, 0, 0, TAU); c.stroke(); c.restore(); }
// le fond du foyer, en profondeur : mur de briques, joues et sol
let wallC = null;
function back() {
  wallC = document.createElement('canvas'); wallC.width = 960; wallC.height = 960; const c = wallC.getContext('2d'), r = mulberry32(9); c.scale(3, 3); c.translate(-340, -485); c.fillStyle = '#5a2c12'; c.fillRect(340, 485, 320, 320);
  const brick = (x, y, w, h, l) => { c.fillStyle = `hsl(${25 + r() * 9},${58 + r() * 14}%,${l + r() * 9}%)`; rr(c, x + 1.2, y + 1.2, w - 2.4, h - 2.4, 3); c.fill(); c.fillStyle = 'rgba(255,225,150,.16)'; rr(c, x + 2.5, y + 2, w - 5, 2.4, 1.2); c.fill(); c.fillStyle = 'rgba(50,15,0,.20)'; rr(c, x + 2.5, y + h - 5, w - 5, 3, 1.5); c.fill(); };
  for (let y = 486, q = 0; y < 768; y += 25.6, q++) for (let x = 372 - (q % 2) * 24, w; x < 630; x += w) { w = 40 + r() * 16; brick(x, y, w, 25.6, 31); }
  for (const m of [1, -1]) { c.save(); if (m < 0) { c.translate(1000, 0); c.scale(-1, 1); } c.beginPath(); c.moveTo(338, 480); c.lineTo(378, 480); c.lineTo(378, 766); c.lineTo(338, 802); c.fillStyle = '#4a2210'; c.fill(); c.clip(); for (let y = 482; y < 800; y += 27) { c.save(); c.transform(1, -.16 * (y - 560) / 240, 0, 1, 0, .16 * (y - 560) / 240 * 378); brick(334, y, 26 + (y / 27 & 1) * 12, 27, 27); brick(360 + (y / 27 & 1) * 12, y, 30, 27, 30); c.restore(); } c.restore(); }
  c.fillStyle = '#6b3516'; c.beginPath(); c.moveTo(378, 766); c.lineTo(622, 766); c.lineTo(664, 806); c.lineTo(336, 806); c.fill(); c.strokeStyle = 'rgba(40,14,4,.5)'; c.lineWidth = 1.5; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(378 + i * 40.6, 766); c.lineTo(336 + i * 54.6, 806); c.stroke(); }
}
const MOUTH = c => { c.beginPath(); c.moveTo(340, 800); c.lineTo(340, 580); c.quadraticCurveTo(342, 500, 500, 496); c.quadraticCurveTo(658, 500, 660, 580); c.lineTo(660, 800); };
const LW = 300, LH = 220;   // les petites flammes se calculent en plus petit : le téléphone respire
const lick = (g, t, k, q) => { g.viewport(0, 0, q ? LW : FW, q ? LH : FH); g.uniform1f(gU[0], t % 600); g.uniform1f(gU[1], k); g.uniform1f(gU[2], q); g.clearColor(0, 0, 0, 0); g.clear(g.COLOR_BUFFER_BIT); g.drawArrays(g.TRIANGLES, 0, 3); };
function fire(c, t, k) {
  if (!spr) sprite(); if (!wallC) back(); const g1 = flames(); c.save(); MOUTH(c); c.clip(); c.drawImage(wallC, 340, 485, 320, 320);
  // la lumière du feu sur les briques : vive au milieu, sombre vers le conduit et les coins
  const w1 = Math.sin(t * 8.1) * .5 + Math.sin(t * 13.7 + 2) * .3 + Math.sin(t * 3.3) * .4, X = 500 + Math.sin(t * 2.9) * 7; let g = c.createRadialGradient(X, 690, 40, X, 670, 235 + w1 * 7); g.addColorStop(0, 'rgba(30,6,0,0)'); g.addColorStop(.42, 'rgba(34,8,2,.24)'); g.addColorStop(.78, 'rgba(28,7,4,.68)'); g.addColorStop(1, 'rgba(16,5,6,.93)'); c.fillStyle = g; c.fillRect(330, 480, 340, 330);
  c.globalCompositeOperation = 'lighter'; g = c.createRadialGradient(X, 690, 5, X, 680, 180); g.addColorStop(0, `rgba(255,170,50,${.34 * k})`); g.addColorStop(.5, `rgba(255,120,20,${.13 * k})`); g.addColorStop(1, 'rgba(255,90,0,0)'); c.fillStyle = g; c.fillRect(330, 480, 340, 330); c.globalCompositeOperation = 'source-over';
  // cendres et braises tombées sous la grille
  for (let i = 0; i < 70; i++) { const a = .5 + .5 * Math.sin(t * 1.3 + i * 2.7), f = i / 70, x = 500 + Math.sin(i * 12.9) * (92 - f * 14), y = 780 + f * 14 - (1 - Math.abs(x - 500) / 100) * 7, z = 4 + i % 4 * 1.3, q = i % 4; c.fillStyle = q ? `rgb(${70 + a * 60 | 0},${22 + a * 16 | 0},14)` : '#5d4a42'; c.beginPath(); c.moveTo(x - z, y + z * .4); c.lineTo(x - z * .5, y - z * .6); c.lineTo(x + z * .5, y - z * .5); c.lineTo(x + z, y + z * .3); c.lineTo(x + z * .2, y + z * .7); c.fill(); if (q) { c.fillStyle = `rgba(255,${110 + a * 90 | 0},40,${.25 + a * .6})`; c.beginPath(); c.ellipse(x, y + z * .25, z * .62, z * .26, .2, 0, TAU); c.fill(); } }
  // la grille, derrière ; les bûches ; le feu entre elles
  const iron = '#1c1110'; c.fillStyle = iron; rr(c, 398, 748, 204, 6, 3); c.fill();
  log(c, 476, 733, 168, -.04, 13, t, 1); log(c, 530, 731, 164, .05, 13, t, 4);
  const pw = Math.min(1.1, .94 + .10 * Math.sin(t * .9) * Math.sin(t * .31 + 1) + glow * .3);
  if (g1) {
    lick(g1, t, pw, 0); const b = halo.getContext('2d'); b.clearRect(0, 0, 40, 40); b.drawImage(glc, 5, 5, 30, 30);   // la même image en tout petit, étirée : un halo doux
    c.globalCompositeOperation = 'lighter'; c.globalAlpha = .28; c.drawImage(halo, 366, 512, 268, 268); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.drawImage(glc, 386, 520, 228, 220);
  } else { c.globalCompositeOperation = 'lighter'; for (let L = 0; L < 4; L++) for (let i = 0; i < 22; i++) { const p = (t * (.7 + (i % 5) * .1) + i * .381 + L * .17) % 1, x0 = Math.sin(i * 2.4) * 80 * (1 - L * .1), up = p * (130 - L * 24) * (1 - Math.abs(x0) / 170), z = (58 - L * 11) * (1 - p * .8) * k; c.globalAlpha = Math.sin(Math.min(1, p * 5) * Math.PI / 2) * (1 - p) ** .8; c.drawImage(spr, L * 128, 0, 128, 128, 500 + x0 * (1 - p * .4) + Math.sin(t * 3 + i + p * 5) * 8 * p - z * .5, 738 - up - z * .85, z, z * 1.55); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; }
  log(c, 503, 712, 142, -.02, 13, t, 7);
  if (g1) { lick(g1, t * 1.12, .92, 1); c.drawImage(glc, 0, FH - LH, LW, LH, 430, 584, 146, 126); lick(g1, t * 1.2, .8, 2); c.drawImage(glc, 0, FH - LH, LW, LH, 404, 696, 192, 52); }   // de petites flammes au-dessus et devant les bûches
  // devant : la barre et les montants en fer, liserés de lumière
  c.fillStyle = iron; rr(c, 388, 747, 224, 8, 3); c.fill(); for (const m of [0, 1, 2, 3]) { const x = 414 + m * 57; rr(c, x - 4, 719, 9, 34, 2.5); c.fill(); } c.strokeStyle = iron; c.lineWidth = 9; c.lineCap = 'round'; c.lineJoin = 'round'; for (const m of [-1, 1]) { c.beginPath(); c.moveTo(500 + m * 108, 751); c.quadraticCurveTo(500 + m * 120, 753, 500 + m * 119, 768); c.lineTo(500 + m * 119, 782); c.quadraticCurveTo(500 + m * 119, 793, 500 + m * 130, 793); c.stroke(); }
  c.fillStyle = `rgba(255,170,80,${.55 * k})`; rr(c, 392, 747, 216, 1.6, .8); c.fill(); for (const m of [0, 1, 2, 3]) { rr(c, 410.5 + m * 57, 719.5, 8, 1.6, .8); c.fill(); }
  c.globalCompositeOperation = 'lighter'; g = c.createRadialGradient(500, 725, 4, 500, 725, 120); g.addColorStop(0, `rgba(255,150,50,${.12 * k})`); g.addColorStop(1, 'rgba(255,100,20,0)'); c.fillStyle = g; c.fillRect(370, 600, 260, 200);
  for (let i = 0; i < 24; i++) { const v = .2 + i % 5 * .06, p = (t * v + i * .37) % 1, x = 500 + Math.sin(i * 5) * 66 + Math.sin(t * 2.2 + i * 1.7) * 24 * p, y = 712 - p * 215; c.globalAlpha = (1 - p) * (.6 + .4 * Math.sin(t * 17 + i * 3)); c.fillStyle = i % 3 ? '#ffc25e' : '#fff0b8'; c.beginPath(); c.arc(x, y, .8 + i % 3 * .4, 0, TAU); c.fill(); }
  c.restore();
}
const SEAT = [[238, 936], [762, 936], [100, 908], [900, 908], [372, 976], [628, 976]];
function draw(now) {
  raf = 0; if (current !== 'scrFire' || !cv.isConnected) return; raf = requestAnimationFrame(draw); const t = now / 1000, W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return;
  cam = leaving ? Math.max(0, leaving * (1 - ease(Math.min(1, (now - camT0) / OUT)))) : ease(Math.min(1, Math.max(0, now - camT0) / IN));
  const v = view(W, H), k = `${W}x${H}x${d}`; if (key !== k) { key = k; cv.width = Math.round(W * d); cv.height = Math.round(H * d);   // la pièce entière, peinte une fois, assez fine pour le gros plan
    const w = view(W, H, 0), L = -w.x / w.s, T = -w.y / w.s, ww = W / w.s, hh = H / w.s, m = Math.min(d * view(W, H, 1).s, 3600 / Math.max(ww, hh)); bg = document.createElement('canvas'); bg.width = Math.ceil(ww * m); bg.height = Math.ceil(hh * m); bg.box = [L, T, ww, hh]; const b = bg.getContext('2d'); b.setTransform(m, 0, 0, m, -L * m, -T * m); room(b, L, L + ww, T, Math.max(T + hh, 1060)); }
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.globalAlpha = 1; c.globalCompositeOperation = 'source-over'; c.fillStyle = '#170a14'; c.fillRect(0, 0, cv.width, cv.height); c.setTransform(d * v.s, 0, 0, d * v.s, d * v.x, d * v.y); c.drawImage(bg, ...bg.box);
  const lit = .86 + .08 * Math.sin(t * 7.3) + .06 * Math.sin(t * 12.7 + 1) + glow * .5; glow *= .95;
  // neige derrière les vitres, puis croisées et rideaux par-dessus
  flakes = flakes || Array.from({ length: 70 }, () => [Math.random(), Math.random(), .6 + Math.random()]);
  for (const wx of WX) { c.save(); c.beginPath(); c.rect(wx - 104, 176, 208, 338); c.clip(); c.fillStyle = 'rgba(255,255,255,.85)'; for (const [a, b, z] of flakes) { c.beginPath(); c.arc(wx - 104 + ((a * 208 + Math.sin(t * .5 + b * 9) * 14 + 208) % 208), 176 + (b * 338 + t * 24 * z) % 338, 1.7 * z, 0, TAU); c.fill(); } c.restore();
    c.fillStyle = '#7a4c33'; c.fillRect(wx - 5, 176, 10, 338); c.fillRect(wx - 104, 336, 208, 9); c.fillStyle = '#eef3ff'; rr(c, wx - 104, 504, 208, 12, 6); c.fill(); for (const s of [-1, 1]) { c.fillStyle = s < 0 ? '#8c2436' : '#7a1c2e'; c.beginPath(); c.moveTo(wx + s * 158, 128); c.lineTo(wx + s * 34, 128); c.quadraticCurveTo(wx + s * 56, 330, wx + s * 114, 400); c.lineTo(wx + s * 108, 590); c.lineTo(wx + s * 158, 590); c.fill(); } c.fillStyle = '#d3a65c'; rr(c, wx - 176, 118, 352, 14, 7); c.fill(); }
  // lumières du sapin
  for (let i = 0; i < 46; i++) { const h = (i * .618) % 1, w = (1 - h) * 172 + 12, x = TREE + Math.sin(i * 2.7) * w, y = 742 - h * 500, on = .5 + .5 * Math.sin(t * 1.4 + i * 2.1), col = ['255,211,77', '255,107,107', '111,208,255', '141,255,168'][i % 4], g = c.createRadialGradient(x, y, 0, x, y, 13); g.addColorStop(0, `rgba(${col},${.35 + on * .65})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.fillRect(x - 13, y - 13, 26, 26); }
  hearth(c, () => { mantel(c, t); fire(c, t, lit); });
  // le foyer éclaire la pierre et le plancher devant lui, au rythme des flammes
  c.globalCompositeOperation = 'lighter'; { const u = c.createRadialGradient(500, 0, 20, 500, 0, 430 + 26 * Math.sin(t * 5.1)); u.addColorStop(0, `rgba(255,150,60,${.5 * lit})`); u.addColorStop(1, 'rgba(255,90,30,0)'); c.save(); c.translate(0, 838); c.scale(1, .2); c.fillStyle = u; c.fillRect(0, -460, 1000, 920); c.restore(); }
  // la chaleur du feu sur la pièce, puis la pénombre au loin
  c.globalCompositeOperation = 'lighter'; let g = c.createRadialGradient(500, 660, 70, 500, 740, 760); g.addColorStop(0, `rgba(255,140,60,${.30 * lit})`); g.addColorStop(.45, `rgba(200,80,30,${.15 * lit})`); g.addColorStop(1, 'rgba(120,30,20,0)'); c.fillStyle = g; c.fillRect(-900, -600, 2800, 2400); g = c.createRadialGradient(1246, 480, 10, 1246, 480, 260); g.addColorStop(0, 'rgba(255,190,100,.34)'); g.addColorStop(1, 'rgba(255,150,60,0)'); c.fillStyle = g; c.fillRect(990, 200, 540, 560); c.globalCompositeOperation = 'source-over';
  // les amis du salon, assis de chaque côté, tournés vers le feu
  const P = PEOPLE.list.slice(0, 6); P.map((p, i) => [p, ...SEAT[i], i]).sort((a, b) => a[2] - b[2]).forEach(([p, x, y, i]) => { const f = x < 500 ? 1 : -1, z = 5.1 + (y - 906) * .008; c.fillStyle = 'rgba(12,2,8,.45)'; c.beginPath(); c.ellipse(x, y + 2, 64, 11, 0, 0, TAU); c.fill(); c.fillStyle = ['#c4303f', '#2f6fd0', '#2e9c62', '#e0a12e', '#8a4fd6', '#d9608f'][i]; rr(c, x - 62, y - 14, 124, 24, 12); c.fill(); c.fillStyle = 'rgba(255,255,255,.16)'; rr(c, x - 54, y - 11, 108, 6, 3); c.fill();
    c.save(); c.translate(x, y - 9); const br = Math.sin(t * 1.5 + i) * .014; drawWho(c, p, z, f, t, { sy: .97 + br, sx: 1.02 - br, wag: Math.sin(t * 2 + i) * 1.4, pet: true }); c.restore();
    // reflet du feu sur eux, et une tasse qui fume
    c.globalCompositeOperation = 'lighter'; const u = c.createRadialGradient(x + f * 52, y - 60, 4, x + f * 30, y - 60, 82); u.addColorStop(0, `rgba(255,150,70,${.26 * lit})`); u.addColorStop(1, 'rgba(255,120,40,0)'); c.fillStyle = u; c.beginPath(); c.ellipse(x, y - 62, 62, 66, 0, 0, TAU); c.fill(); c.globalCompositeOperation = 'source-over';
    const mx = x + f * 84, my = y + 4; c.fillStyle = '#f3e6d2'; rr(c, mx - 12, my - 24, 24, 24, 5); c.fill(); c.strokeStyle = '#f3e6d2'; c.lineWidth = 4; c.beginPath(); c.arc(mx + f * 13, my - 12, 7, 0, TAU); c.stroke(); c.fillStyle = '#5b2e1a'; c.beginPath(); c.ellipse(mx, my - 23, 10, 3, 0, 0, TAU); c.fill(); c.strokeStyle = 'rgba(255,245,230,.28)'; c.lineWidth = 3; c.beginPath(); for (let q = 0; q <= 12; q++) c.lineTo(mx + Math.sin(q * .7 + t * 1.8 + i) * 5 * q / 12, my - 28 - q * 4); c.stroke(); });
  { g = c.createRadialGradient(500, 660, 480, 500, 640, 1250); g.addColorStop(0, 'rgba(14,4,16,0)'); g.addColorStop(1, 'rgba(14,4,16,.72)'); c.fillStyle = g; c.fillRect(-1600, -1400, 4200, 4200); }
  // ce qui sort du feu : il jaillit de l'âtre, flotte un instant, puis file vers le compteur
  c.setTransform(d, 0, 0, d, 0, 0); const fx = v.x + 500 * v.s, fy = v.y + HY(650) * v.s, bar = $('feuBar').getBoundingClientRect(), o = cv.getBoundingClientRect(), tx = bar.left + bar.width / 2 - o.left, ty = bar.top + bar.height / 2 - o.top;
  for (const b of bits) { b.t += 1 / 60; b.x += b.vx; b.y += b.vy; b.vy += .09; } bits = bits.filter(b => b.t < b.l); c.globalCompositeOperation = 'lighter'; for (const b of bits) { c.globalAlpha = 1 - b.t / b.l; c.fillStyle = b.c; c.beginPath(); c.arc(b.x, b.y, b.r, 0, TAU); c.fill(); } c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  fly = fly.filter(f => { const a = (now - f.t0) / 1000, hold = f.c ? 3.4 : 1.7, up = Math.min(1, a / .7), e = 1 - (1 - up) ** 3, q = Math.max(0, Math.min(1, (a - hold) / .7)), m = q * q * (3 - 2 * q); if (q >= 1) { if (!f.done) { f.done = 1; bump(); sfx.coin(); } return false; }
    const hx = fx, hy = Math.max(H * .42, fy - H * (f.c ? .3 : .26)), x = (fx + (hx - fx) * e) * (1 - m) + tx * m, y = (fy + (hy - fy) * e + Math.sin(a * 2.4) * 4) * (1 - m) + ty * m, z = Math.min(W, H) * (f.c ? .13 : .085) * (1.25 - .25 * e) * (1 - m * .7); c.save(); c.translate(x, y);
    if (Math.random() < .5 && a < hold) bits.push({ x: x + (Math.random() - .5) * z * 1.6, y: y + z * .4, vx: (Math.random() - .5) * .8, vy: -.6 - Math.random(), t: 0, l: .7, r: 1 + Math.random() * 1.8, c: f.c ? ['#8fe9ff', '#ffe08a', '#ff9db8'][Math.random() * 3 | 0] : '#ffc25e' });
    if (f.c) { c.save(); c.rotate(a * .5); c.globalCompositeOperation = 'lighter'; c.globalAlpha = Math.min(1, a) * (1 - m); for (let i = 0; i < 12; i++) { c.rotate(TAU / 12); const L = z * (i % 2 ? 2.2 : 3), u = c.createLinearGradient(0, 0, 0, -L); u.addColorStop(0, 'rgba(150,230,255,.5)'); u.addColorStop(1, 'rgba(255,220,130,0)'); c.fillStyle = u; c.beginPath(); c.moveTo(-z * .06, 0); c.lineTo(-z * .24, -L); c.lineTo(z * .24, -L); c.lineTo(z * .06, 0); c.fill(); } c.restore(); coralIcon(c, 0, 0, z / 12 * (1 + Math.sin(a * 3) * .04), t); }
    else { const u = c.createRadialGradient(0, 0, 0, 0, 0, z * 1.7); u.addColorStop(0, 'rgba(255,190,80,.75)'); u.addColorStop(1, 'rgba(255,110,30,0)'); c.fillStyle = u; c.fillRect(-z * 2, -z * 2, z * 4, z * 4); c.font = `900 ${z * 1.25}px "Nunito",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = z * .28; c.strokeStyle = '#7a2208'; c.strokeText('+' + f.p, 0, 0); const w = c.createLinearGradient(0, -z * .6, 0, z * .6); w.addColorStop(0, '#fff8d8'); w.addColorStop(1, '#ffb52e'); c.fillStyle = w; c.fillText('+' + f.p, 0, 0); }
    c.restore(); return true; });
}
function burst(n, big) { const r = cv.getBoundingClientRect(), v = view(r.width, r.height), x = v.x + 500 * v.s, y = v.y + HY(720) * v.s; for (let i = 0; i < n; i++) bits.push({ x: x + (Math.random() - .5) * 200 * v.s, y, vx: (Math.random() - .5) * (big ? 7 : 4), vy: -2 - Math.random() * (big ? 8 : 5), t: 0, l: .8 + Math.random() * .9, r: 1.2 + Math.random() * 2.4, c: big ? ['#8fe9ff', '#ffe08a', '#ff9db8', '#ffc25e'][i % 4] : ['#ffc25e', '#ff8a3c', '#fff0b8'][i % 3] }); }
// le lot sort du feu (aussi appelé par ?feu=demo pour voir les animations, sans rien gagner)
export function pop(p, c) { if (!cv) return; glow = 1; fly.push({ p, c, t0: performance.now() }); burst(c ? 70 : 16 + p * 10, !!c); if (c) sfx.jewel(); else sfx.spark(p); }
const bump = () => { const b = $('feuBar'); b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit'); info(); };
let show1 = 0;
function info() {
  if (show1) return;
  const b = $('feuBar'), n = $('feuTxt'); if (!ACC.user) { b.innerHTML = '🔥 <button class="link inl" id="feuAcc">Connecte-toi</button> pour gagner des points'; $('feuAcc').onclick = () => openAccount('login'); n.textContent = ''; return; }
  if (err) { b.textContent = '🔥 Au coin du feu'; n.textContent = err; return; }
  const s = st || { today: 0 }; b.innerHTML = `🔥 <span>Aujourd’hui</span><b>${esc(s.today)} point${s.today > 1 ? 's' : ''}</b>`; n.textContent = s.full ? 'Le feu t’a tout donné pour aujourd’hui. Reste au chaud quand même !' : 'Reste au chaud : de temps en temps, des points jaillissent du feu. Et très, très rarement…';
}
// « je suis là » : seulement écran visible ; le serveur ignore les appels trop rapprochés
async function sit() {
  clearTimeout(tmr); if (current !== 'scrFire' || document.hidden) return; let w = 60;
  if (ACC.user) try { const r = await rpc('fire_sit'); if (current !== 'scrFire') return; if (!r || r.error) err = r && r.error === 'banned' ? 'Compte suspendu.' : 'Pas de points pour le moment.'; else { err = ''; const got = r.p || r.c; w = r.wait || 60; st = r; if (got) { pop(r.p, r.c); setTimeout(loadSeason, 4500); } else info(); } } catch (e) { err = /schema cache|does not exist|Base non préparée/i.test(e.message || '') ? 'Les points du feu arrivent bientôt.' : ''; info(); }
  tmr = setTimeout(sit, w * 1000 + 300);
}
// on recule jusqu'au fond de la pièce, la lumière baisse, puis retour au salon
function leave() { if (leaving) return; if (matchMedia('(prefers-reduced-motion: reduce)').matches) { show('scrOnline'); return; } leaving = Math.max(.001, cam); camT0 = performance.now(); $('scrFire').classList.add('out'); $('scrFire').classList.remove('in'); if (snd) snd.set(.25); setTimeout(() => { if (current === 'scrFire') show('scrOnline'); }, OUT); }
const awake = async () => { try { lock = await navigator.wakeLock.request('screen'); } catch (e) { lock = null; } };
// le crépitement (l'enregistrement choisi par Clément), en boucle. Réessayé tant qu'il n'a pas démarré : réseau lent, son pas encore permis
// son volume à lui (0 à 10), sans toucher aux autres sons du jeu
const fireVol = () => ((settings.fire ?? 7) / 10) ** 2 * 1.4;
let asking = false;
const session = v => { try { if (navigator.audioSession) navigator.audioSession.type = v; } catch (e) { /* ancien navigateur */ } };   // iPhone en silencieux : sinon le feu est muet alors que la musique s'entend
async function soundOn() { if (snd || asking) return; asking = true; session('playback'); let s = null; try { s = await sfx.loop('feu', fireVol); } catch (e) { /* on réessaiera */ } asking = false; if (!s) return; if (current !== 'scrFire' || snd) { s.stop(); return; } snd = s; }
function enter() {
  cv = $('feuCv'); key = ''; cam = 0; leaving = 0; camT0 = performance.now() + 250; fly = []; bits = []; err = ''; info(); if (!raf) raf = requestAnimationFrame(draw); sit(); awake(); const el = $('scrFire');
  sound(false); soundOn(); const n = setInterval(() => { if (current === 'scrFire') { if (!snd) soundOn(); else if (!leaving) snd.set(document.hidden ? 0 : 1); return; } clearInterval(n); if (snd) snd.stop(); snd = null; session('auto'); clearTimeout(tmr); if (lock) lock.release().catch(() => {}); lock = null; }, 400); el.classList.remove('in', 'out'); requestAnimationFrame(() => el.classList.add('in'));
}
// « Voir un exemple » : un lot de points puis un corail, pour l'œil ; rien n'est gagné
function sample1() { if (show1) return; const b = $('feuEx'); show1 = 1; b.disabled = true; $('feuTxt').textContent = 'Exemple : rien n’est gagné pour de vrai.'; pop(3, 0); setTimeout(() => { if (current === 'scrFire') pop(0, 1); }, 3200); setTimeout(() => { show1 = 0; b.disabled = false; if (current === 'scrFire') info(); }, 8000); }
// 🔊 : le feu, la musique et les sons, réglés sans quitter la pièce
function sound(on = $('feuSnd').hidden) { const p = $('feuSnd'); p.hidden = !on; $('feuVol').setAttribute('aria-expanded', on); if (on) for (const [id, k, d] of VOLS) { $(id).value = settings[k] ?? d; $(id).nextElementSibling.textContent = settings[k] ?? d; } }
const VOLS = [['fvF', 'fire', 7], ['fvM', 'music', 4], ['fvS', 'sfx', 5]];
export function initFeu() {
  $('feuVol').onclick = () => sound(); $('feuCv').addEventListener('pointerdown', () => sound(false)); $('feuMus').onclick = () => { sound(false); openMusic(); };
  for (const [id, k] of VOLS) $(id).oninput = e => { settings[k] = +e.target.value; e.target.nextElementSibling.textContent = settings[k]; saveSettings(); if (k === 'fire') { if (snd) snd.set(1); else soundOn(); } if (k === 'music') { setVol(); if (MUS.off && settings.music) toggle(true); } };
  $('fvS').onchange = () => sfx.coin();
  $('feuEx').onclick = sample1;
  showHooks.scrFire = enter; $('feuBack').onclick = leave; $('btnFire').onclick = () => show('scrFire');
  document.addEventListener('visibilitychange', () => { if (!document.hidden && current === 'scrFire') { sit(); awake(); } });
  if (/[?&]feu\b/.test(location.search)) { setTimeout(() => show('scrFire'), 600); if (/feu=demo/.test(location.search)) { let i = 0; setInterval(() => { if (current === 'scrFire') { const q = [1, 2, 3, 0][i++ % 4]; pop(q, q ? 0 : 1); } }, 5200); } }
}
