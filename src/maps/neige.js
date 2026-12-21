import { G } from '../core/state.js';
import { P, S, Wv, addS, drawHide, newMap } from './kit.js';
import { PH, PW, TH, U } from '../core/config.js';
import { T } from '../game/loop.js';
import { lerp, mulberry32, rr } from '../core/util.js';
import { slopeY } from '../engine/geometry.js';
/* =========================================================
   LA NEIGE (16 × 10,35 unités) — d'après les croquis de Clément
   En bas, l'eau sous la glace, comme une nappe : au ras de l'étage 1 côté château, au ras de l'étage 2 sous la
   courbe et sous le bonhomme de neige ; la glace qui la couvre casse quand on marche dessus.
   À gauche le château (créneaux, escalier de la tour jusqu'au couloir du canon), au milieu la boîte trouée,
   deux plateformes puis la courbe de glace (on glisse, on prend de l'élan, on est projeté),
   à droite le bonhomme de neige et ses bois, et l'étoile qui tourne et emmène vers le sommet.
   Une seule inclinaison pour toutes les pentes : 1 étage pour 1,5 unité.
   ========================================================= */
const SLOPE = 1.5;   // unités horizontales par étage, pour toutes les pentes de la carte
export function mapNeige() {
  const m = newMap({ id: 'neige', name: 'La Neige', skin: 'elf', W: 16 * U, H: 9.45 * U, FLOOR: 9 * U, edge: '#000' });
  const L = m.L;
  const pente = (x1, k1, k2) => S(m, x1, k1, x1 + Math.abs(k2 - k1) * SLOPE, k2, 'snow');   // pente à l'inclinaison commune
  const bois = (x1, k1, x2, k2) => S(m, x1, k1, x2, k2, 'snow');
  // ---------- l'eau et la glace qui casse ----------
  P(m, 0, 16, 0, 'lakebed', { h: 0.45 * U, noPaint: true, noSpawn: true });
  // la nappe : au ras de l'étage 1 côté château, puis elle monte sous la rampe et sous le bonhomme de neige
  m.water = [{ x1: 0, x2: 9.5 * U, y1: L(0.86), y2: L(0) }, { x1: 11 * U, x2: 16 * U, y1: L(1.84), y2: L(0) }];
  for (let i = 0; i < 6; i++) { const xa = 9.5 + i * 0.25, xb = xa + 0.25; m.water.push({ x1: xa * U, x2: xb * U, y1: L(1 + (xa - 9.5) / SLOPE) + TH, y2: L(0), under: true }); }   // sous la rampe, en marches fines
  m.ice = [[0, 1.75, 1], [3.75, 5.25, 1], [5.25, 6.75, 1], [6.75, 8.25, 1], [8.25, 9.5, 1], [14.75, 16, 2]];
  for (const [a, b, k] of m.ice) addS(m, { x: a * U, y: L(k), w: (b - a) * U, h: TH, kind: 'plat', mat: 'breakice', ice: true, crumble: true, once: true, dyn: true, noSpawn: true });
  // ---------- le château (à gauche) ----------
  P(m, 1.75, 3.75, 1, 'snow');                                     // ponton du château, au ras de l'eau
  P(m, 0, 1.5, 2, 'snow'); P(m, 3, 4.5, 2, 'snow');                // sous l'arche
  P(m, 4.5, 5.75, 3, 'snow');                                      // rebord de la tour (rejoint le mur de la boîte)
  P(m, 0, 4, 4, 'snow');                                           // grande salle
  P(m, 0.3, 1.25, 5, 'snow'); P(m, 2.1, 3.1, 5, 'snow'); P(m, 4.2, 5.2, 5, 'snow');   // les trois créneaux (dessin de Clément)
  P(m, 0, 0.4, 6, 'snow');                                         // rebord contre le mur gauche : du créneau au couloir du canon
  // ---------- en haut ----------
  P(m, 1.25, 5, 7, 'snow');                                        // couloir du canon
  P(m, 4.5, 8.25, 7.5, 'snow');                                    // demi-étage : il passe au-dessus du bout du couloir (petit passage)
  pente(8.25, 7.5, 7);                                             // petit bout de pente (raccourci : il ne gêne plus la courbe)
  P(m, 9.25, 12.25, 8, 'snow');                                    // le sommet : l'étoile y ramène
  // ---------- milieu : la boîte trouée et les deux plateformes au-dessus ----------
  Wv(m, 5.75, 2, 3, 'snowwall', 'L'); P(m, 5.75, 9.75, 2, 'snow'); // mur et fond de la boîte
  P(m, 6.5, 9.75, 3, 'snow');                                      // couvercle (trou à gauche, ouvert à droite)
  P(m, 5.75, 7.25, 4, 'snow'); P(m, 8, 10.75, 4, 'snow'); Wv(m, 10.75, 3.25, 4, 'snowwall', 'R');   // au-dessus, et son mur qui pend
  // ---------- la courbe de glace : de (6, étage 6) à (10, étage 6), fond à l'étage 5 ----------
  const N = 16, cx = 8, half = 2;
  m.curve = [];
  for (let i = 0; i < N; i++) {
    const xa = cx - half + 2 * half * i / N, xb = cx - half + 2 * half * (i + 1) / N, ka = 5 + ((xa - cx) / half) ** 2, kb = 5 + ((xb - cx) / half) ** 2;
    const sl = S(m, xa, ka, xb, kb, 'icecurve'); sl.ice = true; sl.chain = m.curve; m.curve.push(sl);
  }
  // ---------- le bonhomme de neige (à droite) ----------
  pente(9.5, 1, 2);                                                // rampe depuis le lac
  P(m, 11, 14.75, 2, 'snow'); Wv(m, 14.75, 1.5, 2, 'snowwall', 'R');   // son socle, et le petit mur qui pend
  P(m, 11.75, 14, 1, 'snow', { noSpawn: true });                   // la plateforme dans l'eau, sous le bonhomme (croquis)
  pente(11.5, 3, 4).body = true; S(m, 13, 4, 14.5, 3, 'snow').body = true;   // les épaules (dôme) : dessinées en neige, comme le corps
  // bois : deux de chaque côté, en zigzag (bas -> haut), même inclinaison que les pentes
  bois(11.3, 5.5, 12.05, 5); bois(13.95, 5, 14.7, 5.5);            // bois du bas
  bois(11.75, 6.5, 12.5, 6); bois(13.5, 6, 14.25, 6.5);            // bois du haut ; de celui de droite on saute sur l'étoile
  P(m, 14.75, 16, 4, 'snow');                                      // corniche de droite
  addS(m, { x: 11.0 * U, y: L(2) - 14, w: 0.27 * U, h: 14, kind: 'bounce', mat: 'xmastree', power: 3.85 * U, dyn: true });   // le sapin = tremplin (on retombe sur le bois du bas)
  // ---------- l'étoile (sens inverse des aiguilles) : son côté droit monte depuis le bois du haut à droite,
  // et du haut de l'étoile on saute sur le sommet ----------
  m.rot = { shape: 'star', n: 5, cx: 13.45 * U, cy: L(7.75), rOut: 0.8 * U, rIn: 0.38 * U, tip: 12, w: -0.5, ang: 0 };
  // ---------- le canon à boules de neige (collé au bord gauche) : il bouscule et fige un instant ----------
  m.cannon = { x: 0.28 * U, y: L(7) - 17, dir: 1, period: 2.6, first: 2.0, speed: 320, r: 10, push: 340, hop: 150, freeze: 0.45 };
  // ---------- perles, cachettes, apparitions ----------
  m.orbPairs.push({ a: { x: 2.2 * U, y: L(1) }, b: { x: 11.4 * U, y: L(8) }, style: 'full' }, { a: { x: 3.0 * U, y: L(7) }, b: { x: 15.4 * U, y: L(4) }, style: 'ring' });
  m.hide.push({ x1: 2.7 * U, x2: 3.6 * U, y: L(1), type: 'xmas' }, { x1: 1.0 * U, x2: 1.9 * U, y: L(4), type: 'xmas' }, { x1: 13.85 * U, x2: 14.65 * U, y: L(2), type: 'xmas' });
  m.spawns = [{ x: 2.0 * U, y: L(1) }, { x: 12.4 * U, y: L(2) }, { x: 3.4 * U, y: L(4) }, { x: 7.75 * U, y: L(2) }, { x: 2.6 * U, y: L(7) }, { x: 10.4 * U, y: L(8) }, { x: 15.4 * U, y: L(4) }];
  m.flagBase = { x: cx * U, y: L(5) };   // Drapeau : au fond de la courbe
  return m;
}

/* ---------------- décor ---------------- */
const INK = '#26406c';   // contour des éléments jouables : bien plus foncé que le fond

export function decorNeige(m) {
  const L = m.L, W = m.W, H = m.H, Lx = (x, k) => [x * U, L(k)];
  // guirlandes : accrochées sous deux plateformes (ou entre deux points solides), jamais dans le vide
  m.garlands = [
    { a: Lx(1.3, 7), b: Lx(4.95, 7), sag: 22 },
    { a: Lx(0.05, 4), b: Lx(3.95, 4), sag: 22 },
    { a: Lx(9.3, 8), b: Lx(12.2, 8), sag: 22 },
    { a: Lx(4.55, 7.5), b: Lx(8.2, 7.5), sag: 20 },
    { a: Lx(8.05, 4), b: Lx(10.7, 4), sag: 16 },
  ].map(g => Object.assign(g, { bulbs: bulbsOf(g) }));
  m.flakes = [];
  { const r = mulberry32(8); for (let i = 0; i < 150; i++) m.flakes.push({ x: r() * W, y: r() * H, z: 0.4 + r() * 0.6, ph: r() * 6, r: 0.8 + r() * 2.2 }); }
  m.fish = [];
  { const r = mulberry32(31); for (let i = 0; i < 11; i++) { const w = m.water[i % 3 === 2 ? 1 : 0]; m.fish.push({ w, x: w.x1 + 20 + r() * (w.x2 - w.x1 - 40), y: w.y1 + 20 + r() * (w.y2 - w.y1 - 34), v: (r() < .5 ? -1 : 1) * (18 + r() * 16), ph: r() * 6, col: ['#ff9a3c', '#ffd25a', '#cfe8ff'][i % 3], flee: 0 }); } }
  m.shards = [];   // morceaux de glace qui flottent après une cassure (visuel seulement)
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
    // l'eau du lac (fond) : du bord gauche jusque sous le bonhomme de neige
    underRamp(g, m, '#4f93d6');   // sous la rampe aussi, l'eau remplit tout
    for (const w of m.water) { if (w.under) continue; const wg = g.createLinearGradient(0, w.y1, 0, w.y2); wg.addColorStop(0, '#5aa2e4'); wg.addColorStop(1, '#244a8c'); g.fillStyle = wg; g.fillRect(w.x1, w.y1, w.x2 - w.x1, w.y2 - w.y1);
      g.strokeStyle = 'rgba(200,235,255,.18)'; g.lineWidth = 6; for (let x = w.x1 + 40; x < w.x2; x += 130) { g.beginPath(); g.moveTo(x, w.y1 + 6); g.lineTo(x - 40, w.y2); g.stroke(); } }
    paintCastle(g, m, rnd);
    paintSnowman(g, m);
    // sucres d'orge posés sur les plateformes
    for (const [x, k, h] of [[9.75, 8, 62], [0.75, 2, 54], [15.35, 4, 58]]) candyCane(g, x * U, L(k), h);
    // cadeaux au pied du sapin
    gift(g, 11.62 * U, L(2), 22, 18, '#e8434a', '#ffd34a'); gift(g, 11.9 * U, L(2), 18, 14, '#3fa86a', '#fff');
    // fils des guirlandes (les ampoules clignotent, dessinées à part)
    for (const ga of m.garlands) { g.strokeStyle = '#1f5a3a'; g.lineWidth = 2.2; g.beginPath(); for (let i = 0; i <= 24; i++) { const [x, y] = garlandAt(ga, i / 24); i ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke(); }
  };

  m.paintFore = g => {
    const rnd = mulberry32(5);
    // fond du lac : galets sombres
    const by = L(0);
    const bg = g.createLinearGradient(0, by, 0, H); bg.addColorStop(0, '#4a5d92'); bg.addColorStop(1, '#2a3760');
    g.fillStyle = bg; g.fillRect(0, by, W, H - by);
    for (let i = 0; i < 120; i++) { g.fillStyle = ['#5d6ea4', '#52639a', '#7181b3'][i % 3]; g.beginPath(); g.ellipse(rnd() * W, by + 6 + rnd() * 30, 3 + rnd() * 6, 2 + rnd() * 3, 0, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = INK; g.lineWidth = 2; g.beginPath(); g.moveTo(0, by); g.lineTo(W, by); g.stroke();
    paintFall(g, m);
    for (const sl of m.slopes) if (sl.mat === 'snow') (sl.body ? bodySlope : snowSlope)(g, sl, rnd);
    paintCurve(g, m);
    for (const s of m.solids) if (s.mat === 'snow') snowBlock(g, s, rnd); else if (s.mat === 'snowwall') snowWall(g, s);
    // support du canon, vissé au bord gauche de la carte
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
    const dt = 1 / 60;
    for (const f of m.fish) {
      const w = f.w;
      let near = null;
      if (G && G.players) for (const p of G.players) if (p.wet && Math.hypot(p.x + PW / 2 - f.x, p.y + PH / 2 - f.y) < 140) near = p;
      if (near) { f.flee = 1; f.v = Math.sign(f.x - near.x - PW / 2 || 1) * 120; }
      else if (f.flee > 0) { f.flee -= dt; if (f.flee <= 0) f.v = Math.sign(f.v) * (18 + Math.random() * 16); }
      f.x += f.v * dt; f.y += Math.sin(T * 2 + f.ph) * 0.2;
      f.y = Math.max(w.y1 + 16, Math.min(w.y2 - 10, f.y));
      if ((f.x < w.x1 + 14 && f.v < 0) || (f.x > w.x2 - 16 && f.v > 0)) f.v = -f.v;   // demi-tour au bord du lac
      const d = Math.sign(f.v) || 1, wag = Math.sin(T * (f.flee > 0 ? 22 : 8) + f.ph) * 2;
      c.fillStyle = f.col; c.beginPath(); c.ellipse(f.x, f.y, 8, 3.6, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(f.x - 6 * d, f.y); c.lineTo(f.x - 12 * d, f.y - 4 + wag); c.lineTo(f.x - 12 * d, f.y + 4 + wag); c.closePath(); c.fill();
      c.fillStyle = '#1d2440'; c.beginPath(); c.arc(f.x + 4 * d, f.y - 1, 1.2, 0, Math.PI * 2); c.fill();
    }
  };

  m.dynFront = c => {
    // l'eau par-dessus les nageurs, et sa surface qui ondule
    underRamp(c, m, 'rgba(70,140,220,.30)');
    for (const w of m.water) {
      if (w.under) continue;
      c.fillStyle = 'rgba(70,140,220,.30)'; c.fillRect(w.x1, w.y1, w.x2 - w.x1, w.y2 - w.y1);
      c.strokeStyle = 'rgba(235,250,255,.9)'; c.lineWidth = 2; c.beginPath();
      for (let x = w.x1; x <= w.x2; x += 6) { const y = w.y1 + Math.sin(x * 0.07 + T * 2.6) * 1.8; x === w.x1 ? c.moveTo(x, y) : c.lineTo(x, y); }
      c.stroke();
    }
    // ronds dans l'eau autour de ceux qui nagent près de la surface
    if (G && G.players) for (const p of G.players) { const w = m.water.find(q => p.x + PW / 2 > q.x1 && p.x + PW / 2 < q.x2); if (!w || !(p.wet && p.y < w.y1 + 30)) continue; const k = (T * 1.4 + p.id * 0.3) % 1; c.strokeStyle = `rgba(255,255,255,${0.6 * (1 - k)})`; c.lineWidth = 1.5; c.beginPath(); c.ellipse(p.x + PW / 2, w.y1, 8 + k * 26, 2 + k * 4, 0, 0, Math.PI * 2); c.stroke(); }
    drawShards(c, m);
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

function bodySlope(g, sl) {   // épaule du bonhomme : de la neige, pas un bloc de glace
  g.beginPath(); g.moveTo(sl.x1, sl.y1); g.lineTo(sl.x2, sl.y2); g.lineTo(sl.x2, sl.y2 + sl.t); g.lineTo(sl.x1, sl.y1 + sl.t); g.closePath();
  const gr = g.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, Math.max(sl.y1, sl.y2) + sl.t); gr.addColorStop(0, '#ffffff'); gr.addColorStop(1, '#cdd6f2');
  g.fillStyle = gr; g.fill(); g.strokeStyle = 'rgba(38,64,108,.75)'; g.lineWidth = 1.6; g.stroke();
  g.lineCap = 'round'; g.strokeStyle = '#ffffff'; g.lineWidth = 5; g.beginPath(); g.moveTo(sl.x1, sl.y1 + 1); g.lineTo(sl.x2, sl.y2 + 1); g.stroke();
}

function snowSlope(g, sl) {
  const q = () => { g.beginPath(); g.moveTo(sl.x1, sl.y1); g.lineTo(sl.x2, sl.y2); g.lineTo(sl.x2, sl.y2 + sl.t); g.lineTo(sl.x1, sl.y1 + sl.t); g.closePath(); };
  const gr = g.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, Math.max(sl.y1, sl.y2) + sl.t); gr.addColorStop(0, '#dff4ff'); gr.addColorStop(1, '#86bde8');
  q(); g.fillStyle = gr; g.fill(); g.strokeStyle = INK; g.lineWidth = 2; g.stroke();
  // neige le long du dessus
  g.lineCap = 'round'; g.strokeStyle = INK; g.lineWidth = 9; g.beginPath(); g.moveTo(sl.x1, sl.y1 + 1); g.lineTo(sl.x2, sl.y2 + 1); g.stroke();
  g.strokeStyle = '#fbfdff'; g.lineWidth = 6.4; g.stroke();
}

// l'eau sous la rampe (triangle entre le bas de la rampe et le bassin du bonhomme)
function underRamp(g, m, col) {
  const L = m.L; g.fillStyle = col; g.beginPath(); g.moveTo(9.5 * U, L(0.86)); g.lineTo(9.5 * U, L(1) + TH); g.lineTo(11 * U, L(2) + TH); g.lineTo(11 * U, L(0)); g.lineTo(9.5 * U, L(0)); g.closePath(); g.fill();
}

/* ---------- là où la nappe monte (sous le haut de la rampe) : une cascade gelée ---------- */
function paintFall(g, m) {
  const L = m.L, x = 9.5 * U, y1 = L(1) + TH, y2 = L(0.86);
  const gr = g.createLinearGradient(x - 14, 0, x + 8, 0); gr.addColorStop(0, 'rgba(210,240,255,.9)'); gr.addColorStop(1, 'rgba(140,200,240,.85)');
  g.fillStyle = gr; g.beginPath(); g.moveTo(x, y1); g.lineTo(x, y2 + 4);
  for (let y = y2 + 4, i = 0; y >= y1; y -= 10, i++) g.lineTo(x - 8 - (i % 2) * 6, y);
  g.closePath(); g.fill(); g.strokeStyle = INK; g.lineWidth = 1.5; g.stroke();
  g.strokeStyle = 'rgba(255,255,255,.8)'; g.lineWidth = 1.5; for (let i = 0; i < 3; i++) { g.beginPath(); g.moveTo(x - 3 - i * 3, y1 + 4); g.lineTo(x - 4 - i * 3, y2); g.stroke(); }
}

/* ---------- glace du lac : se fend quand on marche dessus, puis se brise pour la partie ---------- */
export function drawBreakIce(c, s) {
  if (s.off) return;
  const { x, y, w, h } = s, sx = s.shake || 0, k = s.state === 'shake' ? 1 - Math.max(0, s.t) / 0.6 : 0;
  c.save(); c.translate(sx, 0);
  const gr = c.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, 'rgba(240,252,255,.96)'); gr.addColorStop(.4, 'rgba(184,228,250,.85)'); gr.addColorStop(1, 'rgba(124,186,232,.75)');
  // bords dentelés (glace)
  const edge = (x0, dir) => { for (let i = 0; i <= 4; i++) c.lineTo(x0 + dir * ((i % 2) ? 3 : 0), y + h * i / 4); };
  c.beginPath(); c.moveTo(x, y); c.lineTo(x + w, y); edge(x + w, -1); c.lineTo(x, y + h); for (let i = 4; i >= 0; i--) c.lineTo(x + ((i % 2) ? 3 : 0), y + h * i / 4); c.closePath();
  c.fillStyle = gr; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.8; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.95)'; c.fillRect(x + 2, y, w - 4, 3);
  // fissures : légères au repos, qui s'étendent quand elle va céder
  c.strokeStyle = k > 0 ? `rgba(38,64,108,${0.5 + k * 0.4})` : 'rgba(255,255,255,.7)'; c.lineWidth = k > 0 ? 1.4 : 1;
  const n = Math.max(2, Math.round(w / 45));
  for (let i = 0; i < n; i++) { const cx = x + w * (i + 0.5) / n, l = k > 0 ? 6 + k * 18 : 5; c.beginPath(); c.moveTo(cx, y + 2); c.lineTo(cx - l * 0.5, y + h * 0.6); c.lineTo(cx + l * 0.3, y + h - 1); c.moveTo(cx - l * 0.25, y + h * 0.3); c.lineTo(cx + l * 0.8, y + h * 0.45); c.stroke(); }
  c.restore();
}

// quand une plaque cède : éclats qui volent, puis quelques morceaux qui flottent et dérivent doucement
function drawShards(c, m) {
  if (!G || !G.solids) return;
  for (const s of G.solids) if (s.mat === 'breakice' && s.off && !s.broke) {
    s.broke = true;
    for (let i = 0; i < 12; i++) m.puffs.push({ x: s.x + Math.random() * s.w, y: s.y + 4, vx: (Math.random() - .5) * 160, vy: -60 - Math.random() * 120, l: 0, max: .5 + Math.random() * .3, r: 2 + Math.random() * 3, ice: true });
    const w = m.water.find(q => s.x + s.w / 2 > q.x1 && s.x + s.w / 2 < q.x2) || m.water[0];
    for (let i = 0; i < Math.round(s.w / 40); i++) m.shards.push({ w, x: s.x + (i + 0.3 + Math.random() * 0.4) * 40, wd: 14 + Math.random() * 16, a: (Math.random() - .5) * 0.5, ph: Math.random() * 6, v: (Math.random() - .5) * 6 });
  }
  for (const q of m.shards) {
    const w = q.w; q.x += q.v / 60; if (q.x < w.x1 + 10 || q.x > w.x2 - 10) q.v = -q.v;
    const y = w.y1 + 3 + Math.sin(T * 1.6 + q.ph) * 1.5;
    c.save(); c.translate(q.x, y); c.rotate(q.a + Math.sin(T + q.ph) * 0.05);
    c.fillStyle = 'rgba(220,245,255,.92)'; c.beginPath(); c.moveTo(-q.wd / 2, 2); c.lineTo(-q.wd / 2 + 4, -3); c.lineTo(q.wd / 2 - 2, -4); c.lineTo(q.wd / 2, 2); c.closePath(); c.fill();
    c.strokeStyle = 'rgba(38,64,108,.7)'; c.lineWidth = 1; c.stroke(); c.restore();
  }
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

/* ---------- château (décor : seules ses plateformes sont solides) ----------
   Pierres claires bien appareillées, ombre et lumière sur chaque bloc, neige sur les rebords ;
   pilotis qui plongent dans le lac, porte à herse, bannières, tour de gauche qui porte le canon. */
function paintCastle(g, m, rnd) {
  const L = m.L;
  const wall = (x1, x2, k1, k2, tone = 0) => {   // mur en pierres de taille
    const x = x1 * U, y = L(k2), w = (x2 - x1) * U, h = L(k1) - L(k2);
    const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, `hsl(236,30%,${74 - tone}%)`); gr.addColorStop(1, `hsl(236,26%,${66 - tone}%)`);
    g.fillStyle = gr; g.fillRect(x, y, w, h);
    g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
    const bh = 20, bw = 38;
    for (let yy = y, row = 0; yy < y + h; yy += bh, row++) for (let xx = x - (row % 2) * bw / 2; xx < x + w; xx += bw) {
      const v = rnd() * 7 - 3.5;
      g.fillStyle = `hsla(236,28%,${70 - tone + v}%,.9)`; g.fillRect(xx + 1.5, yy + 1.5, bw - 3, bh - 3);
      g.fillStyle = 'rgba(255,255,255,.28)'; g.fillRect(xx + 1.5, yy + 1.5, bw - 3, 2.5);                 // arête éclairée
      g.fillStyle = 'rgba(40,44,96,.18)'; g.fillRect(xx + 1.5, yy + bh - 4, bw - 3, 2.5);                  // dessous dans l'ombre
    }
    g.restore();
    g.strokeStyle = 'rgba(46,52,108,.55)'; g.lineWidth = 2; g.strokeRect(x, y, w, h);
  };
  const snowCap = (x1, x2, y) => { g.fillStyle = '#f7f9ff'; g.beginPath(); g.moveTo(x1 - 3, y + 4); for (let x = x1 - 3; x <= x2 + 3; x += 8) g.lineTo(x, y - 3 - Math.sin(x * 0.2) * 1.2); g.lineTo(x2 + 3, y + 4); for (let x = x2 + 3; x >= x1 - 3; x -= 7) g.lineTo(x, y + 4 + (Math.sin(x * 0.37) > 0.5 ? 4 : 0)); g.closePath(); g.fill(); };
  const arch = (cx, kBase, w, h, fill) => { const x = cx * U - w / 2, yb = L(kBase); g.fillStyle = fill; g.beginPath(); g.moveTo(x, yb); g.lineTo(x, yb - h + w / 2); g.arc(cx * U, yb - h + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, yb); g.closePath(); g.fill(); };
  // pilotis de pierre sous le ponton, qui plongent dans le lac
  for (const x of [1.95, 2.75, 3.55]) { g.fillStyle = '#7b7fb4'; g.fillRect(x * U - 9, L(1), 18, L(0) - L(1)); g.fillStyle = 'rgba(255,255,255,.25)'; g.fillRect(x * U - 9, L(1), 4, L(0) - L(1)); }
  // corps du château, du ponton jusque sous les créneaux ; petite tourelle contre le bord gauche sous le rebord
  wall(0, 4.5, 1, 4.65);
  wall(0, 0.42, 4.65, 6, 4);
  snowCap(0, 4.5 * U, L(4.65));
  for (const [a, b] of [[0.3, 1.25], [2.1, 3.1], [4.2, 5.2]]) wall(a + 0.08, b - 0.08, 4.65, 5, 2);   // merlons : leur dessus est le créneau
  // porte à herse, éclairée de l'intérieur
  arch(2.05, 1, 0.8 * U, 1.75 * U, '#2c2f63');
  arch(2.05, 1, 0.62 * U, 1.6 * U, '#f2b860');
  g.strokeStyle = '#3b2c22'; g.lineWidth = 3; for (let x = 1.78; x <= 2.33; x += 0.11) { g.beginPath(); g.moveTo(x * U, L(1)); g.lineTo(x * U, L(2.4)); g.stroke(); } for (let k = 1.25; k < 2.4; k += 0.3) { g.beginPath(); g.moveTo(1.74 * U, L(k)); g.lineTo(2.36 * U, L(k)); g.stroke(); }
  g.strokeStyle = '#8d90c4'; g.lineWidth = 6; g.beginPath(); g.arc(2.05 * U, L(2.75) + 0.4 * U, 0.42 * U, Math.PI * 1.05, Math.PI * 1.95); g.stroke();
  // fenêtres en ogive, croisillon et lumière chaude
  const win = (x, k) => { arch(x, k, 22, 40, '#2f3368'); arch(x, k - 0.04, 15, 33, '#f6c56c'); g.fillStyle = '#2f3368'; g.fillRect(x * U - 1, L(k) - 33, 2, 31); g.fillRect(x * U - 8, L(k) - 18, 16, 2); snowCap(x * U - 13, x * U + 13, L(k) + 1); };
  win(0.55, 2.85); win(3.7, 2.85);
  // bannières rouges et or
  for (const x of [1.0, 3.15]) { g.fillStyle = '#c23a47'; g.beginPath(); g.moveTo(x * U - 15, L(3.88)); g.lineTo(x * U + 15, L(3.88)); g.lineTo(x * U + 15, L(3.15)); g.lineTo(x * U, L(3.27)); g.lineTo(x * U - 15, L(3.15)); g.closePath(); g.fill(); g.fillStyle = '#ffd34a'; g.fillRect(x * U - 15, L(3.88), 30, 4); g.beginPath(); g.moveTo(x * U, L(3.7)); for (let i = 1; i <= 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, r = i % 2 ? 3.5 : 8; g.lineTo(x * U + Math.cos(a) * r, L(3.58) + Math.sin(a) * r); } g.closePath(); g.fill(); }
  // couronne de Noël au-dessus de la porte
  { const x = 2.05 * U, y = L(3.35); g.strokeStyle = '#2f7a46'; g.lineWidth = 8; g.beginPath(); g.arc(x, y, 15, 0, Math.PI * 2); g.stroke(); g.fillStyle = '#e8434a'; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; g.beginPath(); g.arc(x + Math.cos(a) * 15, y + Math.sin(a) * 15, 2.6, 0, Math.PI * 2); g.fill(); } g.beginPath(); g.moveTo(x, y + 15); g.lineTo(x - 8, y + 26); g.lineTo(x + 8, y + 26); g.closePath(); g.fill(); }
  // tour de droite : du ponton jusqu'à son sommet (plateforme), créneaux
  wall(4.5, 5.25, 1, 4.65, 3);
  win(4.87, 3.9); win(4.87, 2.0);
  // neige sur les rebords des fenêtres et du mur
  g.fillStyle = 'rgba(40,44,96,.15)'; g.fillRect(0, L(1), 4.5 * U, 6);
}

/* ---------- bonhomme de neige avec des bois de renne (décor, derrière ses plateformes) ---------- */
function paintSnowman(g, m) {
  const L = m.L, X = 13 * U, HY = 4.9, HR = 0.85;   // tête posée sur les épaules (le haut du dôme est à l'étage 4)
  const ball = (cy, r) => { const gr = g.createRadialGradient(X - r * .35, cy - r * .4, r * .1, X, cy, r); gr.addColorStop(0, '#ffffff'); gr.addColorStop(.7, '#e3e9fb'); gr.addColorStop(1, '#b9c3e6'); g.fillStyle = gr; g.beginPath(); g.arc(X, cy, r, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(70,80,140,.45)'; g.lineWidth = 2; g.stroke(); };
  // bois de renne : ils partent de la tête et portent les quatre plateformes en biais
  g.strokeStyle = '#8a5a34'; g.lineCap = 'round'; g.lineWidth = 9;
  for (const [x1, k1, x2, k2] of [[12.2, 4.95, 11.95, 5.15], [13.8, 4.95, 14.05, 5.15], [12.6, 5.5, 12.35, 6.08], [13.4, 5.5, 13.65, 6.08]]) { g.beginPath(); g.moveTo(x1 * U, L(k1)); g.lineTo(x2 * U, L(k2)); g.stroke(); }
  ball(L(3), 1.0 * U);       // corps
  ball(L(HY), HR * U);       // tête
  // écharpe rouge rayée, au cou, juste au-dessus des épaules
  g.fillStyle = '#d9363e'; rr(g, X - 0.55 * U, L(4.22), 1.1 * U, 18, 9); g.fill();
  g.fillStyle = '#ffd34a'; for (let x = X - 0.45 * U; x < X + 0.5 * U; x += 24) g.fillRect(x, L(4.22) + 2, 7, 14);
  // visage : yeux, nez-carotte, sourire ; boutons
  g.fillStyle = '#25283f'; for (const dx of [-0.26, 0.26]) { g.beginPath(); g.arc(X + dx * U, L(HY + 0.22), 7.5, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = '#ff8a2b'; g.beginPath(); g.moveTo(X - 6, L(HY) - 7); g.lineTo(X + 48, L(HY - 0.04)); g.lineTo(X - 6, L(HY) + 7); g.closePath(); g.fill();
  g.fillStyle = '#25283f'; for (let i = 0; i < 5; i++) { const a = Math.PI * (0.2 + i * 0.15); g.beginPath(); g.arc(X + Math.cos(a) * 0.38 * U, L(HY) + Math.sin(a) * 0.38 * U - 4, 4.2, 0, Math.PI * 2); g.fill(); }
  for (const k of [3.5, 3.0, 2.5]) { g.beginPath(); g.arc(X, L(k), 7, 0, Math.PI * 2); g.fill(); }
  g.fillStyle = 'rgba(255,120,140,.35)'; for (const dx of [-0.42, 0.42]) { g.beginPath(); g.arc(X + dx * U, L(HY - 0.12), 10, 0, Math.PI * 2); g.fill(); }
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
