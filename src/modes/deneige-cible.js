import { FONT, U } from '../core/config.js';
import { G, settings } from '../core/state.js';
import { T } from '../game/loop.js';
import { burst, snowPuff } from '../engine/fx.js';
import { corner, zoom } from './deneige-vie.js';
import { drawObj } from '../maps/cour-objets.js';
/* DÉNEIGEUSE, balade : une petite cible sur la façade, pour s'amuser à la boule de neige. Aucun point à la clé. En plein centre, la chance monte d'un cran :
   les objets précieux (3 et 5 points) deviennent plus fréquents sous la neige. La chance est commune à tous, et repart de 1 à chaque balade.
   G.luck : 1 à 2 ; G.tg : le dernier tir { t (reste d'affichage), s (points), dx, dy, rest (elle se repose après un plein centre) } */
const X = 10.35, Y = 2.44, R = 15, BULL = 4.2, REST = 25, MAX = 2;
export const luckTxt = v => `×${(v || 1).toFixed(1).replace('.', ',')}`;
export function initTarget() { G.luck = 1; G.tg = { t: 0, s: 0, dx: 0, dy: 0, rest: 0 }; }
export function stepTarget(dt) { const g = G.tg; g.t = Math.max(0, g.t - dt); g.rest = Math.max(0, g.rest - dt); }
// la boule passe-t-elle sur la cible ? On juge au plus près du centre, une fois qu'elle l'atteint
export function hitTarget(b) {
  if (settings.snowT || G.tg.rest > 0 || G.luck >= MAX) return false; const x = b.x - X * U, y = b.y - G.map.L(Y), v = Math.hypot(b.vx, b.vy) || 1, ahead = -(x * b.vx + y * b.vy) / v, d = Math.abs(x * b.vy - y * b.vx) / v; if (Math.hypot(x, y) > R + 3 || d > R || ahead > 2) return false;
  const s = d < BULL ? 10 : d < 8 ? 6 : 3, p = G.players.find(q => q.id === b.o), up = s === 10 && G.luck < MAX; G.tg = { t: 2.6, s, dx: Math.round(x), dy: Math.round(y), rest: s === 10 ? REST : 0 }; snowPuff(b.x, b.y, 12);
  if (s === 10) { if (up) G.luck = Math.round(G.luck * 10 + 1) / 10; burst(X * U, G.map.L(Y), ['#ffe27a', '#fff', '#7dffa8']); if (p) p.got = { o: 'trefle', v: 0, n: up ? `Chance ${luckTxt(G.luck)}` : 'Chance au plus haut !', name: 'En plein centre !', t: 0 }; }
  return true;
}
export function drawTarget(c) {
  if (settings.snowT || !G.tg) return; const g = G.tg, x = X * U, y = G.map.L(Y), w = g.t > 2.2 ? Math.sin(g.t * 60) * 2 : 0; c.save(); c.translate(x + w, y); c.fillStyle = 'rgba(50,14,40,.45)'; c.beginPath(); c.arc(1.5, 2.5, R + 1, 0, 7); c.fill();
  for (const [r, f] of [[R, '#7a4a34'], [R - 2.2, '#ead2b4'], [9.2, '#b9483f'], [6.6, '#ead2b4'], [3.6, '#b9483f']]) { c.fillStyle = f; c.beginPath(); c.arc(0, 0, r, 0, 7); c.fill(); }
  const all = G.luck >= MAX; if (all) {   // la chance est au plus haut : la cible reste couverte de neige, on n'y joue plus
    c.fillStyle = '#fff'; c.beginPath(); for (const [a, b, r] of [[0, 0, 11], [-8, 4, 6.5], [8, 3, 7], [2, -9, 6], [-6, -7, 5], [5, 10, 5.5]]) { c.moveTo(a + r, b); c.arc(a, b, r, 0, 7); } c.fill(); c.strokeStyle = 'rgba(150,130,190,.55)'; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(-1, 3, 8, .5, 2.2); c.stroke(); }
  else if (g.t > 0 || g.rest > 0) { c.fillStyle = '#fff'; const k = g.rest > 0 ? 1 : Math.min(1, g.t); c.globalAlpha = k; for (const [a, b, r] of [[0, 0, 5.4], [5, 2, 3], [-4, 3, 3.2], [1, -5, 2.6]]) { c.beginPath(); c.arc(g.dx + a, g.dy + b, r, 0, 7); c.fill(); } c.globalAlpha = 1; }
  if (g.t > 0 && g.s < 10) { const u = 1 - g.t / 2.6; c.globalAlpha = Math.min(1, g.t * 1.5); c.font = `900 16px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(40,18,60,.8)'; const t = g.s === 6 ? 'Presque !' : 'Touchée'; c.strokeText(t, 0, -26 - u * 16); c.fillStyle = '#fff'; c.fillText(t, 0, -26 - u * 16); }
  c.restore();
}
// la chance, à gauche sous la carte de mission ; rien tant qu'elle est à 1
export function drawLuck(c) {
  if (settings.snowT || !(G.luck > 1) || G.state === 'over') return; const z = zoom(), pop = 1 + (G.tg.s === 10 && G.tg.t > 0 ? Math.max(0, Math.sin(G.tg.t * 9)) * .12 : 0); c.save(); const [x0, y0] = corner(); c.translate(x0, y0 + 44 * z); c.scale(z * pop, z * pop); c.font = `900 13px ${FONT}`; const t = `Chance ${luckTxt(G.luck)}`, w = c.measureText(t).width + 38;
  c.fillStyle = 'rgba(9,26,38,.78)'; c.beginPath(); c.roundRect(0, 0, w, 26, 13); c.fill(); c.strokeStyle = 'rgba(125,255,168,.7)'; c.lineWidth = 1.5; c.stroke(); drawObj(c, 'trefle', 16, 13, .62); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#d6ffe0'; c.fillText(t, 29, 13.5); c.restore(); void T;
}
