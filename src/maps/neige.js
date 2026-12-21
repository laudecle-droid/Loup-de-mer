import { G } from '../core/state.js';
import { P, S, Wv, addS, drawHide, newMap } from './kit.js';
import { PH, PW, U } from '../core/config.js';
import { T } from '../game/loop.js';
import { lerp, mulberry32, rr } from '../core/util.js';
import { slopeY } from '../engine/geometry.js';
/* =========================================================
   LA NEIGE (16 × 12,1 unités) — d'après le croquis de Clément
   Grille : le sol est un lac gelé (étage 0) percé de trous ; sous la glace, l'eau (on y nage, on y ralentit).
   À gauche le château (seuls les traits rouges du croquis sont solides), au milieu la courbe de glace
   (on glisse, on prend de l'élan, on est projeté), à droite le bonhomme de neige et ses bois,
   en haut le canon à boules de neige et l'étoile qui tourne. Une seule inclinaison pour toutes
   les pentes : 1 étage pour 1,5 unité.
   ========================================================= */
const SLOPE = 1.5;   // unités horizontales par étage, pour toutes les pentes de la carte
export function mapNeige() {
  const m = newMap({ id: 'neige', name: 'La Neige', skin: 'elf', W: 16 * U, H: 12.1 * U, FLOOR: 10.9 * U, edge: '#000' });
  const L = m.L;
  const pente = (x1, k1, k2) => S(m, x1, k1, x1 + Math.abs(k2 - k1) * SLOPE, k2, 'snow');   // pente à l'inclinaison commune
  // ---------- le lac : fond, glace percée de trois trous, eau dessous ----------
  P(m, 0, 16, -0.8, 'lakebed', { h: 0.4 * U, noPaint: true, noSpawn: true });
  m.holes = [[4.25, 5.25], [8.25, 9.25], [13.75, 14.75]];
  for (const [a, b] of [[0, 4.25], [5.25, 8.25], [9.25, 13.75], [14.75, 16]]) P(m, a, b, 0, 'lakeice', { h: 20, ice: true });
  m.water = [{ x1: 0, x2: m.W, y1: L(0) + 10, y2: L(-0.8) }];
  // ---------- le château (à gauche) ----------
  P(m, 1.75, 3.75, 1, 'snow'); P(m, 5.5, 7.5, 1, 'snow');          // sol du château, coupé : on tombe dans le lac
  P(m, 0, 1.5, 2, 'snow'); P(m, 3, 4.5, 2, 'snow');                // sous l'arche
  P(m, 4.5, 6.25, 3, 'snow');                                      // rebord de la tour
  P(m, 0, 4, 4, 'snow');                                           // grande salle
  P(m, 3, 3.75, 5, 'snow');                                        // marche entre les créneaux
  P(m, 1, 2.75, 6, 'snow'); P(m, 4, 5.5, 6, 'snow');               // chemin de ronde
  P(m, 0.25, 1, 7, 'snow');                                        // haut du merlon de gauche
  // ---------- en haut ----------
  P(m, 1.5, 5.5, 8, 'snow');                                       // couloir du canon
  P(m, 5.5, 8.25, 8.5, 'snow');                                    // demi-étage (le croquis : les deux traits collés)
  pente(8.25, 8.5, 7);                                             // redescend vers le bonhomme
  P(m, 9.25, 12, 9, 'snow');                                       // tout en haut, à côté de l'étoile
  // ---------- la boîte trouée (milieu) ----------
  P(m, 5.5, 9, 2, 'snow'); Wv(m, 5.5, 2, 2.4, 'snowwall', 'L');    // fond de la boîte et son rebord
  P(m, 8, 9.75, 3, 'snow'); Wv(m, 9.75, 2.5, 3, 'snowwall', 'R');  // couvercle et son mur qui pend (on passe dessous)
  // ---------- la courbe de glace (milieu) : de (6, étage 6) à (10, étage 6), fond à l'étage 5 ----------
  const N = 16, cx = 8, half = 2;
  m.curve = [];
  for (let i = 0; i < N; i++) {
    const xa = cx - half + 2 * half * i / N, xb = cx - half + 2 * half * (i + 1) / N, ka = 5 + ((xa - cx) / half) ** 2, kb = 5 + ((xb - cx) / half) ** 2;
    const sl = S(m, xa, ka, xb, kb, 'icecurve'); sl.ice = true; sl.chain = m.curve; m.curve.push(sl);
  }
  // ---------- le bonhomme de neige (à droite) ----------
  pente(9.5, 1, 2);                                                // rampe depuis le lac
  P(m, 11, 15, 2, 'snow'); Wv(m, 15, 1, 2, 'snowwall', 'R');       // son socle, et le petit mur qui pend au bout
  pente(11.5, 3, 4); S(m, 13, 4, 14.5, 3, 'snow');                 // les épaules (dôme)
  S(m, 11.5, 5.5, 12.25, 5, 'snow'); S(m, 13.75, 5, 14.5, 5.5, 'snow');   // bois du bas
  S(m, 11.5, 7, 12.25, 6.5, 'snow'); S(m, 13.75, 6.5, 14.5, 7, 'snow');   // bois du haut
  P(m, 14.75, 16, 4, 'snow');                                      // corniche de droite
  addS(m, { x: 11.02 * U, y: L(2) - 14, w: 0.42 * U, h: 14, kind: 'bounce', mat: 'xmastree', power: 3.9 * U, dyn: true });   // le sapin = tremplin
  // ---------- l'étoile qui tourne (en haut à droite) : bouts aplatis, on s'y tient comme sur une roue à aubes ----------
  m.rot = { shape: 'star', n: 5, cx: 14.25 * U, cy: L(9.3), rOut: 1.1 * U, rIn: 0.5 * U, tip: 13, w: 0.45, ang: 0 };
  // ---------- le canon à boules de neige (en haut à gauche, fixé au bord) ----------
  m.cannon = { x: 0.28 * U, y: L(8) - 17, dir: 1, period: 2.6, first: 2.0, speed: 320, r: 10, push: 380, hop: 170 };
  // ---------- perles, cachettes, apparitions ----------
  m.orbPairs.push({ a: { x: 0.6 * U, y: L(0) }, b: { x: 11.4 * U, y: L(9) }, style: 'full' }, { a: { x: 2.4 * U, y: L(8) }, b: { x: 15.4 * U, y: L(0) }, style: 'ring' });
  m.hide.push({ x1: 2.2 * U, x2: 3.1 * U, y: L(1), type: 'xmas' }, { x1: 0.3 * U, x2: 1.2 * U, y: L(4), type: 'xmas' }, { x1: 13.85 * U, x2: 14.75 * U, y: L(2), type: 'xmas' });
  m.spawns = [{ x: 1.4 * U, y: L(0) }, { x: 12.3 * U, y: L(0) }, { x: 2.6 * U, y: L(4) }, { x: 12.4 * U, y: L(2) }, { x: 3.4 * U, y: L(8) }, { x: 10.4 * U, y: L(9) }, { x: 7 * U, y: L(2) }];
  m.flagBase = { x: cx * U, y: L(5) };   // Drapeau : au fond de la courbe
  return m;
}

/* ---------------- décor ---------------- */
const INK = '#26406c';   // contour des éléments jouables : bien plus foncé que le fond

export function decorNeige(m) {
  const L = m.L, W = m.W, H = m.H, Lx = (x, k) => [x * U, L(k)];
  // guirlandes : accrochées sous deux plateformes (ou entre deux points solides), jamais dans le vide
  m.garlands = [
    { a: Lx(1.55, 8), b: Lx(5.45, 8), sag: 26 },
    { a: Lx(0.05, 4), b: Lx(3.95, 4), sag: 22 },
    { a: Lx(9.3, 9), b: Lx(11.95, 9), sag: 22 },
    { a: Lx(5.55, 8.5), b: Lx(8.2, 8.5), sag: 20 },
    { a: Lx(11.05, 2), b: Lx(14.95, 2), sag: 18 },
    { a: Lx(1.8, 1), b: Lx(3.7, 1), sag: 14 },
  ].map(g => Object.assign(g, { bulbs: bulbsOf(g) }));
  m.flakes = [];
  { const r = mulberry32(8); for (let i = 0; i < 150; i++) m.flakes.push({ x: r() * W, y: r() * H, z: 0.4 + r() * 0.6, ph: r() * 6, r: 0.8 + r() * 2.2 }); }
  m.fish = [];
  { const r = mulberry32(31); for (let i = 0; i < 9; i++) m.fish.push({ x: r() * W, y: L(-0.15) + r() * 0.45 * U, v: (r() < .5 ? -1 : 1) * (18 + r() * 16), ph: r() * 6, col: ['#ff9a3c', '#ffd25a', '#cfe8ff'][i % 3], flee: 0 }); }
  m.puffs = []; m.pstate = {};

  m.paintFar = g => {
    // ciel du soir, pas trop sombre : indigo en haut, lavande puis rose près des collines
    const gr = g.createLinearGradient(0, 0, 0, L(1));
    gr.addColorStop(0, '#34408e'); gr.addColorStop(.38, '#5864b8'); gr.addColorStop(.72, '#9b8fd2'); gr.addColorStop(1, '#f0bfd6');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    const r = mulberry32(2);
    for (let i = 0; i < 170; i++) { const x = r() * W, y = r() * L(5); g.fillStyle = `rgba(255,255,255,${0.25 + r() * 0.6})`; g.beginPath(); g.arc(x, y, 0.6 + r() * 1.6, 0, Math.PI * 2); g.fill(); }
    // aurore
    g.save(); g.globalCompositeOperation = 'lighter';
    for (const [y0, amp, col] of [[1.6, 0.5, 'rgba(110,255,200,.10)'], [2.4, 0.4, 'rgba(150,200,255,.09)']]) {
      for (let k = 0; k < 6; k++) { g.strokeStyle = col; g.lineWidth = 46 - k * 6; g.beginPath(); for (let x = 0; x <= W; x += 20) { const y = y0 * U + Math.sin(x * 0.004 + k * 0.4 + y0) * amp * U + k * 6; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
    }
    g.restore();
    // lune
    { const mx = 7.2 * U, my = 1.15 * U, hl = g.createRadialGradient(mx, my, 10, mx, my, 2.4 * U);
      hl.addColorStop(0, 'rgba(255,248,220,.55)'); hl.addColorStop(.3, 'rgba(255,240,220,.16)'); hl.addColorStop(1, 'rgba(255,240,220,0)');
      g.fillStyle = hl; g.fillRect(0, 0, W, H);
      g.fillStyle = '#fff7dd'; g.beginPath(); g.arc(mx, my, 46, 0, Math.PI * 2); g.fill();
      g.fillStyle = 'rgba(220,205,170,.45)'; for (const [dx, dy, rr2] of [[-14, -8, 9], [12, 10, 7], [6, -18, 5], [-6, 16, 6]]) { g.beginPath(); g.arc(mx + dx, my + dy, rr2, 0, Math.PI * 2); g.fill(); } }
    // montagnes enneigées au loin
    const peaks = [[0, 5.2], [1.6, 7.0], [3.0, 5.6], [4.6, 7.6], [6.4, 5.9], [8.0, 7.3], [9.6, 5.5], [11.2, 7.8], [12.9, 6.0], [14.4, 7.1], [16, 5.4]];
    g.fillStyle = '#9d98d6'; g.beginPath(); g.moveTo(0, H); for (const [x, k] of peaks) g.lineTo(x * U, L(k)); g.lineTo(W, H); g.closePath(); g.fill();
    g.fillStyle = '#eef0ff';
    for (let i = 1; i < peaks.length - 1; i++) { const [x, k] = peaks[i]; if (k < 7) continue; const [xa, ka] = peaks[i - 1], [xb, kb] = peaks[i + 1];
      const t = 0.28, la = [lerp(x, xa, t), lerp(k, ka, t)], lb = [lerp(x, xb, t), lerp(k, kb, t)];
      g.beginPath(); g.moveTo(x * U, L(k)); g.lineTo(lb[0] * U, L(lb[1])); g.lineTo(lerp(x, lb[0], .6) * U, L(lb[1]) - 10); g.lineTo(x * U, L(lb[1]) + 4); g.lineTo(lerp(x, la[0], .6) * U, L(la[1]) - 8); g.lineTo(la[0] * U, L(la[1])); g.closePath(); g.fill(); }
    // collines et forêt de sapins, petit village éclairé
    const hill = (base, amp, f, ph) => x => L(base) - amp * U * Math.sin(x * f + ph) - amp * .3 * U * Math.sin(x * f * 2.7 + ph * 2);
    const h1 = hill(3.6, 0.45, 0.004, 0.5);
    g.fillStyle = '#b3b1e4'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 12) g.lineTo(x, h1(x)); g.lineTo(W, H); g.closePath(); g.fill();
    const pine = (x, y, h, col) => { g.fillStyle = col; for (let k = 0; k < 3; k++) { const w = h * (0.42 - k * 0.09), yy = y - h * k * 0.28; g.beginPath(); g.moveTo(x - w, yy); g.lineTo(x, yy - h * 0.5); g.lineTo(x + w, yy); g.closePath(); g.fill(); } };
    for (let i = 0; i < 70; i++) { const x = r() * W; pine(x, h1(x) + 6 + r() * 10, 26 + r() * 26, 'rgba(92,104,170,.75)'); }
    const h2 = hill(2.4, 0.3, 0.006, 2.2);
    g.fillStyle = '#b9b6e8'; g.beginPath(); g.moveTo(0, H); for (let x = 0; x <= W; x += 12) g.lineTo(x, h2(x)); g.lineTo(W, H); g.closePath(); g.fill();
    for (let i = 0; i < 16; i++) {   // maisons
      const x = 0.4 * U + r() * 15 * U, y = h2(x) + 14 + r() * 8, w = 22 + r() * 14, h = 16 + r() * 8;
      g.fillStyle = ['#c98a8a', '#9f8fc9', '#d4a46f', '#8fb0c9'][i % 4]; g.fillRect(x, y - h, w, h);
      g.fillStyle = '#f6f7ff'; g.beginPath(); g.moveTo(x - 4, y - h); g.lineTo(x + w / 2, y - h - 12); g.lineTo(x + w + 4, y - h); g.closePath(); g.fill();
      g.fillStyle = '#ffd27a'; g.fillRect(x + w * .25, y - h * .65, 5, 6); g.fillRect(x + w * .62, y - h * .65, 5, 6);
    }
    for (let i = 0; i < 60; i++) { const x = r() * W; pine(x, h2(x) + 18 + r() * 14, 18 + r() * 16, 'rgba(110,122,186,.8)'); }
  };

  m.paintBack = g => {
    const rnd = mulberry32(17);
    // l'eau sous la glace (le tableau de fond du lac)
    { const wg = g.createLinearGradient(0, L(0), 0, L(-0.8)); wg.addColorStop(0, '#5a9be0'); wg.addColorStop(1, '#22427f'); g.fillStyle = wg; g.fillRect(0, L(0) + 8, W, L(-0.8) - L(0) - 6); }
    paintCastle(g, m, rnd);
    paintSnowman(g, m);
    // sucres d'orge posés sur les plateformes
    for (const [x, k, h] of [[9.75, 9, 62], [0.75, 2, 54], [4.15, 6, 50], [15.35, 4, 58]]) candyCane(g, x * U, L(k), h);
    // cadeaux au pied du sapin
    gift(g, 11.62 * U, L(2), 22, 18, '#e8434a', '#ffd34a'); gift(g, 11.9 * U, L(2), 18, 14, '#3fa86a', '#fff');
    // fils des guirlandes (les ampoules clignotent, dessinées à part)
    for (const ga of m.garlands) { g.strokeStyle = '#1f5a3a'; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = garlandAt(ga, i / 24); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  };

  m.paintFore = g => {
    const rnd = mulberry32(5);
    // fond du lac : galets sombres
    const by = L(-0.8);
    const bg = g.createLinearGradient(0, by, 0, H); bg.addColorStop(0, '#3e5288'); bg.addColorStop(1, '#2a3760');
    g.fillStyle = bg; g.fillRect(0, by, W, H - by);
    for (let i = 0; i < 120; i++) { g.fillStyle = ['#56679c', '#4a5b90', '#6a7aac'][i % 3]; g.beginPath(); g.ellipse(rnd() * W, by + 6 + rnd() * 26, 3 + rnd() * 6, 2 + rnd() * 3, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, by); g.lineTo(W, by); g.stroke();
    // glace du lac (translucide : on devine l'eau et les poissons dessous)
    for (const s of m.solids) if (s.mat === 'lakeice') lakeIce(g, s, rnd);
    for (const sl of m.slopes) if (sl.mat === 'snow') snowSlope(g, sl, rnd);
    paintCurve(g, m);
    for (const s of m.solids) if (s.mat === 'snow') snowBlock(g, s, rnd); else if (s.mat === 'snowwall') snowWall(g, s);
    // support du canon, vissé au bord de la carte
    const k = m.cannon; g.fillStyle = '#7d86a8'; rr(g, -4, k.y - 4, 22, 34, 4); g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#fbfdff'; rr(g, -4, k.y - 8, 24, 7, 3.5); g.fill();
  };

  m.dynBack = c => {
    // flocons qui tombent (derrière tout ce qui est jouable)
    for (const f of m.flakes) {
      const y = (f.y + T * 26 * f.z) % (H + 20) - 10, x = (f.x + Math.sin(T * 0.6 * f.z + f.ph) * 22 + T * 6 * f.z) % (W + 20) - 10;
      c.fillStyle = `rgba(255,255,255,${0.35 + f.z * 0.5})`; c.beginPath(); c.arc(x, y, f.r * f.z + 0.4, 0, Math.PI * 2); c.fill();
    }
    // ampoules des guirlandes
    for (const ga of m.garlands) ga.bulbs.forEach((b, i) => {
      const on = 0.55 + 0.45 * Math.sin(T * 3 + i * 1.7 + ga.a[0] * 0.01);
      c.fillStyle = b.col; c.globalAlpha = 0.35 + on * 0.65; c.beginPath(); c.ellipse(b.x, b.y + 4, 3.4, 4.6, 0, 0, Math.PI * 2); c.fill();
      c.globalAlpha = on * 0.35; c.beginPath(); c.arc(b.x, b.y + 4, 9, 0, Math.PI * 2); c.fill(); c.globalAlpha = 1;
    });
    // petits poissons sous la glace : ils s'enfuient quand quelqu'un plonge près d'eux
    const dt = 1 / 60, w = m.water[0];
    for (const f of m.fish) {
      let near = null;
      if (G && G.players) for (const p of G.players) if (p.wet && Math.hypot(p.x + PW / 2 - f.x, p.y + PH / 2 - f.y) < 140) near = p;
      if (near) { f.flee = 1; f.v = Math.sign(f.x - near.x - PW / 2 || 1) * 120; }
      else if (f.flee > 0) { f.flee -= dt; if (f.flee <= 0) f.v = Math.sign(f.v) * (18 + Math.random() * 16); }
      f.x += f.v * dt; f.y += Math.sin(T * 2 + f.ph) * 0.2;
      f.y = Math.max(w.y1 + 16, Math.min(w.y2 - 10, f.y));
      if (f.x < -20) f.x = W + 20; if (f.x > W + 20) f.x = -20;
      const d = Math.sign(f.v) || 1, wag = Math.sin(T * (f.flee > 0 ? 22 : 8) + f.ph) * 2;
      c.fillStyle = f.col; c.beginPath(); c.ellipse(f.x, f.y, 8, 3.6, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(f.x - 6 * d, f.y); c.lineTo(f.x - 12 * d, f.y - 4 + wag); c.lineTo(f.x - 12 * d, f.y + 4 + wag); c.closePath(); c.fill();
      c.fillStyle = '#1d2440'; c.beginPath(); c.arc(f.x + 4 * d, f.y - 1, 1.2, 0, Math.PI * 2); c.fill();
    }
  };

  m.dynFront = c => {
    const w = m.water[0];
    // l'eau par-dessus les nageurs, et sa surface qui ondule dans les trous
    c.fillStyle = 'rgba(70,140,220,.30)'; c.fillRect(0, w.y1, W, w.y2 - w.y1);
    c.strokeStyle = 'rgba(235,250,255,.85)'; c.lineWidth = 2;
    for (const [a, b] of m.holes) { c.beginPath(); for (let x = a * U; x <= b * U; x += 6) { const y = w.y1 + Math.sin(x * 0.08 + T * 3) * 1.6; x === a * U ? c.moveTo(x, y) : c.lineTo(x, y); } c.stroke(); }
    // ronds dans l'eau autour de ceux qui nagent près de la surface
    if (G && G.players) for (const p of G.players) if (p.wet && p.y < w.y1 + 30) { const k = (T * 1.4 + p.id * 0.3) % 1; c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; c.lineWidth = 1.5; c.beginPath(); c.ellipse(p.x + PW / 2, w.y1, 8 + k * 26, 2 + k * 4, 0, 0, Math.PI * 2); c.stroke(); }
    snowFx(c, m);
    drawSnowballs(c, m);
    drawHide(c, m);
  };
  return m;
}

/* ---------- plateformes : blocs de glace couverts de neige ---------- */
function snowBlock(g, s, rnd) {
  const { x, y, w, h } = s;
  // corps de glace
  const gr = g.createLinearGradient(0, y, 0, y + h + 4); gr.addColorStop(0, '#dff4ff'); gr.addColorStop(1, '#86bde8');
  rr(g, x, y + 2, w, h, 4); g.fillStyle = gr; g.fill();
  g.save(); rr(g, x, y + 2, w, h, 4); g.clip();
  g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; for (let xx = x + 8 + rnd() * 20; xx < x + w; xx += 34 + rnd() * 30) { g.beginPath(); g.moveTo(xx, y + h + 2); g.lineTo(xx + 9, y + 4); g.stroke(); }
  g.restore();
  g.strokeStyle = INK; g.lineWidth = 2; rr(g, x, y + 2, w, h, 4); g.stroke();
  // glaçons sous les plus longues
  if (w > 0.9 * U) for (let xx = x + 10 + rnd() * 18; xx < x + w - 8; xx += 22 + rnd() * 34) { const l = 6 + rnd() * 10; g.fillStyle = '#cdeeff'; g.beginPath(); g.moveTo(xx - 3, y + h + 1); g.lineTo(xx + 3, y + h + 1); g.lineTo(xx, y + h + 1 + l); g.closePath(); g.fill(); g.strokeStyle = 'rgba(38,64,108,.6)'; g.lineWidth = 1; g.stroke(); }
  // couche de neige : dessus bosselé, bord qui déborde et coule un peu
  g.beginPath(); g.moveTo(x - 3, y + 6);
  for (let xx = x - 3; xx <= x + w + 3; xx += 10) g.lineTo(Math.min(xx, x + w + 3), y - 2.5 - Math.sin(xx * 0.09) * 1.2);
  g.lineTo(x + w + 3, y + 6);
  for (let xx = x + w + 3; xx >= x - 3; xx -= 9) g.lineTo(xx, y + 6 + (Math.sin(xx * 0.21) > 0.55 ? 4 : 0) + Math.sin(xx * 0.5) * 0.8);
  g.closePath(); g.fillStyle = '#fbfdff'; g.fill(); g.strokeStyle = INK; g.lineWidth = 1.6; g.stroke();
  g.fillStyle = 'rgba(160,200,235,.55)'; g.fillRect(x + 2, y + 4, w - 4, 1.5);
}

function snowWall(g, s) {
  const { x, y, w, h } = s;
  const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#d8f0ff'); gr.addColorStop(1, '#8cc2ea');
  rr(g, x, y, w, h, 3); g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + 3, y + 4, 2, h - 8);
}

function snowSlope(g, sl) {
  const q = () => { g.beginPath(); g.moveTo(sl.x1, sl.y1); g.lineTo(sl.x2, sl.y2); g.lineTo(sl.x2, sl.y2 + sl.t); g.lineTo(sl.x1, sl.y1 + sl.t); g.closePath(); };
  const gr = g.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, Math.max(sl.y1, sl.y2) + sl.t); gr.addColorStop(0, '#dff4ff'); gr.addColorStop(1, '#86bde8');
  q(); g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  // neige le long du dessus
  g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(sl.x1, sl.y1 + 1); g.lineTo(sl.x2, sl.y2 + 1); g.stroke();
  g.strokeStyle = '#fbfdff'; g.lineWidth = 6.4; g.stroke();
}

function lakeIce(g, s, rnd) {
  const { x, y, w, h } = s;
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(236,250,255,.95)'); gr.addColorStop(.35, 'rgba(178,226,250,.82)'); gr.addColorStop(1, 'rgba(120,186,230,.7)');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 1.2;
  for (let xx = x + 20 + rnd() * 30; xx < x + w - 10; xx += 50 + rnd() * 60) { g.beginPath(); g.moveTo(xx, y + 2); g.lineTo(xx + 6 + rnd() * 6, y + h * .5); g.lineTo(xx + 2 + rnd() * 10, y + h - 2); g.stroke(); }
  g.fillStyle = 'rgba(255,255,255,.95)'; g.fillRect(x, y, w, 3);
  g.strokeStyle = INK; g.lineWidth = 2; g.strokeRect(x, y, w, h);
}

function paintCurve(g, m) {
  const c = m.curve, t = c[0].t, top = [], bot = [];
  for (const sl of c) top.push([sl.x1, sl.y1]); top.push([c[c.length - 1].x2, c[c.length - 1].y2]);
  for (const [x, y] of top) bot.push([x, y + t]);
  g.beginPath(); top.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); for (let i = bot.length - 1; i >= 0; i--) g.lineTo(bot[i][0], bot[i][1]); g.closePath();
  const gr = g.createLinearGradient(0, top[0][1], 0, top[Math.floor(top.length / 2)][1] + t); gr.addColorStop(0, '#f2fcff'); gr.addColorStop(1, '#7fcaf2');
  g.fillStyle = gr; g.fill(); g.strokeStyle = '#1f4f80'; g.lineWidth = 2.4; g.stroke();
  // reflet brillant : c'est de la glace, on y glisse
  g.strokeStyle = 'rgba(255,255,255,.95)'; g.lineWidth = 2.5; g.lineCap = 'round'; g.beginPath(); top.forEach(([x, y], i) => i ? g.lineTo(x, y + 3) : g.moveTo(x, y + 3)); g.stroke();
  g.fillStyle = '#fff'; for (const k of [0.2, 0.47, 0.78]) { const [x, y] = top[Math.floor(k * (top.length - 1))]; sparkle(g, x, y + 8, 4); }
  // glaçons sous la courbe
  g.fillStyle = 'rgba(214,242,255,.95)'; g.strokeStyle = 'rgba(31,79,128,.6)'; g.lineWidth = 1;
  for (let i = 1; i < bot.length - 1; i += 2) { const [x, y] = bot[i], l = 8 + (i * 7) % 11; g.beginPath(); g.moveTo(x - 4, y - 1); g.lineTo(x + 4, y - 1); g.lineTo(x, y + l); g.closePath(); g.fill(); g.stroke(); }
}
const sparkle = (g, x, y, r) => { g.beginPath(); g.moveTo(x, y - r); g.lineTo(x + r * .3, y - r * .3); g.lineTo(x + r, y); g.lineTo(x + r * .3, y + r * .3); g.lineTo(x, y + r); g.lineTo(x - r * .3, y + r * .3); g.lineTo(x - r, y); g.lineTo(x - r * .3, y - r * .3); g.closePath(); g.fill(); };

/* ---------- château (décor : les traits bleus du croquis) ---------- */
function paintCastle(g, m, rnd) {
  const L = m.L, U2 = U;
  const stone = (x1, x2, k1, k2, base) => {   // mur de pierres claires, un peu voilé (c'est du fond)
    const x = x1 * U2, y = L(k2), w = (x2 - x1) * U2, h = L(k1) - L(k2);
    g.fillStyle = base; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    for (let yy = y, row = 0; yy < y + h; yy += 22, row++) for (let xx = x - (row % 2) * 20; xx < x + w; xx += 40) { g.fillStyle = `rgba(80,86,140,${0.06 + rnd() * 0.06})`; g.fillRect(xx + 1, yy + 1, 38, 20); }
    g.strokeStyle = 'rgba(70,76,130,.25)'; g.lineWidth = 1; for (let yy = y; yy < y + h; yy += 22) { g.beginPath(); g.moveTo(x, yy); g.lineTo(x + w, yy); g.stroke(); }
    g.restore();
  };
  // donjon : du sol du château (étage 1) au chemin de ronde (étage 6)
  stone(0, 5, 1, 6, '#9da0d0');
  // créneaux décoratifs, derrière le chemin de ronde
  for (const [a, b] of [[1.9, 2.6], [4.2, 4.85]]) stone(a, b, 6, 6.4, '#8f92c4');
  stone(0.25, 1, 6, 7, '#9fa2cf');   // le merlon de gauche (son haut est une plateforme)
  // grande arche sombre
  g.fillStyle = '#4b4f8a'; g.beginPath(); g.moveTo(1.3 * U2, L(1)); g.lineTo(1.3 * U2, L(2.9)); g.arc(1.9 * U2, L(2.9), 0.6 * U2, Math.PI, 0); g.lineTo(2.5 * U2, L(1)); g.closePath(); g.fill();
  g.fillStyle = 'rgba(255,210,120,.18)'; g.fill();
  // tour (à droite du donjon) : jusqu'à l'étage 7, toit pointu enneigé
  stone(5, 5.45, 1, 6.9, '#b3b6df');
  g.fillStyle = '#c9484f'; g.beginPath(); g.moveTo(4.9 * U2, L(6.9)); g.lineTo(5.225 * U2, L(7.75)); g.lineTo(5.55 * U2, L(6.9)); g.closePath(); g.fill();
  g.fillStyle = '#fbfdff'; g.beginPath(); g.moveTo(4.9 * U2, L(6.9)); g.lineTo(5.04 * U2, L(7.15)); g.lineTo(5.225 * U2, L(7.05)); g.lineTo(5.41 * U2, L(7.15)); g.lineTo(5.55 * U2, L(6.9)); g.closePath(); g.fill();
  // (la pointe du toit touche le dessous du couloir du canon : la tour le soutient)
  // fenêtres éclairées
  for (const [x, k] of [[5.12, 5.2], [5.12, 2.6], [0.55, 2.9], [3.3, 3.0], [0.7, 5.2], [3.6, 6.9]]) {   // meurtrières éclairées (fines, avec croisillon : rien qui ressemble à un objet à ramasser)
    const X = x * U2, Y = L(k) - 6; g.fillStyle = '#3d3f72'; g.beginPath(); g.moveTo(X, Y + 34); g.lineTo(X, Y + 8); g.arc(X + 8, Y + 8, 8, Math.PI, 0); g.lineTo(X + 16, Y + 34); g.closePath(); g.fill();
    g.fillStyle = '#f2c46e'; g.beginPath(); g.moveTo(X + 3, Y + 31); g.lineTo(X + 3, Y + 9); g.arc(X + 8, Y + 9, 5, Math.PI, 0); g.lineTo(X + 13, Y + 31); g.closePath(); g.fill();
    g.fillStyle = '#3d3f72'; g.fillRect(X + 7, Y + 4, 2, 28); g.fillRect(X + 2, Y + 18, 12, 2); }
  // couronne de Noël sur le mur
  { const x = 2.1 * U2, y = L(5.1); g.strokeStyle = '#2f7a46'; g.lineWidth = 9; g.beginPath(); g.arc(x, y, 18, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#e8434a'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.arc(x + Math.cos(a) * 18, y + Math.sin(a) * 18, 3, 0, Math.PI * 2); g.fill(); } g.beginPath(); g.moveTo(x, y + 18); g.lineTo(x - 9, y + 30); g.lineTo(x + 9, y + 30); g.closePath(); g.fill(); }
  // neige sur le haut des murs
  g.fillStyle = 'rgba(250,252,255,.9)'; rr(g, 4.95 * U2, L(6.9) - 2, 0.6 * U2, 5, 2.5); g.fill();
}

/* ---------- bonhomme de neige avec des bois de renne (décor, derrière ses plateformes) ---------- */
function paintSnowman(g, m) {
  const L = m.L, X = 13 * U;
  const ball = (cy, r) => { const gr = g.createRadialGradient(X - r * .35, cy - r * .4, r * .1, X, cy, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.7, '#e3e9fb'); gr.addColorStop(1, '#b9c3e6'); g.fillStyle = gr; g.beginPath(); g.arc(X, cy, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(70,80,140,.45)'; g.lineWidth = 2; g.stroke(); };
  // bois de renne : ils partent de la tête et portent les quatre plateformes en biais
  g.strokeStyle = '#8a5a34'; g.lineCap = 'round'; g.lineWidth = 9;
  for (const [x1, k1, x2, k2] of [[12.25, 5.25, 11.9, 5.3], [13.75, 5.25, 14.1, 5.3], [12.5, 5.7, 12.0, 6.7], [13.5, 5.7, 14.0, 6.7], [12.0, 6.7, 11.8, 7.0], [14.0, 6.7, 14.2, 7.0]]) { g.beginPath(); g.moveTo(x1 * U, L(k1)); g.lineTo(x2 * U, L(k2)); g.stroke(); }
  g.strokeStyle = '#b07a4c'; g.lineWidth = 3; g.beginPath(); g.moveTo(12.5 * U, L(5.7)); g.lineTo(12.0 * U, L(6.7)); g.moveTo(13.5 * U, L(5.7)); g.lineTo(14.0 * U, L(6.7)); g.stroke();
  ball(L(3), 1.0 * U);       // corps (posé sur son socle, sous les épaules)
  ball(L(5.0), 0.9 * U);     // tête, posée sur les épaules
  // écharpe rouge rayée
  g.fillStyle = '#d9363e'; rr(g, X - 0.7 * U, L(4.3), 1.4 * U, 20, 10); g.fill();
  g.fillStyle = '#ffd34a'; for (let x = X - 0.58 * U; x < X + 0.64 * U; x += 26) g.fillRect(x, L(4.3) + 2, 8, 16);
  g.fillStyle = '#d9363e'; g.beginPath(); g.moveTo(X + 0.3 * U, L(4.15)); g.lineTo(X + 0.58 * U, L(3.5)); g.lineTo(X + 0.32 * U, L(3.55)); g.closePath(); g.fill();
  // visage : yeux, nez-carotte, sourire ; boutons
  g.fillStyle = '#25283f'; for (const dx of [-0.28, 0.28]) { g.beginPath(); g.arc(X + dx * U, L(5.25), 8, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ff8a2b'; g.beginPath(); g.moveTo(X - 6, L(5.0) - 8); g.lineTo(X + 52, L(4.96)); g.lineTo(X - 6, L(5.0) + 8); g.closePath(); g.fill();
  g.fillStyle = '#25283f'; for (let i = 0; i < 5; i++) { const a = Math.PI * (0.2 + i * 0.15); g.beginPath(); g.arc(X + Math.cos(a) * 0.42 * U, L(5.0) + Math.sin(a) * 0.42 * U - 4, 4.5, 0, Math.PI * 2); g.fill(); }
  for (const k of [3.5, 3.0, 2.5]) { g.beginPath(); g.arc(X, L(k), 7, 0, Math.PI * 2); g.fill(); }
  // joues roses
  g.fillStyle = 'rgba(255,120,140,.35)'; for (const dx of [-0.45, 0.45]) { g.beginPath(); g.arc(X + dx * U, L(4.85), 11, 0, Math.PI * 2); g.fill(); }
}

function candyCane(g, x, y, h) {
  g.lineCap = 'round';
  const path = () => { g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - h + 12); g.arc(x + 11, y - h + 12, 11, Math.PI, 0); g.lineTo(x + 22, y - h + 20); };
  g.strokeStyle = INK; g.lineWidth = 11; path(); g.stroke();
  g.strokeStyle = '#fff'; g.lineWidth = 8; path(); g.stroke();
  g.strokeStyle = '#e23b44'; g.lineWidth = 8; g.setLineDash([7, 7]); path(); g.stroke(); g.setLineDash([]);
}

function gift(g, x, y, w, h, col, rib) {
  g.fillStyle = col; rr(g, x, y - h, w, h, 2); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
  g.fillStyle = rib; g.fillRect(x + w / 2 - 2, y - h, 4, h); g.fillRect(x, y - h * .55, w, 3);
  g.beginPath(); g.ellipse(x + w / 2 - 5, y - h - 3, 5, 3, -0.5, 0, Math.PI * 2); g.ellipse(x + w / 2 + 5, y - h - 3, 5, 3, 0.5, 0, Math.PI * 2); g.fill();
}

/* ---------- guirlandes ---------- */
function garlandAt(ga, t) { const [ax, ay] = ga.a, [bx, by] = ga.b; return [lerp(ax, bx, t), lerp(ay, by, t) + 18 + Math.sin(Math.PI * t) * ga.sag]; }
function bulbsOf(ga) {
  const n = Math.max(4, Math.round(Math.hypot(ga.b[0] - ga.a[0], ga.b[1] - ga.a[1]) / 34)), cols = ['#ff5252', '#ffd34a', '#5ee08a', '#6ec8ff', '#ff8ad8'];
  return Array.from({ length: n }, (_, i) => { const [x, y] = garlandAt(ga, (i + 0.5) / n); return { x, y, col: cols[i % cols.length] }; });
}

/* ---------- sapin-tremplin ---------- */
export function drawXmasTree(c, s) {
  const a = s.anim || 0, x = s.x + s.w / 2, base = s.y + s.h, sq = 1 - a * 0.22, w = 0.62 * U, h = 1.05 * U * sq;
  c.fillStyle = '#6b4426'; c.fillRect(x - 6, base - 16, 12, 16);
  for (let k = 0; k < 3; k++) {
    const ww = w * (0.5 - k * 0.12), yb = base - 12 - h * k * 0.28, yt = yb - h * 0.42;
    c.fillStyle = ['#1f6b45', '#258050', '#2c9058'][k]; c.beginPath(); c.moveTo(x - ww, yb); c.lineTo(x, yt); c.lineTo(x + ww, yb); c.closePath(); c.fill();
    c.strokeStyle = INK; c.lineWidth = 1.5; c.stroke();
    c.fillStyle = '#fbfdff'; c.beginPath(); c.moveTo(x - ww, yb); c.quadraticCurveTo(x, yb - 7, x + ww, yb); c.quadraticCurveTo(x, yb - 2, x - ww, yb); c.fill();
  }
  const cols = ['#ff5252', '#ffd34a', '#6ec8ff', '#ff8ad8'];
  for (let i = 0; i < 9; i++) { const k = i / 9, yy = base - 18 - k * h * 0.8, xx = x + Math.sin(i * 2.4) * w * (0.38 - k * 0.3); const on = (Math.floor(T * 3) + i) % 3; c.fillStyle = cols[i % 4]; c.globalAlpha = on ? 1 : 0.45; c.beginPath(); c.arc(xx, yy, 3.2, 0, Math.PI * 2); c.fill(); }
  c.globalAlpha = 1;
  c.fillStyle = '#ffd34a'; sparkle(c, x, base - 14 - h * 0.98, 7);
  if (a > 0) { c.fillStyle = `rgba(255,255,255,${a})`; for (let i = 0; i < 7; i++) { c.beginPath(); c.arc(x + Math.cos(i * 0.9) * 26 * (1 - a), base - 20 - (1 - a) * 34 + i * 2, 3, 0, Math.PI * 2); c.fill(); } }
}

/* ---------- effets : neige soulevée en marchant, à l'atterrissage, et en glissant sur la glace ---------- */
function snowFx(c, m) {
  const dt = 1 / 60;
  if (G && G.players && G.state !== 'over') for (const p of G.players) {
    const st = m.pstate[p.id] || (m.pstate[p.id] = { g: true, t: 0 });
    const gr = p.onGround && p.ground, snowy = gr && ((gr.s && gr.s.mat === 'snow') || (gr.sl && gr.sl.mat === 'snow')), icy = gr && ((gr.s && gr.s.ice) || (gr.sl && gr.sl.ice));
    const fx = p.x + PW / 2, fy = p.y + PH;
    if (p.onGround && !st.g && (snowy || icy)) for (let i = 0; i < 9; i++) m.puffs.push({ x: fx + (Math.random() - .5) * 20, y: fy, vx: (Math.random() - .5) * 120, vy: -40 - Math.random() * 70, l: 0, max: .45 + Math.random() * .3, r: 2 + Math.random() * 2.5, ice: icy });
    st.t -= dt;
    if (p.onGround && Math.abs(p.vx) > 90 && st.t <= 0 && (snowy || icy)) { st.t = icy ? 0.05 : 0.07; m.puffs.push({ x: fx - Math.sign(p.vx) * 8, y: fy - 1, vx: -Math.sign(p.vx) * (30 + Math.random() * 50), vy: -30 - Math.random() * 50, l: 0, max: .35 + Math.random() * .25, r: icy ? 1.4 + Math.random() : 1.8 + Math.random() * 2, ice: icy }); }
    st.g = p.onGround;
  }
  if (m.puffs.length > 260) m.puffs.splice(0, m.puffs.length - 260);
  for (const q of m.puffs) { q.l += dt; q.x += q.vx * dt; q.y += q.vy * dt; q.vx *= 0.94; q.vy += 160 * dt; }
  m.puffs = m.puffs.filter(q => q.l < q.max);
  for (const q of m.puffs) { const k = q.l / q.max; c.globalAlpha = 1 - k; c.fillStyle = q.ice ? '#dff6ff' : '#ffffff'; c.beginPath(); c.arc(q.x, q.y, q.r * (1 + k * 0.6), 0, Math.PI * 2); c.fill(); }
  c.globalAlpha = 1;
}

/* ---------- canon et boules de neige ---------- */
function drawSnowballs(c, m) {
  const k = m.cannon, S = G && G.snow, rec = S ? S.fire * 7 : 0;
  // fût du canon (recul au tir)
  c.save(); c.translate(k.x - 12 - rec, k.y);
  c.fillStyle = '#5a6488'; rr(c, -10, -12, 44, 24, 10); c.fill(); c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#e23b44'; c.fillRect(2, -12, 6, 24); c.fillRect(18, -12, 6, 24);
  c.fillStyle = '#2b2f4a'; c.beginPath(); c.ellipse(34, 0, 4, 10, 0, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#fbfdff'; rr(c, -10, -15, 44, 6, 3); c.fill();
  c.restore();
  if (!S) return;
  for (const b of S.balls) {
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(b.x - Math.sign(b.vx) * 14, b.y, 12, 5, 0, 0, Math.PI * 2); c.fill();
    const gr = c.createRadialGradient(b.x - 3, b.y - 3, 1, b.x, b.y, k.r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#c9d8f2');
    c.fillStyle = gr; c.beginPath(); c.arc(b.x, b.y, k.r, 0, Math.PI * 2); c.fill(); c.strokeStyle = 'rgba(38,64,108,.7)'; c.lineWidth = 1.4; c.stroke();
  }
}

// fiche de la carte : lue par le menu sans construire la carte
export const MAP_NEIGE = { id: 'neige', name: 'La Neige', skin: 'elf', thumbY: 0, build: () => decorNeige(mapNeige()) };

// (pour les outils) hauteur de la courbe de glace
export const curveY = (m, x) => { for (const sl of m.curve) if (x >= sl.x1 && x <= sl.x2) return slopeY(sl, x); return null; };
