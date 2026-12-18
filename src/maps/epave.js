import { P, S, addS, drawFlagCloth, drawHide, drawSchools, fogOver, mkSchool, newMap, paintSolids } from './kit.js';
import { T } from '../game/loop.js';
import { U } from '../core/config.js';
import { lerp, mulberry32, rr } from '../core/util.js';
import { woodFill } from '../render/textures.js';
/* =========================================================
   1. L'ÉPAVE  (14 × 9 unités)
   ========================================================= */
export function mapEpave() {
  const m = newMap({ id: 'epave', name: "L'Épave", skin: 'fish', W: 14 * U, H: 9 * U, FLOOR: 8.55 * U, bubbles: true, edge: '#000' });
  const L = m.L;
  P(m, 0, 14, 0, 'sand', { h: 0.45 * U, noPaint: true });
  S(m, 0, 4, 2, 5, 'mast', 20); S(m, 0.5, 3, 2.5, 4, 'mast', 20);   // mât tombé en deux morceaux, écrasé contre le bord
  P(m, 2.75, 5, 5, 'rock', { h: 22 });                 // rocher de la poupe (algues)
  P(m, 6, 8.5, 5, 'deck');                             // pont principal
  P(m, 5.5, 6.75, 6, 'spar', { h: 12 }); P(m, 6.25, 7, 7, 'top');        // mât avant : échelon, hune (perle)
  P(m, 7.9, 9, 6, 'spar', { h: 12 }); P(m, 7.75, 8.5, 7, 'top');      // mât du drapeau
  P(m, 4, 6.5, 4, 'deck');                             // entrepont (caisses)
  P(m, 6, 9.25, 3, 'deck');                            // pont central
  S(m, 9.25, 3, 10.08, 4, 'stairs'); P(m, 10.5, 12.75, 4.5, 'deck');  // escalier bas → plancher de la cabine (sous les fenêtres)
  P(m, 10.5, 12, 3, 'deck');                           // plateforme sous la cabine
  S(m, 9, 4, 10, 5, 'stairs'); P(m, 10, 12.5, 5, 'deck');             // escalier haut → château arrière
  S(m, 3, 1, 4, 2, 'deck'); P(m, 4, 6.75, 2, 'deck');                 // rampe d'entrée (commence à 1 unité du sol) → faux-pont gauche
  P(m, 0.5, 1.5, 1, 'deck');                           // petite plateforme au-dessus des algues
  P(m, 1, 2.5, 2, 'rock', { h: 20 }); S(m, 2.5, 2, 3.25, 3, 'deck');   // corniche sous le rocher + diagonale
  P(m, 10.75, 11.5, 1, 'coral', { h: 18 }); P(m, 11.5, 12.5, 2, 'coral', { h: 18 });   // le corail (en bas à droite)
  P(m, 8.25, 10.5, 2, 'deck');                         // faux-pont droit (algues)
  P(m, 5.75, 9, 1, 'deck');                            // fond de cale
  addS(m, { x: 12.9 * U, y: L(0) - 24, w: 0.7 * U, h: 24, kind: 'bounce', mat: 'chest', power: 5.3 * U, dyn: true });  // coffre = tremplin
  m.hide.push({ x1: 0.25 * U, x2: 1.5 * U, y: L(0), type: 'weed' }, { x1: 10.75 * U, x2: 11.75 * U, y: L(0), type: 'weed' }, { x1: 3.5 * U, x2: 4.5 * U, y: L(5), type: 'weed' }, { x1: 9.25 * U, x2: 10 * U, y: L(2), type: 'weed' });
  m.orbPairs.push({ a: { x: 6.62 * U, y: L(7) }, b: { x: 11.75 * U, y: L(5) }, style: 'full' }, { a: { x: 3.05 * U, y: L(5) }, b: { x: 12.4 * U, y: L(0) }, style: 'ring' });
  m.spawns = [{ x: 1.9 * U, y: L(0) }, { x: 12.3 * U, y: L(0) }, { x: 7.25 * U, y: L(5) }, { x: 11.2 * U, y: L(5) }, { x: 5.25 * U, y: L(4) }, { x: 9.4 * U, y: L(2) }];
  m.flag = { x: 8.12 * U, base: L(7), top: L(7) - 92 };
  m.schools = [mkSchool(-100, 1.6 * U, 24, 11), mkSchool(1500, 5.4 * U, -18, 8)];
  m.paintFar = g => {
    const gr = g.createLinearGradient(0, 0, 0, m.H);
    gr.addColorStop(0, '#b8eedf'); gr.addColorStop(.16, '#6cc5b8'); gr.addColorStop(.55, '#2f8e90'); gr.addColorStop(1, '#16596a');
    g.fillStyle = gr; g.fillRect(0, 0, m.W, m.H);
    const rnd = mulberry32(3);
    g.fillStyle = 'rgba(40,125,125,.32)'; g.beginPath(); g.moveTo(0, m.H);
    for (let x = 0; x <= m.W; x += 16) g.lineTo(x, 5.2 * U - 70 * Math.sin(x * 0.004 + 2) - 30 * Math.sin(x * 0.012 + 1)); g.lineTo(m.W, m.H); g.closePath(); g.fill();
    for (let i = 0; i < 22; i++) { const x = rnd() * m.W, h = 140 + rnd() * 240, ph = rnd() * 6; g.strokeStyle = 'rgba(35,115,110,.26)'; g.lineWidth = 3 + rnd() * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, m.H); for (let y = 0; y <= h; y += 10) g.lineTo(x + Math.sin(y * .03 + ph) * 10, m.H - 40 - y); g.stroke(); }
    g.save(); g.globalCompositeOperation = 'lighter';
    for (let i = 0; i < 5; i++) { const x = 80 + i * 320; const g2 = g.createLinearGradient(0, 0, 0, 7 * U); g2.addColorStop(0, 'rgba(220,255,235,.14)'); g2.addColorStop(1, 'rgba(220,255,235,0)'); g.fillStyle = g2; g.beginPath(); g.moveTo(x, 0); g.lineTo(x + 70, 0); g.lineTo(x - 90, 7 * U); g.lineTo(x - 210, 7 * U); g.closePath(); g.fill(); }
    g.restore();
  };
  m.paintBack = g => {
    const rnd = mulberry32(21);
    // surface de l'eau (le haut de la carte)
    const sg = g.createLinearGradient(0, 0, 0, 0.5 * U); sg.addColorStop(0, 'rgba(230,252,245,.75)'); sg.addColorStop(1, 'rgba(230,252,245,0)');
    g.fillStyle = sg; g.fillRect(0, 0, m.W, 0.5 * U);
    // rocher en forme de goutte (à gauche, derrière le mât)
    g.fillStyle = '#4e6168'; g.beginPath(); g.moveTo(1.5 * U, L(4.6)); g.bezierCurveTo(2.5 * U, L(4.6), 2.7 * U, L(3.4), 2.4 * U, L(2.4)); g.bezierCurveTo(2.2 * U, L(1.8), 1.7 * U, L(1.9), 1.55 * U, L(2.5)); g.bezierCurveTo(1.25 * U, L(3.3), 1.0 * U, L(4.3), 1.5 * U, L(4.6)); g.closePath(); g.fill();
    // coque en U, du rocher (poupe) jusqu'à la proue
    const hull = () => { g.beginPath(); g.moveTo(5.0 * U, L(5) + 6); g.bezierCurveTo(3.8 * U, L(4), 3.6 * U, L(0.6), 6.2 * U, L(0) + 4); g.lineTo(7.6 * U, L(0) + 4); g.lineTo(13.6 * U, L(5.4)); g.lineTo(12.9 * U, L(5.1)); g.lineTo(12.9 * U, L(5)); g.lineTo(5.0 * U, L(5)); g.closePath(); };
    g.save(); hull(); g.fillStyle = '#4a3a2e'; g.fill(); g.clip();
    woodFill(g, 3.5 * U, L(5.5), 10.5 * U, 6 * U, rnd, { ph: 18, base: '#4a3628' });
    for (let x = 4.2 * U; x < 13.6 * U; x += 0.85 * U) { g.fillStyle = 'rgba(25,15,8,.45)'; g.fillRect(x, L(5.5), 12, 6 * U); }
    for (const [cx, cy, r] of [[7.4, 4.3, 24], [5.0, 1.6, 20], [11.6, 4.5, 18], [9.4, 0.9, 16]]) { g.beginPath(); for (let i = 0; i < 16; i++) { const a = i / 16 * Math.PI * 2, r2 = r * (.65 + rnd() * .45); g.lineTo(cx * U + Math.cos(a) * r2 * 1.3, L(cy) + Math.sin(a) * r2); } g.closePath(); g.fillStyle = '#3f9a98'; g.fill(); }
    g.restore();
    g.strokeStyle = '#2a1d14'; g.lineWidth = 3; hull(); g.stroke();
    // cabine du château arrière (fenêtres)
    g.fillStyle = '#3d2f25'; g.fillRect(10.3 * U, L(5) + 16, 2.4 * U, U - 16);
    for (const x of [10.7, 11.25, 11.8, 12.3]) { g.fillStyle = '#22180f'; rr(g, x * U, L(4.9), 30, 22, 4); g.fill(); g.fillStyle = 'rgba(80,170,165,.4)'; rr(g, x * U + 3, L(4.9) + 3, 24, 16, 3); g.fill(); }
    // mâts, voiles et cordages
    for (const [x, top] of [[6.62, L(7) - 70], [8.12, m.flag.top]]) { g.fillStyle = '#4b3726'; g.fillRect(x * U - 7, top, 14, L(1) - top); g.fillStyle = '#2f2f2c'; for (let y = top + 50; y < L(5); y += 80) g.fillRect(x * U - 8, y, 16, 4); }
    const sail = (x1, x2, y, h) => { g.beginPath(); g.moveTo(x1 * U, y); g.lineTo(x2 * U, y); for (let i = 0; i <= 8; i++) { const xx = (x2 - (x2 - x1) * i / 8) * U; g.lineTo(xx, y + h * (.6 + rnd() * .45) + (i % 2 ? -8 : 6)); } g.closePath(); g.fillStyle = 'rgba(210,200,170,.55)'; g.fill(); };
    sail(6.0, 7.2, L(6.8), 80); sail(7.5, 8.9, L(6.8), 76);
    g.fillStyle = 'rgba(210,200,170,.6)'; g.beginPath(); g.moveTo(6.62 * U, L(7) - 64); g.lineTo(7.1 * U, L(7) - 18); g.lineTo(6.62 * U, L(7) - 18); g.closePath(); g.fill();
    g.strokeStyle = 'rgba(40,30,22,.5)'; g.lineWidth = 1.4;
    for (const [a, b, c2, d] of [[6.62, 7.6, 5.1, 5], [6.62, 7.6, 8.5, 5], [8.12, 7.9, 6.6, 5], [8.12, 7.9, 10.1, 5], [8.12, 7.9, 12.9, 5]]) { g.beginPath(); g.moveTo(a * U, L(b)); g.quadraticCurveTo((a + c2) / 2 * U, (L(b) + L(d)) / 2 + 14, c2 * U, L(d)); g.stroke(); }
    // échelle et objets (décor non solide)
    g.fillStyle = '#5a412d'; g.fillRect(5.3 * U, L(3) + 16, 5, U - 16); g.fillRect(5.7 * U, L(3) + 16, 5, U - 16); for (let y = L(3) + 30; y < L(2); y += 16) g.fillRect(5.3 * U, y, 45, 4);
    const crate = (x, y, s) => { g.fillStyle = '#6a4c30'; g.fillRect(x, y - s, s, s); g.strokeStyle = '#2e1e12'; g.lineWidth = 2; g.strokeRect(x + 1, y - s + 1, s - 2, s - 2); g.beginPath(); g.moveTo(x + 2, y - s + 2); g.lineTo(x + s - 2, y - 2); g.stroke(); };
    crate(4.3 * U, L(4), 26); crate(4.6 * U, L(4), 26); crate(4.45 * U, L(4) - 26, 24); crate(6.0 * U, L(1), 26); crate(8.4 * U, L(2), 24); crate(8.7 * U, L(2), 20); crate(11.3 * U, L(3), 22);
    for (const [x, r] of [[7.6, 14], [7.85, 10], [8.1, 15]]) { g.fillStyle = '#56656b'; g.beginPath(); g.ellipse(x * U, L(3) - r * .7, r, r * .7, 0, 0, Math.PI * 2); g.fill(); }
    for (const [x, r] of [[7.9, 12], [8.15, 15], [8.4, 11]]) { g.fillStyle = '#c9a33a'; g.beginPath(); g.ellipse(x * U, L(1) - r * .5, r, r * .5, 0, 0, Math.PI * 2); g.fill(); }
    fogOver(g, 'rgba(26,96,100,.42)', m);
  };
  m.paintFore = g => {
    const rnd = mulberry32(77);
    const sg = g.createLinearGradient(0, L(0) - 8, 0, m.H); sg.addColorStop(0, '#d5cb9f'); sg.addColorStop(1, '#9e9670');
    g.fillStyle = sg; g.fillRect(0, L(0), m.W, m.H - L(0));
    g.fillStyle = 'rgba(255,250,225,.45)'; g.fillRect(0, L(0), m.W, 2.5);
    const pc = ['#a59b78', '#8d8668', '#bdb38d', '#77735e'];
    for (let i = 0; i < 170; i++) { g.fillStyle = pc[Math.floor(rnd() * 4)]; g.beginPath(); g.ellipse(rnd() * m.W, L(0) + 6 + rnd() * 38, 1.2 + rnd() * 2, 1 + rnd() * 1.2, 0, 0, Math.PI * 2); g.fill(); }
    paintSolids(g, m, rnd);
    g.fillStyle = '#5a4433'; g.fillRect(m.flag.x - 2, m.flag.top, 4, L(7) - m.flag.top);
  };
  m.dynBack = c => drawSchools(c, m);
  m.dynFront = c => {
    drawFlagCloth(c, m.flag.x + 2, m.flag.top + 2);
    drawHide(c, m);
    c.strokeStyle = 'rgba(255,255,255,.4)'; c.lineWidth = 2.5; c.beginPath();
    for (let x = 0; x <= m.W; x += 24) { const y = 8 + Math.sin(x * 0.03 + T * 1.5) * 3; x ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke();
  };
  return m;
}

/* ---------------- L'ÉPAVE ---------------- */
export function decorEpave(m) {
  const L = m.L;
  const farBase = m.paintFar;
  m.paintFar = g => {
    farBase(g);
    const r = mulberry32(5);
    g.fillStyle = 'rgba(25,95,100,.35)'; g.beginPath(); g.moveTo(0, m.H);
    for (let x = 0; x <= m.W; x += 20) g.lineTo(x, L(0.9) - 30 * Math.sin(x * 0.006 + 1) - 14 * Math.sin(x * 0.02));
    g.lineTo(m.W, m.H); g.closePath(); g.fill();
    for (let i = 0; i < 9; i++) { const x = r() * m.W, w = 40 + r() * 70, h = 25 + r() * 50; g.fillStyle = 'rgba(30,85,92,.45)'; g.beginPath(); g.ellipse(x, L(0.4), w, h, 0, Math.PI, 0); g.fill(); }
    // bancs de poissons au loin
    const school = (cx, cy, n) => { g.fillStyle = 'rgba(30,80,90,.5)'; for (let i = 0; i < n; i++) { const x = cx + (r() - .5) * 90, y = cy + (r() - .5) * 26; g.beginPath(); g.ellipse(x, y, 7, 2.6, 0, 0, Math.PI * 2); g.fill(); g.beginPath(); g.moveTo(x + 6, y); g.lineTo(x + 11, y - 3); g.lineTo(x + 11, y + 3); g.closePath(); g.fill(); } };
    school(2.3 * U, 0.8 * U, 14); school(12.6 * U, 3.6 * U, 9);
  };
  m.paintBack = g => {
    const rnd = mulberry32(21);
    const P2 = (x, k) => [x * U, L(k)];
    const sg = g.createLinearGradient(0, 0, 0, 0.5 * U); sg.addColorStop(0, 'rgba(230,252,245,.75)'); sg.addColorStop(1, 'rgba(230,252,245,0)');
    g.fillStyle = sg; g.fillRect(0, 0, m.W, 0.5 * U);
    // herbiers d'arrière-plan (peu nombreux, voilés)
    for (let i = 0; i < 22; i++) { const x = rnd() * m.W, h = 40 + rnd() * 90, ph = rnd() * 6; g.strokeStyle = `rgba(40,110,85,${0.32 + rnd() * 0.2})`; g.lineWidth = 3 + rnd() * 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(x, L(0)); for (let y = 0; y <= h; y += 8) g.lineTo(x + Math.sin(y * .05 + ph) * 7, L(0) - y); g.stroke(); }
    const planks = (path, base) => {   // remplit une forme de bordages usés
      g.save(); path(); g.fillStyle = base; g.fill(); g.clip();
      for (let y = 0; y < m.H; y += 19) { g.fillStyle = 'rgba(0,0,0,.24)'; g.fillRect(0, y, m.W, 2); g.fillStyle = 'rgba(255,255,255,.04)'; g.fillRect(0, y + 2, m.W, 4); const off = rnd() * 80; for (let x = off; x < m.W; x += 70 + rnd() * 80) { g.fillStyle = 'rgba(0,0,0,.2)'; g.fillRect(x, y, 2, 19); } }
      for (let i = 0; i < 260; i++) { g.fillStyle = rnd() < .5 ? 'rgba(10,25,28,.18)' : 'rgba(120,160,150,.08)'; g.fillRect(rnd() * m.W, rnd() * m.H, 3 + rnd() * 14, 2 + rnd() * 3); }
      g.restore();
    };
    const poly = pts => () => { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); };
    // --- morceau de coque arraché à gauche (porte les deux mâts tombés)
    const frag = poly([P2(0, 3.9), P2(0.4, 4.18), P2(0.55, 4.05), P2(1.0, 4.38), P2(1.3, 4.5), P2(1.6, 4.72), P2(2.0, 4.92), P2(2.3, 5.02), P2(2.6, 4.65), P2(2.35, 4.1), P2(2.55, 3.7), P2(2.2, 3.2), P2(1.95, 3.05), P2(1.65, 2.6), P2(1.25, 2.5), P2(0.95, 2.1), P2(0.6, 1.95), P2(0.35, 1.3), P2(0, 1.05)]);
    planks(frag, '#253f44');
    g.strokeStyle = '#122427'; g.lineWidth = 4; frag(); g.stroke();
    for (const [x, k1, k2] of [[0.7, 2.1, 4.2], [1.4, 2.6, 4.55], [2.05, 3.1, 4.9]]) { g.fillStyle = 'rgba(12,26,28,.5)'; g.fillRect(x * U - 5, L(k2), 10, L(k1) - L(k2)); }
    // --- appuis : rien ne flotte (pieux, éboulis de rochers, poutre)
    g.fillStyle = '#3a5156'; g.beginPath(); g.moveTo(0.9 * U, L(0)); g.bezierCurveTo(0.95 * U, L(1.2), 1.2 * U, L(2) + 6, 1.4 * U, L(2) + 6); g.lineTo(2.35 * U, L(2) + 6); g.bezierCurveTo(2.6 * U, L(1.4), 2.8 * U, L(0.5), 3.1 * U, L(0)); g.closePath(); g.fill();
    for (let i = 0; i < 14; i++) { g.fillStyle = `rgba(${20 + rnd() * 30},${55 + rnd() * 30},${60 + rnd() * 25},.9)`; g.beginPath(); g.ellipse((1.1 + rnd() * 1.8) * U, L(rnd() * 1.6), 10 + rnd() * 16, 7 + rnd() * 10, rnd(), 0, Math.PI * 2); g.fill(); }
    for (const x of [0.62, 1.35]) { g.fillStyle = '#2b4448'; g.fillRect(x * U - 5, L(1) + 8, 10, U - 8); g.fillStyle = '#1a2d30'; g.fillRect(x * U - 5, L(1) + 8, 3, U - 8); }
    g.save(); g.translate(3.05 * U, L(0)); g.rotate(-0.12); g.fillStyle = '#2b4448'; g.fillRect(-6, -U - 6, 12, U + 6); g.restore();
    g.strokeStyle = '#2b4448'; g.lineWidth = 8; g.beginPath(); g.moveTo(3.2 * U, L(3) + 10); g.lineTo(3.55 * U, L(3) + 4); g.stroke();
    // --- la coque, d'après le croquis, avec le haut cassé en dents
    const top = [[2.72, 5.02], [3.3, 5.02], [3.9, 4.98], [4.6, 5.02], [5.0, 5.0], [5.12, 4.75], [5.25, 4.82], [5.35, 4.5], [5.5, 4.62], [5.62, 4.4], [5.78, 4.7], [5.9, 4.62], [6.0, 5.02], [7.3, 5.04], [8.5, 5.05], [8.6, 4.78], [8.72, 4.85], [8.82, 4.45], [8.95, 4.12], [9.15, 4.3], [9.3, 4.22], [9.5, 4.55], [9.62, 4.5], [9.8, 4.85], [10.0, 5.05], [11.2, 5.1], [12.6, 5.15], [12.75, 5.0], [12.9, 5.25], [13.2, 5.4], [13.75, 5.85]];
    const hull = () => {
      g.beginPath(); top.forEach(([x, k], i) => i ? g.lineTo(x * U, L(k)) : g.moveTo(x * U, L(k)));
      g.bezierCurveTo(12.4 * U, L(2.4), 10.6 * U, L(0.4), 8.3 * U, L(0.02));
      g.lineTo(5.5 * U, L(0.02)); g.quadraticCurveTo(5.0 * U, L(0.05), 5.0 * U, L(0.55));
      g.bezierCurveTo(5.15 * U, L(0.8), 4.8 * U, L(1.1), 4.1 * U, L(1.8));
      g.bezierCurveTo(3.35 * U, L(2.6), 3.35 * U, L(4.4), 2.72 * U, L(5.02)); g.closePath();
    };
    g.save(); hull(); g.clip();
    planks(hull, '#29464c');
    for (let x = 3.6 * U; x < 13.6 * U; x += 0.7 * U) { g.fillStyle = 'rgba(10,20,22,.26)'; g.fillRect(x, L(6), 12, 6.2 * U); }
    // trous aux bords déchiquetés, membrures visibles derrière
    const hole = (cx, cy, rx, ry) => {
      g.beginPath(); for (let i = 0; i < 30; i++) { const a = i / 30 * Math.PI * 2, k = (i % 3 === 0 ? .8 : .95) + rnd() * .2; g.lineTo(cx * U + Math.cos(a) * rx * k, L(cy) + Math.sin(a) * ry * k); } g.closePath();
      g.fillStyle = '#1d6a6e'; g.fill(); g.save(); g.clip(); g.fillStyle = 'rgba(12,40,44,.6)'; for (let x = cx * U - rx; x < cx * U + rx; x += 22) g.fillRect(x, L(cy) - ry, 8, ry * 2); g.restore();
      g.strokeStyle = '#0f2326'; g.lineWidth = 2.5; g.stroke();
    };
    hole(7.35, 4.3, 40, 26); hole(4.55, 1.45, 30, 22); hole(11.85, 3.75, 34, 22); hole(9.4, 0.65, 30, 17); hole(6.3, 2.5, 22, 14); hole(10.6, 2.55, 20, 14); hole(5.8, 3.6, 16, 11);
    // anatifes et rouille
    for (let i = 0; i < 80; i++) { const x = (3.4 + rnd() * 10) * U, y = L(rnd() * 5.3); g.fillStyle = rnd() < .5 ? 'rgba(200,210,190,.2)' : 'rgba(150,90,60,.2)'; g.beginPath(); g.arc(x, y, 2 + rnd() * 3, 0, Math.PI * 2); g.fill(); }
    g.restore();
    g.strokeStyle = '#102226'; g.lineWidth = 5; g.lineJoin = 'round'; hull(); g.stroke();
    // algues qui pendent du bord cassé
    for (let i = 0; i < 18; i++) { const t = rnd(), j = Math.floor(t * (top.length - 1)), [x1, k1] = top[j], [x2, k2] = top[j + 1], x = lerp(x1, x2, rnd()) * U, y = L(lerp(k1, k2, .5)) + 4, h = 16 + rnd() * 46; g.strokeStyle = 'rgba(70,140,90,.6)'; g.lineWidth = 3; g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + 7, y + h / 2, x - 3, y + h); g.stroke(); }
    // cabine
    g.fillStyle = '#1f373c'; g.fillRect(10.5 * U, L(5) + 16, 2.3 * U, 0.5 * U - 16);
    for (const x of [10.7, 11.25, 11.8, 12.3]) { g.fillStyle = '#0f1f20'; rr(g, x * U, L(4.9), 30, 22, 4); g.fill(); g.fillStyle = 'rgba(140,230,220,.28)'; rr(g, x * U + 3, L(4.9) + 3, 24, 16, 3); g.fill(); }
    // mâts, voiles déchirées, cordages
    for (const [x, tp] of [[6.62, L(7) - 70], [8.12, m.flag.top]]) { g.fillStyle = '#20363a'; g.fillRect(x * U - 7, tp, 14, L(1) - tp); g.fillStyle = '#132629'; for (let y = tp + 50; y < L(5); y += 80) g.fillRect(x * U - 8, y, 16, 4); }
    const sail = (x1, x2, y, h) => { g.beginPath(); g.moveTo(x1 * U, y); g.lineTo(x2 * U, y); for (let i = 0; i <= 10; i++) { const xx = (x2 - (x2 - x1) * i / 10) * U; g.lineTo(xx, y + h * (.45 + rnd() * .55) + (i % 2 ? -10 : 8)); } g.closePath(); g.fillStyle = 'rgba(200,215,205,.34)'; g.fill(); };
    sail(6.0, 7.2, L(6.8), 80); sail(7.5, 8.9, L(6.8), 76);
    g.strokeStyle = 'rgba(20,40,40,.45)'; g.lineWidth = 1.4;
    for (const [a, b, c2, d] of [[6.62, 7.6, 5.1, 5.0], [6.62, 7.6, 8.5, 5.05], [8.12, 7.9, 6.6, 5.04], [8.12, 7.9, 10.1, 5.05], [8.12, 7.9, 12.9, 5.25]]) { g.beginPath(); g.moveTo(a * U, L(b)); g.quadraticCurveTo((a + c2) / 2 * U, (L(b) + L(d)) / 2 + 14, c2 * U, L(d)); g.stroke(); }
    const crate = (x, y, s2) => { g.fillStyle = '#3a5553'; g.fillRect(x, y - s2, s2, s2); g.strokeStyle = '#16262a'; g.lineWidth = 2; g.strokeRect(x + 1, y - s2 + 1, s2 - 2, s2 - 2); g.beginPath(); g.moveTo(x + 2, y - s2 + 2); g.lineTo(x + s2 - 2, y - 2); g.stroke(); };
    crate(4.3 * U, L(4), 26); crate(4.6 * U, L(4), 26); crate(4.45 * U, L(4) - 26, 24); crate(6.0 * U, L(1), 26); crate(8.4 * U, L(2), 24);
    for (const [x, r] of [[7.9, 12], [8.15, 15], [8.4, 11]]) { g.fillStyle = '#b3963c'; g.beginPath(); g.ellipse(x * U, L(1) - r * .5, r, r * .5, 0, 0, Math.PI * 2); g.fill(); }
    // débris sur le sable au pied de la coque
    for (const [x, w, a] of [[4.2, 0.9, -0.35], [5.3, 1.1, 0.12], [9.0, 0.8, -0.1], [10.2, 0.7, 0.3], [3.4, 0.6, 0.5]]) { g.save(); g.translate(x * U, L(0) - 4); g.rotate(a); g.fillStyle = '#243d41'; g.fillRect(0, -9, w * U, 12); g.strokeStyle = '#0f2124'; g.lineWidth = 2; g.strokeRect(0, -9, w * U, 12); g.restore(); }
    for (const [x, rx] of [[6.6, 26], [7.15, 16], [12.0, 22]]) { g.fillStyle = '#3d555a'; g.beginPath(); g.ellipse(x * U, L(0), rx, rx * .6, 0, Math.PI, 0); g.fill(); }
    const star = (x, y, r, col) => { g.fillStyle = col; g.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, rr2 = i % 2 ? r * .45 : r; g.lineTo(x + Math.cos(a) * rr2, y + Math.sin(a) * rr2); } g.closePath(); g.fill(); };
    star(1.8 * U, L(0) - 3, 9, '#c4664a'); star(9.6 * U, L(0) - 3, 8, '#b85a6a');
    // massif de corail qui porte les plateformes corail
    const branch = (x1, y1, x2, y2, w) => { g.strokeStyle = '#a2464b'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x1 * U, L(y1)); g.quadraticCurveTo((x1 + x2) / 2 * U + 10, (L(y1) + L(y2)) / 2, x2 * U, L(y2)); g.stroke(); };
    branch(11.15, 0, 11.1, 0.95, 24); branch(11.15, 0.35, 10.85, 0.95, 14); branch(11.3, 0.4, 11.9, 1.95, 18); branch(11.9, 1.0, 12.35, 1.95, 13); branch(11.5, 0.2, 12.6, 0.9, 10); branch(11.0, 0.5, 10.6, 0.7, 8);
    for (let i = 0; i < 18; i++) { g.fillStyle = 'rgba(255,170,150,.35)'; g.beginPath(); g.arc((10.8 + rnd() * 1.7) * U, L(rnd() * 1.9), 3, 0, Math.PI * 2); g.fill(); }
    fogOver(g, 'rgba(30,105,110,.34)', m);
    // mousse qui pend sous les planches (après le voile : bien visible)
    for (const s of m.solids) {
      if (!['deck', 'spar', 'wood', 'nest', 'rock'].includes(s.mat) || s.w > 5 * U) continue;
      for (let x = s.x + 6; x < s.x + s.w - 6; x += 9 + rnd() * 16) { const h = 5 + rnd() * 18; g.strokeStyle = 'rgba(70,135,80,.75)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, s.y + s.h - 1); g.quadraticCurveTo(x + 3, s.y + s.h + h / 2, x - 1, s.y + s.h + h); g.stroke(); }
    }
  };
  return m;
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_EPAVE = { id: 'epave', name: "L'Épave", skin: 'fish', thumbY: 0, build: () => decorEpave(mapEpave()) };
