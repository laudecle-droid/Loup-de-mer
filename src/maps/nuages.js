import { G, settings } from '../core/state.js';
import { ModeEpervier } from '../modes/epervier.js';
import { P, S, Wv, addS, newMap } from './kit.js';
import { T } from '../game/loop.js';
import { TH, U, WT } from '../core/config.js';
import { mulberry32 } from '../core/util.js';
/* =========================================================
   L'ÉPERVIER, deuxième carte — « Les Nuages » (12 × 8 unités)
   La toute première carte de l'Épervier, reprise à la demande de Clément : une niche à gauche avec deux sorties (en bas et
   en haut), un trou à droite. En plus : les poussoirs, qui vident la niche de départ au bout de 10 s. Il y a un sol : on ne tombe pas.
   Les courants d'air ne sont qu'un décor pour l'instant (la mécanique viendra plus tard).
   ========================================================= */
export function mapNuages() {
  const W = 12, m = newMap({ id: 'nuages', name: 'Les Nuages', skin: 'bird', W: W * U, H: 8 * U, FLOOR: 7.6 * U, edge: '#000' }), L = m.L, np = { noPaint: true };
  // ce que le mode doit savoir : fin de la niche (out), abri (inn), à partir d'où l'on est vraiment parti (gone), nom du poussoir, place des mots
  m.ep = { out: U, inn: U - WT, gone: 1.3 * U, push: 'Le nuage', tx: .5 * U, ty: L(1.6) };
  m.fallY = 1e9;
  const B = (x1, x2, k) => P(m, x1, x2, k, 'nue', np);
  P(m, 0, W, 0, 'nue', { h: .4 * U, noPaint: true });
  const gate = (x, y, h, side) => addS(m, { x, y, w: WT, h, kind: 'gate', mat: 'nuegate', dyn: true, side, on: p => ModeEpervier.gate(side, p) });
  // la niche de gauche : socle, plafond, mur entre les deux sorties. Ses marches s'effacent quand le poussoir arrive
  P(m, 0, 1, 3, 'nuemur', { h: 3 * U - 2, ...np }); P(m, 0, 1, 7.6, 'nuemur', { h: .4 * U, y: 0, ...np });
  Wv(m, 1, 4, 6, 'nuemur', 'R', np); Wv(m, 1, 7, 7.6, 'nuemur', 'R', np); gate(U - WT, L(4), U, 'L'); gate(U - WT, L(7), U, 'L');
  for (const [a, b, k] of [[.5, 1 - WT / U, 4], [0, .5, 5], [.5, 1 - WT / U, 6]]) P(m, a, b, k, 'nuemarche', { dyn: true, only: () => !pushing('L'), ...np });
  B(1 - WT / U, 2.5, 6);                                       // sortie du haut
  // à droite : le trou, haut d'une unité et demie, et son petit seuil
  Wv(m, 11, 4.5, 7.6, 'nuemur', 'L', np); Wv(m, 11, 0, 3, 'nuemur', 'L', np);
  P(m, 11, 12, 3, 'nuemur', { h: 3 * U - 2, ...np }); P(m, 11, 12, 7.6, 'nuemur', { h: L(4.5), y: 0, ...np }); gate(11 * U, L(4.5), 1.5 * U, 'R');
  B(10.5, 11, 3);
  m.pushers = {
    L: addS(m, { x: -U, y: .4 * U + 2, w: U, h: L(3) - .4 * U - 4, kind: 'plat', mat: 'nuepousse', dyn: true, side: 'L', rest: -U, out: 0, update: pusherUpdate }),
    R: addS(m, { x: W * U, y: L(4.5) + 2, w: U, h: 1.5 * U - 4, kind: 'plat', mat: 'nuepousse', dyn: true, side: 'R', rest: W * U, out: (W - 1) * U, update: pusherUpdate }) };
  // le terrain, d'après le croquis d'origine
  B(9, 9.5, 6); S(m, 9.5, 6, 10.25, 5.5, 'nue', 12); B(7.75, 8.75, 5); B(7, 9.5, 4); B(8.25, 9.75, 3);
  S(m, 7.25, 1, 8.25, 2, 'nue'); B(8.25, 10.25, 2); B(9.5, 11, 1);
  B(1, 2, 2); B(1.5, 3.5, 1); B(4, 6.5, 2); B(5.25, 7.5, 3);
  B(1.75, 3.25, 4); S(m, 3.25, 4, 4.5, 5, 'nue'); B(4.5, 5.5, 5); B(6, 8, 6); B(1.5, 2.25, 3);
  const pr = (a, b) => ({ a, b, style: 'ring' }), hi = { x: 1.8 * U, y: L(6) }, lo = { x: 10.25 * U, y: L(1) };
  m.orbSets = { L: pr(hi, lo), R: pr(lo, hi) }; m.orbPairs = [m.orbSets.L];
  m.orb = { hi: '#fffbe0', mid: '#ffc93c', lo: '#ef7d1a', line: '#8a3b05', halo: '255,226,130', deco: 'soleil' };
  m.hawkSpawn = { x: 6.35 * U, y: L(3) }; m.hawkSpots = [6.35, 5.85, 6.85, 5.5, 7.2].map(x => ({ x: x * U, y: L(3) }));
  m.pocketSpots = [[.22, 3], [.62, 3], [.68, 4], [.25, 5], [.42, 3]].map(([x, k]) => ({ x: x * U, y: L(k) }));
  m.pocketSpotsR = [11.45, 11.85, 11.65, 11.75, 11.55].map(x => ({ x: x * U, y: L(3) })); m.spawns = m.pocketSpots;
  m.paintFar = g => far(g, m); m.paintBack = () => {}; m.paintFore = g => fore(g, m); m.dynBack = c => winds(c, m); m.dynFront = () => {};
  return m;
}
const since = () => (settings.epRound || 30) - G.ep.time;
const starts = side => !!(G && G.ep) && G.state === 'play' && side === (G.ep.dir > 0 ? 'L' : 'R');
const pushing = side => starts(side) && since() >= ModeEpervier.PUSH_T;
// le nuage pousseur : il pointe en tremblant 3 s avant, puis traverse la niche. Il ne dépend que de l'état de la manche (pareil chez l'invité)
function pusherUpdate(s, dt) {
  if (!G || !G.ep) return; const sg = s.side === 'L' ? 1 : -1, go = pushing(s.side), warn = !go && starts(s.side) && since() >= ModeEpervier.PUSH_T - 3;
  const to = go ? s.out : warn ? s.rest + sg * 14 : s.rest, v = (go ? 160 : warn ? 40 : 600) * dt; s.x = s.x < to ? Math.min(to, s.x + v) : Math.max(to, s.x - v);
}

/* ---------- dessin ---------- */
const INK = '#2f62a3', TAU = Math.PI * 2;
// un nuage qui porte : dessus bien droit et cerné (c'est là qu'on marche), dessous en boules
function puff(g, r, x, y, w, h, o = {}) {
  const n = Math.max(2, Math.round(w / (o.step || 30))), s = w / n, low = Array.from({ length: n }, () => h * (.72 + r() * .5));
  const path = () => { const q = Math.min(11, h * .5); g.beginPath(); g.moveTo(x + q, y); g.lineTo(x + w - q, y); g.quadraticCurveTo(x + w + 3, y, x + w + 1, y + h * .5); for (let i = n - 1; i >= 0; i--) { const a = x + (i + 1) * s, b = x + i * s, d = y + h * .45 + low[i] * .62; g.bezierCurveTo(a + (i === n - 1 ? 4 : -1), d + 3, b + (i ? 1 : -4), d + 3, b + (i ? 0 : -1), y + h * .5); } g.quadraticCurveTo(x - 3, y, x + q, y); g.closePath(); };
  path(); const f = g.createLinearGradient(0, y, 0, y + h * 1.2); f.addColorStop(0, '#ffffff'); f.addColorStop(.45, '#eef7ff'); f.addColorStop(1, '#a9cdf0'); g.fillStyle = f; g.fill();
  g.save(); path(); g.clip(); g.fillStyle = 'rgba(120,170,220,.28)'; for (let i = 0; i < n; i++) { g.beginPath(); g.arc(x + (i + .62) * s, y + h * .95, s * .42, 0, TAU); g.fill(); } g.restore();
  path(); g.lineWidth = 2.4; g.lineJoin = 'round'; g.strokeStyle = INK; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x + 9, y + 3.4); g.lineTo(x + w - 9, y + 3.4); g.stroke();
}
// masse de nuage pleine (murs, socles) : un bloc net, ourlé de boules à l'intérieur
function wall(g, r, x, y, w, h) {
  const f = g.createLinearGradient(x, 0, x + w, 0); f.addColorStop(0, '#d9ebfc'); f.addColorStop(.5, '#f6fbff'); f.addColorStop(1, '#c4dff7'); g.fillStyle = f; g.fillRect(x, y, w, h);
  if (w > 40) { g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip(); for (let i = 0; i < w * h / 1500; i++) { const X = x + r() * w, Y = y + r() * h, q = 13 + r() * 17; g.fillStyle = 'rgba(255,255,255,.75)'; g.beginPath(); g.arc(X, Y, q, 0, TAU); g.fill(); g.strokeStyle = 'rgba(110,160,215,.35)'; g.lineWidth = 2; g.beginPath(); g.arc(X, Y, q, .5, 2.4); g.stroke(); } g.restore(); }
  g.strokeStyle = INK; g.lineWidth = 2.4; g.strokeRect(x, y, w, h);
}
function fore(g, m) {
  const r = mulberry32(17), L = m.L;
  for (const s of m.solids) if (s.mat === 'nuemur') wall(g, r, s.x, s.y, s.w, s.h);
  for (const s of m.slopes) { const n = Math.round((s.x2 - s.x1) / 22), k = (s.y2 - s.y1) / (s.x2 - s.x1), t = s.t + 2; g.beginPath(); g.moveTo(s.x1, s.y1); g.lineTo(s.x2, s.y2); g.quadraticCurveTo(s.x2 + 4, s.y2 + t * .5, s.x2, s.y2 + t * .8); for (let i = n - 1; i >= 0; i--) { const a = s.x1 + (s.x2 - s.x1) * (i + 1) / n, b = s.x1 + (s.x2 - s.x1) * i / n, Y = x => s.y1 + (x - s.x1) * k + t * .8; g.quadraticCurveTo((a + b) / 2 + 2, Y((a + b) / 2) + 12, b, Y(b)); } g.closePath(); g.fillStyle = '#e6f2fe'; g.fill(); g.strokeStyle = INK; g.lineWidth = 2.4; g.lineJoin = 'round'; g.stroke(); g.strokeStyle = '#fff'; g.lineWidth = 2.6; g.lineCap = 'round'; g.beginPath(); g.moveTo(s.x1 + 6, s.y1 + 6 * k + 3.5); g.lineTo(s.x2 - 6, s.y2 - 6 * k + 3.5); g.stroke(); }
  for (const s of m.solids) if (s.mat === 'nue' && s.y < L(0)) puff(g, r, s.x, s.y, s.w, TH + 7);
  // le sol : une mer de nuages
  puff(g, r, -30, L(0), m.W + 60, 46, { step: 54 }); g.fillStyle = '#d3e7fa'; g.fillRect(0, L(0) + 34, m.W, m.H);
  // le nid de l'épervier, au centre : quelques brindilles dans le nuage
  g.lineCap = 'round'; for (let i = 0; i < 26; i++) { const a = r() * Math.PI, x = 6.35 * U + Math.cos(a) * 34, y = L(3) + 5 + Math.sin(a) * 9; g.strokeStyle = ['#a9743f', '#7d5128', '#c99556'][i % 3]; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x - 9, y + (r() - .5) * 6); g.lineTo(x + 9, y + (r() - .5) * 6); g.stroke(); }
}
function far(g, m) {
  const { W, H } = m, r = mulberry32(5); let f = g.createLinearGradient(0, 0, 0, H); f.addColorStop(0, '#2f86dc'); f.addColorStop(.55, '#6bb6f2'); f.addColorStop(1, '#bfe4fb'); g.fillStyle = f; g.fillRect(0, 0, W, H);
  const sx = 9.9 * U, sy = 1.1 * U; f = g.createRadialGradient(sx, sy, 0, sx, sy, 3.4 * U); f.addColorStop(0, 'rgba(255,250,214,.95)'); f.addColorStop(.13, 'rgba(255,246,196,.5)'); f.addColorStop(1, 'rgba(255,246,196,0)'); g.fillStyle = f; g.fillRect(0, 0, W, H); g.fillStyle = '#fffbe6'; g.beginPath(); g.arc(sx, sy, 40, 0, TAU); g.fill();
  // nuages du lointain : pâles, sans contour, pour ne jamais les confondre avec ceux qui portent
  const cl = (x, y, l, a) => { for (const [dy, c] of [[7, `rgba(150,196,238,${a * .8})`], [0, `rgba(226,242,255,${a})`]]) { g.fillStyle = c; g.beginPath(); const q = mulberry32(Math.round(x + y)); for (let i = 0; i < 11; i++) { const k = i / 10, e = Math.sin(Math.PI * (.1 + k * .8)), R = l * .1 * e * (.75 + q() * .6), X = x + (k - .5) * l * .85; g.moveTo(X + R, y + dy - R * .7); g.arc(X, y + dy - R * .7, R, 0, TAU); } g.rect(x - l * .43, y + dy - l * .055, l * .86, l * .055); g.fill(); } };
  for (const [x, y, l, a] of [[2.9, 1.25, 330, .5], [6.6, .75, 260, .45], [5, 3.3, 420, .38], [9.4, 3.05, 330, .4], [3.6, 5.3, 380, .42], [7.4, 5.25, 460, .42], [10.4, 6.1, 300, .45], [1.3, 6.4, 260, .4]]) cl(x * U, y * U, l, a);
  for (let i = 0; i < 9; i++) { g.fillStyle = `rgba(240,249,255,${.35 + i * .035})`; g.beginPath(); g.ellipse((i * 1.55 + r()) * U, H - .55 * U + r() * 30, 150 + r() * 90, 46 + r() * 20, 0, 0, TAU); g.fill(); }
}
// courants d'air : des traits qui filent et s'enroulent au bout (décor seulement)
function winds(c, m) {
  c.save(); c.lineCap = 'round'; c.strokeStyle = '#fff';
  for (let i = 0; i < 9; i++) {
    const per = 5.5 + (i % 3) * 1.3, k = ((T / per + i * .37) % 1), y = (.8 + (i * 1.73) % 6.1) * U, d = i % 4 === 3 ? -1 : 1, x = (d > 0 ? k : 1 - k) * (m.W + 700) - 350, a = Math.sin(k * Math.PI), l = 170 + (i % 3) * 60;
    c.globalAlpha = .55 * a; c.lineWidth = 2.6; c.beginPath(); for (let q = 0; q <= 14; q++) { const u = q / 14, X = x - d * l * (1 - u), Y = y + Math.sin(u * 5 + i + T * .8) * 7; q ? c.lineTo(X, Y) : c.moveTo(X, Y); }
    const ex = x, ey = y + Math.sin(5 + i + T * .8) * 7; for (let q = 1; q <= 16; q++) { const t = q / 16 * 4.4, R = 17 * (1 - q / 24); c.lineTo(ex + d * Math.sin(t) * R, ey - 17 + Math.cos(t) * R); } c.stroke();
    c.globalAlpha = .3 * a; c.lineWidth = 1.8; c.beginPath(); c.moveTo(x - d * l * .8, y + 13); c.lineTo(x - d * l * .15, y + 13 + Math.sin(i + T) * 4); c.stroke();
  }
  c.restore();
}
// le nuage pousseur, joues gonflées : il souffle
export function drawCloudPush(c, s) {
  const d = s.side === 'L' ? 1 : -1; if (s.side === 'L' ? s.x + s.w <= 0 : s.x >= G.map.W) return; const tip = d > 0 ? s.x + s.w : s.x, sh = Math.sin(T * 30) * 1.4;
  c.save(); c.beginPath(); c.rect(Math.min(tip, tip - d * s.w), s.y - 2, s.w, s.h + 4); c.clip(); c.translate(tip + sh, 0); c.scale(d, 1);   // la face regarde vers la sortie
  const n = Math.max(2, Math.round(s.h / 62)), q = s.h / n; c.beginPath(); c.moveTo(-s.w - 6, s.y); c.lineTo(-20, s.y); for (let i = 0; i < n; i++) c.bezierCurveTo(6, s.y + i * q, 6, s.y + (i + 1) * q, -20, s.y + (i + 1) * q); c.lineTo(-s.w - 6, s.y + s.h); c.closePath();
  const g = c.createLinearGradient(-s.w, 0, 0, 0); g.addColorStop(0, '#8fbce9'); g.addColorStop(1, '#fff'); c.fillStyle = g; c.fill(); c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke();
  const y = s.y + s.h * .5; c.fillStyle = INK; for (const k of [-15, 13]) { c.beginPath(); c.ellipse(-34 + (k > 0 ? 12 : -6), y - 14, 4, 6.5, 0, 0, TAU); c.fill(); } c.fillStyle = 'rgba(255,140,150,.6)'; c.beginPath(); c.arc(-46, y + 5, 7, 0, TAU); c.arc(-14, y + 3, 6, 0, TAU); c.fill(); c.fillStyle = '#1d4377'; c.beginPath(); c.ellipse(-24, y + 9, 5, 6 + Math.sin(T * 9), 0, 0, TAU); c.fill();
  c.restore();
}
// entrée d'une niche : fermée au compte à rebours par un voile de vent
export function drawCloudGate(c, s) {
  const shut = G && G.ep && G.state === 'countdown' && s.side === (G.ep.dir > 0 ? 'L' : 'R'); if (!shut) return;
  c.save(); c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.strokeStyle = i === 1 ? '#fff' : 'rgba(255,255,255,.7)'; c.lineWidth = i === 1 ? 4 : 2.5; c.beginPath(); for (let k = 0; k <= 12; k++) { const y = s.y + 3 + (s.h - 6) * k / 12; c.lineTo(s.x + s.w * (.2 + i * .3) + Math.sin(k * .9 + T * 6 + i) * 3, y); } c.stroke(); } c.restore();
}
// marches de la niche : elles s'évaporent quand le poussoir arrive
export function drawCloudStep(c, s) {
  const k = G && G.ep && starts('L') ? Math.max(0, Math.min(1, (since() - ModeEpervier.PUSH_T + .5) / .5)) : 0; if (k >= 1) return; c.save(); c.globalAlpha = 1 - k; puff(c, mulberry32(Math.round(s.x + s.y)), s.x, s.y, s.w, TH + 3, { step: 24 }); c.restore();
}
export const MAP_NUAGES = { id: 'nuages', name: 'Les Nuages', skin: 'bird', thumbY: .5, build: mapNuages };
