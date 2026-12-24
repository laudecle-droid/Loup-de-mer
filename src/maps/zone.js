import { G } from '../core/state.js';
import { P, S, addS, fogOver, newMap, paintSolids } from './kit.js';
import { T } from '../game/loop.js';
import { TH, U } from '../core/config.js';
import { fracRidge } from '../render/textures.js';
import { geyserOn, thwompMover } from '../engine/world.js';
import { lerp, mulberry32 } from '../core/util.js';
/* =========================================================
   6. ZONE — LE VOLCAN (26 × 15 unités, trois fois plus grand)
   Nouveautés : geysers (courants ascendants qui s'allument et
   s'éteignent), roche ponce qui s'effrite sous les pieds, coulées
   (tapis roulants de lave refroidie) ; plus les blocs de basalte
   qui tombent et les perles.
   ========================================================= */
export function mapZone() {
  const m = newMap({ id: 'zone', name: 'Le Volcan', skin: 'golem', W: 26 * U, H: 15 * U, FLOOR: 14.4 * U, edge: '#000' });
  const L = m.L, Wd = 26;
  P(m, 0, Wd, 0, 'basalt', { h: 0.6 * U });
  // Une grille claire : quatre étages traversants (sol, 3, 6, 9) et le sommet (12).
  // Entre deux étages : un escalier d'un côté, une rampe douce (1 pour 2) de l'autre, en alternance.
  // Au centre, le grand geyser traverse chaque étage par un pont-levis. Un câble par étage pour aller vite.
  const D = (x1, x2, k) => P(m, x1, x2, k, 'basalt', { h: 26, deck: true });          // dalles des étages
  const T = (x1, x2, k) => P(m, x1, x2, k, 'tuff', { h: 18, step: true });             // marches
  const CR = (x1, x2, k) => addS(m, { x: x1 * U, y: L(k), w: (x2 - x1) * U, h: TH, kind: 'plat', mat: 'pumice', crumble: true, dyn: true, step: true });
  const RAMP = (x1, k1, x2, k2) => S(m, x1, k1, x2, k2, 'basalt', 20);
  const GX1 = 12.6, GX2 = 13.4;
  const _BR = k => addS(m, { x: GX1 * U, y: L(k), w: (GX2 - GX1) * U, h: TH, kind: 'plat', mat: 'gbridge', bridge: true, dyn: true });
  // sol → étage 3 : escalier à gauche, rampe à droite (coupée en deux : on saute le trou)
  T(2.75, 4.25, 1); T(4.5, 5.75, 2); RAMP(15, 0, 17.5, 1.25); RAMP(18.5, 1.75, 21, 3);
  RAMP(0.75, 2.25, 2.25, 0.75);                                   // petite descente le long du geyser de gauche
  T(6.75, 9.75, 1.5); RAMP(9.75, 1.5, 11.25, 0.75);              // passage bas au-dessus du sol
  RAMP(14.5, 1, 16.25, 2);
  T(18.75, 21.75, 1); T(20.75, 23, 2); T(22.75, 26, 1); T(24.5, 25.25, 2);
  D(0.75, 4, 3); D(6, GX1, 3); D(GX2, 18.5, 3); D(21, 23.75, 3); D(24.75, 26, 3);
  // étage 3 → 6 : rampe à gauche (on saute dessus), escalier à droite, petites pentes en dents de scie
  RAMP(4, 4, 8, 6); T(0.75, 2, 4);
  RAMP(8, 3.75, 10.25, 5); T(10.5, 12.25, 5); RAMP(13.75, 4.75, 15.5, 3.75);
  T(17, 18, 4); T(18, 20, 5);
  RAMP(20.75, 4, 22, 5); RAMP(22.25, 4, 23.5, 5); RAMP(23.75, 4, 25, 5);
  D(0.75, 6.5, 6); D(8, GX1, 6); D(GX2, 18, 6); D(19.5, 26, 6);
  // étage 6 → 9 : escalier à gauche, rampe à droite (coupée en deux)
  T(4.5, 5.5, 7); CR(3, 4, 8); RAMP(25, 6, 24, 6.5); RAMP(22.75, 7.125, 19, 9);
  D(0.75, 2.75, 9); D(4.25, GX1, 9); D(GX2, 19, 9); D(21, 26, 9);
  // étage 9 → sommet : escaliers de chaque côté
  T(3, 4, 10); T(4.25, 5.25, 11); T(6.5, 7.75, 10); CR(8, 9, 11);
  T(18.5, 19.5, 10); T(17.25, 18.25, 11); T(19.75, 20.75, 10); T(21, 22, 11);
  D(0.75, 4, 12); T(5, 7.75, 12); D(9.25, GX1, 12); D(GX2, 17, 12); T(19, 21.75, 12); D(22.25, 25.5, 12);
  // geysers : le grand au centre souffle par moments (on saute le trou entre les dalles), un sur le bord gauche
  m.geysers = [
    { x1: GX1 * U, x2: GX2 * U, top: L(12.2), bot: L(0) + 4, period: 7, on: 3.5, phase: 0 },
    { x1: 0.05 * U, x2: 0.55 * U, top: L(12.4), bot: L(0) + 4, period: 6, on: 3.5, phase: 3 },
  ];
  // blocs de basalte suspendus qui tombent sur le sommet
  addS(m, thwompMover({ x: 10.6 * U, y: 0.08 * U, w: 0.8 * U, h: 0.62 * U, kind: 'plat', mat: 'basaltblock', dyn: true }, L(12)));
  addS(m, thwompMover({ x: 14.6 * U, y: 0.08 * U, w: 0.8 * U, h: 0.62 * U, kind: 'plat', mat: 'basaltblock', dyn: true }, L(12)));
  m.orb = { hi: '#fff1ff', mid: '#c65cff', lo: '#5a14a8', line: '#2a0752', halo: '236,170,255', deco: 'plasma' };   // plasma violet, parcouru d'éclairs : proche des roches prune, jamais pris pour de la lave
  m.orbPairs.push(
    { a: { x: 2.37 * U, y: L(12) }, b: { x: 22.37 * U, y: L(3) }, style: 'ring' },
    { a: { x: 23.87 * U, y: L(12) }, b: { x: 2.37 * U, y: L(3) }, style: 'ring' },
    { a: { x: 10.3 * U, y: L(6) }, b: { x: 16.2 * U, y: L(9) }, style: 'full' },
    { a: { x: 15.95 * U, y: L(3) }, b: { x: 10 * U, y: L(9) }, style: 'full' });
  m.spawns = [{ x: 2 * U, y: L(0) }, { x: 24 * U, y: L(0) }, { x: 9 * U, y: L(3) }, { x: 17 * U, y: L(6) }, { x: 3 * U, y: L(6) }, { x: 22.5 * U, y: L(3) }];
  m.paintFar = g => {};
  m.paintBack = g => {};
  m.paintFore = g => { paintSolids(g, m, mulberry32(12)); };
  m.dynBack = () => {}; m.dynFront = () => {};
  return m;
}

export function decorZone(m) {
  const L = m.L;
  m.paintFar = g => {
    const rnd = mulberry32(61);
    const gr = g.createLinearGradient(0, 0, 0, m.H);
    gr.addColorStop(0, '#5a4a7a'); gr.addColorStop(.35, '#a8607a'); gr.addColorStop(.7, '#e98a5c'); gr.addColorStop(1, '#ffc685');
    g.fillStyle = gr; g.fillRect(0, 0, m.W, m.H);
    // lueur du cratère
    const cx = 13 * U, cy = L(9.6);
    const gl = g.createRadialGradient(cx, cy, 10, cx, cy, 9 * U); gl.addColorStop(0, 'rgba(255,170,80,.75)'); gl.addColorStop(.2, 'rgba(255,110,50,.3)'); gl.addColorStop(1, 'rgba(255,90,40,0)');
    g.fillStyle = gl; g.fillRect(0, 0, m.W, m.H);
    // panache de fumée
    for (let i = 0; i < 70; i++) { const t = rnd(), x = cx + (rnd() - .5) * (1 + t * 9) * U * .6 + t * 3 * U, y = cy - t * 8 * U, r = (0.4 + t * 1.6) * U * (0.5 + rnd() * .5); const c = g.createRadialGradient(x, y, 0, x, y, r); c.addColorStop(0, `rgba(110,80,95,${0.3 * (1 - t * .6)})`); c.addColorStop(1, 'rgba(110,80,95,0)'); g.fillStyle = c; g.beginPath(); g.arc(x, y, r, 0, Math.PI * 2); g.fill(); }
    // chaînes lointaines
    const range = (base, amp, seed, col) => { const n = 256, pts = fracRidge(n, .55, seed); g.fillStyle = col; g.beginPath(); g.moveTo(0, m.H); for (let i = 0; i <= n; i++) g.lineTo(i / n * m.W, base - (pts[i] + .5) * amp); g.lineTo(m.W, m.H); g.closePath(); g.fill(); };
    range(L(4.5), 3 * U, 3, 'rgba(150,90,110,.75)');
    // le volcan
    const vol = () => { g.beginPath(); g.moveTo(3 * U, L(0)); const n = 60, pts = fracRidge(n, .5, 9);
      for (let i = 0; i <= n; i++) { const t = i / n, x = lerp(3, 23, t) * U; const peak = 1 - Math.pow(Math.abs(t - .5) * 2, 1.6); let y = L(0) - peak * 9.4 * U + pts[i] * 40; if (Math.abs(t - .5) < .07) y = Math.max(y, L(9.2) + Math.abs(t - .5) * 200); g.lineTo(x, y); }
      g.lineTo(23 * U, L(0)); g.closePath(); };
    vol(); const vg = g.createLinearGradient(0, L(9.6), 0, L(0)); vg.addColorStop(0, '#8a5566'); vg.addColorStop(1, '#6a4250'); g.fillStyle = vg; g.fill();
    g.save(); vol(); g.clip();
    // coulées de lave sur les flancs
    for (const [x0, dx, w] of [[12.6, -5.5, 14], [13.3, 4.5, 12], [12.9, -2.2, 9], [13.1, 7.5, 8]]) { g.strokeStyle = 'rgba(255,120,40,.55)'; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(x0 * U, L(9.2)); let x = x0 * U, y = L(9.2); for (let k = 1; k <= 14; k++) { const t = k / 14; x = (x0 + dx * t) * U + Math.sin(k * 1.7) * 20; y = lerp(L(9.2), L(0), Math.pow(t, .8)); g.lineTo(x, y); } g.stroke(); g.strokeStyle = 'rgba(255,220,120,.4)'; g.lineWidth = w * .3; g.stroke(); }
    g.restore();
    fogOver(g, 'rgba(255,200,170,.28)', m);
  };
  m.paintBack = g => {
    const rnd = mulberry32(62);
    // falaises de basalte sur les côtés (orgues), derrière les plateformes
    const cliff = (x0, x1, dir) => { for (let x = x0; x < x1; x += 22 + rnd() * 10) { const t = dir > 0 ? (x - x0) / (x1 - x0) : (x1 - x) / (x1 - x0); const h = (12.5 - t * 9 + rnd() * 1.2) * U; const w = 20 + rnd() * 10; g.fillStyle = `rgb(${110 + rnd() * 16},${80 + rnd() * 12},${90 + rnd() * 14})`; g.fillRect(x, L(0) - h, w, h); g.fillStyle = 'rgba(255,140,90,.08)'; g.fillRect(x, L(0) - h, 3, h); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + w - 4, L(0) - h, 4, h); g.fillStyle = 'rgba(150,115,125,.9)'; g.beginPath(); g.moveTo(x, L(0) - h); g.lineTo(x + w / 2, L(0) - h - 8); g.lineTo(x + w, L(0) - h); g.closePath(); g.fill(); } };
    cliff(0, 4.2 * U, 1); cliff(21.8 * U, 26 * U, -1);
    // fissures de lave sur les falaises
    for (let i = 0; i < 16; i++) { const left = i % 2, x = (left ? rnd() * 3.6 : 22.2 + rnd() * 3.6) * U, y = L(1 + rnd() * 9); g.strokeStyle = 'rgba(255,120,50,.55)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, y); for (let k = 0; k < 5; k++) g.lineTo(x + (rnd() - .5) * 30, y + k * 14); g.stroke(); }
    // rochers et cheminées au loin, au pied
    for (let i = 0; i < 14; i++) { const x = rnd() * m.W, w = 40 + rnd() * 80, h = 20 + rnd() * 50; g.fillStyle = 'rgba(105,70,82,.85)'; g.beginPath(); g.ellipse(x, L(0), w, h, 0, Math.PI, 0); g.fill(); }
    fogOver(g, 'rgba(255,205,180,.32)', m);
    // la structure : chaque dalle, marche ou rampe repose sur des piliers (rien ne flotte)
    const below = (x, y) => { let best = L(0); for (const s of m.solids) if (s.kind === 'plat' && !s.thwomp && s.mat !== 'basaltblock' && s.mat !== 'gbridge' && x >= s.x && x <= s.x + s.w && s.y > y + 4 && s.y < best) best = s.y;
      for (const sl of m.slopes) if (x >= sl.x1 && x <= sl.x2) { const yy = sl.y1 + (sl.y2 - sl.y1) * (x - sl.x1) / (sl.x2 - sl.x1); if (yy > y + 4 && yy < best) best = yy; } return best; };
    const pillar = (x, y, w, col) => { const yb = below(x, y); if (yb - y < 8) return; g.fillStyle = col; g.fillRect(x - w / 2, y, w, yb - y); g.fillStyle = 'rgba(255,220,190,.18)'; g.fillRect(x - w / 2, y, 3, yb - y); g.fillStyle = 'rgba(0,0,0,.25)'; g.fillRect(x + w / 2 - 3, y, 3, yb - y); g.fillStyle = col; g.fillRect(x - w / 2 - 4, yb - 6, w + 8, 6); };
    for (const s of m.solids) {
      if (s.deck) { const n = Math.max(2, Math.round(s.w / (3 * U)) + 1); for (let i = 0; i < n; i++) { const x = s.x + 0.3 * U + (s.w - 0.6 * U) * i / (n - 1); pillar(x, s.y + s.h, 18, '#6e5468'); } }
      else if (s.step) { pillar(s.x + 0.2 * U, s.y + s.h, 10, '#8a6a64'); pillar(s.x + s.w - 0.2 * U, s.y + s.h, 10, '#8a6a64'); }
    }
    for (const sl of m.slopes) for (let x = sl.x1 + 0.4 * U; x < sl.x2 - 0.2 * U; x += 1.5 * U) { const y = sl.y1 + (sl.y2 - sl.y1) * (x - sl.x1) / (sl.x2 - sl.x1) + sl.t; pillar(x, y, 14, '#6e5468'); }
    // ancrages des câbles
    for (const z of m.zips || []) for (const x of [z.x1, z.x2]) { const y = x === z.x1 ? z.y1 : z.y2; pillar(x, y, 8, '#4a3a44'); }
  };
  const baseFore = m.paintFore;
  m.paintFore = g => {
    baseFore(g);
    const rnd = mulberry32(63);
    // le sol : fissures incandescentes
    for (let i = 0; i < 26; i++) { const x = rnd() * m.W; g.strokeStyle = 'rgba(255,130,50,.8)'; g.lineWidth = 2; g.beginPath(); g.moveTo(x, L(0) + 6); for (let k = 0; k < 4; k++) g.lineTo(x + (k + 1) * (10 + rnd() * 12) * (rnd() < .5 ? -1 : 1), L(0) + 6 + rnd() * 30); g.stroke(); }
    // bouches des geysers (au ras du sol : rien n'y accroche)
    for (const gy of m.geysers) { const cx = (gy.x1 + gy.x2) / 2, w = gy.x2 - gy.x1; g.fillStyle = '#1d1419'; g.beginPath(); g.ellipse(cx, L(0) + 3, w / 2 + 6, 6, 0, 0, Math.PI * 2); g.fill(); g.strokeStyle = 'rgba(255,170,90,.7)'; g.lineWidth = 2; g.stroke(); }
  };
  m.dynBack = c => {
    // braises qui montent
    for (let i = 0; i < 40; i++) { const sp = 30 + (i * 37) % 40, x = ((i * 613) % 2600) + Math.sin(T * .8 + i) * 20, y = L(0) - ((T * sp + i * 97) % (14 * U)); c.fillStyle = `rgba(255,${140 + (i * 13) % 80},60,${0.5 + 0.4 * Math.sin(T * 3 + i)})`; c.fillRect(x, y, 2.5, 2.5); }
    // colonnes des geysers : vapeur quand ils soufflent, petites bouffées sinon
    for (const gy of m.geysers) {
      const on = G && G.state !== undefined ? geyserOn(gy) : false, cx = (gy.x1 + gy.x2) / 2, w = gy.x2 - gy.x1, h = gy.bot - gy.top;
      const t = ((G && G.elapsed || 0) + gy.phase) % gy.period, warn = !on && gy.period - t < 0.8;
      if (on) {
        const gr = c.createLinearGradient(0, gy.top, 0, gy.bot); gr.addColorStop(0, 'rgba(255,240,230,0)'); gr.addColorStop(.25, 'rgba(255,235,225,.16)'); gr.addColorStop(1, 'rgba(255,220,200,.3)');
        c.fillStyle = gr; c.fillRect(gy.x1, gy.top, w, h);
        for (let i = 0; i < 26; i++) { const y = gy.bot - ((T * 380 + i * h / 26) % h), k = (gy.bot - y) / h, x = cx + Math.sin(T * 4 + i * 1.7) * w * .3; c.fillStyle = `rgba(255,245,240,${0.38 * (1 - k)})`; c.beginPath(); c.arc(x, y, w * (.22 + k * .25), 0, Math.PI * 2); c.fill(); }
      } else {
        for (let i = 0; i < 5; i++) { const y = gy.bot - ((T * 60 + i * 14) % 70), k = (gy.bot - y) / 70; c.fillStyle = `rgba(255,240,230,${(warn ? .5 : .18) * (1 - k)})`; c.beginPath(); c.arc(cx + Math.sin(i + T) * 6, y, 6 + k * 10, 0, Math.PI * 2); c.fill(); }
      }
    }
  };
  return m;
}

// fiche de la carte : lue par le menu sans construire la carte (thumbY : partie montrée dans le sélecteur, 0 = haut, 1 = bas)
export const MAP_ZONE = { id: 'zone', name: 'Le Volcan', skin: 'golem', thumbY: 0, build: () => decorZone(mapZone()) };
