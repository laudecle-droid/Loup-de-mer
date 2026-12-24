import { G } from '../core/state.js';
import { P, S, Wo, Wv, addS, drawHide, drawSpikes, fogOver, newMap, paintSolids } from './kit.js';
import { TH, U, WT } from '../core/config.js';
import { lerp, mulberry32, rr } from '../core/util.js';
import { thwompMover } from '../engine/world.js';
/* =========================================================
   5. LE PARCOURS (16 × 9,4 unités) — le chat et la souris
   ========================================================= */
export function mapParcours() {
  const m = newMap({ id: 'parcours', name: 'La Maison', skin: 'mouse', W: 16 * U, H: 9.4 * U, FLOOR: 9 * U, edge: '#000' });
  const L = m.L;
  P(m, 0, 9.37, 0, 'floorwood', { h: 0.4 * U }); P(m, 9.37, 16, 0, 'floorwood', { h: 0.4 * U });
  // ===== à gauche (le départ) =====
  P(m, 0, 3.25, 1, 'shelf');                                 // souris au départ (buisson)
  P(m, 2.5, 5, 2, 'shelf');                                  // buisson
  P(m, 0.25, 2.5, 4, 'shelf'); S(m, 2.5, 4, 3.5, 3, 'shelf');   // plateforme + diagonale qui descend
  S(m, 2.5, 5, 3.4, 5.55, 'shelf'); S(m, 3.65, 4.7, 4.55, 5.3, 'shelf');   // deux diagonales sous la plateforme du buisson
  S(m, 5.12, 5, 6.5, 6, 'shelf');                            // troisième diagonale, au-dessus du mur
  P(m, 1, 4, 6, 'shelf');                                    // plateforme du buisson
  addS(m, { x: 0, y: L(7), w: 0.6 * U, h: 14, kind: 'launch', mat: 'spring', vx: 1550, vy: 430, time: 0.6, dyn: true });   // propulseur
  Wv(m, 5, 1, 7.2, 'wallwood', 'L');                         // le grand mur : sépare la gauche du reste
  addS(m, { x: 5 * U, y: L(1), w: WT, h: U, kind: 'gate', mat: 'door', dyn: true, on: () => !G.trapOpen });   // seul passage, tout en bas : s'ouvre avec le levier
  // ===== au milieu =====
  P(m, 5.12, 7.5, 4, 'shelf');
  addS(m, { x: 6.5 * U, y: L(5), w: 2.75 * U, h: TH, kind: 'trap', mat: 'bridge', dyn: true });   // passerelle : tombe quand on tire le levier
  P(m, 6, 9.75, 3, 'shelf');                                 // couloir du levier : plafond (buisson)
  P(m, 6.5, 9.25, 2, 'shelf');                               // couloir du levier : sol
  S(m, 5.12, 2, 6.25, 1, 'shelf'); P(m, 6.25, 8.25, 1, 'shelf');
  S(m, 5.5, 0.7, 6.25, 0, 'shelf');                          // petites diagonales du bas
  Wv(m, 9.37, 0, 2, 'wallwood', 'R');
  // ===== la salle des pics =====
  Wo(m, 8.75, 6, 10.12, 3.5, 'wallwood', 16); Wo(m, 9.37, 2, 10.4, 3, 'wallwood', 16);
  P(m, 9.75, 10.5, 3, 'shelf'); Wv(m, 10.24, 3, 4, 'wallwood', 'R');   // mur : pas de passage sous la salle des pics
  P(m, 8.75, 10.75, 6, 'shelf');                             // plateforme du haut (buisson, point de retour)
  Wv(m, 10.75, 6, 8, 'wallwood', 'R'); P(m, 10.75, 11.75, 8, 'shelf');   // mur + plateforme tout en haut (buisson)
  P(m, 8.75, 10, 7, 'shelf'); P(m, 8.5, 9.75, 8, 'shelf');              // deux petites plateformes
  P(m, 9.75, 11, 4, 'shelf'); addS(m, { x: 11 * U, y: L(4), w: 0.75 * U, h: TH, kind: 'trap', mat: 'trap', dyn: true }); P(m, 11.75, 13.36, 4, 'shelf');
  m.hazards.push({ x: 9.75 * U + 6, y: L(4) - 18, w: 1.25 * U - 6, h: 18, type: 'spikes' }, { x: 11.75 * U, y: L(4) - 18, w: 1.61 * U, h: 18, type: 'spikes' });
  P(m, 10.5, 12.5, 3, 'shelf');                              // sous la trappe
  // ===== en bas à droite =====
  P(m, 10.5, 12.25, 1, 'shelf');                             // buisson
  Wv(m, 10.75, 0, 0.25, 'wallwood', 'L'); Wv(m, 11.25, 0.5, 1, 'wallwood', 'L'); Wv(m, 12.25, 0, 0.25, 'wallwood', 'R');   // deux seuils bas : on les saute sous la plateforme (trajet dessiné par Clément)
  S(m, 12.25, 1, 13.5, 2, 'shelf'); P(m, 13.5, 14.5, 2, 'shelf'); Wv(m, 14.5, 1, 2, 'wallwood', 'R');
  P(m, 14.5, 15, 1, 'shelf'); P(m, 15.25, 16, 2, 'shelf');
  S(m, 12.75, 0, 14, 1, 'shelf');
  // ===== la colonne de droite =====
  Wv(m, 13.5, 2, 9, 'wallwood', 'R');                          // fermée jusqu'à l'étage 2 : on n'y entre que par tout en bas, sous les plateformes
  P(m, 14.25, 16, 3, 'shelf');                               // buisson
  addS(m, { x: 13.5 * U, y: L(4), w: 2.5 * U, h: TH, kind: 'oneway', mat: 'hatched', dyn: true, solidFor: new Set() });
  addS(m, { x: 13.5 * U, y: L(5), w: 2.5 * U, h: TH, kind: 'oneway', mat: 'hatched', dyn: true, solidFor: new Set() });
  P(m, 15, 15.75, 6, 'shelf');                               // buisson
  P(m, 14, 15.5, 7, 'shelf'); Wv(m, 14.25, 6, 7, 'wallwood', 'L'); P(m, 13.5, 14.25, 6, 'shelf');   // en haut (buisson) ; niche de la perle
  addS(m, thwompMover({ x: 14.6 * U, y: 6, w: 0.8 * U, h: 0.6 * U, kind: 'wall', mat: 'weight', dyn: true }, L(7)));
  m.balls = [0, 1, 2].map(i => ({ x: 9.6 * U + i * 1.2 * U, y: L(5.5), r: 15, v: (i % 2 ? -1 : 1) * 120, col: ['#e2574c', '#4f8fd6', '#e8b93c'][i], x0: 9.2 * U, x1: 13.36 * U }));
  m.lever = { x: 9.05 * U, y: L(2), on: false };
  m.goal = { x: 13.9 * U, y: L(6) };
  m.start = { x: 1.6 * U, y: L(1) };
  m.respawn = { x: 9.3 * U, y: L(6) };
  m.catSpawn = { x: 0.7 * U, y: L(0) };
  m.hide.push(
    { x1: 0.25 * U, x2: 1.0 * U, y: L(1), type: 'bush' }, { x1: 4.0 * U, x2: 4.75 * U, y: L(2), type: 'bush' }, { x1: 2.6 * U, x2: 3.5 * U, y: L(6), type: 'bush' },
    { x1: 6.9 * U, x2: 7.6 * U, y: L(3), type: 'bush' }, { x1: 7.3 * U, x2: 7.9 * U, y: L(0), type: 'bush' }, { x1: 9.6 * U, x2: 10.3 * U, y: L(6), type: 'bush' },
    { x1: 10.95 * U, x2: 11.6 * U, y: L(8), type: 'bush' }, { x1: 10.8 * U, x2: 11.6 * U, y: L(1), type: 'bush' }, { x1: 14.7 * U, x2: 15.5 * U, y: L(0), type: 'bush' },
    { x1: 14.8 * U, x2: 15.5 * U, y: L(3), type: 'bush' }, { x1: 14.6 * U, x2: 15.4 * U, y: L(5), type: 'bush' }, { x1: 15.05 * U, x2: 15.6 * U, y: L(6), type: 'bush' }, { x1: 14.9 * U, x2: 15.4 * U, y: L(7), type: 'bush' });
  m.paintFar = g => {
    g.fillStyle = '#ecdcbc'; g.fillRect(0, 0, m.W, m.H);
    g.fillStyle = 'rgba(205,175,125,.32)'; for (let x = 0; x < m.W; x += 50) g.fillRect(x, 0, 18, m.H);
    g.fillStyle = 'rgba(150,110,70,.25)'; g.fillRect(0, L(3.6), m.W, 8);
  };
  m.paintBack = g => {
    g.fillStyle = '#3b4f78'; rr(g, 6.0 * U, L(8.4), 2.4 * U, 1.7 * U, 8); g.fill(); g.fillStyle = '#f5e7b0'; g.beginPath(); g.arc(7.8 * U, L(8), 16, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7a5434'; g.lineWidth = 10; rr(g, 6.0 * U, L(8.4), 2.4 * U, 1.7 * U, 8); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(7.2 * U, L(8.4)); g.lineTo(7.2 * U, L(6.7)); g.moveTo(6 * U, L(7.55)); g.lineTo(8.4 * U, L(7.55)); g.stroke();
    for (const [x, k, w, h] of [[1.2, 8.5, 90, 70], [3.6, 3.7, 70, 56], [12.3, 6.6, 70, 90]]) { g.fillStyle = '#9b7a55'; g.fillRect(x * U - 6, L(k) - 6, w + 12, h + 12); g.fillStyle = '#c9b78d'; g.fillRect(x * U, L(k), w, h); }
    // la rampe noire du croquis : simple décor d'escalier en fond
    g.strokeStyle = 'rgba(110,80,55,.35)'; g.lineWidth = 6; g.beginPath(); g.moveTo(5.15 * U, L(0)); g.lineTo(9.0 * U, L(1.9)); g.stroke();
    g.lineWidth = 2; for (let i = 1; i < 10; i++) { const t = i / 10; g.beginPath(); g.moveTo(lerp(5.15, 9, t) * U, lerp(L(0), L(1.9), t)); g.lineTo(lerp(5.15, 9, t) * U, L(0)); g.stroke(); }
    g.fillStyle = '#7a3f3f'; g.fillRect(11.0 * U, L(0) - 8, 3 * U, 8);
    fogOver(g, 'rgba(236,220,188,.35)', m);
  };
  m.paintFore = g => {
    paintSolids(g, m, mulberry32(6));
    for (const h of m.hazards) drawSpikes(g, h);
  };
  m.dynBack = () => {}; m.dynFront = c => drawHide(c, m);
  return m;
}

/* ---------------- LE PARCOURS : une maison ---------------- */
export function decorParcours(m) {
  const L = m.L;
  m.paintFar = g => {
    g.fillStyle = '#efe0c2'; g.fillRect(0, 0, m.W, m.H);
    // papier peint à motifs
    g.fillStyle = 'rgba(190,150,100,.22)';
    for (let y = 20; y < L(2.4); y += 60) for (let x = ((y / 60) % 2) * 30; x < m.W; x += 60) { g.beginPath(); g.moveTo(x, y - 10); g.quadraticCurveTo(x + 8, y, x, y + 10); g.quadraticCurveTo(x - 8, y, x, y - 10); g.fill(); }
    // soubassement en lambris + cimaise
    g.fillStyle = '#c9a77c'; g.fillRect(0, L(2.4), m.W, 2.4 * U);
    g.fillStyle = 'rgba(90,60,30,.25)'; for (let x = 20; x < m.W; x += 90) g.fillRect(x, L(2.25), 70, 2.1 * U);
    g.fillStyle = '#8a6440'; g.fillRect(0, L(2.4) - 6, m.W, 10);
    g.fillStyle = '#6e4d30'; g.fillRect(0, L(0) - 14, m.W, 14);
  };
  m.paintBack = g => {
    // fenêtre avec rideaux et lune
    g.fillStyle = '#2f4166'; rr(g, 6.0 * U, L(8.4), 2.4 * U, 1.7 * U, 6); g.fill(); g.fillStyle = '#f5e7b0'; g.beginPath(); g.arc(7.8 * U, L(8), 16, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#7a5434'; g.lineWidth = 10; rr(g, 6.0 * U, L(8.4), 2.4 * U, 1.7 * U, 6); g.stroke(); g.lineWidth = 5; g.beginPath(); g.moveTo(7.2 * U, L(8.4)); g.lineTo(7.2 * U, L(6.7)); g.stroke();
    g.fillStyle = '#a8424a'; for (const x of [5.7, 8.4]) { g.beginPath(); g.moveTo(x * U, L(8.6)); g.lineTo(x * U + 40, L(8.6)); g.quadraticCurveTo(x * U + 20, L(7.6), x * U + 34, L(6.6)); g.lineTo(x * U, L(6.6)); g.closePath(); g.fill(); }
    g.fillStyle = '#5a3a22'; g.fillRect(5.6 * U, L(8.65), 3.3 * U, 6);
    // cadres
    for (const [x, k, w, h, col] of [[1.2, 8.6, 90, 70, '#7fa6c9'], [3.7, 3.6, 66, 52, '#c99a7f'], [12.3, 6.7, 70, 90, '#9bbf8a']]) { g.fillStyle = '#8a6640'; g.fillRect(x * U - 6, L(k) - 6, w + 12, h + 12); g.fillStyle = col; g.fillRect(x * U, L(k), w, h); g.fillStyle = 'rgba(255,255,255,.35)'; g.beginPath(); g.arc(x * U + w * .65, L(k) + h * .35, h * .14, 0, Math.PI * 2); g.fill(); }
    // bibliothèque (à gauche) et horloge (au milieu)
    g.fillStyle = '#6b4a2e'; g.fillRect(3.4 * U, L(1.85), 1.4 * U, 1.85 * U);
    for (let k = 0; k < 2; k++) { g.fillStyle = '#4e3520'; g.fillRect(3.45 * U, L(1.85) + 10 + k * 88, 1.3 * U, 6); for (let b = 0; b < 8; b++) { g.fillStyle = ['#b04a3a', '#3a6aa0', '#d0a040', '#4a8a5a', '#8a4a8a'][(b + k) % 5]; g.fillRect(3.5 * U + b * 15, L(1.85) + 20 + k * 88, 12, 58 + ((b * 7) % 12)); } }
    g.fillStyle = '#5a3a22'; g.fillRect(7.3 * U, L(1.86), 0.6 * U, 0.86 * U); g.beginPath(); g.moveTo(7.26 * U, L(1.86)); g.lineTo(7.6 * U, L(1.98)); g.lineTo(7.94 * U, L(1.86)); g.closePath(); g.fill();
    g.fillStyle = '#efe0c2'; g.beginPath(); g.arc(7.6 * U, L(1.6), 22, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#3a2416'; g.lineWidth = 3; g.stroke();
    g.beginPath(); g.moveTo(7.6 * U, L(1.6)); g.lineTo(7.6 * U, L(1.6) - 15); g.moveTo(7.6 * U, L(1.6)); g.lineTo(7.6 * U + 11, L(1.6) + 3); g.stroke();
    g.fillStyle = '#3a2416'; g.fillRect(7.45 * U, L(1.33), 0.3 * U, 0.3 * U); g.fillStyle = '#c9a33a'; g.fillRect(7.6 * U - 1, L(1.32), 2, 18); g.beginPath(); g.arc(7.6 * U, L(1.32) + 20, 6, 0, Math.PI * 2); g.fill();
    // fauteuil et lampe (à droite, en bas)
    g.fillStyle = '#7a3f3f'; rr(g, 14.6 * U, L(1.0), 1.1 * U, 0.75 * U, 14); g.fill(); rr(g, 14.5 * U, L(0.55), 1.3 * U, 0.4 * U, 10); g.fill();
    g.fillStyle = '#5a3a22'; g.fillRect(11.6 * U, L(1.3), 5, 1.3 * U); g.fillStyle = '#e8c86a'; g.beginPath(); g.moveTo(11.45 * U, L(1.3)); g.lineTo(11.75 * U, L(1.3)); g.lineTo(11.68 * U, L(1.6)); g.lineTo(11.52 * U, L(1.6)); g.closePath(); g.fill();
    // escalier de fond (le trait noir du croquis)
    g.strokeStyle = 'rgba(110,80,55,.35)'; g.lineWidth = 6; g.beginPath(); g.moveTo(5.15 * U, L(0)); g.lineTo(9.0 * U, L(1.9)); g.stroke();
    g.lineWidth = 2; for (let i = 1; i < 10; i++) { const t = i / 10; g.beginPath(); g.moveTo(lerp(5.15, 9, t) * U, lerp(L(0), L(1.9), t)); g.lineTo(lerp(5.15, 9, t) * U, L(0)); g.stroke(); }
    // tapis
    g.fillStyle = '#8a4a5a'; g.fillRect(10.9 * U, L(0) - 8, 3.2 * U, 8); g.fillStyle = '#d8b060'; for (let x = 11.0 * U; x < 14.0 * U; x += 20) g.fillRect(x, L(0) - 6, 8, 3);
    fogOver(g, 'rgba(239,224,194,.42)', m);
  };
  return m;
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_PARCOURS = { id: 'parcours', name: 'La Maison', skin: 'mouse', thumbY: 0, build: () => decorParcours(mapParcours()) };
