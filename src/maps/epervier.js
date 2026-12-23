import { G, settings } from '../core/state.js';
import { MARGIN, PH, PW, TH, U, WT } from '../core/config.js';
import { ModeEpervier } from '../modes/epervier.js';
import { P, S, Wv, addS, newMap } from './kit.js';
import { T } from '../game/loop.js';
import { hexRgb, mulberry32 } from '../core/util.js';
import { oscMover } from '../engine/world.js';
/* =========================================================
   3. L'ÉPERVIER — « Le Grand Arbre » (14 × 8,8 unités), d'après le dessin de Clément
   On est dans les airs, dans un arbre. Deux nids (x 0 → 1,5 et 12,5 → 14), le tronc au centre d'où sort l'épervier,
   et un réseau de branches entre les deux. Devant les nids : le vide (l'épervier ne peut pas y camper).
   On ne peut tomber que devant les nids : on est alors ramené au centre, sur le tronc (voir le mode).
   Les pentes ont la même inclinaison (1 étage pour 1,5 case), sauf celle de l'étage 4 à droite, plus douce.
   ========================================================= */
export const NEST = 1.5, NEST_IN = 1.25;   // largeur du plancher d'un nid ; de son intérieur (le reste est le seuil, interdit à l'épervier)
export function mapEpervier() {
  const W = 14, m = newMap({ id: 'epervier', name: 'Le Grand Arbre', skin: 'bird', W: W * U, H: 8.8 * U, FLOOR: 8.4 * U, edge: '#000' });
  const L = m.L, np = { noPaint: true };
  m.fallY = L(0.9);   // plus bas que la dernière branche : on est tombé
  m.pushers = {};
  for (const side of ['L', 'R']) {
    const x0 = (a, b) => side === 'L' ? a * U : (W - b) * U;
    addS(m, { x: x0(0, NEST), y: L(3), w: NEST * U, h: 30, kind: 'plat', mat: 'nest', side, ...np });          // plancher du nid
    addS(m, { x: x0(0, NEST_IN), y: 0, w: NEST_IN * U, h: L(4), kind: 'wall', mat: 'leaves', side, ...np });     // feuillage au-dessus, jusqu'en haut
    addS(m, { x: x0(NEST_IN, NEST), y: L(4), w: (NEST - NEST_IN) * U, h: U, kind: 'gate', mat: 'nestgate', dyn: true, side, on: p => ModeEpervier.gate(side, p) });
    // la branche qui vide le nid : cachée derrière le bord de la carte, elle pousse jusqu'au bout du seuil
    const rest = side === 'L' ? -NEST * U : W * U, out = side === 'L' ? 0 : (W - NEST) * U;
    m.pushers[side] = addS(m, { x: rest, y: L(4) + 2, w: NEST * U, h: U - 4, kind: 'plat', mat: 'bough', dyn: true, side, rest, out, update: pusherUpdate });
  }
  // la planche devant chaque nid : là du côté du départ seulement, et pour les oiseaux seulement (l'épervier passe au travers :
  // il ne peut pas s'y poster). En face, le vide reste ouvert.
  for (const side of ['L', 'R']) addS(m, { x: (side === 'L' ? NEST : 11.75) * U, y: L(3), w: .75 * U, h: TH, kind: 'plat', mat: 'plank', dyn: true, side, only: p => ModeEpervier.plank(side, p), ...np });
  const B = (x1, x2, k) => P(m, x1, x2, k, 'branch', np), R = (x1, k1, x2, k2) => S(m, x1, k1, x2, k2, 'branch');
  // le tronc : son sommet creux (étage 3) est le point de départ de l'épervier et le point de retour de ceux qui tombent
  addS(m, { x: 6.5 * U, y: L(3), w: U, h: m.H - L(3), kind: 'plat', mat: 'trunk', ...np });
  B(6, 6.5, 2); B(7.5, 8, 2);                       // deux moignons de branche, un de chaque côté du tronc
  // à gauche du tronc : un montant ferme le côté du nid (on n'en sort que par l'étage 4), puis on circule en dessous
  Wv(m, 2.25, 2, 4, 'post', 'L', { h: 2 * U + 4, ...np });
  R(2.25, 2, 3.75, 1); B(3.75, 6.5, 1);            // tout en bas : on ne peut tomber que devant les nids
  // (entre deux branches d'un même étage : 0,75 unité au moins, sinon on passe le trou en courant sans tomber)
  B(3.75, 5.25, 2); R(3, 2.5, 4.125, 3.25); R(4.5, 2.5, 5.625, 3.25);
  B(2.25, 3.5, 4); B(4.25, 5.75, 4);
  R(4.25, 4.5, 5, 5); B(5, 6.25, 5);
  B(1.75, 3, 6);
  // la branche qui monte et descend, en haut à gauche (un peu sous l'étage 6 → étage 6,6)
  m.lift = addS(m, { x: 3.5 * U, y: L(5.75), w: 0.5 * U, h: TH, kind: 'plat', mat: 'liftbranch', dyn: true });
  oscMover(m.lift, 0, -0.85 * U, 5); m.movers.push(m.lift);
  // au centre, tout en haut
  B(6.25, 7.75, 6);
  // à droite du tronc
  B(9, 10.25, 2); B(9.25, 10.25, 3); B(11, 11.75, 3);   // étage 3 coupé en deux : on y remonte par le trou
  // tout en bas : à plat sous la branche décalée (il reste un passage), puis deux branches penchées qui remontent jusqu'au bout de l'étage 3
  B(7.5, 10, 1);
  const lean = (x1, k1, x2, k2) => S(m, x1, k1, x2, k2, 'branch', TH * Math.hypot(1, (k2 - k1) / (x2 - x1)));   // même grosseur, quelle que soit l'inclinaison
  lean(10, 1, 11.1, 1.75);
  // la seconde, presque verticale, est un mur : en pente praticable, on la montait en courant, le corps au travers
  { const x1 = 11.1 * U, y1 = L(1.75), x2 = 11.75 * U, y2 = L(3), t = TH * Math.hypot(1, (y2 - y1) / (x2 - x1)); m.polys.push({ verts: [[x1, y1], [x2, y2], [x2, y2 + t], [x1, y1 + t]], mat: 'lean', t }); }
  B(7.5, 9.5, 4); R(7, 4 + 1 / 3, 8, 5);
  R(10, 4, 11.5, 3.5);
  B(8.75, 10, 5); B(10.75, 11.5, 5); R(11.5, 5, 12.25, 4.5);
  // perles : seulement de tout en bas à tout en haut, contre le tronc, pareilles des deux côtés
  const pearl = (x1, x2) => ({ a: { x: x1 * U, y: L(1) }, b: { x: x2 * U, y: L(6) }, style: 'ring' });
  m.orbSets = { L: pearl(6.25, 6.5), R: pearl(7.75, 7.5) };
  m.orbPairs = [m.orbSets.L, m.orbSets.R];
  m.orb = { hi: '#fbffe0', mid: '#c9e667', lo: '#5f9a3c', line: '#2c4a20', halo: '236,255,170' };   // goutte de sève, vert tendre comme la mousse
  m.hawkSpawn = { x: 7 * U, y: L(3) };
  m.hawkSpots = [[7, 3], [6.72, 3], [7.28, 3], [6.25, 2], [7.75, 2]].map(([x, k]) => ({ x: x * U, y: L(k) }));
  // places de départ dans le nid (jusqu'à 5 oiseaux)
  const xs = [1, 0.6, 0.8, 0.4, 0.2];
  m.pocketSpots = xs.map(x => ({ x: x * U, y: L(3) }));
  m.pocketSpotsR = xs.map(x => ({ x: (W - x) * U, y: L(3) }));
  m.spawns = m.pocketSpots;
  return m;
}

// La branche d'un nid : au repos derrière le bord de la carte ; elle pointe en tremblant 3 s avant (avertissement), puis au bout
// de PUSH_T s de manche elle avance jusqu'au bout du seuil et pousse dehors ceux qui y sont restés.
// Elle ne dépend que de l'état de la manche (G.ep) : chez l'invité, elle avance de la même façon.
function pusherUpdate(s, dt) {
  const ep = G && G.ep; if (!ep) return;
  const since = (settings.epRound || 30) - ep.time, start = ep.dir > 0 ? 'L' : 'R', sg = s.side === 'L' ? 1 : -1;
  const mine = G.state === 'play' && s.side === start, go = mine && since >= ModeEpervier.PUSH_T, warn = mine && !go && since >= ModeEpervier.PUSH_T - 3;
  const target = go ? s.out : warn ? s.rest + sg * 12 : s.rest, v = (go ? 160 : warn ? 40 : 600) * dt;
  s.x = s.x < target ? Math.min(target, s.x + v) : Math.max(target, s.x - v);
}

/* ---------- matières de l'arbre ---------- */
const BARK = { top: '#e3b981', base: '#b98450', dark: '#7a4e2c', line: '#2b1720' };
const LEAF = ['#7fb04a', '#5f963e', '#98c45c', '#477a36'], LEAF_BACK = ['#4c3f5c', '#564763', '#43385a', '#5f4d66'];
function leaf(g, x, y, l, a, col) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col;
  g.beginPath(); g.moveTo(0, 0); g.quadraticCurveTo(l * .45, -l * .42, l, 0); g.quadraticCurveTo(l * .45, l * .42, 0, 0); g.fill();
  g.strokeStyle = 'rgba(20,30,15,.35)'; g.lineWidth = .9; g.beginPath(); g.moveTo(1, 0); g.lineTo(l * .85, 0); g.stroke();
  g.restore();
}
// couleur assombrie par le soir (0 = telle quelle, 1 = prune)
const dusk = (col, k) => { const a = hexRgb(col), b = [52, 32, 66]; return `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`; };
// masse de feuillage : beaucoup de feuilles orientées vers l'extérieur, sombres dessous, claires dessus
function foliage(g, r, cx, cy, rx, ry, n, cols, size = 20, shade = null) {
  const pts = Array.from({ length: n }, () => { const a = r() * Math.PI * 2, d = Math.sqrt(r()); return [cx + Math.cos(a) * rx * d, cy + Math.sin(a) * ry * d, a]; }).sort((p, q) => q[1] - p[1]);
  for (const [x, y, a] of pts) { const up = (y - cy) / ry, col = cols[up < -.25 ? (r() < .6 ? 2 : 0) : up > .35 ? 3 : r() < .5 ? 0 : 1]; leaf(g, x, y, size * (.75 + r() * .6), a + (r() - .5) * 1.2, shade ? dusk(col, shade(x)) : col); }
}
// une branche praticable : dessus parfaitement droit (c'est là qu'on marche), dessous irrégulier, écorce, mousse et feuilles
function paintBranch(g, r, x1, y1, x2, y2, o = {}) {
  const w = x2 - x1, at = t => y1 + (y2 - y1) * t, n = Math.max(3, Math.round(w / 34)), t0 = o.t || TH;
  const low = Array.from({ length: n + 1 }, (_, i) => t0 + (i && i < n ? r() * 4 - .5 : -2));
  const path = () => {
    g.beginPath(); g.moveTo(x1 + 3, at(3 / w)); g.lineTo(x2 - 3, at(1 - 3 / w)); g.quadraticCurveTo(x2 + 1, at(1) + 2, x2 - 1, at(1) + low[n] - 3);
    for (let i = n - 1; i >= 0; i--) { const t = i / n, tm = (i + .5) / n; g.quadraticCurveTo(x1 + w * tm, at(tm) + Math.max(low[i], low[i + 1]) + 1, x1 + w * t + (i ? 0 : 2), at(t) + low[i]); }
    g.quadraticCurveTo(x1 - 1, at(0) + 4, x1 + 3, at(3 / w)); g.closePath();
  };
  // feuilles qui pendent dessous (jamais au-dessus : on doit voir où l'on marche)
  if (!o.bare) for (let i = 0; i < Math.round(w / 42) + 1; i++) { const t = .06 + r() * .88, x = x1 + w * t; for (let k = 0; k < 2 + r() * 2; k++) leaf(g, x + k * 5 - 5, at(t) + t0 - 3, 13 + r() * 8, Math.PI / 2 + (r() - .5) * 1.7, LEAF[Math.floor(r() * 4)]); }
  path(); g.save();
  const gr = g.createLinearGradient(0, Math.min(y1, y2), 0, Math.max(y1, y2) + t0);
  if (y1 === y2) { gr.addColorStop(0, BARK.top); gr.addColorStop(.35, BARK.base); gr.addColorStop(1, BARK.dark); } else { gr.addColorStop(0, BARK.base); gr.addColorStop(1, '#a87445'); }
  g.fillStyle = gr; g.fill(); g.clip();
  g.strokeStyle = 'rgba(70,38,20,.45)'; g.lineWidth = 1.3;
  for (let i = 0; i < w / 20; i++) { const t = r(), l = (14 + r() * 26) / w, d = 6 + r() * 8; g.beginPath(); g.moveTo(x1 + w * t, at(t) + d); g.quadraticCurveTo(x1 + w * (t + l / 2), at(t + l / 2) + d + r() * 3 - 1, x1 + w * (t + l), at(t + l) + d); g.stroke(); }
  if (w > 90) { const t = .2 + r() * .6, x = x1 + w * t, y = at(t) + 9; g.fillStyle = 'rgba(70,38,20,.55)'; g.beginPath(); g.ellipse(x, y, 5, 3, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(70,38,20,.5)'; g.beginPath(); g.ellipse(x, y, 8, 5, 0, 0, Math.PI * 2); g.stroke(); }
  g.restore(); g.strokeStyle = BARK.line; g.lineWidth = 2; g.lineJoin = 'round'; path(); g.stroke();
  if (o.wall) return;   // un mur : pas de mousse, on ne marche pas dessus
  // liseré clair et mousse : le dessus se lit d'un coup d'œil
  g.lineCap = 'round'; g.strokeStyle = '#a9cf5f'; g.lineWidth = 4; g.beginPath(); g.moveTo(x1 + 4, at(4 / w) + 2); g.lineTo(x2 - 4, at(1 - 4 / w) + 2); g.stroke();
  g.fillStyle = '#8fbb4c'; for (let x = x1 + 8; x < x2 - 8; x += 9 + r() * 12) { const t = (x - x1) / w; g.beginPath(); g.ellipse(x, at(t) + 4, 4 + r() * 3, 2.5 + r() * 2, 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(246,255,205,.85)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x1 + 5, at(5 / w) + 1); g.lineTo(x2 - 5, at(1 - 5 / w) + 1); g.stroke();
}
// un montant vertical (mur) : tige d'écorce entre deux branches, feuilles sur les côtés seulement
function paintPost(g, r, x, y0, y1) {
  const w = WT, path = () => { g.beginPath(); g.moveTo(x, y0); for (let y = y0; y <= y1; y += 14) g.lineTo(x - 1 + Math.sin(y * .09) * 1.4, y); g.lineTo(x - 2, y1); g.lineTo(x + w + 2, y1); for (let y = y1; y >= y0; y -= 14) g.lineTo(x + w + 1 + Math.sin(y * .07 + 2) * 1.4, y); g.closePath(); };
  for (let y = y0 + 34; y < y1 - 14; y += 30 + r() * 14) { const d = r() < .5 ? -1 : 1, ex = d < 0 ? x : x + w; for (let k = 0; k < 3; k++) leaf(g, ex, y + k * 4, 13 + r() * 7, (d < 0 ? Math.PI : 0) + (r() - .4) * 1.4, LEAF[Math.floor(r() * 4)]); }
  path(); g.save(); const q = g.createLinearGradient(x, 0, x + w, 0); q.addColorStop(0, '#8d5d38'); q.addColorStop(.35, BARK.base); q.addColorStop(1, BARK.dark); g.fillStyle = q; g.fill(); g.clip();
  g.strokeStyle = 'rgba(70,38,20,.5)'; g.lineWidth = 1.2; for (let i = 0; i < 9; i++) { const xx = x + 2 + r() * (w - 4), y = y0 + r() * (y1 - y0 - 40); g.beginPath(); g.moveTo(xx, y); g.quadraticCurveTo(xx + r() * 4 - 2, y + 18, xx, y + 36); g.stroke(); }
  g.restore(); g.strokeStyle = BARK.line; g.lineWidth = 2; g.lineJoin = 'round'; path(); g.stroke();
}
// une grosse branche effilée le long d'une courbe de Bézier (p : 4 points en pixels) : volume, veines de l'écorce, nœuds,
// et un liseré de lumière du couchant sur le dessus
function bough(g, p, w0, w1, col, r = null) {
  const q = t => { const u = 1 - t; return [0, 1].map(i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]); };
  const N = 32, seed = r ? r() * 9 : 0, pts = [];
  for (let i = 0; i <= N; i++) {
    const t = i / N, [x, y] = q(t), [x2, y2] = q(Math.min(1, t + .01)), [x0, y0] = q(Math.max(0, t - .01)), l = Math.hypot(x2 - x0, y2 - y0) || 1;
    let nx = (y2 - y0) / l, ny = -(x2 - x0) / l; if (ny > .15 || (Math.abs(ny) <= .15 && nx > 0)) { nx = -nx; ny = -ny; }   // normale vers la lumière : en haut, à gauche
    pts.push([x, y, nx, ny, (w0 + (w1 - w0) * Math.pow(t, .8)) / 2 * (r ? 1 + .07 * Math.sin(t * 17 + seed) + .05 * Math.sin(t * 41 + seed * 2) : 1)]);
  }
  const edge = k => pts.map(([x, y, nx, ny, w]) => [x + nx * w * k, y + ny * w * k]), trace = (a, first = true) => a.forEach(([x, y], i) => (i || !first) ? g.lineTo(x, y) : g.moveTo(x, y));
  const band = (k0, k1, c) => { g.fillStyle = c; g.beginPath(); trace(edge(k0)); trace(edge(k1).reverse(), false); g.closePath(); g.fill(); };
  band(1, -1, col); if (!r) return { q };
  band(-.05, -1, 'rgba(38,16,44,.2)'); band(-.5, -1, 'rgba(38,16,44,.26)'); band(1, .45, 'rgba(255,196,150,.13)');
  g.lineCap = 'round';
  for (let j = 0; j < Math.max(2, Math.round(w0 / 9)); j++) {   // veines : longues, brisées, suivent la branche
    const k = -.75 + 1.5 * r(), a = Math.floor(r() * N * .5), b = a + 6 + Math.floor(r() * N * .5); g.strokeStyle = j % 3 ? 'rgba(40,18,40,.32)' : 'rgba(255,206,170,.14)'; g.lineWidth = .8 + r() * 1.3; g.beginPath();
    pts.slice(a, b).forEach(([x, y, nx, ny, w], i) => { const kk = k + Math.sin(i * .8 + j) * .06; i ? g.lineTo(x + nx * w * kk, y + ny * w * kk) : g.moveTo(x + nx * w * kk, y + ny * w * kk); }); g.stroke();
  }
  if (w0 > 24) for (let j = 0; j < 2; j++) { const [x, y, nx, ny, w] = pts[5 + Math.floor(r() * 18)], a = Math.atan2(ny, nx) + Math.PI / 2; for (const [k, c] of [[1, 'rgba(40,18,40,.4)'], [.55, 'rgba(28,12,30,.55)']]) { g.fillStyle = c; g.beginPath(); g.ellipse(x, y, w * .5 * k, w * .28 * k, a, 0, Math.PI * 2); g.fill(); } }
  g.strokeStyle = 'rgba(255,190,140,.5)'; g.lineWidth = Math.min(2.4, .8 + w0 / 30); g.beginPath(); trace(edge(.94).slice(1, -1)); g.stroke();
  return { q };
}

// grande feuille de jungle : nervure et découpes (monstera) ou longue palme
function bigLeaf(g, x, y, l, a, col, split = true) {
  g.save(); g.translate(x, y); g.rotate(a); g.fillStyle = col; g.beginPath(); g.moveTo(0, 0);
  const n = 6, w = split ? .42 : .17;
  for (const s of [-1, 1]) for (let i = 0; i <= n; i++) { const t = s < 0 ? i / n : 1 - i / n, h = Math.sin(Math.PI * Math.min(1, t * .92 + .08)) * l * w * s; if (split && i && i < n) g.lineTo(l * (t + .03 * s), h * .45); g.lineTo(l * t, h); }
  g.closePath(); g.fill(); g.strokeStyle = 'rgba(215,240,170,.3)'; g.lineWidth = Math.max(1, l / 50); g.beginPath(); g.moveTo(0, 0); g.lineTo(l * .94, 0);
  for (let i = 1; i < n; i++) for (const s of [-1, 1]) { g.moveTo(l * i / n, 0); g.lineTo(l * (i / n + .1), l * w * .6 * s * Math.sin(Math.PI * i / n)); }
  g.stroke(); g.restore();
}
// touffe de palmes, depuis un point
function fern(g, r, x, y, l, n, a0, a1, cols) { for (let i = 0; i < n; i++) bigLeaf(g, x, y, l * (.7 + r() * .5), a0 + (a1 - a0) * (i + r() * .6) / n, cols[i % cols.length], false); }
// liane feuillue, avec une fleur au bout de temps en temps
function vine(g, r, x, y, len, cols, flower) {
  const sw = (r() - .5) * 34; g.strokeStyle = cols[3]; g.lineWidth = 2.6; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + sw, y + len * .5, x + sw * .4, y + len); g.stroke();
  for (let t = .08; t < 1; t += 15 / len) { const u = 1 - t, px = u * u * x + 2 * u * t * (x + sw) + t * t * (x + sw * .4); leaf(g, px, y + len * t, 13 + r() * 5, r() < .5 ? .5 + r() * .5 : Math.PI - .5 - r() * .5, cols[Math.floor(r() * 3)]); }
  if (flower) { const fx = x + sw * .4, fy = y + len + 3; for (let i = 0; i < 6; i++) leaf(g, fx, fy, 11, i / 6 * Math.PI * 2, flower); g.fillStyle = '#ffe28a'; g.beginPath(); g.arc(fx, fy, 3, 0, Math.PI * 2); g.fill(); }
}

/* ---------- décor ---------- */
export function decorEpervier(m) {
  const L = m.L, W = m.W, cx = 7 * U;
  m.paintFar = g => {
    const rnd = mulberry32(44), W = m.W, HZ = L(1.55), sx = 5.15 * U, sy = L(2.42);   // horizon (bord du lac) ; soleil, un peu à gauche du tronc
    const lin = (y0, y1, ...c) => { const q = g.createLinearGradient(0, y0, 0, y1); c.forEach(([t, k]) => q.addColorStop(t, k)); return q; };
    const glow = (x, y, rad, ...c) => { const q = g.createRadialGradient(x, y, 0, x, y, rad); c.forEach(([t, k]) => q.addColorStop(t, k)); g.fillStyle = q; g.fillRect(-MARGIN, -MARGIN, W + 2 * MARGIN, m.H + 2 * MARGIN); };
    g.fillStyle = lin(0, HZ, [0, '#2b2a5c'], [.28, '#5d4286'], [.52, '#a05a8c'], [.72, '#e08478'], [.88, '#f8b57e'], [1, '#ffd79a']); g.fillRect(-MARGIN, -MARGIN, W + 2 * MARGIN, m.H + 2 * MARGIN);
    for (let i = 0; i < 80; i++) { const y = rnd() * 2.6 * U; g.fillStyle = `rgba(255,255,255,${(0.55 - y / (2.6 * U) * 0.5) * (0.4 + rnd() * 0.6)})`; g.beginPath(); g.arc(rnd() * W, y, 0.6 + rnd() * 1.2, 0, Math.PI * 2); g.fill(); }
    // soleil couchant : disque net, halo large
    glow(sx, sy, 6.2 * U, [0, 'rgba(255,238,190,.75)'], [.12, 'rgba(255,214,150,.5)'], [.4, 'rgba(255,170,130,.2)'], [1, 'rgba(255,160,130,0)']);
    g.fillStyle = lin(sy - 46, sy + 46, [0, '#fffbe6'], [1, '#ffdf9c']); g.beginPath(); g.arc(sx, sy, 44, 0, Math.PI * 2); g.fill();
    // nuages : bancs étirés, dessous éclairé par le soleil
    const cloud = (cx, cy, w, h, a) => {
      for (let i = 0; i < 46; i++) { const t = rnd() * 2 - 1, x = cx + t * w / 2, up = rnd(), y = cy + (up - .5) * h * (1 - t * t), rr2 = h * (.3 + rnd() * .5) * (1 - t * t * .7), q = g.createRadialGradient(x, y, 0, x, y, rr2 * 1.7), warm = up > .5;
        q.addColorStop(0, warm ? `rgba(255,190,150,${a})` : `rgba(150,96,150,${a * .9})`); q.addColorStop(1, 'rgba(255,190,160,0)'); g.fillStyle = q; g.beginPath(); g.ellipse(x, y, rr2 * 2.6, rr2 * .8, 0, 0, Math.PI * 2); g.fill(); } };
    cloud(3 * U, L(5.9), 3.6 * U, 46, .13); cloud(10.8 * U, L(5.6), 3.4 * U, 50, .13); cloud(8.6 * U, L(4.3), 3.8 * U, 30, .15); cloud(3.1 * U, L(3.75), 3.6 * U, 26, .17); cloud(11.6 * U, L(3.35), 2.8 * U, 22, .16); cloud(6.4 * U, L(3.1), 3 * U, 15, .2);
    // une crête : points réguliers, bruit fractal, plus une forme voulue
    const ridge = (seed, rough, shape) => { const n = 256, q = mulberry32(seed), p = new Array(n + 1).fill(0); let st = n, amp = 1; while (st > 1) { const h = st / 2; for (let i = h; i < n; i += st) p[i] = (p[i - h] + p[i + h]) / 2 + (q() - .5) * amp; amp *= rough; st = h; } return i => shape(i / n * 14) + p[i] * .85; };
    const range = (f, top, bot, foot, light) => {   // f(i) : altitude (en étages) ; versant au soleil éclairé
      const y = i => L(f(i)), x = i => i / 256 * W, hi = Math.min(...Array.from({ length: 257 }, (_, i) => y(i)));
      const shape = () => { g.beginPath(); g.moveTo(-MARGIN, HZ + 8); g.lineTo(-MARGIN, y(0)); for (let i = 0; i <= 256; i++) g.lineTo(x(i), y(i)); g.lineTo(W + MARGIN, y(256)); g.lineTo(W + MARGIN, HZ + 8); g.closePath(); };
      shape(); g.save(); g.fillStyle = lin(hi, HZ, [0, top], [1, bot]); g.fill(); g.clip();
      // arêtes : depuis chaque sommet, une face claire vers le soleil et une face d'ombre
      for (let i = 4; i < 252; i++) if (y(i) < y(i - 3) && y(i) < y(i + 3) && y(i) <= Math.min(y(i - 1), y(i + 1))) {
        const d = x(i) < sx ? 1 : -1, h = (HZ - y(i)) * .75, k = h * .5; g.fillStyle = light; g.beginPath(); g.moveTo(x(i), y(i)); g.lineTo(x(i) + d * k * .9, y(i) + h * .8); g.lineTo(x(i) + d * k * .3, y(i) + h * .62); g.lineTo(x(i) + d * k * .12, y(i) + h); g.lineTo(x(i) - d * 4, y(i) + h * .4); g.closePath(); g.fill();
        g.fillStyle = 'rgba(50,26,80,.13)'; g.beginPath(); g.moveTo(x(i), y(i)); g.lineTo(x(i) - d * k, y(i) + h * .9); g.lineTo(x(i) - d * k * .35, y(i) + h * .55); g.lineTo(x(i) - d * 4, y(i) + h * .8); g.closePath(); g.fill(); }
      g.fillStyle = lin(HZ - foot * U, HZ, [0, 'rgba(255,205,160,0)'], [1, 'rgba(255,205,160,.62)']); g.fillRect(-MARGIN, HZ - foot * U, W + 2 * MARGIN, foot * U + 10); g.restore(); };
    const bump = (x, c, w, h) => h * Math.exp(-(((x - c) / w) ** 2));
    // trois massifs : un grand sommet à droite du tronc, un col sous le soleil
    range(ridge(7, .55, x => 2.05 + bump(x, 9.1, 1.25, 1.35) + bump(x, 1.6, 1.7, 1) + bump(x, 12.6, 1.3, .7)), '#a5719c', '#e8a99a', 1.1, 'rgba(255,196,160,.3)');
    range(ridge(23, .55, x => 1.72 + bump(x, 7.5, 1, .75) + bump(x, 3.1, 1, .55) + bump(x, 11.1, 1.2, .95) + bump(x, .3, .9, .8)), '#85598f', '#c98a94', .8, 'rgba(255,176,146,.24)');
    range(ridge(61, .5, x => 1.5 + bump(x, 13.4, 1.7, 1) + bump(x, 1.2, 1.7, .72) + bump(x, 8.9, .9, .34)), '#694a80', '#a5728a', .5, 'rgba(255,170,140,.18)');
    // cascade au loin, à droite
    g.fillStyle = lin(L(2.35), HZ, [0, 'rgba(255,240,228,.75)'], [1, 'rgba(255,240,228,.25)']); g.beginPath(); g.moveTo(10.55 * U, L(2.32)); g.lineTo(10.62 * U, L(2.32)); g.lineTo(10.68 * U, HZ); g.lineTo(10.5 * U, HZ); g.closePath(); g.fill(); glow(10.6 * U, HZ - 6, 46, [0, 'rgba(255,240,230,.55)'], [1, 'rgba(255,240,230,0)']);
    // le lac : il renvoie le ciel, et le soleil y fait un chemin de lumière
    g.fillStyle = lin(HZ, m.H, [0, '#ffd2a0'], [.22, '#eda08c'], [.6, '#a8688f'], [1, '#6a4a80']); g.fillRect(-MARGIN, HZ, W + 2 * MARGIN, m.H - HZ + MARGIN);
    for (let i = 0; i < 150; i++) { const t = rnd() ** 1.4, y = HZ + 3 + t * (m.H - HZ), near = rnd() < .5, x = near ? sx + (rnd() - .5) * (40 + t * 210) : rnd() * W, w = (near ? 14 : 22) + t * 70 * rnd(); g.fillStyle = near ? `rgba(255,244,205,${.5 - t * .32})` : `rgba(${rnd() < .5 ? '255,214,180' : '92,58,120'},.14)`; g.beginPath(); g.ellipse(x, y, w / 2, .8 + t * 1.5, 0, 0, Math.PI * 2); g.fill(); }
    // rives de jungle : houppiers ronds et palmiers, de plus en plus sombres en approchant
    const palm = (x, y, h, c) => { const lean2 = (rnd() - .5) * h * .3, tx = x + lean2, ty = y - h; g.strokeStyle = c; g.lineWidth = Math.max(1.4, h * .045); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + lean2 * .2, y - h * .6, tx, ty); g.stroke(); g.fillStyle = c; for (let i = 0; i < 8; i++) { const a = -Math.PI * (i / 7) + (rnd() - .5) * .2, l = h * (.36 + rnd() * .1), ex = tx + Math.cos(a) * l, ey = ty + Math.sin(a) * l * .55 + l * .3; g.beginPath(); g.moveTo(tx, ty); g.quadraticCurveTo(tx + Math.cos(a) * l * .55, ty + Math.sin(a) * l * .75, ex, ey); g.quadraticCurveTo(tx + Math.cos(a) * l * .45, ty + Math.sin(a) * l * .4, tx, ty); g.fill(); } };
    const shore = (y0, amp, size, c, lit, dens, hole) => { for (let x = -40; x < W + 40; x += size * dens) {
      const u = x / U, d = Math.min(1, Math.max(0, (Math.abs(u - hole[0]) - hole[1]) / 1.6)); if (!d) continue;   // la rive s'ouvre sur l'eau
      const h = size * (.7 + rnd() * .7) * (.45 + .55 * d), y = y0 + Math.sin(u * 1.3) * amp; g.fillStyle = c;
      if (rnd() < .2) palm(x, y, h * 2.3, c);
      for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + (rnd() - .5) * size * 1.4, y - h * (.2 + rnd() * .6), h * (.28 + rnd() * .2), 0, Math.PI * 2); g.fill(); }
      g.beginPath(); g.ellipse(x, y - h * .1, size * 1.5, h * .3 + 3, 0, 0, Math.PI * 2); g.fill();
      g.fillStyle = lit; for (let i = 0; i < 3; i++) { g.beginPath(); g.arc(x + (rnd() - .5) * size, y - h * (.55 + rnd() * .35), h * (.12 + rnd() * .1), 0, Math.PI * 2); g.fill(); } } };
    shore(HZ + 5, 2, 17, '#7d5580', 'rgba(255,180,150,.16)', .5, [5.2, .5]);
    const veil = (y, h, a) => { g.fillStyle = lin(y - h, y + h, [0, 'rgba(255,214,184,0)'], [.5, `rgba(255,214,184,${a})`], [1, 'rgba(255,214,184,0)']); g.fillRect(-MARGIN, y - h, W + 2 * MARGIN, 2 * h); };
    veil(HZ + 10, 34, .42);
    shore(HZ + 52, 7, 34, '#5f4473', 'rgba(255,170,150,.13)', .5, [5.5, 1.5]); veil(HZ + 62, 34, .26);
    shore(HZ + 118, 10, 54, '#483560', 'rgba(230,150,150,.1)', .48, [6.2, 3]); veil(HZ + 132, 46, .2);
    // oiseaux au loin
    g.strokeStyle = 'rgba(62,34,74,.6)'; g.lineWidth = 2; for (const [x, k, z] of [[3.9, 3.35, 1], [4.2, 3.5, .8], [4.45, 3.3, .7], [8.8, 4.15, .8], [9.1, 4.3, .65], [11.5, 4.6, .8]]) { g.beginPath(); g.moveTo(x * U - 9 * z, L(k)); g.quadraticCurveTo(x * U - 4 * z, L(k) - 6 * z, x * U, L(k)); g.quadraticCurveTo(x * U + 4 * z, L(k) - 6 * z, x * U + 9 * z, L(k)); g.stroke(); }
  };
  m.paintBack = g => {
    const r = mulberry32(77), pt = (x, k) => [x * U, L(k)];
    // houppier lointain, voilé : l'arbre continue derrière
    g.save(); g.globalAlpha = .34;
    for (const [x, k, rx, ry, n] of [[7, 6.9, 3.6, .75, 210], [4, 6.2, 1.8, .6, 90], [10, 6.2, 1.8, .6, 90], [2.6, 5, 1.2, .5, 50], [11.4, 5.6, 1.2, .5, 50], [7, 5.5, 1.5, .5, 60]]) foliage(g, r, x * U, L(k), rx * U, ry * U, n, LEAF_BACK, 44);
    g.restore();
    // jungle : canopée dense tout en haut, lianes de toutes les longueurs
    const JB = ['#4e6a4a', '#43603f', '#5d7a50', '#3a5240'];
    g.save(); g.globalAlpha = .55; for (let x = 1.3; x < 13; x += .52) foliage(g, r, x * U, 16 + r() * 26, 62, 46, 24, JB, 34); g.restore();
    const JV = ['#7f9c63', '#6d8c56', '#90ad6d', '#5c7a4a'];
    g.save(); g.globalAlpha = .85; [[1.6, 1.5], [2.1, .9], [3.25, 1.2], [4.45, 1.9], [4.9, 1], [5.7, 1.35], [6.1, .8], [8.05, 1.5], [8.5, 2.1], [9.4, 1.1], [10.45, 1.7], [10.9, .9], [11.8, 2.2], [12.3, 1.3]].forEach(([x, l], i) => vine(g, r, x * U, 0, l * U, JV, i % 3 === 1 ? ['#d98ab0', '#e8a86a', '#b79ae0'][i % 3 ? (i >> 1) % 3 : 0] : null)); g.restore();
    // le réseau de branches du fond : chaque branche praticable y est rattachée (rien ne flotte)
    const back = '#6d4b5c', back2 = '#7d5865';
    const net = [
      [[7.02, 5.2], [7, 6.2], [7.2, 6.8], [7.7, 7.6], 26, 8], [[7.02, 5.2], [7, 6.3], [6.6, 6.9], [6.1, 7.5], 26, 7],
      [[7.05, 2.7], [6.75, 3.75], [6.1, 3.72], [4.1, 3.9], 52, 12], [[7.05, 3.8], [6.8, 4.7], [6.1, 4.78], [4.3, 4.45], 42, 9], [[5.2, 4.75], [4.2, 5.2], [3.4, 5.7], [1.8, 5.88], 18, 9],
      [[4.4, 3.85], [3.9, 3.6], [3.4, 3.8], [2.3, 3.88], 16, 9], [[6.95, 2.7], [7.25, 3.75], [8.1, 3.7], [9.45, 3.88], 52, 12], [[6.95, 3.9], [7.2, 4.8], [8.2, 4.62], [10.2, 4.88], 42, 11],
      [[10, 4.85], [10.6, 4.6], [11, 4.9], [12.1, 4.5], 14, 8], [[9.3, 3.85], [9.9, 3.9], [10.5, 3.8], [11.45, 3.4], 15, 8],
      [[3.7, .5], [3.3, 1.5], [2.9, 2], [3.2, 2.5], 26, 9], [[3.9, .4], [3.9, 1.5], [4.2, 1.7], [4.9, 1.9], 26, 9], [[4.6, 1.85], [4.75, 2.1], [4.8, 2.4], [5.1, 2.82], 14, 7], [[3.2, 2.4], [3.4, 2.6], [3.6, 2.8], [4.05, 3.1], 14, 7],
      [[10.2, .5], [10.3, 1.4], [10, 1.7], [9.1, 1.9], 26, 9], [[11.2, .8], [11.1, 2.1], [10.6, 2.6], [9.4, 2.88], 26, 9], [[11, 2.1], [11.1, 2.5], [11.2, 2.7], [11.7, 2.88], 16, 8],
    ];
    net.forEach((b, i) => bough(g, b.slice(0, 4).map(([x, k]) => pt(x, k)), b[4], b[5], i % 2 ? back : back2, r));
    bough(g, [pt(7, 1.8), pt(6.93, 3.6), pt(7.08, 4.8), pt(7, 6.1)], 104, 24, '#76535f', r);   // le tronc du fond, par-dessus les départs de branches
    // petits rameaux et feuilles sombres le long du réseau
    for (const b of net) for (let i = 0; i < 4; i++) { const t = .3 + r() * .7, P4 = b.slice(0, 4).map(([x, k]) => pt(x, k)), u = 1 - t, c = [0, 1].map(j => u * u * u * P4[0][j] + 3 * u * u * t * P4[1][j] + 3 * u * t * t * P4[2][j] + t * t * t * P4[3][j]); for (let k = 0; k < 4; k++) leaf(g, c[0], c[1], 16 + r() * 12, r() * 6.3, ['#6b6a58', '#5d5f55', '#77735a'][k % 3]); }
    // les deux grandes branches qui portent les nids (marqueur jaune du dessin), depuis le bas du tronc
    for (const s of [-1, 1]) {
      const X = d => cx + s * d * U;
      bough(g, [[X(.1), L(-.7)], [X(2.6), L(.1)], [X(4), L(.7)], [X(6.75), L(2.75)]], 118, 58, '#50323f');
      const big = bough(g, [[X(.1), L(-.55)], [X(2.6), L(.25)], [X(4), L(.85)], [X(6.75), L(2.85)]], 84, 40, '#75505a', r);
      for (let i = 0; i < 26; i++) { const t = .2 + r() * .78, [x, y] = big.q(t); leaf(g, x + (r() - .5) * 20, y + 20 + r() * 14, 16 + r() * 12, Math.PI / 2 + (r() - .5) * 2, ['#6d7a4c', '#5b6b45', '#7e8a52'][i % 3]); }
    }
    // l'intérieur des nids, dans l'ombre du feuillage
    for (const side of [-1, 1]) {
      const x = side < 0 ? 0 : W, sh = g.createLinearGradient(x, 0, x - side * 1.45 * U, 0); sh.addColorStop(0, 'rgba(38,26,42,.95)'); sh.addColorStop(.6, 'rgba(58,36,46,.8)'); sh.addColorStop(1, 'rgba(70,44,48,0)');
      g.fillStyle = sh; g.fillRect(side < 0 ? 0 : W - 1.45 * U, L(4) - 30, 1.45 * U, U + 34);
      for (let i = 0; i < 26; i++) leaf(g, x - side * r() * 1.1 * U, L(3.05 + r() * .9), 24, r() * 6.3, ['#46384a', '#503f4c', '#3d3044'][i % 3]);
    }
  };
  m.paintFore = g => {
    const r = mulberry32(8);
    // le tronc : écorce crevassée, racines des moignons, sommet creux
    const y0 = L(3), x0 = 6.5 * U, x1 = 7.5 * U;
    const tr = g.createLinearGradient(x0, 0, x1, 0); tr.addColorStop(0, '#8d5d38'); tr.addColorStop(.35, '#bf8a55'); tr.addColorStop(.65, '#a87445'); tr.addColorStop(1, '#6b4128');
    const trunk = () => { g.beginPath(); g.moveTo(x0, y0 + 6); g.quadraticCurveTo(x0 + 1, y0, x0 + 8, y0); g.lineTo(x1 - 8, y0); g.quadraticCurveTo(x1 - 1, y0, x1, y0 + 6); g.lineTo(x1, L(1.1)); g.quadraticCurveTo(x1 + 8, L(.4), x1 + 60, m.H + 20); g.lineTo(x0 - 60, m.H + 20); g.quadraticCurveTo(x0 - 8, L(.4), x0, L(1.1)); g.closePath(); };
    trunk(); g.save(); g.fillStyle = tr; g.fill(); g.clip();
    for (let i = 0; i < 15; i++) { const x = x0 - 6 + i * 8 + r() * 4; g.strokeStyle = i % 3 ? 'rgba(60,32,18,.4)' : 'rgba(255,224,170,.2)'; g.lineWidth = 1.5 + r() * 2; g.beginPath(); g.moveTo(x, y0 + 14 + r() * 30); for (let y = y0 + 60; y < m.H + 60; y += 46) g.quadraticCurveTo(x + (r() - .5) * 14, y - 22, x + (r() - .5) * 7 + (x - cx) * Math.max(0, y - L(1)) / 420, y); g.stroke(); }
    const fade = g.createLinearGradient(0, L(1.4), 0, m.H); fade.addColorStop(0, 'rgba(250,214,190,0)'); fade.addColorStop(1, 'rgba(236,190,176,.55)'); g.fillStyle = fade; g.fillRect(x0 - 90, L(1.4), 280, m.H);
    g.restore(); g.strokeStyle = BARK.line; g.lineWidth = 2.4; trunk(); g.stroke();
    // l'entrée creuse, d'où sort l'épervier : une cavité sous le rebord, avec deux plumes accrochées
    g.fillStyle = '#6b4128'; g.beginPath(); g.ellipse(cx, L(2.42), 31, 38, 0, 0, Math.PI * 2); g.fill();
    const hole = g.createRadialGradient(cx, L(2.35), 4, cx, L(2.42), 34); hole.addColorStop(0, '#150c14'); hole.addColorStop(1, '#3a2222'); g.fillStyle = hole; g.beginPath(); g.ellipse(cx, L(2.42), 24, 31, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = BARK.line; g.lineWidth = 1.8; g.stroke();
    g.strokeStyle = 'rgba(255,224,170,.35)'; g.lineWidth = 2; g.beginPath(); g.ellipse(cx, L(2.42), 29, 36, 0, Math.PI * 1.1, Math.PI * 1.8); g.stroke();
    leaf(g, cx + 22, L(2.16), 22, 1.9, '#d9d2c4'); leaf(g, cx + 26, L(2.2), 18, 1.4, '#a99a88');
    // un champignon en console et de la mousse au pied du creux
    for (const [x, k, s] of [[x0 + 13, 1.62, 1], [x0 + 20, 1.48, .8], [x1 - 14, 1.3, .9]]) { g.fillStyle = '#e8a25c'; g.beginPath(); g.ellipse(x, L(k), 13 * s, 6 * s, 0, Math.PI, 0); g.fill(); g.fillStyle = '#fbe3bd'; g.beginPath(); g.ellipse(x, L(k), 13 * s, 3 * s, 0, 0, Math.PI); g.fill(); g.strokeStyle = BARK.line; g.lineWidth = 1.2; g.beginPath(); g.ellipse(x, L(k), 13 * s, 6 * s, 0, Math.PI, 0); g.stroke(); }
    g.strokeStyle = '#a9cf5f'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 + 7, y0 + 3); g.lineTo(x1 - 7, y0 + 3); g.stroke(); g.strokeStyle = 'rgba(246,255,205,.85)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x0 + 8, y0 + 1); g.lineTo(x1 - 8, y0 + 1); g.stroke();
    for (const s of m.solids) if (s.mat === 'post') paintPost(g, r, s.x, s.y + 6, s.y + s.h + 6);
    // branches praticables
    for (const sl of [...m.slopes].reverse()) paintBranch(g, r, sl.x1, sl.y1, sl.x2, sl.y2, { t: TH + (sl.t - TH) * .7 });
    for (const w of m.polys) paintBranch(g, r, ...w.verts[0], ...w.verts[1], { t: TH + (w.t - TH) * .7, wall: true });
    for (const s of m.solids) if (s.mat === 'branch') paintBranch(g, r, s.x, s.y, s.x + s.w, s.y);
    // un peu de jungle dans les deux coins du bas seulement : le reste est laissé libre
    const JF = ['#4f8a3e', '#3f7436', '#67a04a', '#356330'], low = k => dusk(JF[k % 4], .34);
    for (const s of [-1, 1]) {
      const X = d => s < 0 ? d * U : W - d * U, out = a => s < 0 ? a : Math.PI - a, F = [0, 1, 2, 3].map(low);
      fern(g, r, X(-.1), m.H + 26, 128, 7, out(-1.5), out(-.12), F);
      for (const [x, y, l, a] of [[-.05, .95, 78, -.7], [-.05, .55, 96, -.3]]) bigLeaf(g, X(x), L(y), l, out(a), low(l % 4), true);
    }
    // lianes sous les plus hautes branches et petites plantes accrochées (toujours sous les branches : le dessus reste lisible)
    for (const [x, k, l] of [[1.95, 6, 34], [2.8, 6, 52], [6.4, 6, 44], [7.6, 6, 58], [9, 5, 40], [10.1, 5, 30], [11.2, 5, 40], [2.4, 4, 40], [4.2, 4, 46], [5.6, 4, 34], [7.7, 4, 30], [9.4, 4, 46], [5.85, 1, 36], [4.2, 1, 44], [8.1, 1, 40]]) vine(g, r, x * U, L(k) + TH, l, LEAF, r() < .45 ? ['#e58ab4', '#f0a85c', '#c3a0ee'][Math.floor(r() * 3)] : null);
    // les deux nids : feuillage au-dessus, brindilles tressées dessous
    for (const side of [-1, 1]) {
      const X = d => side < 0 ? d * U : W - d * U;
      g.fillStyle = '#2f2f3a'; g.fillRect(side < 0 ? -4 : W - (NEST_IN - .1) * U, -4, (NEST_IN - .1) * U + 4, L(4) - 2);
      for (let k = 8.3; k > 4.1; k -= .42) foliage(g, r, X(.5), L(k), .62 * U, .32 * U, 46, LEAF, 27, x => .62 - .5 * Math.min(1, Math.max(0, (side < 0 ? x : W - x) / (1.3 * U))));
      g.save(); g.beginPath(); g.rect(0, L(3), W, 90); g.clip();
      const bw = NEST * U, x = X(.72), y = L(3);
      g.fillStyle = '#6a4426'; g.beginPath(); g.ellipse(x, y, bw * .54, 52, 0, 0, Math.PI); g.fill();
      const tw = ['#b98a55', '#8f6338', '#d6ab70', '#6f4a2a', '#a47845'];
      for (let i = 0; i < 95; i++) { const a = r() * .92 + .04, px = x - bw * .54 + a * bw * 1.08, dep = Math.sqrt(Math.max(0, 1 - ((px - x) / (bw * .54)) ** 2)) * 50, py = y + 2 + r() * dep * .92; g.strokeStyle = tw[i % 5]; g.lineWidth = 1.6 + r() * 1.8; const l = 20 + r() * 26, t = (px - x) / bw * -1.1 + (r() - .5) * .5; g.beginPath(); g.moveTo(px - Math.cos(t) * l / 2, py - Math.sin(t) * l / 2); g.quadraticCurveTo(px, py + 5, px + Math.cos(t) * l / 2, py + Math.sin(t) * l / 2); g.stroke(); }
      g.restore();
      // rebord : net et clair, c'est là qu'on se pose
      const e0 = side < 0 ? 0 : W - bw; g.strokeStyle = BARK.line; g.lineWidth = 9; g.beginPath(); g.moveTo(e0 + 3, y + 5); g.lineTo(e0 + bw - 3, y + 5); g.stroke(); g.strokeStyle = '#e0b87c'; g.lineWidth = 6; g.stroke();
      g.strokeStyle = '#8f6338'; g.lineWidth = 1.5; for (let q = e0 + 6; q < e0 + bw - 8; q += 11) { g.beginPath(); g.moveTo(q, y + 2); g.lineTo(q + 7, y + 8); g.stroke(); }
      for (let i = 0; i < 5; i++) leaf(g, X(NEST - .12 - r() * .3), y + 16 + r() * 22, 15 + r() * 8, side < 0 ? .5 + r() : 2.6 - r(), LEAF[i % 4]);
    }
  };
  /* ---------- petits détails animés ---------- */
  const caterpillar = (c, x1, x2, y, t) => {   // une chenille qui se promène sur sa branche
    const span = x2 - x1, u = (t * 9) % (span * 2), back = u > span, x = x1 + (back ? span * 2 - u : u), d = back ? -1 : 1;
    for (let i = 5; i >= 0; i--) { const h = Math.max(0, Math.sin(t * 5 - i * .9)) * 3; c.fillStyle = i % 2 ? '#c8dc4a' : '#9cc43c'; c.strokeStyle = '#3d5a1e'; c.lineWidth = 1; c.beginPath(); c.arc(x - d * i * 4.6, y - 4 - h, 3.8, 0, Math.PI * 2); c.fill(); c.stroke(); }
    const hy = y - 5 - Math.max(0, Math.sin(t * 5)) * 3; c.fillStyle = '#e2773f'; c.beginPath(); c.arc(x + d * 4, hy, 4.4, 0, Math.PI * 2); c.fill(); c.stroke(); c.fillStyle = '#1d1420'; c.beginPath(); c.arc(x + d * 5.6, hy - 1, 1.1, 0, Math.PI * 2); c.fill();
    c.beginPath(); c.moveTo(x + d * 3, hy - 4); c.lineTo(x + d * 2, hy - 8); c.moveTo(x + d * 5, hy - 4); c.lineTo(x + d * 6.5, hy - 8); c.stroke();
  };
  const spider = (c, x, y, t) => { const l = 34 + Math.sin(t * .7) * 14; c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 1; c.beginPath(); c.moveTo(x, y); c.lineTo(x, y + l); c.stroke(); c.strokeStyle = '#241826'; c.lineWidth = 1.2; for (const s of [-1, 1]) for (let i = 0; i < 3; i++) { c.beginPath(); c.moveTo(x, y + l + 3); c.quadraticCurveTo(x + s * 6, y + l - 3 + i * 3, x + s * 7, y + l + 3 + i * 3); c.stroke(); } c.fillStyle = '#3a2636'; c.beginPath(); c.arc(x, y + l + 4, 4, 0, Math.PI * 2); c.fill(); };
  const ladybird = (c, x, y, t) => { const X = x + Math.sin(t * .35) * 22, d = Math.cos(t * .35) > 0 ? 1 : -1; c.fillStyle = '#241826'; c.beginPath(); c.arc(X + d * 4.5, y - 3, 2.4, 0, Math.PI * 2); c.fill(); c.fillStyle = '#e2493a'; c.beginPath(); c.arc(X, y - 1, 5, Math.PI, 0); c.fill(); c.fillStyle = '#241826'; for (const k of [-2, 1.6]) { c.beginPath(); c.arc(X + k, y - 3.4, 1, 0, Math.PI * 2); c.fill(); } };
  // la chouette du tronc : elle suit des yeux l'épervier (le premier, tant qu'il est là), penche la tête et cligne
  const owl = (c, x, y) => {
    const h = G && G.players && G.mode === ModeEpervier ? G.players.find(p => p.origin) : null, blink = T % 5 < .16 || (T % 11 > 6 && T % 11 < 6.12);
    let dx = Math.sin(T * .6), dy = 0; if (h) { const hx = h.x + PW / 2 - x, hy = h.y + PH / 2 - y, d = Math.hypot(hx, hy) || 1, k = Math.min(1, d / 60); dx = hx / d * k; dy = hy / d * k; }
    c.save(); c.beginPath(); c.ellipse(x, L(2.42), 23, 30, 0, 0, Math.PI * 2); c.clip(); c.translate(x, y + 5); c.rotate(dx * .1);
    c.fillStyle = '#7b5b45'; c.beginPath(); c.ellipse(0, 18, 20, 26, 0, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#a5826a'; c.beginPath(); c.moveTo(-16, -17); c.quadraticCurveTo(-8, -13, 0, -13); c.quadraticCurveTo(8, -13, 16, -17); c.quadraticCurveTo(20, 6, 0, 13); c.quadraticCurveTo(-20, 6, -16, -17); c.fill();
    c.fillStyle = '#e9d6bd'; for (const s of [-1, 1]) { c.beginPath(); c.arc(s * 7.4, -2, 8.2, 0, Math.PI * 2); c.fill(); }
    c.strokeStyle = 'rgba(90,60,40,.45)'; c.lineWidth = 1; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(-8 + (i % 3) * 8, 19 + Math.floor(i / 3) * 6, 3, 0, Math.PI); c.stroke(); }
    for (const s of [-1, 1]) {
      if (blink) { c.strokeStyle = '#4a3024'; c.lineWidth = 1.8; c.beginPath(); c.arc(s * 7.4, -3, 4.6, .3, Math.PI - .3); c.stroke(); continue; }
      c.fillStyle = '#ffc93c'; c.beginPath(); c.arc(s * 7.4, -2, 6, 0, Math.PI * 2); c.fill(); c.strokeStyle = '#4a3024'; c.lineWidth = 1.2; c.stroke();
      c.fillStyle = '#160c12'; c.beginPath(); c.arc(s * 7.4 + dx * 2.5, -2 + dy * 2.5, 3.2, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(s * 7.4 + dx * 2.5 - 1, -3.2 + dy * 2.5, 1, 0, Math.PI * 2); c.fill();
    }
    c.fillStyle = '#e08a35'; c.beginPath(); c.moveTo(-2.6, 2); c.lineTo(2.6, 2); c.lineTo(0, 8); c.closePath(); c.fill(); c.restore();
  };
  const flies = Array.from({ length: 16 }, (_, i) => ({ x: (1.8 + (i * 2.47) % 10.4) * U, y: L(1.2 + (i * 1.37) % 5.6), p: i * 1.7 }));
  const falling = Array.from({ length: 9 }, (_, i) => ({ x: (1.7 + i * 1.22) * U, v: 22 + (i * 7) % 15, p: i * 97, c: ['#e0a04a', '#c9743c', '#a9bf52'][i % 3] }));
  m.dynBack = c => {
    for (const f of falling) { const y = (T * f.v + f.p) % (m.H + 40) - 20; leaf(c, f.x + Math.sin(T * .9 + f.p) * 24, y, 11, Math.sin(T * 1.3 + f.p) * 1.4, f.c); }
    for (const f of flies) { const a = .35 + .35 * Math.sin(T * 2 + f.p * 3), x = f.x + Math.sin(T * .5 + f.p) * 26, y = f.y + Math.cos(T * .7 + f.p) * 16; c.fillStyle = `rgba(255,240,150,${a * .3})`; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill(); c.fillStyle = `rgba(255,250,200,${a + .2})`; c.beginPath(); c.arc(x, y, 1.9, 0, Math.PI * 2); c.fill(); }
  };
  m.dynFront = c => {
    caterpillar(c, 9.45 * U, 10.05 * U, L(3), T); ladybird(c, 5.6 * U, L(5), T); spider(c, 9.1 * U, L(4) + TH, T);
    owl(c, cx, L(2.4));
    for (const [i, col] of [[0, '#5ab0e8'], [1, '#f0a04a'], [2, '#e58ab4']]) {   // papillons
      const x = (3 + i * 3.7) * U + Math.sin(T * .31 + i * 2) * 130, y = L(3.4 + (i % 2) * 2) + Math.sin(T * .83 + i) * 46, f = Math.abs(Math.sin(T * 9 + i)) * .85 + .15;
      c.fillStyle = col; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(x + s * 4 * f, y - 2, 5 * f, 5, s * .5, 0, Math.PI * 2); c.ellipse(x + s * 3 * f, y + 4, 3.4 * f, 3.6, 0, 0, Math.PI * 2); c.fill(); } c.fillStyle = '#241826'; c.fillRect(x - .8, y - 5, 1.6, 11);
    }
  };
  return m;
}

/* ---------- éléments qui bougent (appelés par world-draw.js) ---------- */
// la branche qui monte et descend : suspendue à deux lianes
export function drawLiftBranch(c, s) {
  c.strokeStyle = '#5d7a3a'; c.lineWidth = 3; for (const x of [s.x + 9, s.x + s.w - 9]) { c.beginPath(); c.moveTo(x + 3, -20); c.quadraticCurveTo(x - 4, s.y / 2, x, s.y + 3); c.stroke(); }
  paintBranch(c, mulberry32(5), s.x, s.y, s.x + s.w, s.y);
}
// la planche du nid de départ : elle se déplie du nid au début de la manche, et se replie quand le côté change
export function drawPlank(c, s) {
  const want = G && G.ep && s.side === (G.ep.dir > 0 ? 'L' : 'R') && G.players.some(p => !p.hawk && !p.gone) && (settings.epRound || 30) - G.ep.time < ModeEpervier.PUSH_T + 1.5 ? 1 : 0; s.k = s.k === undefined ? want : s.k + (want - s.k) * .14; if (s.k < .03) return;
  const d = s.side === 'L' ? 1 : -1, x0 = s.side === 'L' ? s.x : s.x + s.w, w = s.w * s.k;
  c.save(); c.translate(x0, s.y); c.scale(d, 1);
  c.strokeStyle = '#6d5a34'; c.lineWidth = 2.5; for (const x of [8, w - 7]) { c.beginPath(); c.moveTo(x, 6); c.quadraticCurveTo(x - 10, 26, -4, 34); c.stroke(); }
  for (let i = 0, n = 5, q = w / 5; i < n; i++) { c.fillStyle = i % 2 ? '#c79257' : '#d6a468'; c.strokeStyle = BARK.line; c.lineWidth = 1.6; c.beginPath(); c.roundRect(i * q + .8, 0, q - 1.4, s.h - 2, 2.5); c.fill(); c.stroke(); c.fillStyle = 'rgba(255,236,190,.55)'; c.fillRect(i * q + 2.4, 1.6, q - 4.6, 2); }
  c.strokeStyle = '#7fa04a'; c.lineWidth = 2.4; c.beginPath(); c.moveTo(0, s.h * .55); c.lineTo(w, s.h * .55); c.stroke();
  c.restore();
}
// l'entrée d'un nid : lianes en haut ; pendant le compte à rebours, deux rameaux croisés ferment le nid de départ
export function drawNestGate(c, s) {
  const start = G && G.ep && s.side === (G.ep.dir > 0 ? 'L' : 'R'), shut = start && G.state === 'countdown', d = s.side === 'L' ? 1 : -1, xi = s.side === 'L' ? s.x : s.x + s.w;
  for (let i = 0; i < 3; i++) { const x = xi + d * (3 + i * 7), l = 13 + (i * 5) % 9, sw = Math.sin(T * 1.6 + i) * 2; c.strokeStyle = '#4f7a35'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(x, s.y - 6); c.quadraticCurveTo(x, s.y + l * .5, x + sw, s.y + l); c.stroke(); leaf(c, x + sw, s.y + l - 3, 9, 1.3 + sw * .1, LEAF[i]); }
  if (!shut) return;
  const x = s.x + s.w / 2, y = s.y;
  for (const [a, b] of [[-9, 9], [9, -9]]) { c.lineCap = 'round'; c.strokeStyle = BARK.line; c.lineWidth = 8; c.beginPath(); c.moveTo(x + a, y); c.quadraticCurveTo(x + a * .2, y + 50, x + b, y + s.h); c.stroke(); c.strokeStyle = BARK.base; c.lineWidth = 5; c.stroke(); }
  for (let i = 0; i < 7; i++) leaf(c, x + (i % 2 ? 4 : -4), y + 10 + i * 13, 14, i % 2 ? -.5 : Math.PI + .5, LEAF[i % 4]);
}
// la branche feuillue qui vide le nid au bout de 10 s
export function drawBough(c, s) {
  const d = s.side === 'L' ? 1 : -1; if (s.side === 'L' ? s.x + s.w <= 0 : s.x >= G.map.W) return;
  const tip = s.side === 'L' ? s.x + s.w : s.x, root = tip - d * s.w, y = s.y + s.h / 2, w = Math.sin(T * 14) * 1.2, r = mulberry32(31);
  c.save(); c.beginPath(); c.rect(Math.min(tip, root), s.y - 2, s.w, s.h + 4); c.clip();
  for (const [dy0, dy1, k] of [[0, 0, 20], [-14, -36, 9], [14, 36, 9]]) { c.lineCap = 'round'; for (const [col, e] of [[BARK.line, 4], [BARK.base, 0]]) { c.strokeStyle = col; c.lineWidth = k + e; c.beginPath(); c.moveTo(root, y + dy0); c.quadraticCurveTo((root + tip) / 2, y + dy0 * .4, tip - d * 10, y + dy1 + w); c.stroke(); } }
  for (let i = 0; i < 46; i++) { const t = r(), x = root + (tip - root) * (.1 + t * .85), yy = s.y + 6 + r() * (s.h - 12); leaf(c, x, yy + w, 20 + r() * 9, (d > 0 ? 0 : Math.PI) + (r() - .5) * 2, LEAF[i % 4]); }
  c.restore();
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_EPERVIER = { id: 'epervier', name: 'Le Grand Arbre', skin: 'bird', thumbY: 0.5, build: () => decorEpervier(mapEpervier()) };
