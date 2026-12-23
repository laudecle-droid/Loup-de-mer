import { G, settings } from '../core/state.js';
import { ModeEpervier } from '../modes/epervier.js';
import { P, S, Wv, addS, fogOver, newMap, paintSolids } from './kit.js';
import { TH, U, WT } from '../core/config.js';
import { mulberry32 } from '../core/util.js';
/* =========================================================
   3. L'ÉPERVIER (14 × 9 unités)
   Deux niches symétriques (x 0 → 1 et 13 → 14), chacune avec deux sorties : en bas (étage 3) et en haut (étage 6).
   Le départ se fait d'un côté (tiré au sort), l'arrivée de l'autre ; les manches alternent.
   Toutes les pentes ont la même inclinaison : 1 étage pour 1,5 case.
   ========================================================= */
export function mapEpervier() {
  const W = 14, m = newMap({ id: 'epervier', name: 'Le Couchant', skin: 'bird', W: W * U, H: 9 * U, FLOOR: 8.6 * U, edge: '#000' });
  const L = m.L;
  P(m, 0, W, 0, 'grass', { h: 0.4 * U, noPaint: true });
  // les deux niches, l'une miroir de l'autre. Les marches intérieures rentrent dans le mur au bout de 10 s
  // (voir le mode) : on ne peut plus camper dedans, et le bloc pousse dehors ceux qui y sont restés.
  m.steps = { L: [], R: [] }; m.pushers = {};
  for (const side of ['L', 'R']) {
    const X = x => side === 'L' ? x : W - x, PX = (a, b, k, mat, ex) => P(m, Math.min(X(a), X(b)), Math.max(X(a), X(b)), k, mat, ex);
    PX(0, 1, 3, 'block', { h: 3 * U - 2 });                               // socle sous la niche
    PX(0, 1, 8.6, 'block', { h: 0.4 * U, y: 0 });                         // plafond
    Wv(m, X(1), 4, 6, 'block', side === 'L' ? 'R' : 'L');                 // mur entre les deux sorties
    Wv(m, X(1), 7, 8.6, 'block', side === 'L' ? 'R' : 'L');               // mur au-dessus de la sortie du haut
    for (const k of [4, 7]) addS(m, { x: side === 'L' ? U - WT : (W - 1) * U, y: L(k), w: WT, h: U, kind: 'gate', mat: 'gate', dyn: true, side, on: p => ModeEpervier.gate(side, p) });
    // marches à l'intérieur (synchronisées en ligne : elles rentrent et ressortent)
    for (const [a, b, k] of [[0.5, 1, 4], [0, 0.5, 5], [0.5, 1, 6]]) m.steps[side].push(PX(a, b, k, 'stone', { sync: true, dyn: true }));
    PX(1, 2.5, 6, 'stone');                                               // palier devant la sortie du haut
    // le bloc qui pousse : toute la hauteur de la niche, caché derrière le bord de la carte, il avance jusqu'aux portes
    const h = L(3) - 0.4 * U, rest = side === 'L' ? -U : W * U, out = side === 'L' ? -WT : (W - 1) * U + WT;
    m.pushers[side] = addS(m, { x: rest, y: 0.4 * U, w: U, h, kind: 'plat', mat: 'pusher', dyn: true, side, rest, out, update: pusherUpdate });
  }
  // côté gauche (d'après le dessin)
  P(m, 1.75, 2.25, 3, 'stone');                                           // petit palier devant la sortie du bas
  P(m, 1.5, 3.5, 1, 'stone');
  S(m, 1.75, 2, 3.25, 3, 'stone');                                        // pente du bas : de l'étage 2 à l'étage 3
  P(m, 1.75, 3.25, 4, 'stone');
  S(m, 3.5, 3.5, 4.25, 3, 'stone');                                       // petite pente sous l'ouverture
  S(m, 3.75, 4.5, 4.5, 5, 'stone'); P(m, 4.5, 5.5, 5, 'stone');           // la pente du milieu, coupée en bas : on passe entre elle et l'étage 4
  // les plateformes qui descendent (une de chaque côté, en miroir) : tout en haut au début de chaque manche, elles
  // s'abaissent doucement jusqu'à l'étage 5 et ouvrent peu à peu le chemin de la sortie du haut
  m.lifts = [2.75, W - 3.5].map(x => addS(m, { x: x * U, y: L(8.2), w: 0.75 * U, h: TH, kind: 'plat', mat: 'stone', dyn: true, topY: L(8.2), endY: L(5), update: liftUpdate }));
  // centre
  P(m, 4, 7.5, 2, 'stone');
  P(m, 6.25, 8.5, 3, 'stone');                                            // le nid de l'épervier
  P(m, 7, 9, 6, 'stone');
  // côté droit
  P(m, 8.75, 9.75, 5, 'stone');                                           // vers la plateforme qui descend à droite
  P(m, 8, 10.5, 4, 'stone');
  P(m, 10.25, 11.75, 3, 'stone');                                         // couloir vers la sortie du bas à droite
  S(m, 7.75, 1, 9.25, 2, 'stone'); P(m, 9.25, 12.25, 2, 'stone');         // la pente du bas s'arrête à 1 étage du sol : on passe dessous
  P(m, 10.5, 13, 1, 'stone');
  // une paire de perles par manche, selon le côté de départ : du palier du haut de la niche de départ au bas de l'arrivée
  m.orbSets = { L: { a: { x: 1.8 * U, y: L(6) }, b: { x: 12.6 * U, y: L(1) }, style: 'ring' }, R: { a: { x: (W - 1.8) * U, y: L(6) }, b: { x: 1.8 * U, y: L(1) }, style: 'ring' } };
  m.orbPairs = [m.orbSets.L];
  m.hawkSpawn = { x: 7.15 * U, y: L(3) };
  // places de départ (jusqu'à 5 oiseaux) : au sol et sur les marches de la niche
  const spots = [[0.22, 3], [0.78, 3], [0.75, 4], [0.25, 5], [0.5, 3]];
  m.pocketSpots = spots.map(([x, k]) => ({ x: x * U, y: L(k) }));
  m.pocketSpotsR = spots.map(([x, k]) => ({ x: (W - x) * U, y: L(k) }));
  m.spawns = m.pocketSpots;
  // ciel, montagnes et arbre : decorEpervier (plus bas)
  m.paintFore = g => {
    const rnd = mulberry32(8);
    const gg = g.createLinearGradient(0, L(0), 0, m.H); gg.addColorStop(0, '#5c8a4a'); gg.addColorStop(1, '#3d5f34');
    g.fillStyle = gg; g.fillRect(0, L(0), m.W, m.H - L(0));
    g.strokeStyle = '#2f4a28'; g.lineWidth = 1.5; for (let x = 6; x < m.W; x += 9) { g.beginPath(); g.moveTo(x, L(0) + 2); g.lineTo(x + (rnd() - .5) * 3, L(0) - 8 - rnd() * 6); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, L(0), m.W, 2);
    paintSolids(g, m, rnd);
    // nid
    g.strokeStyle = '#6d4a3e'; g.lineWidth = 4; g.beginPath(); g.moveTo(6.75 * U, L(3)); g.quadraticCurveTo(7.15 * U, L(3) - 40, 7.55 * U, L(3)); g.stroke();
    g.strokeStyle = '#8a6a5e'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(6.79 * U + i * 2, L(3) - 3); g.quadraticCurveTo(7.15 * U, L(3) - 34 + i * 4, 7.51 * U - i * 2, L(3) - 3); g.stroke(); }
  };
  m.dynBack = () => {}; m.dynFront = () => {};
  return m;
}

// Le bloc d'une niche : au repos derrière le bord de la carte ; au bout de PUSH_T + 0,5 s de manche, celui du côté
// de départ avance jusqu'aux portes (les oiseaux restés dedans sont poussés dehors, voir le mode).
// Il ne dépend que de l'état de la manche (G.ep) : chez l'invité, il avance de la même façon.
function pusherUpdate(s, dt) {
  const ep = G && G.ep; if (!ep) return;
  const since = (settings.epRound || 30) - ep.time, start = ep.dir > 0 ? 'L' : 'R';
  const go = G.state === 'play' && s.side === start && since >= ModeEpervier.PUSH_T + 0.5;
  const target = go ? s.out : s.rest, v = (go ? 160 : 600) * dt;
  s.x = s.x < target ? Math.min(target, s.x + v) : Math.max(target, s.x - v);
}
// La plateforme qui descend : remise en haut à chaque manche, puis elle s'abaisse de 20 px/s (en 16 s environ)
function liftUpdate(s, dt) {
  if (!G || !G.ep) return;
  if (G.state === 'countdown') s.y = s.topY;
  else if (G.state === 'play') s.y = Math.min(s.endY, s.y + 20 * dt);
}

/* ---------------- L'ÉPERVIER ---------------- */
export function decorEpervier(m) {
  const L = m.L;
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
      const hz = g.createLinearGradient(0, base - amp * .3, 0, base + 60); hz.addColorStop(0, 'rgba(246,190,160,0)'); hz.addColorStop(1, 'rgba(246,190,160,.45)'); g.fillStyle = hz; g.fillRect(0, base - amp * .3, m.W, amp * .3 + 60);
    };
    range(L(2.2), 2.2 * U, 7, .56, '#9b6a92', '#b98aa0', true);
    range(L(1.3), 1.4 * U, 19, .6, '#7a4f7c', '#956a8c', false);
    // forêt : sapins irréguliers et feuillus, en deux rangées voilées
    const pine = (x, y, h, col) => { g.fillStyle = col; const w = h * .34; g.fillRect(x - 1.5, y - h * .25, 3, h * .25); g.beginPath(); g.moveTo(x, y - h); for (let i = 1; i <= 4; i++) { const yy = y - h + h * i / 4 * .85, ww = w * i / 4; g.lineTo(x + ww, yy); g.lineTo(x + ww * .45, yy - 2); } for (let i = 4; i >= 1; i--) { const yy = y - h + h * i / 4 * .85, ww = w * i / 4; g.lineTo(x - ww * .45, yy - 2); g.lineTo(x - ww, yy); } g.closePath(); g.fill(); };
    const leafy = (x, y, r, col) => { g.fillStyle = col; for (let i = 0; i < 6; i++) { g.beginPath(); g.arc(x + (rnd() - .5) * r * 1.2, y - r - rnd() * r * .7, r * (.5 + rnd() * .4), 0, Math.PI * 2); g.fill(); } g.fillRect(x - 2, y - r * .8, 4, r * .8); };
    for (let x = -10; x < m.W + 20; x += 9 + rnd() * 14) { const y = L(0.55) + rnd() * 12; if (rnd() < .78) pine(x, y, 40 + rnd() * 45, '#6a4470'); else leafy(x, y, 14 + rnd() * 8, '#6a4470'); }
    g.fillStyle = 'rgba(246,190,160,.3)'; g.fillRect(0, L(1.1), m.W, 1.2 * U);
    for (let x = -10; x < m.W + 20; x += 12 + rnd() * 18) { const y = L(0) + 4; if (rnd() < .75) pine(x, y, 55 + rnd() * 60, '#4e3158'); else leafy(x, y, 18 + rnd() * 10, '#4e3158'); }
    const mist = g.createLinearGradient(0, L(0.6), 0, L(0)); mist.addColorStop(0, 'rgba(250,210,180,0)'); mist.addColorStop(1, 'rgba(250,210,180,.28)'); g.fillStyle = mist; g.fillRect(0, L(0.6), m.W, 0.6 * U);
  };
  m.paintBack = g => {
    // grand arbre derrière le nid
    { const tc = document.createElement('canvas'); tc.width = m.W; tc.height = m.H; const t = tc.getContext('2d'), tr = mulberry32(77);
      t.translate(U, 0);   // l'arbre suit le nid (décalé d'une case quand la carte a été agrandie)
      t.fillStyle = '#3b2846'; t.strokeStyle = '#3b2846'; t.lineCap = 'round';
      t.beginPath(); t.moveTo(6.0 * U, L(0)); t.bezierCurveTo(6.05 * U, L(1.2), 6.25 * U, L(2.2), 6.1 * U, L(3.1)); t.lineTo(6.3 * U, L(3.1)); t.bezierCurveTo(6.4 * U, L(2.2), 6.3 * U, L(1.2), 6.32 * U, L(0)); t.closePath(); t.fill();
      for (const [x1, k1, x2, k2, w] of [[6.12, 2.2, 5.3, 3.1, 9], [6.25, 2.6, 7.1, 3.3, 8], [6.15, 3.0, 5.7, 3.8, 6], [6.25, 3.0, 6.7, 4.0, 6]]) { t.lineWidth = w; t.beginPath(); t.moveTo(x1 * U, L(k1)); t.quadraticCurveTo((x1 + x2) / 2 * U, L((k1 + k2) / 2 + .15), x2 * U, L(k2)); t.stroke(); }
      for (const [cx, ck, rx, rk, n] of [[6.15, 3.75, 1.4, .55, 60], [5.35, 3.35, .65, .4, 26], [7.0, 3.45, .65, .4, 26], [6.2, 4.25, .9, .4, 34]]) for (let i = 0; i < n; i++) { const a2 = tr() * Math.PI * 2, d = Math.sqrt(tr()); t.beginPath(); t.arc((cx + Math.cos(a2) * rx * d) * U, L(ck + Math.sin(a2) * rk * d), 10 + tr() * 16, 0, Math.PI * 2); t.fill(); }
      g.save(); g.globalAlpha = 0.42; g.drawImage(tc, 0, 0); g.restore(); }
    // lianes et petits arbres sur les falaises
    g.strokeStyle = 'rgba(60,90,60,.6)'; g.lineWidth = 2;
    for (const x of [0.3, 0.7, 13.3, 13.7]) { g.beginPath(); g.moveTo(x * U, L(8.2)); g.quadraticCurveTo(x * U + 8, L(7.2), x * U - 4, L(6.4)); g.stroke(); }
    // oiseaux au loin
    g.strokeStyle = 'rgba(40,25,50,.55)'; g.lineWidth = 2;
    for (const [x, y] of [[2.5, 1.6], [2.8, 1.75], [10.4, 1.4], [10.8, 1.55], [11.1, 1.45]]) { g.beginPath(); g.moveTo(x * U - 8, y * U); g.quadraticCurveTo(x * U - 4, y * U - 5, x * U, y * U); g.quadraticCurveTo(x * U + 4, y * U - 5, x * U + 8, y * U); g.stroke(); }
    // l'intérieur des deux niches, dans l'ombre
    g.fillStyle = 'rgba(30,20,40,.45)'; g.fillRect(0, 0.4 * U, U, L(3) - 0.4 * U); g.fillRect(m.W - U, 0.4 * U, U, L(3) - 0.4 * U);
    fogOver(g, 'rgba(150,110,150,.25)', m);
  };
  return m;
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_EPERVIER = { id: 'epervier', name: 'Le Couchant', skin: 'bird', thumbY: 0, build: () => decorEpervier(mapEpervier()) };
