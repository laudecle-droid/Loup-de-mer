import { P, S, Wv, addS, fogOver, newMap, paintSolids } from './kit.js';
import { T } from '../game/loop.js';
import { TH, U } from '../core/config.js';
import { gear } from '../render/textures.js';
import { mulberry32 } from '../core/util.js';
import { oscMover, thwompMover } from '../engine/world.js';
/* =========================================================
   4. DRAPEAU (14 × 9,4 unités)
   ========================================================= */
export function mapDrapeau() {
  const m = newMap({ id: 'drapeau', name: 'Le Château', skin: 'knight', W: 14 * U, H: 9.4 * U, FLOOR: 9 * U, edge: '#000' });
  const L = m.L;
  P(m, 0, 14, 0, 'steel', { h: 0.4 * U });
  // ---------- en haut à gauche ----------
  Wv(m, 0.75, 6, 8, 'steelwall', 'L'); P(m, 0.75, 1.5, 8, 'steel'); P(m, 0.75, 2.75, 6, 'steel');   // crochet
  P(m, 3, 4.75, 7, 'steel');                                                                          // étagère
  addS(m, oscMover({ x: 1.5 * U, y: L(8), w: 1.25 * U, h: TH, kind: 'plat', mat: 'hazard', dyn: true }, 2.5 * U, 0, 6));   // plateforme mobile ↔
  P(m, 0.75, 3.75, 5, 'steel'); S(m, 3.75, 5, 4.05, 4.7, 'steel', 10);   // le petit bout de gauche (0 → 0,75) est retiré                                // longue plateforme + petit biseau
  P(m, 1.5, 4.75, 4, 'steel');                                                                        // plateforme du milieu gauche
  P(m, 4.25, 5.25, 6, 'steel'); S(m, 5.25, 6, 6.5, 5, 'steel');                                     // au-dessus : plateforme + diagonale
  P(m, 4.5, 5.3, 5, 'steel');                                                                         // pont : du drapeau au haut à gauche
  P(m, 2.9, 3.9, 6, 'steel');                                                                         // marche entre le crochet et la diagonale
  // ---------- en haut à droite ----------
  P(m, 8.25, 10.5, 8, 'steel'); S(m, 10.5, 8, 12.25, 7, 'steel');                                   // plateforme + diagonale
  P(m, 9.75, 10.75, 7, 'steel');                                                                      // petite plateforme sous la diagonale
  // créneaux (plateformes avec merlons) à l'étage 6
  P(m, 8.5, 9.4, 6, 'steel'); P(m, 8.75, 9.25, 6.4, 'steel', { h: 0.4 * U });
  P(m, 10, 11.65, 6, 'steel'); P(m, 10.5, 11, 6.4, 'steel', { h: 0.4 * U });
  P(m, 8.25, 12.5, 5, 'steel');                                                                       // longue plateforme de droite
  P(m, 11.5, 14, 4, 'steel');                                                                         // reçoit le mur qui tombe
  // ---------- centre ----------
  P(m, 5.5, 8, 4, 'steel');                                                                           // plateforme du drapeau
  // ---------- en bas à gauche ----------
  P(m, 0, 1, 1, 'steel');                                                                             // petite plateforme du bas
  addS(m, oscMover({ x: 0, y: L(2), w: 1.0 * U, h: TH, kind: 'plat', mat: 'hazard', dyn: true }, 0, -2 * U, 6));   // plateforme mobile ↕ (L2 ↔ L4)
  P(m, 1.25, 2, 2, 'steel');                                                                          // petite plateforme (buisson)
  P(m, 2.25, 4.25, 3, 'steel'); Wv(m, 4.25, 2.6, 3.5, 'steelwall', 'R');                             // longue plateforme et son poteau
  S(m, 2, 1, 4.25, 2, 'steel');                                                                       // diagonale du bas (le long de l'arche)
  // ---------- en bas au centre et à droite ----------
  P(m, 5.25, 8.5, 2, 'steel'); S(m, 7, 2.5, 7.5, 3, 'steel');                                       // plateforme basse ; la diagonale s'arrête au-dessus (on passe dessous)
  P(m, 7.5, 10.75, 3, 'steel'); Wv(m, 10.75, 1, 3, 'steelwall', 'R');
  P(m, 8, 10, 1, 'steel');
  Wv(m, 11.25, 1, 3, 'steelwall', 'L'); P(m, 11.25, 12.5, 3, 'steel'); P(m, 11.25, 13.25, 1, 'steel'); P(m, 12.25, 13.75, 2, 'steel');   // crochet de droite (fermé en bas)
  addS(m, { x: 4.25 * U, y: L(0) - 16, w: 0.75 * U, h: 16, kind: 'bounce', mat: 'spring', power: 3.6 * U, dyn: true });   // tremplin
  addS(m, thwompMover({ x: 12.55 * U, y: 6, w: 0.8 * U, h: 0.75 * U, kind: 'plat', mat: 'thwomp', dyn: true }, L(4)));     // mur qui tombe
  // le carré tourne lentement au départ puis de plus en plus vite jusqu'à la fin de la partie (w0 → w1 rad/s)
  m.rot = { cx: 7 * U, cy: L(7), half: 0.8 * U, w: 0.3, w0: 0.3, w1: 1.25, ang: Math.PI / 4 };
  m.flagBase = { x: 7 * U, y: L(4) };
  m.paintFar = g => {
    const gr = g.createLinearGradient(0, 0, 0, m.H); gr.addColorStop(0, '#8fc4ee'); gr.addColorStop(1, '#e6f3fb');
    g.fillStyle = gr; g.fillRect(0, 0, m.W, m.H);
  };
  m.paintBack = g => {
    g.fillStyle = '#d9d2c4'; g.fillRect(0, 0, m.W, m.H);
    g.fillStyle = '#cbc3b3';
    for (let y = 0; y < m.H; y += 34) for (let x = (y / 34) % 2 ? 0 : 34; x < m.W; x += 68) g.fillRect(x, y, 66, 32);
    // fenêtres en arc et bannières (décor)
    for (const x of [2.2, 6.0, 8.0, 11.8]) { g.fillStyle = '#7fb4dc'; g.beginPath(); g.moveTo(x * U - 26, L(0.6)); g.lineTo(x * U - 26, L(1.6)); g.arc(x * U, L(1.6), 26, Math.PI, 0); g.lineTo(x * U + 26, L(0.6)); g.closePath(); g.fill(); g.strokeStyle = '#8b8170'; g.lineWidth = 4; g.stroke(); }
    for (const x of [2.0, 12.0]) { g.fillStyle = '#8b4d4d'; g.fillRect(x * U - 30, L(8.6), 60, 1.4 * U); g.beginPath(); g.moveTo(x * U - 30, L(7.2)); g.lineTo(x * U, L(6.9)); g.lineTo(x * U + 30, L(7.2)); g.closePath(); g.fill(); g.fillStyle = '#e0b040'; g.beginPath(); g.arc(x * U, L(7.9), 12, 0, Math.PI * 2); g.fill(); }
    g.strokeStyle = 'rgba(90,80,65,.35)'; g.lineWidth = 3; g.beginPath(); g.arc(3.5 * U, L(1.2), 1.4 * U, Math.PI * 1.05, Math.PI * 1.75); g.stroke();
    fogOver(g, 'rgba(240,236,228,.35)', m);
  };
  m.paintFore = g => { paintSolids(g, m, mulberry32(4)); };
  m.dynBack = () => {}; m.dynFront = () => {};
  return m;
}

/* ---------------- DRAPEAU : usine (engrenages, tuyaux, poutrelles) ---------------- */
export function decorDrapeau(m) {
  const L = m.L;
  m.gears = [[2.6, 6.6, 70, 12, .3], [4.05, 7.5, 44, 8, -.47], [11.6, 2.6, 80, 14, .25], [12.95, 3.6, 46, 8, -.44], [7.0, 1.4, 60, 10, .35], [8.25, 0.85, 38, 7, -.55]];
  m.paintFar = g => {
    const gr = g.createLinearGradient(0, 0, 0, m.H); gr.addColorStop(0, '#2a323d'); gr.addColorStop(1, '#46505c');
    g.fillStyle = gr; g.fillRect(0, 0, m.W, m.H);
  };
  m.paintBack = g => {
    // mur de briques sombres + panneaux de tôle rivetés
    g.fillStyle = '#4c403d'; g.fillRect(0, 0, m.W, m.H);
    g.fillStyle = '#58494404'; g.fillStyle = '#56483f';
    for (let y = 0; y < m.H; y += 26) for (let x = (y / 26) % 2 ? 0 : 26; x < m.W; x += 52) g.fillRect(x, y, 50, 24);
    for (const [x, y, w, h] of [[0.2, 7.6, 2.2, 1.2], [5.0, 8.6, 4, 1.0], [10.8, 7.6, 3.0, 1.2], [0.3, 2.6, 1.6, 2.2], [12.4, 1.6, 1.4, 2.4]]) {
      g.fillStyle = '#5d6772'; g.fillRect(x * U, L(y), w * U, h * U); g.strokeStyle = '#2d343b'; g.lineWidth = 3; g.strokeRect(x * U, L(y), w * U, h * U);
      g.fillStyle = '#39414a'; for (let xx = x * U + 10; xx < (x + w) * U; xx += 30) { g.beginPath(); g.arc(xx, L(y) + 8, 2.5, 0, Math.PI * 2); g.arc(xx, L(y) + h * U - 8, 2.5, 0, Math.PI * 2); g.fill(); }
    }
    // poutrelles en treillis
    g.strokeStyle = '#3a3330'; g.lineWidth = 6;
    for (const [x1, x2, y] of [[0, 14, 8.4], [0, 14, 4.5]]) { g.beginPath(); g.moveTo(x1 * U, L(y)); g.lineTo(x2 * U, L(y)); g.moveTo(x1 * U, L(y) + 24); g.lineTo(x2 * U, L(y) + 24); g.stroke(); g.lineWidth = 3; for (let x = x1 * U; x < x2 * U; x += 48) { g.beginPath(); g.moveTo(x, L(y)); g.lineTo(x + 24, L(y) + 24); g.lineTo(x + 48, L(y)); g.stroke(); } g.lineWidth = 6; }
    // tuyaux
    const pipe = pts => { g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = '#7a5a3a'; g.lineWidth = 14; g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x * U, L(y)) : g.moveTo(x * U, L(y))); g.stroke(); g.strokeStyle = 'rgba(255,220,170,.3)'; g.lineWidth = 3; g.stroke(); };
    pipe([[0.5, 0], [0.5, 3.5], [1.5, 3.5], [1.5, 9]]); pipe([[13.6, 0], [13.6, 6.5], [12.2, 6.5], [12.2, 9]]); pipe([[5.2, 9], [5.2, 7.9], [9.0, 7.9], [9.0, 9]]);
    for (const [x, y] of [[0.5, 2.0], [13.6, 4.5], [7.0, 7.9]]) { g.fillStyle = '#b8402c'; g.beginPath(); g.arc(x * U, L(y), 11, 0, Math.PI * 2); g.fill(); g.fillStyle = '#7a2a1e'; g.fillRect(x * U - 2, L(y) - 14, 4, 28); }
    // lampes
    for (const x of [3.5, 7, 10.5]) { g.fillStyle = 'rgba(255,214,120,.18)'; g.beginPath(); g.moveTo(x * U - 10, L(8.9)); g.lineTo(x * U + 10, L(8.9)); g.lineTo(x * U + 70, L(6.8)); g.lineTo(x * U - 70, L(6.8)); g.closePath(); g.fill(); g.fillStyle = '#e8c860'; g.fillRect(x * U - 12, L(8.95), 24, 8); }
    // bandes de danger
    g.save(); g.beginPath(); g.rect(0, L(0.25), m.W, 0.25 * U); g.clip(); for (let x = -40; x < m.W; x += 40) { g.fillStyle = '#c9a227'; g.beginPath(); g.moveTo(x, L(0)); g.lineTo(x + 20, L(0)); g.lineTo(x + 45, L(0.25)); g.lineTo(x + 25, L(0.25)); g.closePath(); g.fill(); } g.restore();
    fogOver(g, 'rgba(40,48,58,.42)', m);
  };
  m.dynBack = c => {
    for (const [x, y, r, t, sp] of m.gears) gear(c, x * U, L(y), r, t, T * sp, 'rgba(110,118,128,.55)', 'rgba(52,58,66,.65)');
  };
  m.rotStyle = { fill: '#8d97a2', line: '#1f252c', bolt: '#3a424b' };
  return m;
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_DRAPEAU = { id: 'drapeau', name: 'Le Château', skin: 'knight', thumbY: 0, build: () => decorDrapeau(mapDrapeau()) };
