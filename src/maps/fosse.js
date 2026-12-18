import { T } from '../game/loop.js';
import { TH, U } from '../core/config.js';
import { fogOver, newMap, paintSolids } from './kit.js';
import { mulberry32 } from '../core/util.js';
/* =========================================================
   7. DROPPER — LA FOSSE (10 × 74 unités, un puits à descendre)
   On tombe (freiné par l'eau) en évitant coraux, murènes, méduses
   et ancres qui tournent ; des paliers servent de points de reprise.
   ========================================================= */
export function mapFosse() {
  const m = newMap({ id: 'dropper', name: 'La Fosse', skin: 'fish', W: 10 * U, H: 74 * U, FLOOR: 73 * U, edge: '#000', parallax: 1 });
  const Y = u => u * U, X = u => u * U;
  m.solids.push({ x: 0, y: 0, w: X(0.5), h: m.H, kind: 'wall', mat: 'reef' }, { x: X(9.5), y: 0, w: X(0.5), h: m.H, kind: 'wall', mat: 'reef' });
  m.solids.push({ x: 0, y: Y(73), w: m.W, h: Y(1), kind: 'plat', mat: 'sand' });
  m.solids.push({ x: X(0.5), y: 0, w: X(9), h: Y(0.4), kind: 'wall', mat: 'reef' });
  m.solids.push({ x: X(0.5), y: Y(3), w: X(9), h: TH, kind: 'trap', mat: 'trap', dyn: true });   // la trappe de départ
  m.spawns = [{ x: X(5.3), y: Y(3) }, { x: X(6.4), y: Y(3) }, { x: X(7.5), y: Y(3) }, { x: X(8.6), y: Y(3) }, { x: X(4.2), y: Y(3) }, { x: X(3.1), y: Y(3) }];   // tous au-dessus du premier passage
  m.checkpoints = [3.6, 16, 30, 43, 56].map(u => Y(u));
  m.cpX = [[5.3, 6.4, 7.5, 8.6], [3.6, 4.4, 5.2, 6], [5.6, 6.2, 6.8, 7.4], [6.5, 7.2, 7.9, 8.6], [1.6, 2.4, 7.6, 8.4]];   // reprises à l'abri, au-dessus d'un passage
  m.finishY = Y(68.5);
  const H = [];
  const bar = (x1, x2, y, h = 0.42) => H.push({ type: 'bar', x: X(x1), y: Y(y), w: X(x2 - x1), h: Y(h) });
  const slide = (w, y, a, b, sp, ph = 0) => H.push({ type: 'slide', w: X(w), y: Y(y), h: Y(0.42), a: X(a), b: X(b), sp, ph });
  const jelly = (x, y, r, ax, ay, sp, ph = 0) => H.push({ type: 'jelly', x: X(x), y: Y(y), r: Y(r), ax: X(ax), ay: Y(ay), sp, ph });
  const spin = (x, y, len, sp, ph = 0) => H.push({ type: 'spin', x: X(x), y: Y(y), len: X(len), th: 18, sp, ph });
  const _gate = (y, gw, a, b, sp) => H.push({ type: 'gate', y: Y(y), h: Y(0.42), gw: X(gw), a: X(a), b: X(b), sp });
  // 1. les coraux : passer d'un trou à l'autre
  bar(0.5, 4.5, 8); bar(5, 9.5, 11.5); bar(0.5, 3, 14); bar(6.5, 9.5, 14);
  // 2. les murènes qui glissent
  slide(2.6, 19, 0.5, 9.5, 0.9); slide(2.5, 23, 0.5, 9.5, 1.1, 0); slide(2.5, 23, 0.5, 9.5, 1.1, Math.PI); jelly(5, 27, 0.45, 3.4, 0, 1.4);
  // 3. le zigzag
  bar(0.5, 5.2, 32); jelly(6.6, 34.3, 0.4, 1.1, 0.2, 1.6); bar(5.6, 9.5, 36.5); jelly(4.2, 38.8, 0.4, 1.1, 0.2, 1.6, 1); bar(0.5, 5.2, 41);
  // 4. le banc de méduses
  jelly(2, 46, 0.45, 0.6, 0.3, 1.2); jelly(6, 47, 0.45, 0.8, 0.3, 1.0, 1); jelly(4, 49.5, 0.5, 1.2, 0.2, 1.4, 2);
  jelly(8, 50.5, 0.45, 0.6, 0.4, 1.1, 3); jelly(2.6, 52.6, 0.45, 0.8, 0.3, 1.3, 4); jelly(6.6, 53.6, 0.45, 0.8, 0.3, 1.2, 5);
  // 5. les ancres qui tournent, puis un dernier étranglement
  spin(5, 59.5, 3.1, 1.3); spin(5, 63.6, 2.8, -1.6, 0.8); bar(0.5, 2.2, 67); bar(7.8, 9.5, 67);
  m.hazards = H;
  m.paintFar = g => {}; m.paintBack = g => {}; m.paintFore = g => { paintSolids(g, m, mulberry32(14)); };
  m.dynBack = () => {}; m.dynFront = () => {};
  return m;
}

/* ---------------- DROPPER : LA FOSSE ---------------- */
export function decorFosse(m) {
  const W = m.W, H = m.H;
  m.paintFar = g => {
    const gr = g.createLinearGradient(0, 0, 0, H);
    gr.addColorStop(0, '#7fd8db'); gr.addColorStop(0.08, '#4cb8c8'); gr.addColorStop(0.45, '#2c8cae'); gr.addColorStop(1, '#1f5f8c');
    g.fillStyle = gr; g.fillRect(0, 0, W, H);
    // rayons de lumière tout en haut
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 6; i++) { const x = (0.8 + i * 1.6) * U, l = 14 * U; const lg = g.createLinearGradient(0, 0, 0, l); lg.addColorStop(0, 'rgba(255,255,230,.16)'); lg.addColorStop(1, 'rgba(255,255,230,0)'); g.fillStyle = lg; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 40, 0); g.lineTo(x + 140, l); g.lineTo(x + 60, l); g.closePath(); g.fill(); }
    g.restore();
    // roches lointaines de chaque côté
    const r = mulberry32(71);
    for (const side of [0, 1]) { g.fillStyle = 'rgba(20,70,95,.45)'; g.beginPath(); g.moveTo(side ? W : 0, 0); for (let y = 0; y <= H; y += 40) { const d = (0.9 + 0.6 * Math.sin(y * 0.004 + side * 2) + r() * 0.25) * U; g.lineTo(side ? W - d : d, y); } g.lineTo(side ? W : 0, H); g.closePath(); g.fill(); }
  };
  m.paintBack = g => {
    const r = mulberry32(72);
    // parois de la fosse : rochers et algues le long des murs
    for (const side of [0, 1]) {
      for (let y = 0.5 * U; y < H - 2 * U; y += 30 + r() * 50) { const x = side ? W - 0.5 * U - r() * 26 : 0.5 * U + r() * 26, rad = 12 + r() * 22; g.fillStyle = `rgba(${25 + r() * 20},${90 + r() * 30},${100 + r() * 20},.85)`; g.beginPath(); g.ellipse(x, y, rad, rad * 0.8, 0, 0, Math.PI * 2); g.fill(); }
      for (let y = 2 * U; y < H - 2 * U; y += 1.6 * U + r() * U) { const x = side ? W - 0.55 * U : 0.55 * U, h = 50 + r() * 70, ph = r() * 6; g.strokeStyle = 'rgba(70,160,100,.6)'; g.lineWidth = 4; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < h; k += 8) g.lineTo(x + (side ? -1 : 1) * (8 + Math.sin(k * 0.08 + ph) * 6), y - k); g.stroke(); }
    }
    // une épave et une vieille ancre à mi-profondeur, voilées
    g.fillStyle = 'rgba(25,60,80,.35)'; g.beginPath(); g.moveTo(1.5 * U, 47 * U); g.lineTo(8.5 * U, 45.5 * U); g.lineTo(7.8 * U, 47.5 * U); g.lineTo(2.2 * U, 48.6 * U); g.closePath(); g.fill();
    g.fillRect(4.6 * U, 42.5 * U, 10, 3.2 * U);
    // petites lueurs, de plus en plus nombreuses en profondeur
    for (let i = 0; i < 160; i++) { const y = Math.sqrt(r()) * H, x = 0.6 * U + r() * (W - 1.2 * U); g.fillStyle = `rgba(${150 + r() * 100},255,${220 + r() * 35},${0.15 + 0.35 * y / H})`; g.beginPath(); g.arc(x, y, 1.2 + r() * 1.8, 0, Math.PI * 2); g.fill(); }
    // le fond : sable, coquillages et lit de perles
    g.fillStyle = '#e8d6a2'; g.fillRect(0.5 * U, 72.4 * U, W - U, 0.6 * U);
    for (let i = 0; i < 9; i++) { const x = (1 + i) * U; g.fillStyle = '#fff6dc'; g.beginPath(); g.arc(x, 72.5 * U, 6, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(200,170,110,.8)'; g.lineWidth = 1.5; g.stroke(); }
    fogOver(g, 'rgba(120,200,220,.12)', m);
  };
  m.dynBack = c => {   // bulles qui montent
    for (let i = 0; i < 70; i++) { const x = 0.7 * U + ((i * 397) % (W - 1.4 * U)) + Math.sin(T * 1.5 + i) * 8, sp = 40 + (i * 17) % 50, y = H - ((T * sp + i * 311) % H); c.strokeStyle = 'rgba(230,255,255,.55)'; c.lineWidth = 1.2; c.beginPath(); c.arc(x, y, 2 + (i % 4), 0, Math.PI * 2); c.stroke(); }
  };
  return m;
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_FOSSE = { id: 'dropper', name: 'La Fosse', skin: 'fish', thumbY: 0, build: () => decorFosse(mapFosse()) };
