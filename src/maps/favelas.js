import { P, S, Wv, addS, drawHide, fogOver, newMap, paintSolids } from './kit.js';
import { U } from '../core/config.js';
import { lerp, mulberry32, rr } from '../core/util.js';
/* =========================================================
   2. LES FAVELAS (12 × 6,6 unités ; au-dessus de l'épave, reliées par la plage)
   ========================================================= */
export function mapFavelas() {
  const m = newMap({ id: 'favelas', name: 'Les Favelas', skin: 'kid', W: 12 * U, H: 7.6 * U, FLOOR: 5.6 * U, edge: '#000' });
  const L = m.L;
  P(m, 0, 12, 0, 'ground', { h: 2 * U, noPaint: true });
  // maison de gauche : étage + toit en pente qui redescend jusqu'au bout du plancher (grenier)
  P(m, 0.75, 3.25, 1, 'slab');
  S(m, 0.75, 2, 3.25, 1, 'roof', 18);
  P(m, 2.5, 3.25, 2, 'slab');                          // terrasse du poteau (linge) — ne gêne pas la montée du toit
  // fil électrique entre les deux poteaux (x 2,75 et 6,5), il pend d'une demi-unité
  const x1 = 2.75, x2 = 6.5, n = 10;
  for (let i = 0; i < n; i++) { const a = x1 + (x2 - x1) * i / n, b = x1 + (x2 - x1) * (i + 1) / n, ya = 3 - 0.5 * Math.sin(Math.PI * i / n), yb = 3 - 0.5 * Math.sin(Math.PI * (i + 1) / n); S(m, a, ya, b, yb, 'wire', 9).oneway = true; }
  // maison du milieu : étage, petit toit-terrasse (perle) et son mur
  P(m, 5.75, 8, 1, 'slab');
  P(m, 7.25, 8, 2, 'slab');
  Wv(m, 8, 1, 2, 'slabwall', 'R');
  // la rivière sort de la mer et arrive au sol : petite bosse-tremplin (on peut la sauter)
  addS(m, { x: 8.3 * U, y: L(0) - 10, w: 0.55 * U, h: 10, kind: 'bounce', mat: 'riverbump', power: 4.5 * U, dyn: true });   // on marche dessus sans sauter ; il faut retomber dessus
  // plateformes dans le ciel
  P(m, 0, 1.5, 3, 'slab'); P(m, 0.75, 1.5, 4, 'slab'); P(m, 1.75, 2.5, 5, 'slab');
  P(m, 6, 8, 4, 'slab');
  // maison de droite : étage + toit-terrasse
  P(m, 9, 11, 1, 'slab');
  P(m, 9.5, 12, 2, 'slab');
  m.hide.push({ x1: 3.75 * U, x2: 4.85 * U, y: L(0), type: 'cactus' }, { x1: 2.52 * U, x2: 3.22 * U, y: L(2), type: 'laundry' }, { x1: 0.8 * U, x2: 1.3 * U, y: L(1), type: 'plant' }, { x1: 10.1 * U, x2: 10.6 * U, y: L(1), type: 'plant' });
  m.orbPairs.push({ a: { x: 1.75 * U, y: L(1) }, b: { x: 7.62 * U, y: L(2) }, style: 'ring' });
  m.spawns = [{ x: 0.4 * U, y: L(0) }, { x: 11.6 * U, y: L(0) }, { x: 6.3 * U, y: L(1) }, { x: 9.5 * U, y: L(1) }, { x: 0.75 * U, y: L(3) }, { x: 7 * U, y: L(4) }];
  m.paintFar = g => {
    const gr = g.createLinearGradient(0, 0, 0, L(0));
    gr.addColorStop(0, '#6fa8d6'); gr.addColorStop(.55, '#f3c890'); gr.addColorStop(1, '#f4a46b');
    g.fillStyle = gr; g.fillRect(0, 0, m.W, m.H);
    { const sx = 10.4 * U, sy = 2.0 * U, hl = g.createRadialGradient(sx, sy, 4, sx, sy, 6 * U);
      hl.addColorStop(0, 'rgba(255,250,228,1)'); hl.addColorStop(.035, 'rgba(255,244,210,.95)'); hl.addColorStop(.1, 'rgba(255,220,170,.45)'); hl.addColorStop(.35, 'rgba(255,200,150,.15)'); hl.addColorStop(1, 'rgba(255,190,140,0)');
      g.fillStyle = hl; g.fillRect(0, 0, m.W, m.H);
      }
    // collines couvertes de petites maisons (au loin)
    const hill = (base, amp, f, ph, col, houses, seed) => {
      const yAt = x => base - amp * Math.sin(x * f + ph) - amp * .35 * Math.sin(x * f * 3.1 + ph * 2);
      g.fillStyle = col; g.beginPath(); g.moveTo(0, L(0)); for (let x = 0; x <= m.W; x += 12) g.lineTo(x, yAt(x)); g.lineTo(m.W, L(0)); g.closePath(); g.fill();
      const r = mulberry32(seed);
      for (let i = 0; i < houses.n; i++) {
        const x = r() * m.W, y0 = yAt(x); const y = y0 + 4 + r() * (L(0) - y0 - 10); const w = houses.w * (0.7 + r() * .6), h = houses.h * (0.7 + r() * .6);
        g.fillStyle = houses.cols[Math.floor(r() * houses.cols.length)]; g.fillRect(x, y - h, w, h);
        g.fillStyle = 'rgba(60,35,30,.35)'; g.fillRect(x + w * .25, y - h * .65, Math.max(2, w * .18), Math.max(2, h * .25));
        g.fillStyle = 'rgba(0,0,0,.12)'; g.fillRect(x, y - h, w, 2);
      }
    };
    hill(3.0 * U, 0.5 * U, 0.0035, 0.6, '#d6a08c', { n: 240, w: 14, h: 10, cols: ['#e3b6a0', '#d99f8c', '#efc7a8', '#c99083', '#e8c9b2', '#bfa0a8'] }, 12);
    hill(3.9 * U, 0.35 * U, 0.005, 2.1, '#c98a76', { n: 160, w: 20, h: 15, cols: ['#e7a98e', '#f0c48f', '#9cc0b0', '#d98c7a', '#e7d0a8'] }, 13);
    g.fillStyle = 'rgba(244,164,107,.28)'; g.fillRect(0, 2.5 * U, m.W, L(0) - 2.5 * U);
  };
  m.paintBack = g => {
    const line = 'rgba(70,45,35,.75)';
    const wall = (x1, x2, y1, y2, col) => { g.fillStyle = col; g.fillRect(x1 * U, y1, (x2 - x1) * U, y2 - y1); g.fillStyle = 'rgba(0,0,0,.06)'; for (let y = y1 + 14; y < y2; y += 18) g.fillRect(x1 * U, y, (x2 - x1) * U, 1); g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(x1 * U, y1, (x2 - x1) * U, y2 - y1); };
    const win = (x, y, w, h) => { g.fillStyle = '#3d2c2a'; g.fillRect(x * U, y, w, h); g.fillStyle = 'rgba(255,214,140,.45)'; g.fillRect(x * U + 3, y + 3, w - 6, h - 6); g.strokeStyle = '#3d2c2a'; g.lineWidth = 2; g.beginPath(); g.moveTo(x * U + w / 2, y); g.lineTo(x * U + w / 2, y + h); g.moveTo(x * U, y + h / 2); g.lineTo(x * U + w, y + h / 2); g.stroke(); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x * U - 3, y + h, w + 6, 4); };
    const door = (x, w, h) => { g.fillStyle = '#6b3d2a'; g.fillRect(x * U, L(0) - h, w, h); g.strokeStyle = '#3a2016'; g.lineWidth = 2; g.strokeRect(x * U, L(0) - h, w, h); g.fillStyle = '#e0b040'; g.fillRect(x * U + w - 9, L(0) - h / 2, 4, 4); };
    // la rivière qui part au loin, derrière les maisons
    const rv = g.createLinearGradient(8.3 * U, L(0), 11.4 * U, L(2.7)); rv.addColorStop(0, '#4f9fc8'); rv.addColorStop(1, '#a9d4e6');
    g.fillStyle = '#c9b48a'; g.beginPath(); g.moveTo(8.12 * U, L(0)); g.bezierCurveTo(8.5 * U, L(0.9), 9.4 * U, L(1.5), 10.2 * U, L(2.1)); g.lineTo(10.4 * U, L(2.1)); g.bezierCurveTo(9.7 * U, L(1.4), 9.2 * U, L(0.8), 9.05 * U, L(0)); g.closePath(); g.fill();
    g.fillStyle = rv; g.beginPath(); g.moveTo(8.25 * U, L(0)); g.bezierCurveTo(8.6 * U, L(0.9), 9.45 * U, L(1.5), 10.22 * U, L(2.1)); g.lineTo(10.36 * U, L(2.1)); g.bezierCurveTo(9.65 * U, L(1.4), 9.1 * U, L(0.8), 8.9 * U, L(0)); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 1.5;
    for (let i = 0; i < 5; i++) { const t = (i + .5) / 6, x = lerp(8.55, 10.3, t) * U + (1 - t) * 10, y = lerp(L(0) - 8, L(2.1), Math.pow(t, .9)), w = (1 - t) * 18 + 3; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - 3, x + w, y); g.stroke(); }
    // maison de gauche
    wall(0.75, 3.25, L(1), L(0), '#e39d7c'); win(1.1, L(0.78), 70, 38); door(2.35, 34, 62);
    g.fillStyle = '#e8a988'; g.beginPath(); g.moveTo(0.75 * U, L(1)); g.lineTo(0.75 * U, L(2)); g.lineTo(3.25 * U, L(1)); g.closePath(); g.fill();
    g.strokeStyle = line; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#3d2c2a'; g.beginPath(); g.moveTo(1.0 * U, L(1) - 8); g.lineTo(1.0 * U, L(1.7)); g.lineTo(1.65 * U, L(1) - 8); g.closePath(); g.fill();
    g.fillStyle = 'rgba(255,214,140,.4)'; g.beginPath(); g.moveTo(1.04 * U, L(1) - 11); g.lineTo(1.04 * U, L(1.62)); g.lineTo(1.55 * U, L(1) - 11); g.closePath(); g.fill();
    // maison du milieu (étage du haut en retrait : seul le bout droit est un toit praticable)
    wall(5.75, 8, L(1), L(0), '#f1cf7a'); win(6.05, L(0.8), 76, 34); win(7.0, L(0.8), 40, 46); door(7.55, 30, 62);
    wall(5.95, 8, L(2), L(1), '#f6dc94'); win(6.3, L(1.82), 40, 48); win(7.4, L(1.82), 34, 44);
    g.fillStyle = '#e3c27a'; g.fillRect(5.95 * U, L(2), 1.3 * U, 6);
    // maison de droite
    wall(9, 11, L(1), L(0), '#9fcaa3'); win(9.3, L(0.8), 90, 34); door(10.45, 32, 62);
    wall(9.5, 12, L(2), L(1), '#b3d6b4'); win(9.8, L(1.8), 40, 44); win(10.6, L(1.8), 40, 44); win(11.4, L(1.8), 40, 44);
    g.fillStyle = '#a0634a'; g.beginPath(); g.moveTo(9.6 * U, L(2) - 4); g.lineTo(12 * U, L(2.8)); g.lineTo(12 * U, L(2) - 4); g.closePath(); g.fill(); g.strokeStyle = line; g.lineWidth = 2; g.stroke();
    g.strokeStyle = 'rgba(70,40,30,.45)'; g.lineWidth = 1; for (let x = 9.8; x < 12; x += .22) { g.beginPath(); g.moveTo(x * U, L(2) - 4); g.lineTo(x * U, L(2) - 4 - (x - 9.6) / 2.4 * 0.8 * U); g.stroke(); }
    // poteaux électriques
    for (const x of [2.75, 6.5]) { g.fillStyle = '#5b4636'; g.fillRect(x * U - 6, L(3) - 10, 12, 3 * U + 10); g.fillRect(x * U - 26, L(3) - 2, 52, 7); g.fillStyle = '#d9d2c6'; for (const d of [-20, 20]) { g.beginPath(); g.arc(x * U + d, L(3) - 4, 4, 0, Math.PI * 2); g.fill(); } }
    fogOver(g, 'rgba(246,196,150,.42)', m);
  };
  m.paintFore = g => {
    const rnd = mulberry32(55);
    // plage puis mer sous la route (limite physique : la route)
    const sg = g.createLinearGradient(0, L(0), 0, m.H); sg.addColorStop(0, '#d9c28e'); sg.addColorStop(1, '#ecdcae');
    g.fillStyle = sg; g.fillRect(0, L(0), m.W, m.H - L(0));
    for (let i = 0; i < 140; i++) { g.fillStyle = 'rgba(150,120,80,.35)'; g.fillRect(rnd() * m.W, L(0) + 20 + rnd() * 1.1 * U, 2, 2); }
    const sea = L(-1.45);
    g.fillStyle = '#3f9fc6'; g.beginPath(); g.moveTo(0, m.H); g.lineTo(0, sea); for (let x = 0; x <= m.W; x += 20) g.lineTo(x, sea + Math.sin(x * 0.02) * 7); g.lineTo(m.W, m.H); g.closePath(); g.fill();
    g.fillStyle = '#2f86ad'; g.fillRect(0, sea + 30, m.W, m.H);
    g.strokeStyle = 'rgba(255,255,255,.75)'; g.lineWidth = 2.5; g.beginPath(); for (let x = 0; x <= m.W; x += 20) { const y = sea + Math.sin(x * 0.02) * 7; x ? g.lineTo(x, y) : g.moveTo(x, y); } g.stroke();
    // la rivière qui traverse la plage, de la mer jusqu'à la route
    g.fillStyle = '#bfa676'; g.beginPath(); g.moveTo(8.05 * U, L(0) + 14); g.bezierCurveTo(8.0 * U, L(-0.6), 7.6 * U, L(-1.1), 7.3 * U, sea + 4); g.lineTo(9.85 * U, sea + 4); g.bezierCurveTo(9.4 * U, L(-1.0), 9.0 * U, L(-0.5), 9.05 * U, L(0) + 14); g.closePath(); g.fill();
    const rg2 = g.createLinearGradient(0, L(0), 0, sea); rg2.addColorStop(0, '#5aa7cc'); rg2.addColorStop(1, '#3f9fc6');
    g.fillStyle = rg2; g.beginPath(); g.moveTo(8.18 * U, L(0) + 14); g.bezierCurveTo(8.12 * U, L(-0.6), 7.75 * U, L(-1.1), 7.45 * U, sea + 6); g.lineTo(9.7 * U, sea + 6); g.bezierCurveTo(9.28 * U, L(-1.0), 8.9 * U, L(-0.5), 8.92 * U, L(0) + 14); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 1.6;
    for (let i = 0; i < 5; i++) { const t = (i + .5) / 5, y = lerp(L(0) + 24, sea - 4, t), x = lerp(8.55, 8.55, t) * U + Math.sin(i * 1.7) * 12, w = 10 + t * 26; g.beginPath(); g.moveTo(x - w, y); g.quadraticCurveTo(x, y - 4, x + w, y); g.stroke(); }
    // route en terre battue (la limite du bas)
    const rg = g.createLinearGradient(0, L(0), 0, L(0) + 20); rg.addColorStop(0, '#a87a52'); rg.addColorStop(1, '#7a5638');
    g.fillStyle = rg; g.fillRect(0, L(0), m.W, 20); g.fillStyle = 'rgba(255,230,200,.45)'; g.fillRect(0, L(0), m.W, 2.5);
    g.fillStyle = 'rgba(60,35,20,.25)'; for (let i = 0; i < 60; i++) g.fillRect(rnd() * m.W, L(0) + 5 + rnd() * 12, 3 + rnd() * 6, 2);
    g.fillStyle = '#7a5638'; g.fillRect(8.15 * U, L(0) + 14, 0.8 * U, 8); // petit pont de la rivière
    paintSolids(g, m, rnd);
  };
  m.dynBack = () => {};
  m.dynFront = c => drawHide(c, m);
  return m;
}

/* ---------------- LES FAVELAS : maisons empilées de toutes les couleurs ---------------- */
export function decorFavelas(m) {
  const L = m.L;
  const PALETTE = ['#e86a5a', '#f2b544', '#5bb6c9', '#8bc46a', '#c776b8', '#f08a3c', '#6f8fd8', '#e9d36a', '#4fb39a', '#d95f8c', '#b8a07a', '#9ad1e0'];
  m.paintBack = g => {
    const rnd = mulberry32(31); let last = '';
    const col = () => { let c; do c = PALETTE[Math.floor(rnd() * PALETTE.length)]; while (c === last); last = c; return c; };
    const line = 'rgba(55,35,30,.75)';
    const win = (x, y, w, h, kind) => {
      if (kind === 0) { g.fillStyle = '#3d2c2a'; g.fillRect(x, y, w, h); g.fillStyle = 'rgba(255,214,140,.5)'; g.fillRect(x + 3, y + 3, w - 6, h - 6); }
      else if (kind === 1) { g.fillStyle = 'rgba(40,30,30,.5)'; g.fillRect(x - 4, y, 4, h); g.fillRect(x + w, y, 4, h); g.fillStyle = '#2f2422'; g.fillRect(x, y, w, h); }
      else { g.fillStyle = '#3d2c2a'; g.beginPath(); g.moveTo(x, y + h); g.lineTo(x, y + w / 2); g.arc(x + w / 2, y + w / 2, w / 2, Math.PI, 0); g.lineTo(x + w, y + h); g.closePath(); g.fill(); }
    };
    const room = (x1, x2, y1, y2) => {
      const c = col(); g.fillStyle = c; g.fillRect(x1 * U, y1, (x2 - x1) * U, y2 - y1);
      { const sh = g.createLinearGradient(x1 * U, 0, x2 * U, 0); sh.addColorStop(0, 'rgba(60,20,30,.22)'); sh.addColorStop(.6, 'rgba(60,20,30,0)'); sh.addColorStop(1, 'rgba(255,230,180,.18)'); g.fillStyle = sh; g.fillRect(x1 * U, y1, (x2 - x1) * U, y2 - y1); g.fillStyle = 'rgba(40,15,20,.25)'; g.fillRect(x1 * U, y1, (x2 - x1) * U, 7); }
      g.fillStyle = 'rgba(0,0,0,.07)'; for (let y = y1 + 12; y < y2; y += 16) g.fillRect(x1 * U, y, (x2 - x1) * U, 1);
      if (rnd() < .6) { g.fillStyle = 'rgba(150,95,70,.35)'; const bx = x1 * U + rnd() * (x2 - x1) * U * .6; g.fillRect(bx, y1 + (y2 - y1) * .55, 18 + rnd() * 26, (y2 - y1) * .35); }
      const n = Math.max(1, Math.round((x2 - x1) * 1.6));
      for (let i = 0; i < n; i++) { const ww = 22 + rnd() * 14, hh = 22 + rnd() * 16; const x = x1 * U + (i + .5) * (x2 - x1) * U / n - ww / 2 + (rnd() - .5) * 8; win(x, y1 + 12 + rnd() * 8, ww, Math.min(hh, y2 - y1 - 26), Math.floor(rnd() * 3)); }
      g.strokeStyle = line; g.lineWidth = 2; g.strokeRect(x1 * U, y1, (x2 - x1) * U, y2 - y1);
    };
    const tank = (x, y) => { g.fillStyle = '#3d7fc4'; rr(g, x - 14, y - 26, 28, 26, 5); g.fill(); g.fillStyle = '#2a5f96'; g.fillRect(x - 14, y - 6, 28, 4); };
    const dish = (x, y) => { g.strokeStyle = '#e8e8e8'; g.lineWidth = 2; g.beginPath(); g.arc(x, y - 12, 9, 0.6, 3.4); g.stroke(); g.beginPath(); g.moveTo(x, y); g.lineTo(x, y - 9); g.stroke(); };
    const ac = (x, y) => { g.fillStyle = '#d8d8d0'; g.fillRect(x, y, 26, 18); g.strokeStyle = '#777'; g.lineWidth = 1; g.beginPath(); g.arc(x + 13, y + 9, 6, 0, Math.PI * 2); g.stroke(); };
    const tin = (x1, x2, y, c) => { g.fillStyle = c; g.beginPath(); g.moveTo(x1 * U - 6, y + 6); g.lineTo(x2 * U + 6, y - 4); g.lineTo(x2 * U + 6, y + 2); g.lineTo(x1 * U - 6, y + 12); g.closePath(); g.fill(); };
    // la rivière qui part au loin
    const rv = g.createLinearGradient(8.3 * U, L(0), 10.4 * U, L(2.1)); rv.addColorStop(0, '#4f9fc8'); rv.addColorStop(1, '#a9d4e6');
    g.fillStyle = '#c9b48a'; g.beginPath(); g.moveTo(8.12 * U, L(0)); g.bezierCurveTo(8.5 * U, L(0.9), 9.4 * U, L(1.5), 10.2 * U, L(2.1)); g.lineTo(10.4 * U, L(2.1)); g.bezierCurveTo(9.7 * U, L(1.4), 9.2 * U, L(0.8), 9.05 * U, L(0)); g.closePath(); g.fill();
    g.fillStyle = rv; g.beginPath(); g.moveTo(8.25 * U, L(0)); g.bezierCurveTo(8.6 * U, L(0.9), 9.45 * U, L(1.5), 10.22 * U, L(2.1)); g.lineTo(10.36 * U, L(2.1)); g.bezierCurveTo(9.65 * U, L(1.4), 9.1 * U, L(0.8), 8.9 * U, L(0)); g.closePath(); g.fill();
    // petites maisons du fond entre les grandes
    room(3.3, 3.95, L(1.5), L(0)); tin(3.3, 3.95, L(1.5) - 8, '#9aa3a8');
    room(4.85, 5.7, L(1.25), L(0)); tin(4.85, 5.7, L(1.25) - 8, '#c4703f');
    room(11.05, 12, L(1), L(0));
    // à gauche : immeuble étroit, chaque étage d'une couleur
    room(0, 0.75, L(1), L(0)); room(0, 0.75, L(2), L(1)); room(0, 0.75, L(3), L(2));
    room(0.75, 1.5, L(4), L(3));
    // maison au toit en pente + grenier
    room(0.75, 3.25, L(1), L(0));
    g.fillStyle = '#8a6a5c'; g.beginPath(); g.moveTo(0.75 * U, L(1)); g.lineTo(0.75 * U, L(2) + 22); g.lineTo(3.0 * U, L(1)); g.closePath(); g.fill(); g.fillStyle = 'rgba(0,0,0,.28)'; g.beginPath(); g.moveTo(0.75 * U, L(2) + 22); g.lineTo(3.0 * U, L(1)); g.lineTo(2.7 * U, L(1)); g.lineTo(0.75 * U, L(2) + 40); g.closePath(); g.fill();
    g.fillStyle = '#3d2c2a'; g.beginPath(); g.moveTo(1.0 * U, L(1) - 8); g.lineTo(1.0 * U, L(1.65)); g.lineTo(1.6 * U, L(1) - 8); g.closePath(); g.fill();
    // tour posée sur le toit qui monte jusqu'au toit de l'étage 5
    const roofY = x => L(2) + (x - 0.75) / 2.5 * U;
    g.fillStyle = col(); g.beginPath(); g.moveTo(1.8 * U, roofY(1.8)); g.lineTo(1.8 * U, L(3)); g.lineTo(2.45 * U, L(3)); g.lineTo(2.45 * U, roofY(2.45)); g.closePath(); g.fill(); g.strokeStyle = line; g.stroke();
    room(1.8, 2.45, L(4), L(3)); room(1.75, 2.5, L(5), L(4));
    tank(0.35 * U, L(3)); dish(1.25 * U, L(4)); tank(2.1 * U, L(5)); ac(0.05 * U, L(2.55)); ac(2.0 * U, L(3.6));
    // au milieu : chaque étage une maison différente
    room(5.75, 8, L(1), L(0)); room(5.95, 8, L(2), L(1)); room(6, 7.1, L(3), L(2)); room(7.1, 8, L(3), L(2)); room(6, 8, L(4), L(3));
    tank(6.4 * U, L(4)); dish(7.6 * U, L(4)); ac(7.65 * U, L(2.6));
    // à droite
    room(9, 11, L(1), L(0)); room(9.5, 10.7, L(2), L(1)); room(10.7, 12, L(2), L(1));
    g.fillStyle = '#b07a5c'; g.beginPath(); g.moveTo(10.7 * U, L(2)); g.lineTo(12 * U, L(2.55)); g.lineTo(12 * U, L(2)); g.closePath(); g.fill(); g.strokeStyle = line; g.lineWidth = 2; g.stroke();
    g.fillStyle = '#a0634a'; g.beginPath(); g.moveTo(10.62 * U, L(2) + 2); g.lineTo(12 * U, L(2.6) + 2); g.lineTo(12 * U, L(2.6) + 9); g.lineTo(10.62 * U, L(2) + 9); g.closePath(); g.fill();
    // portes
    for (const [x, h] of [[2.35, 62], [7.55, 62], [10.45, 62], [0.25, 54], [11.4, 54]]) { g.fillStyle = col(); g.fillRect(x * U, L(0) - h, 30, h); g.strokeStyle = '#3a2016'; g.lineWidth = 2; g.strokeRect(x * U, L(0) - h, 30, h); }
    // fils électriques emmêlés
    g.strokeStyle = 'rgba(30,25,25,.5)'; g.lineWidth = 1.2;
    for (const [x1, y1, x2, y2] of [[1.5, 3.7, 1.8, 3.65], [2.45, 3.4, 2.75, 3.0], [2.75, 2.9, 3.3, 1.45], [6.0, 3.5, 6.5, 3.0], [6.5, 2.9, 9.55, 1.85], [6.5, 2.75, 8.0, 2.4], [0.75, 2.6, 0.75, 2.6]]) { if (x1 === x2) continue; const sag = Math.min(30, Math.abs(x2 - x1) * 12); g.beginPath(); g.moveTo(x1 * U, L(y1)); g.quadraticCurveTo((x1 + x2) / 2 * U, (L(y1) + L(y2)) / 2 + sag, x2 * U, L(y2)); g.stroke(); }
    for (const x of [2.75, 6.5]) { g.fillStyle = '#5b4636'; g.fillRect(x * U - 6, L(3) - 10, 12, 3 * U + 10); g.fillRect(x * U - 26, L(3) - 2, 52, 7); }
    g.save(); g.globalCompositeOperation = 'source-atop';
    const lt = g.createLinearGradient(m.W, 0, 0, m.H); lt.addColorStop(0, 'rgba(255,214,150,.30)'); lt.addColorStop(.55, 'rgba(255,190,140,.05)'); lt.addColorStop(1, 'rgba(70,30,60,.30)');
    g.fillStyle = lt; g.fillRect(0, 0, m.W, m.H); g.restore();
    fogOver(g, 'rgba(246,200,170,.40)', m);
    // consoles sous les dalles : elles se lisent comme des balcons / toits-terrasses
    for (const s of m.solids) { if (s.mat !== 'slab') continue; g.fillStyle = '#4a3a33'; for (const x of [s.x + 8, s.x + s.w - 20]) { g.beginPath(); g.moveTo(x, s.y + s.h); g.lineTo(x + 12, s.y + s.h); g.lineTo(x, s.y + s.h + 16); g.closePath(); g.fill(); } }
  };
  return m;
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_FAVELAS = { id: 'favelas', name: 'Les Favelas', skin: 'kid', thumbY: 1, build: () => decorFavelas(mapFavelas()) };
