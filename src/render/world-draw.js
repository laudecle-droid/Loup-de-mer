import { FONT, MARGIN, PORTAL_R, PW, SKIN_SCALE, U, VH, VW } from '../core/config.js';
import { G, cam } from '../core/state.js';
import { PAL } from '../maps/kit.js';
import { T } from '../game/loop.js';
import { drawBough, drawLiftBranch, drawNestGate, drawPlank } from '../maps/epervier.js';
import { drawBreakIce, drawXmasTree } from '../maps/neige.js';
import { drawCloudGate, drawCloudPush, drawCloudStep } from '../maps/nuages.js';
import { drawPlayerAt } from './skins.js';
import { hexRgb, lerp, rr } from '../core/util.js';
import { orbY } from '../engine/orbs.js';
import { poly, rotVerts } from '../engine/geometry.js';
import { texClean } from './textures.js';
/* =========================================================
   DESSIN DES ÉLÉMENTS DYNAMIQUES
   ========================================================= */
export function drawDyn(c, s) {
  const { x, w, h } = s, y = s.y + (s.shake ? 0 : 0), sx = s.shake || 0;
  switch (s.mat) {
    case 'chest': {
      const a = s.anim || 0;
      c.fillStyle = '#6b3f1f'; rr(c, x, y + 6, w, h - 6, 4); c.fill();
      c.fillStyle = '#e0b040'; c.fillRect(x, y + 12, w, 4); c.fillRect(x + w / 2 - 5, y + 10, 10, 10);
      c.save(); c.translate(x, y + 7); c.rotate(-a * 0.6);
      c.fillStyle = '#7d4a24'; rr(c, 0, -8, w, 10, 5); c.fill(); c.fillStyle = '#e0b040'; c.fillRect(0, -2, w, 3); c.restore();
      if (a > 0) { c.fillStyle = `rgba(255,220,90,${a * .8})`; c.beginPath(); c.ellipse(x + w / 2, y + 4, 26 * a + 6, 8, 0, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = '#2e1a0b'; c.lineWidth = 1.5; rr(c, x, y + 6, w, h - 6, 4); c.stroke();
      c.fillStyle = 'rgba(255,215,80,.9)'; for (let i = 0; i < 3; i++) { c.beginPath(); c.arc(x + 14 + i * 20, y + 5 - Math.sin(T * 3 + i) * 1.5, 3, 0, Math.PI * 2); c.fill(); }
      break;
    }
    case 'riverbump': {
      const a = s.anim || 0;
      c.fillStyle = '#4aa6cc'; c.beginPath(); c.moveTo(x - 6, y + h); c.quadraticCurveTo(x + w / 2, y - 8 - a * 10, x + w + 6, y + h); c.closePath(); c.fill();
      c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2;
      for (let i = 0; i < 3; i++) { const yy = y + 2 + i * 4 + Math.sin(T * 4 + i) * 1.5; c.beginPath(); c.moveTo(x + 10 + i * 6, yy); c.quadraticCurveTo(x + w / 2, yy - 5, x + w - 10 - i * 6, yy); c.stroke(); }
      if (a > 0) { c.fillStyle = `rgba(255,255,255,${a})`; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(x + w / 2 + Math.cos(i) * 30 * (1 - a), y - 10 - (1 - a) * 30 + i * 2, 3, 0, Math.PI * 2); c.fill(); } }
      break;
    }
    case 'nestgate': drawNestGate(c, s); break;       // Épervier : entrée des nids, branche qui les vide, branche mouvante
    case 'bough': drawBough(c, s); break;
    case 'liftbranch': drawLiftBranch(c, s); break;
    case 'plank': drawPlank(c, s); break;
    case 'nuepousse': drawCloudPush(c, s); break;
    case 'nuegate': drawCloudGate(c, s); break;
    case 'nuemarche': drawCloudStep(c, s); break;
    case 'wood': texClean(c, s, PAL.wood); break;
    case 'xmastree': drawXmasTree(c, s); break;
    case 'breakice': drawBreakIce(c, s); break;
    case 'hazard': { c.save(); rr(c, x, y, w, h, 2); c.clip(); c.fillStyle = '#e0b52a'; c.fillRect(x, y, w, h); c.fillStyle = '#26221c'; for (let xx = x - h; xx < x + w; xx += 18) { c.beginPath(); c.moveTo(xx, y + h); c.lineTo(xx + 9, y + h); c.lineTo(xx + 9 + h, y); c.lineTo(xx + h, y); c.closePath(); c.fill(); } c.restore(); c.strokeStyle = '#1f1a12'; c.lineWidth = 1.6; rr(c, x + .8, y + .8, w - 1.6, h - 1.6, 2); c.stroke(); break; }
    case 'spring': {
      const a = s.anim || 0, cy = y + a * 5;
      if (s.kind === 'launch') { // propulseur du mur gauche
        c.fillStyle = '#5a5f66'; c.fillRect(x, y - 4, 6, h + 10);
        c.strokeStyle = '#9aa2aa'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(x + 6 + i * 6 * (1 - a * .4), y + (i % 2 ? 0 : h)); c.stroke();
        c.fillStyle = '#e2574c'; rr(c, x + 6 + 36 * (1 - a * .4), y - 6, 8, h + 12, 3); c.fill();
        c.fillStyle = '#e2574c'; c.beginPath(); c.moveTo(x + 18, y - 12); c.lineTo(x + 30, y - 18); c.lineTo(x + 18, y - 24); c.closePath(); c.globalAlpha = .55; c.fill(); c.globalAlpha = 1;
      } else {
        c.strokeStyle = '#9aa2aa'; c.lineWidth = 2.5; c.beginPath(); for (let i = 0; i <= 6; i++) c.lineTo(x + 10 + i * (w - 20) / 6, (i % 2 ? cy + 4 : y + h)); c.stroke();
        c.fillStyle = '#e2574c'; rr(c, x, cy - 2, w, 6, 3); c.fill(); c.strokeStyle = '#7a221b'; c.lineWidth = 1.2; c.stroke();
        c.fillStyle = '#5a5f66'; c.fillRect(x + 4, y + h - 3, w - 8, 3);
      }
      break;
    }
    case 'thwomp': case 'weight': {
      c.save(); c.translate(sx, 0);
      c.strokeStyle = '#3a3a3a'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w / 2, -MARGIN); c.lineTo(x + w / 2, y); c.stroke();
      if (s.mat === 'thwomp') {
        c.fillStyle = '#8a8f99'; c.fillRect(x, y, w, h); c.fillStyle = '#6b707a'; c.fillRect(x, y + h - 10, w, 10);
        c.fillStyle = '#b6bbc4'; c.fillRect(x + 3, y + 3, w - 6, 4);
        c.fillStyle = '#4a4e56'; for (const bx of [x + 8, x + w - 14]) for (const by of [y + 14, y + h - 22]) { c.beginPath(); c.arc(bx + 3, by + 3, 3, 0, Math.PI * 2); c.fill(); }
        c.strokeStyle = '#33363c'; c.lineWidth = 1.6; c.strokeRect(x + .8, y + .8, w - 1.6, h - 1.6);
      } else {
        c.fillStyle = '#3b3f46'; c.beginPath(); c.moveTo(x + 14, y); c.lineTo(x + w - 14, y); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.closePath(); c.fill();
        c.fillStyle = '#5b616a'; c.fillRect(x + 18, y + 4, w - 36, 4);
        c.fillStyle = '#d6d9de'; c.font = `900 18px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('10 t', x + w / 2, y + h / 2 + 4);
      }
      if (s.state === 'shake') { c.fillStyle = 'rgba(255,80,60,.5)'; c.fillRect(x, y + h, w, 3); }
      c.restore();
      if (s.state === 'up' || s.state === 'shake') { c.fillStyle = 'rgba(0,0,0,.12)'; c.fillRect(x + 6, s.groundY - 4, w - 12, 4); }
      break;
    }
    case 'gbridge': {   // pont-levis au-dessus du geyser : deux volets qui se relèvent
      const k = s.openK || 0, hw = w / 2;
      for (const side of [-1, 1]) {
        c.save(); c.translate(side < 0 ? x : x + w, y + h / 2); c.rotate(side * (-k * 1.35));
        const px = side < 0 ? 0 : -hw;
        c.fillStyle = '#7a5a3a'; rr(c, px, -h / 2, hw, h, 3); c.fill();
        c.strokeStyle = '#2a1a0e'; c.lineWidth = 1.5; rr(c, px + .5, -h / 2 + .5, hw - 1, h - 1, 3); c.stroke();
        c.fillStyle = '#c9a36a'; c.fillRect(px + 3, -h / 2 + 2, hw - 6, 3);
        c.restore();
      }
      c.fillStyle = '#2b2228'; for (const xx of [x - 3, x + w - 3]) { c.beginPath(); c.arc(xx + 3, y + h / 2, 5, 0, Math.PI * 2); c.fill(); }
      break;
    }
    case 'pumice': {   // roche ponce : tremble puis s'effrite, revient 4 s plus tard
      if (s.off) { const k = Math.max(0, 1 - s.t / 4); c.strokeStyle = `rgba(255,220,190,${0.15 + k * 0.35})`; c.setLineDash([5, 5]); c.lineWidth = 1.5; c.strokeRect(x + .75, y + .75, w - 1.5, h - 1.5); c.setLineDash([]); break; }
      c.save(); c.translate(sx, 0);
      c.fillStyle = '#b9a58f'; rr(c, x, y, w, h, 4); c.fill();
      c.fillStyle = '#d8c8b2'; c.fillRect(x + 3, y + 2, w - 6, 3);
      c.fillStyle = 'rgba(80,60,50,.45)'; for (let i = 0; i < w / 9; i++) { c.beginPath(); c.arc(x + 6 + i * 9 + (i * 7 % 5), y + 8 + (i % 3) * 2, 1.6 + (i % 2), 0, Math.PI * 2); c.fill(); }
      if (s.state === 'shake') { c.strokeStyle = '#3a2a22'; c.lineWidth = 1.5; c.beginPath(); for (let i = 1; i < 4; i++) { const xx = x + w * i / 4; c.moveTo(xx, y); c.lineTo(xx + 5, y + h / 2); c.lineTo(xx - 3, y + h); } c.stroke(); }
      c.strokeStyle = '#3a2a22'; c.lineWidth = 1.6; rr(c, x + .8, y + .8, w - 1.6, h - 1.6, 4); c.stroke();
      c.restore(); break;
    }
    case 'flow': {   // coulée : tapis roulant de lave refroidie, les chevrons montrent le sens
      c.save(); rr(c, x, y, w, h, 5); c.clip();
      c.fillStyle = '#2b1f26'; c.fillRect(x, y, w, h);
      const dir = Math.sign(s.conv), off = ((T * s.conv) % 26 + 26) % 26;
      c.strokeStyle = '#ff8a3a'; c.lineWidth = 3; c.lineCap = 'round';
      for (let xx = x - 26 + off; xx < x + w + 26; xx += 26) { c.beginPath(); c.moveTo(xx - 4 * dir, y + 3); c.lineTo(xx + 4 * dir, y + h / 2); c.lineTo(xx - 4 * dir, y + h - 3); c.stroke(); }
      c.fillStyle = 'rgba(255,200,120,.25)'; c.fillRect(x, y, w, 3);
      c.restore(); c.strokeStyle = '#120a0e'; c.lineWidth = 1.8; rr(c, x + .8, y + .8, w - 1.6, h - 1.6, 5); c.stroke();
      c.fillStyle = '#4b4452'; for (const xx of [x - 5, x + w - 5]) { c.beginPath(); c.arc(xx + 5, y + h / 2, 7, 0, Math.PI * 2); c.fill(); }
      break;
    }
    case 'basaltblock': {
      c.save(); c.translate(sx, 0);
      c.strokeStyle = '#2a1e24'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + w / 2, 0); c.lineTo(x + w / 2, y); c.stroke();
      c.fillStyle = '#3b3340'; c.beginPath(); c.moveTo(x + 6, y); c.lineTo(x + w - 6, y); c.lineTo(x + w, y + 8); c.lineTo(x + w, y + h); c.lineTo(x, y + h); c.lineTo(x, y + 8); c.closePath(); c.fill();
      c.strokeStyle = '#ff7a35'; c.lineWidth = 2; c.beginPath(); c.moveTo(x + 12, y + 10); c.lineTo(x + 30, y + 28); c.lineTo(x + 24, y + h - 10); c.moveTo(x + w - 14, y + 14); c.lineTo(x + w - 28, y + 34); c.stroke();
      c.fillStyle = '#5d5466'; c.fillRect(x + 6, y + 2, w - 12, 4);
      c.strokeStyle = '#140f18'; c.lineWidth = 1.8; c.stroke();
      if (s.state === 'shake') { c.fillStyle = 'rgba(255,90,40,.6)'; c.fillRect(x, y + h, w, 3); }
      c.restore();
      if (s.state === 'up' || s.state === 'shake') { c.fillStyle = 'rgba(255,90,40,.25)'; c.fillRect(x + 6, s.groundY - 4, w - 12, 4); }
      break;
    }
    case 'trap': {
      const open = G && G.trapOpen;
      if (!open) { texClean(c, s, PAL.wallwood); c.strokeStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.moveTo(x + w / 2, y + 2); c.lineTo(x + w / 2, y + h - 2); c.stroke(); }
      else { c.fillStyle = '#80512b'; c.save(); c.translate(x, y); c.rotate(1.3); c.fillRect(0, 0, w / 2, 8); c.restore(); c.save(); c.translate(x + w, y); c.rotate(Math.PI - 1.3); c.fillRect(0, -8, w / 2, 8); c.restore(); }
      break;
    }
    case 'bridge': {
      if (!(G && G.trapOpen)) { texClean(c, s, PAL.shelf); c.strokeStyle = 'rgba(60,30,10,.5)'; c.lineWidth = 1; for (let xx = x + 30; xx < x + w; xx += 30) { c.beginPath(); c.moveTo(xx, y + 3); c.lineTo(xx, y + h - 3); c.stroke(); } }
      else { c.fillStyle = 'rgba(120,80,45,.55)'; c.save(); c.translate(x + 8, y); c.rotate(1.35); c.fillRect(0, -4, 40, 8); c.restore(); c.save(); c.translate(x + w - 8, y); c.rotate(Math.PI - 1.35); c.fillRect(0, -4, 40, 8); c.restore(); }
      break;
    }
    case 'door': {
      if (!(G && G.trapOpen)) { c.fillStyle = '#7a4a26'; c.fillRect(x - 3, y, w + 6, h); c.strokeStyle = '#3d220e'; c.lineWidth = 1.5; c.strokeRect(x - 3, y, w + 6, h); c.fillStyle = '#c9a33a'; c.fillRect(x + w / 2 - 2, y + h / 2 - 2, 4, 4); }
      else { c.strokeStyle = 'rgba(255,240,180,.8)'; c.lineWidth = 2; c.setLineDash([4, 4]); c.strokeRect(x - 3, y, w + 6, h); c.setLineDash([]); }
      break;
    }
    case 'hatched': {
      c.save(); c.beginPath(); c.rect(x, y, w, h); c.clip();
      c.fillStyle = 'rgba(80,140,220,.18)'; c.fillRect(x, y, w, h);
      c.strokeStyle = 'rgba(60,120,210,.75)'; c.lineWidth = 2; for (let xx = x - h; xx < x + w; xx += 9) { c.beginPath(); c.moveTo(xx, y + h); c.lineTo(xx + h, y); c.stroke(); }
      c.restore();
      c.strokeStyle = 'rgba(40,90,180,.9)'; c.setLineDash([6, 4]); c.lineWidth = 1.5; c.strokeRect(x + .75, y + .75, w - 1.5, h - 1.5); c.setLineDash([]);
      if (G && s.solidFor) { let i = 0; for (const p of s.solidFor) { c.fillStyle = p.color; c.fillRect(x + 6 + i * 14, y - 3, 10, 3); i++; } }
      break;
    }
  }
}

export function drawRot(c, R) {
  if (!R.verts) rotVerts(R);
  if (R.shape === 'star') { drawStar(c, R); return; }
  const v = R.verts, st = (G && G.map && G.map.rotStyle) || { fill: '#b8ad97', line: '#4a4236', bolt: '#5a5246' };
  c.fillStyle = st.fill; poly(c, v); c.fill();
  c.strokeStyle = st.line; c.lineWidth = 2.5; c.stroke();
  c.save(); c.translate(R.cx, R.cy); c.rotate(R.ang);
  c.strokeStyle = 'rgba(70,60,45,.35)'; c.lineWidth = 1.5; const hh = R.half;
  for (let i = -1; i <= 1; i++) { c.beginPath(); c.moveTo(-hh, i * hh / 1.5); c.lineTo(hh, i * hh / 1.5); c.stroke(); }
  c.fillStyle = 'rgba(255,255,255,.4)'; c.fillRect(-hh + 3, -hh + 3, hh * 2 - 6, 3);
  c.fillStyle = '#5a5246'; c.beginPath(); c.arc(0, 0, 7, 0, Math.PI * 2); c.fill();
  c.restore();
}

// étoile de Noël qui tourne (carte Neige) : dorée, bouts aplatis, petites ampoules qui clignotent
export function drawStar(c, R) {
  const v = R.verts;
  c.save();
  c.shadowColor = 'rgba(255,214,90,.65)'; c.shadowBlur = 22;
  const gr = c.createRadialGradient(R.cx, R.cy, 4, R.cx, R.cy, R.rOut);
  gr.addColorStop(0, '#fff6c4'); gr.addColorStop(.45, '#ffd34a'); gr.addColorStop(1, '#e79a1c');
  c.fillStyle = gr; poly(c, v); c.fill();
  c.restore();
  c.lineJoin = 'round'; c.strokeStyle = '#7a4a0c'; c.lineWidth = 3; poly(c, v); c.stroke();
  // arêtes en relief : du centre vers chaque bout
  c.strokeStyle = 'rgba(255,255,255,.55)'; c.lineWidth = 2;
  for (let i = 0; i < R.n; i++) { const a = v[i * 3], b = v[i * 3 + 1]; c.beginPath(); c.moveTo(R.cx, R.cy); c.lineTo((a[0] + b[0]) / 2, (a[1] + b[1]) / 2); c.stroke(); }
  // bouts aplatis (les crans où l'on se tient) : liseré de neige
  c.strokeStyle = '#ffffff'; c.lineWidth = 4; c.lineCap = 'round';
  for (let i = 0; i < R.n; i++) { const a = v[i * 3], b = v[i * 3 + 1]; c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke(); }
  for (let i = 0; i < R.n; i++) {
    const q = v[i * 3 + 2], on = (Math.floor(T * 2.5) + i) % 2;
    c.fillStyle = on ? '#ff5252' : '#5ee08a'; c.beginPath(); c.arc(R.cx + (q[0] - R.cx) * 0.62, R.cy + (q[1] - R.cy) * 0.62, 4.5, 0, Math.PI * 2); c.fill();
  }
  c.fillStyle = '#b5700f'; c.beginPath(); c.arc(R.cx, R.cy, 9, 0, Math.PI * 2); c.fill();
  c.fillStyle = '#ffe9a0'; c.beginPath(); c.arc(R.cx - 2, R.cy - 2, 3.5, 0, Math.PI * 2); c.fill();
}

// Orbe de téléportation : une boule douce et translucide, comme une matière du décor (nacre, verre, résine…), jamais un « portail ».
// Chaque carte donne ses tons (m.orb) : hi reflet, mid matière, lo ombre, line contour, halo lueur ; deco : ce qui vit au cœur de la perle (propre à chaque carte).
const ORB = { hi: '#ffffff', mid: '#e4f7f1', lo: '#8fc3bd', line: 'rgba(24,66,68,.75)', halo: '225,255,248' };
function orbCore(c, o, x, y, R) {
  const h = a => `rgba(${o.halo},${a})`, a = T * .9; c.lineCap = 'round'; c.lineJoin = 'round';
  if (o.deco === 'flocon') { c.strokeStyle = 'rgba(178,255,226,.55)'; c.lineWidth = 5; c.beginPath(); for (let i = 0; i <= 10; i++) c.lineTo(x - R + i * R / 5, y + R * .35 + Math.sin(i * .8 + T * 1.6) * 4); c.stroke(); c.save(); c.translate(x, y); c.rotate(a * .5); c.strokeStyle = '#fff'; c.lineWidth = 1.7; c.beginPath(); for (let i = 0; i < 6; i++) { c.rotate(Math.PI / 3); c.moveTo(0, 0); c.lineTo(0, -R * .66); c.moveTo(-2.6, -R * .56); c.lineTo(0, -R * .36); c.lineTo(2.6, -R * .56); } c.stroke(); c.restore(); }
  else if (o.deco === 'bille') {   // trois rubans torsadés qui tournent dans le verre ; ceux de derrière d'abord, plus pâles
    const al = c.globalAlpha; c.save(); c.translate(x, y); c.rotate(.5);
    const N = 12, pt = (f, k) => [Math.sin(f + k / N * 2) * Math.sin(Math.PI * (.06 + .88 * k / N)) * R * .84, (k / N - .5) * R * 1.75];
    for (const dos of [true, false]) o.rubans.forEach((col, i) => {
      const f = a * .8 + i * Math.PI * 2 / 3; c.fillStyle = col; c.globalAlpha = al * (dos ? .3 : 1);
      for (let k = 0; k < N; k++) { if ((Math.cos(f + .45 + (k + .5) / N * 2) < 0) !== dos) continue; const p = [pt(f, k), pt(f + .9, k), pt(f + .9, k + 1.15), pt(f, k + 1.15)]; c.beginPath(); for (const q of p) c.lineTo(q[0], q[1]); c.fill(); }
    });
    c.restore();
  }
  else if (o.deco === 'ambre') { c.save(); c.translate(x + 1, y + 1); c.rotate(-.6 + Math.sin(T) * .12); c.fillStyle = 'rgba(112,46,8,.72)'; c.beginPath(); c.moveTo(0, -R * .62); c.quadraticCurveTo(R * .5, 0, 0, R * .62); c.quadraticCurveTo(-R * .5, 0, 0, -R * .62); c.fill(); c.strokeStyle = 'rgba(255,214,120,.8)'; c.lineWidth = 1; c.beginPath(); c.moveTo(0, -R * .5); c.lineTo(0, R * .8); c.stroke(); c.restore(); c.fillStyle = h(.9); for (const [q, w] of [[.5, 1.4], [2.6, 1], [4.4, 1.2]]) { c.beginPath(); c.arc(x + Math.cos(q + a * .3) * R * .68, y + Math.sin(q + a * .3) * R * .68, w, 0, 7); c.fill(); } }
  else if (o.deco === 'plasma') { c.strokeStyle = 'rgba(255,235,255,.95)'; c.lineWidth = 1.5; const s = Math.floor(T * 9); for (let i = 0; i < 4; i++) { const an = i * 1.57 + s * .7, z = k => Math.sin(s * 12.9 + i * 7 + k * 31) * 3.4; c.beginPath(); c.moveTo(x, y); for (let k = 1; k < 4; k++) c.lineTo(x + Math.cos(an) * R * k / 3 + z(k), y + Math.sin(an) * R * k / 3 + z(k + 5)); c.stroke(); } c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, 2.8, 0, 7); c.fill(); }
  else if (o.deco === 'nacre') { for (const [q, col] of [[0, 'rgba(255,170,190,.5)'], [2.1, 'rgba(150,240,225,.5)'], [4.2, 'rgba(255,255,235,.6)']]) { c.strokeStyle = col; c.lineWidth = 3.4; c.beginPath(); c.arc(x + Math.cos(a * .5 + q) * 4, y + Math.sin(a * .5 + q) * 4, R * .62, a * .5 + q, a * .5 + q + 1.5); c.stroke(); } }
  else { c.strokeStyle = h(.5); c.lineWidth = 2.4; for (let i = 0; i < 2; i++) { const b = a + i * Math.PI; c.beginPath(); c.moveTo(x + Math.cos(b) * R, y + Math.sin(b) * R); c.quadraticCurveTo(x + Math.cos(b + 1.3) * R * .7, y + Math.sin(b + 1.3) * R * .7, x + Math.cos(b + 2.2) * 2, y + Math.sin(b + 2.2) * 2); c.stroke(); } }
}
export function drawPearl(c, pt, k, style) {
  if (k <= 0) return;
  const o = (G && G.map && G.map.orb) || ORB, x = pt.x, y = orbY(pt) + Math.sin(T * 1.8 + pt.x) * 1.6, R = PORTAL_R, br = 1 + Math.sin(T * 2.4 + pt.x) * .06;
  c.save(); c.globalAlpha = k;
  const gl = c.createRadialGradient(x, y, R * .8, x, y, R * 2 * br); gl.addColorStop(0, `rgba(${o.halo},.5)`); gl.addColorStop(.5, `rgba(${o.halo},.18)`); gl.addColorStop(1, `rgba(${o.halo},0)`);
  c.fillStyle = gl; c.beginPath(); c.arc(x, y, R * 2 * br, 0, Math.PI * 2); c.fill();
  if (o.deco === 'soleil') { c.save(); c.translate(x, y); c.rotate(T * .5); c.fillStyle = o.mid; c.strokeStyle = o.line; c.lineWidth = 1.3; for (let i = 0; i < 8; i++) { c.rotate(Math.PI / 4); c.beginPath(); c.moveTo(-4, -R - 1); c.lineTo(0, -R - 8 - (i % 2) * 2); c.lineTo(4, -R - 1); c.closePath(); c.fill(); c.stroke(); } c.restore(); }
  const g = c.createRadialGradient(x - R * .35, y - R * .4, R * .1, x, y, R); g.addColorStop(0, o.hi); g.addColorStop(.42, o.mid); g.addColorStop(1, o.lo);
  c.fillStyle = g; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.fill();
  c.save(); c.beginPath(); c.arc(x, y, R - 1, 0, Math.PI * 2); c.clip(); orbCore(c, o, x, y, R);
  c.strokeStyle = `rgba(${o.halo},.65)`; c.lineWidth = 2; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, R - 3, .35, 1.7); c.stroke(); c.restore();
  c.strokeStyle = o.line; c.lineWidth = 1.8; c.beginPath(); c.arc(x, y, R, 0, Math.PI * 2); c.stroke();
  c.fillStyle = 'rgba(255,255,255,.95)'; c.beginPath(); c.ellipse(x - R * .38, y - R * .42, 3.8, 2.6, -.6, 0, Math.PI * 2); c.fill(); c.beginPath(); c.arc(x + R * .3, y - R * .5, 1.1, 0, Math.PI * 2); c.fill();
  c.restore();
}

export function travelPath(tr) {
  const a = { x: tr.from.x, y: orbY(tr.from) }, b = { x: tr.to.x, y: orbY(tr.to) };
  const d = Math.hypot(b.x - a.x, b.y - a.y);
  const cp = { x: (a.x + b.x) / 2, y: Math.min(a.y, b.y) - 90 - d * 0.18 };
  return u => ({ x: (1 - u) * (1 - u) * a.x + 2 * (1 - u) * u * cp.x + u * u * b.x, y: (1 - u) * (1 - u) * a.y + 2 * (1 - u) * u * cp.y + u * u * b.y });
}

export function drawTravel(c) {
  for (const p of G.players) {
    const tr = p.travel; if (!tr) continue;
    const r = tr.t / tr.dur, path = travelPath(tr), A = path(0), B = path(1);
    const absorb = 0.25, flow = 0.775;
    if (r < absorb) {
      const k = r / absorb;
      drawPlayerAt(c, p, lerp(tr.sx, A.x, k), lerp(tr.sy, A.y + 12, k), (1 - k) * SKIN_SCALE, k * 9);
      c.strokeStyle = p.color; c.lineWidth = 2; c.globalAlpha = 1 - k; c.beginPath(); c.arc(A.x, A.y, 14 + k * 10, k * 6, k * 6 + 4); c.stroke(); c.globalAlpha = 1;
    } else if (r < flow) {
      const u = (r - absorb) / (flow - absorb);
      c.strokeStyle = p.color; c.globalAlpha = 0.3; c.lineWidth = 2; c.setLineDash([3, 6]);
      c.beginPath(); for (let i = 0; i <= 24; i++) { const q = path(i / 24 * u); i ? c.lineTo(q.x, q.y) : c.moveTo(q.x, q.y); } c.stroke();
      c.setLineDash([]); c.globalAlpha = 1;
      for (let i = 0; i < 14; i++) {
        const uu = u - i * 0.035; if (uu < 0) break;
        const q = path(uu), rad = Math.max(1.2, 6 - i * 0.35);
        c.fillStyle = i === 0 ? '#fff' : 'rgba(255,255,255,.2)'; c.strokeStyle = p.color; c.lineWidth = 1.6;
        c.beginPath(); c.arc(q.x + Math.sin(T * 20 + i) * 2, q.y, rad, 0, Math.PI * 2); c.fill(); c.stroke();
      }
    } else {
      const k = (r - flow) / (1 - flow);
      drawPlayerAt(c, p, B.x, lerp(B.y, tr.to.y, k), Math.min(1, k * 1.15) * SKIN_SCALE, (1 - k) * -7);
      c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 2; c.globalAlpha = 1 - k; c.beginPath(); c.arc(B.x, B.y, 8 + k * 26, 0, Math.PI * 2); c.stroke(); c.globalAlpha = 1;
    }
  }
}

export function drawParts(c) {
  for (const q of G.parts) {
    const l = Math.min(1, q.life / q.max);   // jeu figé un instant : une bulle peut dépasser sa durée, le rayon ne doit pas devenir négatif
    if (q.kind === 'bub') { c.strokeStyle = `rgba(240,255,250,${0.85 * (1 - l)})`; c.lineWidth = 1.2; c.beginPath(); c.arc(q.x, q.y, q.r, 0, Math.PI * 2); c.stroke(); }
    else { c.globalAlpha = 1 - l; c.fillStyle = q.col; c.beginPath(); c.arc(q.x, q.y, q.r * (1 - l * 0.5), 0, Math.PI * 2); c.fill(); c.globalAlpha = 1; }
  }
}

export function drawModeWorld(c) {
  const m = G.map;
  if (G.zonePolys) {
    G.players.forEach(p => { const [r, g2, b] = hexRgb(p.color); c.fillStyle = `rgba(${r},${g2},${b},.17)`; poly(c, G.zonePolys[p.zone]); c.fill(); });
  }
  if (G.flag && !G.flag.carrier) {
    const f = G.flag; c.fillStyle = '#3a2e22'; c.fillRect(f.x - 1, f.y - 50, 3, 50);
    c.fillStyle = '#5a5246'; c.fillRect(f.x - 7, f.y - 4, 15, 4);
    c.beginPath(); c.moveTo(f.x + 2, f.y - 50);
    for (let i = 1; i <= 8; i++) { const t = i / 8; c.lineTo(f.x + 2 + t * 32, f.y - 50 + Math.sin(T * 5 - t * 4) * 3 * t); }
    for (let i = 8; i >= 0; i--) { const t = i / 8; c.lineTo(f.x + 2 + t * 32, f.y - 28 + Math.sin(T * 5 - t * 4) * 3 * t); }
    c.closePath(); c.fillStyle = '#f6f2e8'; c.fill(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.2; c.stroke();
  }
  if (m.lever) {
    const L = m.lever; c.fillStyle = '#5a5f66'; rr(c, L.x - 10, L.y - 6, 20, 6, 2); c.fill();
    c.save(); c.translate(L.x, L.y - 5); c.rotate(L.on ? 0.7 : -0.7);
    c.fillStyle = '#7a7f86'; c.fillRect(-2, -26, 4, 26); c.fillStyle = L.on ? '#4fbf6a' : '#e2574c'; c.beginPath(); c.arc(0, -27, 5, 0, Math.PI * 2); c.fill();
    c.restore();
    if (!L.on && G.mouse) { c.fillStyle = `rgba(255,255,255,${0.3 + 0.2 * Math.sin(T * 4)})`; c.beginPath(); c.arc(L.x, L.y - 18, 22, 0, Math.PI * 2); c.fill(); }
  }
  if (m.balls) for (const b of m.balls) {
    // pelotes de laine
    c.fillStyle = b.col; c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.fill();
    c.save(); c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.clip(); c.translate(b.x, b.y); c.rotate(b.x * 0.05);
    c.strokeStyle = 'rgba(255,255,255,.45)'; c.lineWidth = 1.5; for (let k = -2; k <= 2; k++) { c.beginPath(); c.ellipse(k * 5, 0, 4, b.r + 2, 0.5, 0, Math.PI * 2); c.stroke(); }
    c.restore(); c.strokeStyle = 'rgba(0,0,0,.4)'; c.lineWidth = 1.4; c.beginPath(); c.arc(b.x, b.y, b.r, 0, Math.PI * 2); c.stroke();
    c.strokeStyle = b.col; c.lineWidth = 2; c.beginPath(); c.moveTo(b.x + b.r * .7, b.y + b.r * .7); c.quadraticCurveTo(b.x + b.r * 1.6, b.y + b.r * 1.4, b.x + b.r * 1.3, b.y + b.r * 2); c.stroke();
  }
  if (m.goal && !G.goalTaken) drawPearl(c, m.goal, 1, 'full', '#fff6c8');
  if (G.ep) {   // le nid d'arrivée brille doucement ; départ et arrivée sont écrits sous les nids
    const L = m.L, right = G.ep.dir > 0, gx = right ? m.W : 0;
    const gl = c.createRadialGradient(gx, L(3.4), 10, gx, L(3.4), 1.7 * U), a = 0.42 + 0.2 * Math.sin(T * 4);
    gl.addColorStop(0, `rgba(255,236,150,${a})`); gl.addColorStop(1, 'rgba(255,236,150,0)'); c.fillStyle = gl; c.fillRect(right ? m.W - m.ep.out : 0, L(m.ep.tree ? 4 : 4.5), m.ep.out, (m.ep.tree ? 1 : 1.5) * U);
  }
}
// noms des nids et oiseaux à l'abri : par-dessus le décor
export function drawNests(c) {
  const m = G.map, right = G.ep.dir > 0, nx = side => side ? m.W - m.ep.tx : m.ep.tx;
  c.font = `900 16px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round'; c.lineWidth = 4; c.strokeStyle = 'rgba(40,22,30,.8)';
  for (const [txt, side, col] of [['ARRIVÉE', right, '#ffe9a0'], ['DÉPART', !right, '#f3e4dc']]) { c.strokeText(txt, nx(side), m.ep.ty); c.fillStyle = col; c.fillText(txt, nx(side), m.ep.ty); }
}

/* =========================================================
   RENDU
   ========================================================= */
export function drawZone(c) {
  const z = G.zone, m = G.map;
  if (G.hearts) for (const h of G.hearts) { const b = Math.sin(T * 4) * 2; c.fillStyle = '#ff4d6d'; c.strokeStyle = '#5a0f1e'; c.lineWidth = 2; c.beginPath(); c.moveTo(h.x, h.y + 9 + b); c.bezierCurveTo(h.x - 16, h.y - 2 + b, h.x - 8, h.y - 13 + b, h.x, h.y - 5 + b); c.bezierCurveTo(h.x + 8, h.y - 13 + b, h.x + 16, h.y - 2 + b, h.x, h.y + 9 + b); c.fill(); c.stroke(); }
  if (!z.on) {
    if (G.state === 'play' && z.appear - G.elapsed <= 5 && Math.floor(T * 4) % 2) drawCross(c, z.cx, z.cy);
    return;
  }
  c.save();
  c.beginPath(); c.rect(0, 0, m.W, m.H); if (z.r > 0) c.arc(z.cx, z.cy, z.r, 0, Math.PI * 2, true);
  c.fillStyle = 'rgba(255,120,60,.20)'; c.fill('evenodd'); c.clip('evenodd');
  c.strokeStyle = 'rgba(255,235,210,.16)'; c.lineWidth = 6; const off = (T * 30) % 40;
  const x0 = cam.x - VW / cam.z, x1 = cam.x + VW / cam.z, y0 = cam.y - VH / cam.z, y1 = cam.y + VH / cam.z;
  c.beginPath(); for (let x = Math.floor(x0 / 40) * 40 - (y1 - y0) + off; x < x1; x += 40) { c.moveTo(x, y1); c.lineTo(x + (y1 - y0), y0); } c.stroke();
  c.restore();
  if (z.r > 1) { c.strokeStyle = `rgba(255,90,40,${0.85 + 0.15 * Math.sin(T * 5)})`; c.lineWidth = 7; c.beginPath(); c.arc(z.cx, z.cy, z.r, 0, Math.PI * 2); c.stroke(); c.strokeStyle = 'rgba(255,240,200,.9)'; c.lineWidth = 2.5; c.stroke(); }
  drawCross(c, z.cx, z.cy);
}

export function drawRides(c) {
  const m = G.map;
  for (const k of m.cannons || []) {   // canon à vapeur : mortier au ras du sol, trajectoire en pointillés
    const cx = (k.x1 + k.x2) / 2, w = k.x2 - k.x1, a = k.anim || 0; k.anim = Math.max(0, a - 0.03);
    c.strokeStyle = 'rgba(255,240,200,.35)'; c.setLineDash([6, 8]); c.lineWidth = 2; c.beginPath();
    for (let i = 0; i <= 30; i++) { const t = i / 30, x = lerp(cx, k.tx, t), y = lerp(k.y, k.ty, t) - 4 * k.h * t * (1 - t); i ? c.lineTo(x, y) : c.moveTo(x, y); } c.stroke(); c.setLineDash([]);
    c.fillStyle = '#2b2228'; rr(c, k.x1 - 4, k.y - 12, w + 8, 12, 4); c.fill();
    c.fillStyle = `rgba(255,${150 + 60 * Math.sin(T * 6)},70,.95)`; rr(c, k.x1 + 4, k.y - 9, w - 8, 5, 2); c.fill();
    c.strokeStyle = '#140c12'; c.lineWidth = 1.6; rr(c, k.x1 - 4, k.y - 12, w + 8, 12, 4); c.stroke();
    c.fillStyle = '#fff'; c.beginPath(); c.moveTo(cx, k.y - 34 - Math.sin(T * 5) * 3); c.lineTo(cx - 8, k.y - 22); c.lineTo(cx + 8, k.y - 22); c.closePath(); c.fill();
    if (a > 0) { c.fillStyle = `rgba(255,245,235,${a})`; for (let i = 0; i < 6; i++) { c.beginPath(); c.arc(cx + (i - 2.5) * 6, k.y - 20 - (1 - a) * 50 - i * 3, 8 + (1 - a) * 10, 0, Math.PI * 2); c.fill(); } }
  }
  for (const z of m.zips || []) {   // tyrolienne : câble, poulies et flèches de sens
    c.strokeStyle = '#1a1216'; c.lineWidth = 4; c.beginPath(); c.moveTo(z.x1, z.y1); c.lineTo(z.x2, z.y2); c.stroke();
    c.strokeStyle = 'rgba(255,230,200,.7)'; c.lineWidth = 1.2; c.stroke();
    for (const [x, y] of [[z.x1, z.y1], [z.x2, z.y2]]) { c.fillStyle = '#3a3038'; c.beginPath(); c.arc(x, y, 7, 0, Math.PI * 2); c.fill(); c.fillStyle = '#e0b9a0'; c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
    const l = Math.hypot(z.x2 - z.x1, z.y2 - z.y1), ux = (z.x2 - z.x1) / l, uy = (z.y2 - z.y1) / l;
    c.fillStyle = 'rgba(255,220,150,.9)';   // double sens : des perles fixes le long du câble
    for (let d = 45; d < l - 30; d += 70) { const x = z.x1 + ux * d, y = z.y1 + uy * d; c.beginPath(); c.arc(x, y, 3, 0, Math.PI * 2); c.fill(); }
  }
  for (const p of G.players) if (p.zip && !p.out) { const x = p.x + PW / 2, y = p.y - 5; c.strokeStyle = '#2a2026'; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x - 7, y + 10); c.lineTo(x, y); c.lineTo(x + 7, y + 10); c.stroke(); c.fillStyle = '#ff8a3a'; c.beginPath(); c.arc(x, y, 4, 0, Math.PI * 2); c.fill(); }
}

export function drawCoral(c, x, y, w, h) {   // barre de corail : pointes dessus et dessous
  c.fillStyle = '#ff6f7d'; rr(c, x, y, w, h, h / 2); c.fill();
  c.fillStyle = '#ffb3a7'; c.fillRect(x + 6, y + 3, w - 12, 3);
  c.fillStyle = '#e04460';
  for (let xx = x + 8; xx < x + w - 6; xx += 16) { c.beginPath(); c.moveTo(xx - 5, y + 1); c.lineTo(xx, y - 9); c.lineTo(xx + 5, y + 1); c.fill(); c.beginPath(); c.moveTo(xx + 3, y + h - 1); c.lineTo(xx + 8, y + h + 9); c.lineTo(xx + 13, y + h - 1); c.fill(); }
  c.strokeStyle = '#6a1424'; c.lineWidth = 2; rr(c, x + 1, y + 1, w - 2, h - 2, h / 2); c.stroke();
}

export function drawEel(c, x, y, w, h, dir) {   // murène qui glisse
  const cy = y + h / 2;
  c.fillStyle = '#7fae3c'; c.beginPath(); c.moveTo(x, cy);
  for (let i = 0; i <= 10; i++) { const xx = x + w * i / 10; c.lineTo(xx, cy - h * 0.6 + Math.sin(T * 8 + i) * 2); }
  for (let i = 10; i >= 0; i--) { const xx = x + w * i / 10; c.lineTo(xx, cy + h * 0.6 + Math.sin(T * 8 + i) * 2); }
  c.closePath(); c.fill(); c.strokeStyle = '#2f4a12'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#c8e070'; for (let i = 1; i < 9; i += 2) { c.beginPath(); c.arc(x + w * i / 10, cy, 3, 0, Math.PI * 2); c.fill(); }
  const hx = dir > 0 ? x + w - 10 : x + 10; c.fillStyle = '#fff'; c.beginPath(); c.arc(hx, cy - 4, 4, 0, Math.PI * 2); c.fill(); c.fillStyle = '#111'; c.beginPath(); c.arc(hx + dir, cy - 4, 2, 0, Math.PI * 2); c.fill();
  c.strokeStyle = '#2f4a12'; c.beginPath(); c.moveTo(hx + dir * 4, cy + 3); c.lineTo(hx + dir * 10, cy + 2); c.stroke();
}

export function drawJelly(c, x, y, r) {   // méduse
  const p = 1 + 0.08 * Math.sin(T * 5 + x);
  const gl = c.createRadialGradient(x, y, 2, x, y, r * 2.2); gl.addColorStop(0, 'rgba(255,170,240,.45)'); gl.addColorStop(1, 'rgba(255,170,240,0)'); c.fillStyle = gl; c.beginPath(); c.arc(x, y, r * 2.2, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(230,120,220,.85)'; c.lineWidth = 2;
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * r * 0.35, y + r * 0.3); c.quadraticCurveTo(x + i * r * 0.4 + Math.sin(T * 4 + i) * 6, y + r * 1.1, x + i * r * 0.3, y + r * 1.6); c.stroke(); }
  c.fillStyle = '#f59ae6'; c.beginPath(); c.ellipse(x, y, r * p, r * 0.8 / p, 0, Math.PI, 0); c.lineTo(x + r * p, y + r * 0.3); c.lineTo(x - r * p, y + r * 0.3); c.closePath(); c.fill();
  c.strokeStyle = '#8a2a7e'; c.lineWidth = 2; c.stroke();
  c.fillStyle = 'rgba(255,255,255,.6)'; c.beginPath(); c.ellipse(x - r * 0.35, y - r * 0.35, r * 0.25, r * 0.15, -0.5, 0, Math.PI * 2); c.fill();
}

export function drawAnchor(c, sh) {   // ancre qui tourne : deux bras hérissés autour d'un moyeu
  c.save(); c.translate(sh.x, sh.y); c.rotate(Math.atan2(sh.dy, sh.dx));
  const L = Math.hypot(sh.dx, sh.dy), t = sh.th;
  c.fillStyle = '#5b6a78'; rr(c, -L, -t / 2, 2 * L, t, t / 2); c.fill(); c.strokeStyle = '#1e2a33'; c.lineWidth = 2; c.stroke();
  c.fillStyle = '#ff7a59'; for (const s of [-1, 1]) { c.beginPath(); c.moveTo(s * L, -t); c.lineTo(s * (L + 12), 0); c.lineTo(s * L, t); c.closePath(); c.fill(); c.stroke(); }
  c.fillStyle = '#8fa1b0'; for (let xx = -L + 14; xx < L - 10; xx += 22) c.fillRect(xx, -t / 2 + 3, 10, 3);
  c.fillStyle = '#d9c06a'; c.beginPath(); c.arc(0, 0, t * 0.9, 0, Math.PI * 2); c.fill(); c.stroke();
  c.restore();
}

export function drawCross(c, x, y) {   // le point final : grande croix avec halo
  const k = 1 + 0.12 * Math.sin(T * 6), a = 22 * k;
  c.save();
  c.fillStyle = 'rgba(255,240,200,.25)'; c.beginPath(); c.arc(x, y, 34 * k, 0, Math.PI * 2); c.fill();
  c.strokeStyle = 'rgba(255,255,255,.9)'; c.lineWidth = 3; c.beginPath(); c.arc(x, y, 34 * k, 0, Math.PI * 2); c.stroke();
  c.lineCap = 'round'; c.strokeStyle = '#2a0a0a'; c.lineWidth = 13; c.beginPath(); c.moveTo(x - a, y - a); c.lineTo(x + a, y + a); c.moveTo(x + a, y - a); c.lineTo(x - a, y + a); c.stroke();
  c.strokeStyle = '#ff4a2a'; c.lineWidth = 8; c.stroke();
  c.restore();
}
