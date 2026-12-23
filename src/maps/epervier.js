import { G, settings } from '../core/state.js';
import { ModeEpervier } from '../modes/epervier.js';
import { P, S, addS, newMap } from './kit.js';
import { T } from '../game/loop.js';
import { TH, U } from '../core/config.js';
import { hexRgb, mulberry32 } from '../core/util.js';
import { oscMover } from '../engine/world.js';
/* =========================================================
   3. L'ÉPERVIER — « Le Grand Arbre » (14 × 8,8 unités), d'après le dessin de Clément
   On est dans les airs, dans un arbre. Deux nids (x 0 → 1,5 et 12,5 → 14), le tronc au centre d'où sort l'épervier,
   et un réseau de branches entre les deux. Devant les nids : le vide (l'épervier ne peut pas y camper).
   Il n'y a pas de sol : qui tombe est ramené au centre, sur le tronc (voir le mode).
   Toutes les pentes ont la même inclinaison : 1 étage pour 1,5 case.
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
  const B = (x1, x2, k) => P(m, x1, x2, k, 'branch', np), R = (x1, k1, x2, k2) => S(m, x1, k1, x2, k2, 'branch');
  // le tronc : son sommet creux (étage 3) est le point de départ de l'épervier et le point de retour de ceux qui tombent
  addS(m, { x: 6.5 * U, y: L(3), w: U, h: m.H - L(3), kind: 'plat', mat: 'trunk', ...np });
  B(6, 6.5, 2); B(7.5, 8, 2);                       // deux moignons de branche, un de chaque côté du tronc
  // à gauche du tronc
  R(2.25, 2, 3.75, 3); R(4.25, 3, 5, 2.5);
  B(3.75, 5, 2);
  B(2.25, 3.5, 4); B(4, 5.75, 4);
  R(4.25, 4.5, 5, 5); B(5, 6.25, 5);
  B(1.75, 3, 6);
  // la branche qui monte et descend, en haut à gauche (un peu sous l'étage 6 → étage 6,6)
  m.lift = addS(m, { x: 3.5 * U, y: L(5.75), w: 0.5 * U, h: TH, kind: 'plat', mat: 'liftbranch', dyn: true });
  oscMover(m.lift, 0, -0.85 * U, 5); m.movers.push(m.lift);
  // au centre, tout en haut
  B(6.25, 7.75, 6);
  // à droite du tronc
  B(8.5, 9.75, 2); B(9.25, 11.75, 3);
  B(7.5, 9.5, 4); R(7, 4 + 1 / 3, 8, 5);
  R(10, 4.5, 11.5, 3.5);
  B(8.75, 10.25, 5); B(10.75, 11.5, 5); R(11.5, 5, 12.25, 4.5);
  // perles : seulement de tout en bas à tout en haut, contre le tronc, pareilles des deux côtés
  const pearl = (x1, x2) => ({ a: { x: x1 * U, y: L(2) }, b: { x: x2 * U, y: L(6) }, style: 'ring' });
  m.orbSets = { L: pearl(6.25, 6.5), R: pearl(7.75, 7.5) };
  m.orbPairs = [m.orbSets.L, m.orbSets.R];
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
  // liseré clair et mousse : le dessus se lit d'un coup d'œil
  g.lineCap = 'round'; g.strokeStyle = '#a9cf5f'; g.lineWidth = 4; g.beginPath(); g.moveTo(x1 + 4, at(4 / w) + 2); g.lineTo(x2 - 4, at(1 - 4 / w) + 2); g.stroke();
  g.fillStyle = '#8fbb4c'; for (let x = x1 + 8; x < x2 - 8; x += 9 + r() * 12) { const t = (x - x1) / w; g.beginPath(); g.ellipse(x, at(t) + 4, 4 + r() * 3, 2.5 + r() * 2, 0, 0, Math.PI * 2); g.fill(); }
  g.strokeStyle = 'rgba(246,255,205,.85)'; g.lineWidth = 1.4; g.beginPath(); g.moveTo(x1 + 5, at(5 / w) + 1); g.lineTo(x2 - 5, at(1 - 5 / w) + 1); g.stroke();
}
// une grosse branche effilée le long d'une courbe de Bézier (p : 4 points en pixels)
function bough(g, p, w0, w1, col) {
  const q = t => { const u = 1 - t; return [0, 1].map(i => u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i]); };
  const N = 26, a = [], b = [];
  for (let i = 0; i <= N; i++) { const t = i / N, [x, y] = q(t), [x2, y2] = q(Math.min(1, t + .01)), [x0, y0] = q(Math.max(0, t - .01)), l = Math.hypot(x2 - x0, y2 - y0) || 1, w = (w0 + (w1 - w0) * t) / 2, nx = -(y2 - y0) / l * w, ny = (x2 - x0) / l * w; a.push([x + nx, y + ny]); b.push([x - nx, y - ny]); }
  g.fillStyle = col; g.beginPath(); a.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); b.reverse().forEach(([x, y]) => g.lineTo(x, y)); g.closePath(); g.fill();
  return { q, top: a[0][1] < b[N][1] ? a : b.reverse() };
}

/* ---------- décor ---------- */
export function decorEpervier(m) {
  const L = m.L, W = m.W, cx = 7 * U;
  m.paintFar = g => {
    const rnd = mulberry32(44);
    const gr = g.createLinearGradient(0, 0, 0, m.H);
    gr.addColorStop(0, '#2a2b5a'); gr.addColorStop(.35, '#8a5a8e'); gr.addColorStop(.62, '#e39a7c'); gr.addColorStop(.85, '#f6c896'); gr.addColorStop(1, '#f9dcaa');
    g.fillStyle = gr; g.fillRect(0, 0, m.W, m.H);
    for (let i = 0; i < 70; i++) { const y = rnd() * 2.4 * U; g.fillStyle = `rgba(255,255,255,${(0.5 - y / (2.4 * U) * 0.45) * (0.4 + rnd() * 0.6)})`; g.beginPath(); g.arc(rnd() * m.W, y, 0.6 + rnd() * 1.2, 0, Math.PI * 2); g.fill(); }
    // soleil : un halo doux, sans contour
    const sx = 7.2 * U, sy = L(1.9);
    const halo = g.createRadialGradient(sx, sy, 10, sx, sy, 5 * U); halo.addColorStop(0, 'rgba(255,246,214,.95)'); halo.addColorStop(.06, 'rgba(255,236,196,.85)'); halo.addColorStop(.18, 'rgba(255,205,160,.35)'); halo.addColorStop(1, 'rgba(255,190,150,0)');
    g.fillStyle = halo; g.fillRect(0, 0, m.W, m.H);
    // nuages étirés, faits de nombreuses touches transparentes
    const cloud = (cx, cy, w, h, a) => { for (let i = 0; i < 40; i++) { const t = rnd(), x = cx + (t - .5) * w, y = cy + (rnd() - .5) * h * (1 - Math.abs(t - .5) * 1.4), r = h * (.35 + rnd() * .5); const c = g.createRadialGradient(x, y, 0, x, y, r * 1.6); c.addColorStop(0, `rgba(255,222,214,${a})`); c.addColorStop(1, 'rgba(255,222,214,0)'); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 1.8, r, 0, 0, Math.PI * 2); g.fill(); } };
    cloud(2.0 * U, 1.4 * U, 3.2 * U, 50, .12); cloud(9.4 * U, 1.05 * U, 2.6 * U, 40, .1); cloud(11.6 * U, 2.4 * U, 3.0 * U, 46, .1); cloud(5.2 * U, 2.8 * U, 2.2 * U, 30, .08);
    // crêtes naturelles : bruit fractal (déplacement du point milieu)
    const ridge = (n, rough, seed) => { const r = mulberry32(seed), pts = new Array(n + 1).fill(0); let step = n, amp = 1; pts[0] = r() - .5; pts[n] = r() - .5; while (step > 1) { const h = step / 2; for (let i = h; i < n; i += step) pts[i] = (pts[i - h] + pts[i + h]) / 2 + (r() - .5) * amp; amp *= rough; step = h; } return pts; };
    const range = (base, amp, seed, rough, top, bot, snow) => {
      const n = 256, pts = ridge(n, rough, seed), yAt = i => base - (pts[i] + .5) * amp;
      const gg = g.createLinearGradient(0, base - amp, 0, base + 40); gg.addColorStop(0, top); gg.addColorStop(1, bot);
      g.fillStyle = gg; g.beginPath(); g.moveTo(0, m.H); for (let i = 0; i <= n; i++) g.lineTo(i / n * m.W, yAt(i)); g.lineTo(m.W, m.H); g.closePath(); g.fill();
      if (snow) { g.save(); g.clip(); g.fillStyle = 'rgba(255,236,230,.55)'; g.beginPath(); for (let i = 0; i <= n; i++) g.lineTo(i / n * m.W, yAt(i) + 4); for (let i = n; i >= 0; i--) g.lineTo(i / n * m.W, Math.max(yAt(i) + 4, base - amp * .62 + Math.sin(i * 1.7) * 6)); g.closePath(); g.fill(); g.restore(); }
      const hz = g.createLinearGradient(0, base - amp * .3, 0, base + 60); hz.addColorStop(0, 'rgba(246,190,160,0)'); hz.addColorStop(1, 'rgba(246,190,160,.4)'); g.fillStyle = hz; g.fillRect(0, base - amp * .3, m.W, m.H);
    };
    range(L(2.2), 2.2 * U, 7, .56, '#9b6a92', '#b98aa0', true);
    range(L(1.3), 1.4 * U, 19, .6, '#7a4f7c', '#956a8c', false);
    // forêt : sapins irréguliers et feuillus, en deux rangées voilées
    const pine = (x, y, h, col) => { g.fillStyle = col; const w = h * .34; g.fillRect(x - 1.5, y - h * .25, 3, h * .25); g.beginPath(); g.moveTo(x, y - h); for (let i = 1; i <= 4; i++) { const yy = y - h + h * i / 4 * .85, ww = w * i / 4; g.lineTo(x + ww, yy); g.lineTo(x + ww * .45, yy - 2); } for (let i = 4; i >= 1; i--) { const yy = y - h + h * i / 4 * .85, ww = w * i / 4; g.lineTo(x - ww * .45, yy - 2); g.lineTo(x - ww, yy); } g.closePath(); g.fill(); };
    const leafy = (x, y, r, col) => { g.fillStyle = col; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + (rnd() - .5) * r * 1.2, y - r - rnd() * r * .7, r * (.5 + rnd() * .4), 0, Math.PI * 2); g.fill(); } g.fillRect(x - 2, y - r * .8, 4, r * .8); };
    for (let x = -10; x < m.W + 20; x += 9 + rnd() * 14) { const y = L(0.55) + rnd() * 12; if (rnd() < .78) pine(x, y, 40 + rnd() * 45, '#6a4470'); else leafy(x, y, 14 + rnd() * 8, '#6a4470'); }
    { const v = g.createLinearGradient(0, L(1.5), 0, L(.7)); v.addColorStop(0, 'rgba(246,190,160,0)'); v.addColorStop(1, 'rgba(246,190,160,.36)'); g.fillStyle = v; g.fillRect(0, L(1.5), m.W, m.H - L(1.5)); }
    for (let x = -10; x < m.W + 20; x += 12 + rnd() * 18) { const y = L(0) + 4; if (rnd() < .75) pine(x, y, 55 + rnd() * 60, '#4e3158'); else leafy(x, y, 18 + rnd() * 10, '#4e3158'); }
    const mist = g.createLinearGradient(0, L(0.6), 0, L(0)); mist.addColorStop(0, 'rgba(250,210,180,0)'); mist.addColorStop(1, 'rgba(250,210,180,.28)'); g.fillStyle = mist; g.fillRect(0, L(0.6), m.W, 0.6 * U);
  };

  m.paintBack = g => {
    const r = mulberry32(77), pt = (x, k) => [x * U, L(k)];
    // brume entre l'arbre et la vallée : on est haut dans les airs
    const mist = g.createLinearGradient(0, L(1.6), 0, m.H); mist.addColorStop(0, 'rgba(250,214,190,0)'); mist.addColorStop(1, 'rgba(250,214,190,.62)'); g.fillStyle = mist; g.fillRect(0, L(1.6), W, m.H - L(1.6));
    // houppier lointain, voilé : l'arbre continue derrière
    g.save(); g.globalAlpha = .34;
    for (const [x, k, rx, ry, n] of [[7, 6.9, 3.6, .75, 210], [4, 6.2, 1.8, .6, 90], [10, 6.2, 1.8, .6, 90], [2.6, 5, 1.2, .5, 50], [11.4, 5.6, 1.2, .5, 50], [7, 5.5, 1.5, .5, 60]]) foliage(g, r, x * U, L(k), rx * U, ry * U, n, LEAF_BACK, 44);
    g.restore();
    // le réseau de branches du fond : chaque branche praticable y est rattachée (rien ne flotte)
    const back = '#6d4b5c', back2 = '#7d5865';
    const net = [
      [[7, 2.2], [6.95, 4], [7.1, 5], [7, 6.0], 62, 24], [[7.02, 5.2], [6.98, 6.2], [7.2, 6.8], [7.6, 7.6], 27, 8], [[7.02, 5.4], [7, 6.4], [6.6, 6.9], [6.2, 7.5], 25, 7],
      [[6.95, 3.1], [6.6, 3.7], [6.1, 3.75], [4.1, 3.9], 34, 12], [[6.9, 4.1], [6.6, 4.7], [6.1, 4.75], [4.3, 4.45], 28, 9], [[5.2, 4.75], [4.2, 5.2], [3.4, 5.7], [1.8, 5.88], 18, 9],
      [[4.4, 3.85], [3.9, 3.6], [3.4, 3.8], [2.3, 3.88], 16, 9], [[7.05, 3.2], [7.4, 3.8], [8.2, 3.7], [9.45, 3.88], 34, 12], [[7.05, 4.2], [7.4, 4.8], [8.2, 4.6], [10.2, 4.88], 28, 12],
      [[10, 4.85], [10.6, 4.6], [11, 4.9], [12.1, 4.5], 14, 8], [[9.3, 3.85], [9.7, 4], [9.9, 4.3], [11.45, 3.4], 15, 8],
      [[3.7, .5], [3.5, 1.7], [3.1, 2.4], [2.4, 2.0], 26, 9], [[3.9, .4], [3.9, 1.5], [4.2, 1.7], [4.9, 1.9], 26, 9], [[4.4, 1.85], [4.3, 2.3], [4.4, 2.7], [4.95, 2.4], 14, 7], [[3.3, 2.4], [3.4, 2.6], [3.5, 2.7], [3.7, 2.85], 14, 7],
      [[9.9, .4], [9.9, 1.5], [9.6, 1.7], [8.6, 1.9], 26, 9], [[11.2, .8], [11.1, 2.1], [10.6, 2.6], [9.4, 2.88], 26, 9], [[11, 2.1], [11.1, 2.5], [11.2, 2.7], [11.7, 2.88], 16, 8],
    ];
    net.forEach((b, i) => bough(g, b.slice(0, 4).map(([x, k]) => pt(x, k)), b[4], b[5], i > 2 && i % 2 ? back : back2));
    // petits rameaux et feuilles sombres le long du réseau
    for (const b of net) for (let i = 0; i < 4; i++) { const t = .3 + r() * .7, P4 = b.slice(0, 4).map(([x, k]) => pt(x, k)), u = 1 - t, c = [0, 1].map(j => u * u * u * P4[0][j] + 3 * u * u * t * P4[1][j] + 3 * u * t * t * P4[2][j] + t * t * t * P4[3][j]); for (let k = 0; k < 4; k++) leaf(g, c[0], c[1], 16 + r() * 12, r() * 6.3, ['#6b6a58', '#5d5f55', '#77735a'][k % 3]); }
    // les deux grandes branches qui portent les nids (marqueur jaune du dessin), depuis le bas du tronc
    for (const s of [-1, 1]) {
      const X = d => cx + s * d * U;
      bough(g, [[X(.1), L(-.7)], [X(2.6), L(.1)], [X(4), L(.7)], [X(6.75), L(2.75)]], 118, 58, '#50323f');
      const big = bough(g, [[X(.1), L(-.55)], [X(2.6), L(.25)], [X(4), L(.85)], [X(6.75), L(2.85)]], 84, 40, '#75505a');
      g.strokeStyle = 'rgba(48,26,38,.5)'; g.lineWidth = 2;
      for (let j = -2; j <= 2; j++) { g.beginPath(); for (let i = 0; i <= 20; i++) { const [x, y] = big.q(.06 + i / 20 * .9); const yy = y + j * 9 * (1 - i / 40) + Math.sin(i * .9 + j * 2) * 2.5; i ? g.lineTo(x, yy) : g.moveTo(x, yy); } g.stroke(); }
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
    // branches praticables
    for (const sl of m.slopes) paintBranch(g, r, sl.x1, sl.y1, sl.x2, sl.y2);
    for (const s of m.solids) if (s.mat === 'branch') paintBranch(g, r, s.x, s.y, s.x + s.w, s.y);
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
  const flies = Array.from({ length: 16 }, (_, i) => ({ x: (1.8 + (i * 2.47) % 10.4) * U, y: L(1.2 + (i * 1.37) % 5.6), p: i * 1.7 }));
  const falling = Array.from({ length: 9 }, (_, i) => ({ x: (1.7 + i * 1.22) * U, v: 22 + (i * 7) % 15, p: i * 97, c: ['#e0a04a', '#c9743c', '#a9bf52'][i % 3] }));
  m.dynBack = c => {
    for (const f of falling) { const y = (T * f.v + f.p) % (m.H + 40) - 20; leaf(c, f.x + Math.sin(T * .9 + f.p) * 24, y, 11, Math.sin(T * 1.3 + f.p) * 1.4, f.c); }
    for (const f of flies) { const a = .35 + .35 * Math.sin(T * 2 + f.p * 3), x = f.x + Math.sin(T * .5 + f.p) * 26, y = f.y + Math.cos(T * .7 + f.p) * 16; c.fillStyle = `rgba(255,240,150,${a * .3})`; c.beginPath(); c.arc(x, y, 8, 0, Math.PI * 2); c.fill(); c.fillStyle = `rgba(255,250,200,${a + .2})`; c.beginPath(); c.arc(x, y, 1.9, 0, Math.PI * 2); c.fill(); }
  };
  m.dynFront = c => {
    caterpillar(c, 10 * U, 11.4 * U, L(3), T); ladybird(c, 5.6 * U, L(5), T); spider(c, 9.1 * U, L(4) + TH, T);
    if (T % 5 > .18) {   // deux yeux dans le creux du tronc, qui clignent
      c.fillStyle = 'rgba(255,214,90,.85)'; for (const s of [-1, 1]) { c.beginPath(); c.ellipse(cx + s * 7, L(2.42), 3.4, 4, 0, 0, Math.PI * 2); c.fill(); } c.fillStyle = '#1a0e14'; for (const s of [-1, 1]) { c.beginPath(); c.arc(cx + s * 7 + Math.sin(T * .6) * 1.3, L(2.42), 1.6, 0, Math.PI * 2); c.fill(); } }
  };
  return m;
}

/* ---------- éléments qui bougent (appelés par world-draw.js) ---------- */
// la branche qui monte et descend : suspendue à deux lianes
export function drawLiftBranch(c, s) {
  c.strokeStyle = '#5d7a3a'; c.lineWidth = 3; for (const x of [s.x + 9, s.x + s.w - 9]) { c.beginPath(); c.moveTo(x + 3, -20); c.quadraticCurveTo(x - 4, s.y / 2, x, s.y + 3); c.stroke(); }
  paintBranch(c, mulberry32(5), s.x, s.y, s.x + s.w, s.y);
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
