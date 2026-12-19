import { ModeEpervier } from '../modes/epervier.js';
import { P, S, Wv, addS, fogOver, newMap, paintSolids } from './kit.js';
import { U, WT } from '../core/config.js';
import { mulberry32 } from '../core/util.js';
/* =========================================================
   3. L'ÉPERVIER (12 × 8 unités)
   Colonne de départ à gauche (deux sorties : en bas et en haut à gauche),
   trou d'arrivée à droite.
   ========================================================= */
export function mapEpervier() {
  const m = newMap({ id: 'epervier', name: 'Le Couchant', skin: 'bird', W: 12 * U, H: 8 * U, FLOOR: 7.6 * U, edge: '#000' });
  const L = m.L;
  P(m, 0, 12, 0, 'grass', { h: 0.4 * U, noPaint: true });
  // colonne de départ (x 0 → 1)
  P(m, 0, 1, 3, 'block', { h: 3 * U - 2 });               // socle sous la niche
  P(m, 0.5, 1, 4, 'stone'); P(m, 0, 0.5, 5, 'stone');    // marches à l'intérieur de la colonne
  P(m, 0, 1, 7.6, 'block', { h: 0.4 * U, y: 0 });         // plafond
  Wv(m, 1, 4, 6, 'block', 'R');                           // mur entre les deux sorties
  Wv(m, 1, 7, 7.6, 'block', 'R');
  addS(m, { x: U - WT, y: L(4), w: WT, h: U, kind: 'gate', mat: 'gate', dyn: true, side: 'L', on: p => ModeEpervier.gate('L', p) });
  addS(m, { x: U - WT, y: L(7), w: WT, h: U, kind: 'gate', mat: 'gate', dyn: true, side: 'L', on: p => ModeEpervier.gate('L', p) });
  // sortie du haut : plateforme en haut à gauche (perle)
  P(m, 0.5, 2.5, 6, 'stone');
  // côté droit : murs et trou d'arrivée (entre L3 et L4)
  // le trou d'arrivée fait 1,5 unité de haut (exception à la grille) : plus facile d'y sauter depuis la plateforme 4
  Wv(m, 11, 4.5, 7.6, 'block', 'L'); Wv(m, 11, 0, 3, 'block', 'L');
  P(m, 11, 12, 3, 'block', { h: 3 * U - 2 }); P(m, 11, 12, 7.6, 'block', { h: m.L(4.5), y: 0 });
  P(m, 10.5, 11, 3, 'stone');                             // petit seuil devant le trou : on peut y atterrir
  addS(m, { x: 11 * U, y: L(4.5), w: WT, h: 1.5 * U, kind: 'gate', mat: 'gate', dyn: true, side: 'R', on: p => ModeEpervier.gate('R', p) });
  // le terrain (d'après le croquis, sur la grille)
  // au-dessus du saut vers le trou d'arrivée, le passage reste libre : plateforme 5 raccourcie, petit bout 6 et sa diagonale décalés à droite
  P(m, 9, 9.5, 6, 'stone'); S(m, 9.5, 6, 10.25, 5.5, 'stone', 12);
  P(m, 7.75, 8.75, 5, 'stone');
  P(m, 7, 9.5, 4, 'stone');
  P(m, 8.25, 9.75, 3, 'stone');                            // couloir vers le trou
  S(m, 7.25, 1, 8.25, 2, 'stone'); P(m, 8.25, 10.25, 2, 'stone');   // la diagonale du bas s'arrête à 1 unité du sol : on passe dessous
  P(m, 9.5, 11, 1, 'stone');
  P(m, 1, 2, 2, 'stone'); P(m, 1.5, 3.5, 1, 'stone');
  P(m, 4, 6.5, 2, 'stone');
  P(m, 5.25, 7.5, 3, 'stone');                             // le nid de l'épervier
  P(m, 1.75, 3.25, 4, 'stone'); S(m, 3.25, 4, 4.5, 5, 'stone'); P(m, 4.5, 5.5, 5, 'stone'); P(m, 6, 8, 6, 'stone');
  P(m, 1.5, 2.25, 3, 'stone');   // chemin du haut à gauche
  m.orbPairs.push({ a: { x: 1.8 * U, y: L(6) }, b: { x: 10.6 * U, y: L(1) }, style: 'ring' });
  m.hawkSpawn = { x: 6.15 * U, y: L(3) };
  // places de départ (jusqu'à 5 oiseaux à 6 joueurs) : à gauche, au sol et sur les marches de la colonne
  // (sinon deux oiseaux partaient du même point, faisaient le même trajet et semblaient n'en faire qu'un)
  m.pocketSpots = [{ x: 0.22 * U, y: L(3) }, { x: 0.78 * U, y: L(3) }, { x: 0.75 * U, y: L(4) }, { x: 0.25 * U, y: L(5) }, { x: 0.5 * U, y: L(3) }];
  m.pocketSpotsR = [11.4, 11.85, 11.6, 11.75, 11.5].map(x => ({ x: x * U, y: L(3) }));
  m.spawns = m.pocketSpots;
  m.paintFar = g => {
    const gr = g.createLinearGradient(0, 0, 0, m.H);
    gr.addColorStop(0, '#3d3a6b'); gr.addColorStop(.45, '#c9779a'); gr.addColorStop(.8, '#f2b27a'); gr.addColorStop(1, '#f6c98c');
    g.fillStyle = gr; g.fillRect(0, 0, m.W, m.H);
    g.fillStyle = 'rgba(255,230,190,.8)'; g.beginPath(); g.arc(6 * U, 6.2 * U, 70, 0, Math.PI * 2); g.fill();
    g.fillStyle = '#7a4f78'; g.beginPath(); g.moveTo(0, m.H); for (let x = 0; x <= m.W; x += 20) g.lineTo(x, 5.9 * U - 70 * Math.sin(x * 0.004) - 30 * Math.sin(x * 0.013 + 1)); g.lineTo(m.W, m.H); g.closePath(); g.fill();
    g.fillStyle = '#5a3a5e'; g.beginPath(); g.moveTo(0, m.H); for (let x = 0; x <= m.W; x += 20) g.lineTo(x, 6.7 * U - 40 * Math.sin(x * 0.006 + 2)); g.lineTo(m.W, m.H); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(40,25,50,.6)'; g.lineWidth = 2;
    for (const [x, y] of [[300, 160], [330, 175], [900, 120], [940, 140], [970, 128]]) { g.beginPath(); g.moveTo(x - 8, y); g.quadraticCurveTo(x - 4, y - 5, x, y); g.quadraticCurveTo(x + 4, y - 5, x + 8, y); g.stroke(); }
  };
  m.paintBack = g => {
    // arbre derrière le nid, nid de l'épervier (symbole de départ)
    g.fillStyle = '#4a3550'; g.fillRect(6.05 * U, L(2.9), 22, 2.9 * U);
    g.beginPath(); g.ellipse(6.15 * U, L(3.6), 1.4 * U, 0.75 * U, 0, 0, Math.PI * 2); g.fill();
    // lumière du trou d'arrivée et de la niche
    const gr = g.createLinearGradient(11 * U, 0, 12 * U, 0); gr.addColorStop(0, 'rgba(255,240,180,.15)'); gr.addColorStop(1, 'rgba(255,240,180,.75)');
    g.fillStyle = gr; g.fillRect(11 * U, L(4), U, U);
    g.fillStyle = 'rgba(30,20,40,.5)'; g.fillRect(0, L(7), U, 4.6 * U);
    fogOver(g, 'rgba(90,60,100,.15)', m);
  };
  m.paintFore = g => {
    const rnd = mulberry32(8);
    const gg = g.createLinearGradient(0, L(0), 0, m.H); gg.addColorStop(0, '#5c8a4a'); gg.addColorStop(1, '#3d5f34');
    g.fillStyle = gg; g.fillRect(0, L(0), m.W, m.H - L(0));
    g.strokeStyle = '#2f4a28'; g.lineWidth = 1.5; for (let x = 6; x < m.W; x += 9) { g.beginPath(); g.moveTo(x, L(0) + 2); g.lineTo(x + (rnd() - .5) * 3, L(0) - 8 - rnd() * 6); g.stroke(); }
    g.fillStyle = 'rgba(255,255,255,.3)'; g.fillRect(0, L(0), m.W, 2);
    paintSolids(g, m, rnd);
    // nid
    g.strokeStyle = '#6d4a3e'; g.lineWidth = 4; g.beginPath(); g.moveTo(5.75 * U, L(3)); g.quadraticCurveTo(6.15 * U, L(3) - 40, 6.55 * U, L(3)); g.stroke();
    g.strokeStyle = '#8a6a5e'; g.lineWidth = 2; for (let i = 0; i < 5; i++) { g.beginPath(); g.moveTo(5.79 * U + i * 2, L(3) - 3); g.quadraticCurveTo(6.15 * U, L(3) - 34 + i * 4, 6.51 * U - i * 2, L(3) - 3); g.stroke(); }
  };
  m.dynBack = () => {}; m.dynFront = () => {};
  return m;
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
    const sx = 6.2 * U, sy = L(1.9);
    const halo = g.createRadialGradient(sx, sy, 10, sx, sy, 5 * U); halo.addColorStop(0, 'rgba(255,246,214,.95)'); halo.addColorStop(.06, 'rgba(255,236,196,.85)'); halo.addColorStop(.18, 'rgba(255,205,160,.35)'); halo.addColorStop(1, 'rgba(255,190,150,0)');
    g.fillStyle = halo; g.fillRect(0, 0, m.W, m.H);
    // nuages étirés, faits de nombreuses touches transparentes
    const cloud = (cx, cy, w, h, a) => { for (let i = 0; i < 40; i++) { const t = rnd(), x = cx + (t - .5) * w, y = cy + (rnd() - .5) * h * (1 - Math.abs(t - .5) * 1.4), r = h * (.35 + rnd() * .5); const c = g.createRadialGradient(x, y, 0, x, y, r * 1.6); c.addColorStop(0, `rgba(255,222,214,${a})`); c.addColorStop(1, 'rgba(255,222,214,0)'); g.fillStyle = c; g.beginPath(); g.ellipse(x, y, r * 1.8, r, 0, 0, Math.PI * 2); g.fill(); } };
    cloud(2.0 * U, 1.2 * U, 3.2 * U, 50, .12); cloud(8.4 * U, 0.85 * U, 2.6 * U, 40, .1); cloud(10.0 * U, 2.2 * U, 3.0 * U, 46, .1); cloud(4.6 * U, 2.6 * U, 2.2 * U, 30, .08);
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
      t.fillStyle = '#3b2846'; t.strokeStyle = '#3b2846'; t.lineCap = 'round';
      t.beginPath(); t.moveTo(6.0 * U, L(0)); t.bezierCurveTo(6.05 * U, L(1.2), 6.25 * U, L(2.2), 6.1 * U, L(3.1)); t.lineTo(6.3 * U, L(3.1)); t.bezierCurveTo(6.4 * U, L(2.2), 6.3 * U, L(1.2), 6.32 * U, L(0)); t.closePath(); t.fill();
      for (const [x1, k1, x2, k2, w] of [[6.12, 2.2, 5.3, 3.1, 9], [6.25, 2.6, 7.1, 3.3, 8], [6.15, 3.0, 5.7, 3.8, 6], [6.25, 3.0, 6.7, 4.0, 6]]) { t.lineWidth = w; t.beginPath(); t.moveTo(x1 * U, L(k1)); t.quadraticCurveTo((x1 + x2) / 2 * U, L((k1 + k2) / 2 + .15), x2 * U, L(k2)); t.stroke(); }
      for (const [cx, ck, rx, rk, n] of [[6.15, 3.75, 1.4, .55, 60], [5.35, 3.35, .65, .4, 26], [7.0, 3.45, .65, .4, 26], [6.2, 4.25, .9, .4, 34]]) for (let i = 0; i < n; i++) { const a2 = tr() * Math.PI * 2, d = Math.sqrt(tr()); t.beginPath(); t.arc((cx + Math.cos(a2) * rx * d) * U, L(ck + Math.sin(a2) * rk * d), 10 + tr() * 16, 0, Math.PI * 2); t.fill(); }
      g.save(); g.globalAlpha = 0.42; g.drawImage(tc, 0, 0); g.restore(); }
    // lianes et petits arbres sur les falaises
    g.strokeStyle = 'rgba(60,90,60,.6)'; g.lineWidth = 2;
    for (const x of [0.3, 0.7, 11.3, 11.7]) { g.beginPath(); g.moveTo(x * U, L(7.2)); g.quadraticCurveTo(x * U + 8, L(6.2), x * U - 4, L(5.4)); g.stroke(); }
    // oiseaux au loin
    g.strokeStyle = 'rgba(40,25,50,.55)'; g.lineWidth = 2;
    for (const [x, y] of [[2.5, 1.4], [2.8, 1.55], [8.9, 1.2], [9.3, 1.35], [9.6, 1.25]]) { g.beginPath(); g.moveTo(x * U - 8, y * U); g.quadraticCurveTo(x * U - 4, y * U - 5, x * U, y * U); g.quadraticCurveTo(x * U + 4, y * U - 5, x * U + 8, y * U); g.stroke(); }
    const gr = g.createLinearGradient(11 * U, 0, 12 * U, 0); gr.addColorStop(0, 'rgba(255,240,180,.15)'); gr.addColorStop(1, 'rgba(255,240,180,.75)');
    g.fillStyle = gr; g.fillRect(11 * U, L(4), U, U);
    g.fillStyle = 'rgba(30,20,40,.5)'; g.fillRect(0, L(7), U, 4.6 * U);
    fogOver(g, 'rgba(150,110,150,.25)', m);
  };
  return m;
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_EPERVIER = { id: 'epervier', name: 'Le Couchant', skin: 'bird', thumbY: 0, build: () => decorEpervier(mapEpervier()) };
