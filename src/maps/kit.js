import { G } from '../core/state.js';
import { T } from '../game/loop.js';
import { TH, U, WT } from '../core/config.js';
import { hexRgb, lerp, mulberry32, rr } from '../core/util.js';
import { poly, slopeY } from '../engine/geometry.js';
import { texBlock, texClean, texDeck, texRockLedge, texSpar, texWoodSlope } from '../render/textures.js';
              // épaisseur d'un mur (trait vertical)
export function newMap(o) {
  const m = Object.assign({ solids: [], slopes: [], polys: [], movers: [], hazards: [], hide: [], orbPairs: [], spawns: [], bubbles: false, sky: 0 }, o);
  m.L = k => m.FLOOR - k * U;
  m.X = u => u * U;
  return m;
}

// plateforme de x1 à x2 (en unités) à l'étage k
export function P(m, x1, x2, k, mat, ex = {}) { const s = Object.assign({ x: x1 * U, y: m.L(k), w: (x2 - x1) * U, h: TH, kind: 'plat', mat }, ex); m.solids.push(s); return s; }

// mur vertical : bord gauche (side 'L') ou droit ('R') posé sur x, de l'étage k1 à k2
export function Wv(m, x, k1, k2, mat, side = 'L', ex = {}) { const xx = side === 'L' ? x * U : x * U - WT; const s = Object.assign({ x: xx, y: m.L(Math.max(k1, k2)), w: WT, h: Math.abs(k2 - k1) * U, kind: 'wall', mat }, ex); m.solids.push(s); return s; }

// pente entre (x1,k1) et (x2,k2)
export function S(m, x1, k1, x2, k2, mat, t = TH) { if (x2 < x1) [x1, k1, x2, k2] = [x2, k2, x1, k1]; const sl = { x1: x1 * U, y1: m.L(k1), x2: x2 * U, y2: m.L(k2), mat, t }; m.slopes.push(sl); return sl; }

// mur oblique (non praticable) entre deux points, épaisseur e
export function Wo(m, x1, k1, x2, k2, mat, e = 16) {
  const ax = x1 * U, ay = m.L(k1), bx = x2 * U, by = m.L(k2), l = Math.hypot(bx - ax, by - ay), nx = -(by - ay) / l * e, ny = (bx - ax) / l * e;
  const w = { verts: [[ax, ay], [bx, by], [bx + nx, by + ny], [ax + nx, ay + ny]], mat }; m.polys.push(w); return w;
}

export const addS = (m, o) => { m.solids.push(o); if (o.update) m.movers.push(o); return o; };

/* ---------- palettes ---------- */
export const PAL = {
  stone: { top: '#f6efe2', base: '#d8cab3', dark: '#a8957a', hi: 'rgba(255,255,255,.85)', line: '#2c2230', joint: 'rgba(60,45,55,.25)', jw: 50, r: 4 },
  coral: { top: '#ff9a8a', base: '#e2604f', dark: '#9c3328', hi: 'rgba(255,230,220,.8)', line: '#4a1510', joint: null, r: 8 },
  block: { top: '#8c7f8f', base: '#6f6374', dark: '#4a4150', hi: 'rgba(255,255,255,.15)', line: '#231c27', joint: null, r: 2 },
  steel: { top: '#d3d9df', base: '#8d97a2', dark: '#59636f', hi: 'rgba(255,255,255,.75)', line: '#1f252c', joint: 'rgba(20,25,30,.45)', jw: 46, r: 1 },
  steelwall: { top: '#9aa3ad', base: '#7a838e', dark: '#4f5862', hi: 'rgba(255,255,255,.3)', line: '#1f252c', joint: null, r: 1 },
  castle: { top: '#ece5d5', base: '#cfc4ae', dark: '#a0937b', hi: 'rgba(255,255,255,.7)', line: '#4a4236', joint: 'rgba(70,60,45,.28)', jw: 50, r: 3 },
  castlewall: { top: '#cfc4ae', base: '#b9ad95', dark: '#8f836c', hi: 'rgba(255,255,255,.3)', line: '#4a4236', joint: null, r: 2 },
  wood: { top: '#d79a5c', base: '#b0743f', dark: '#7d4c25', hi: 'rgba(255,235,200,.6)', line: '#3f2410', joint: 'rgba(60,30,10,.22)', jw: 60, r: 3 },
  shelf: { top: '#f0c38a', base: '#c8894c', dark: '#82501f', hi: 'rgba(255,245,220,.8)', line: '#2e1808', joint: 'rgba(60,30,10,.18)', jw: 80, r: 3 },
  wallwood: { top: '#9a6438', base: '#80512b', dark: '#5c3818', hi: 'rgba(255,220,180,.25)', line: '#2f1a08', joint: null, r: 2 },
  floorwood: { top: '#c58b55', base: '#a26c3d', dark: '#6f4521', hi: 'rgba(255,235,200,.5)', line: '#3d220e', joint: 'rgba(50,25,8,.3)', jw: 70, r: 0 },
  slab: { top: '#e2ddd4', base: '#a39c90', dark: '#6c665d', hi: 'rgba(255,255,255,.85)', line: '#26201b', joint: 'rgba(30,25,20,.35)', jw: 90, r: 1 },
  tuff: { top: '#ffe2b0', base: '#d39a5e', dark: '#8f5c30', hi: 'rgba(255,248,225,.95)', line: '#2a160a', joint: 'rgba(90,45,15,.3)', jw: 34, r: 4 },
  reef: { top: '#6fc7c0', base: '#2f7f88', dark: '#1d5560', hi: 'rgba(220,255,250,.6)', line: '#0c2a30', joint: 'rgba(10,40,45,.3)', jw: 40, r: 6 },
  basalt: { top: '#e0b9a0', base: '#5a4c58', dark: '#3a3038', hi: 'rgba(255,222,190,.9)', line: '#140c12', joint: 'rgba(255,150,90,.35)', jw: 48, r: 3 },
  slabwall: { top: '#b5aea2', base: '#8f887d', dark: '#6c665d', hi: 'rgba(255,255,255,.35)', line: '#26201b', joint: null, r: 1 },
};

export function slopeQuad(g, sl) { g.beginPath(); g.moveTo(sl.x1, sl.y1); g.lineTo(sl.x2, sl.y2); g.lineTo(sl.x2, sl.y2 + sl.t); g.lineTo(sl.x1, sl.y1 + sl.t); g.closePath(); }

export function texPalSlope(g, sl, pal) {
  slopeQuad(g, sl); const gr = g.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, Math.max(sl.y1, sl.y2) + sl.t);
  gr.addColorStop(0, pal.top); gr.addColorStop(1, pal.dark); g.fillStyle = pal.base; g.fill();
  g.strokeStyle = pal.hi; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(sl.x1 + 2, sl.y1 + 2); g.lineTo(sl.x2 - 2, sl.y2 + 2); g.stroke();
  g.strokeStyle = pal.line; g.lineWidth = 1.6; slopeQuad(g, sl); g.stroke();
}

export function texPoly(g, w, pal) { poly(g, w.verts); g.fillStyle = pal.base; g.fill(); g.strokeStyle = pal.line; g.lineWidth = 1.6; g.stroke(); }

/* ---------- peinture générique des éléments solides fixes ---------- */
export function paintSolids(g, m, rnd) {
  for (const w of m.polys) texPoly(g, w, PAL[w.mat] || PAL.stone);
  for (const sl of m.slopes) {
    if (sl.mat === 'mast' || sl.mat === 'stairs' || sl.mat === 'deck') texWoodSlope(g, sl, rnd, sl.mat);
    else if (sl.mat === 'roof') paintRoof(g, sl);
    else if (sl.mat === 'wire') { g.strokeStyle = '#120f0d'; g.lineWidth = 5; g.lineCap = 'round'; g.beginPath(); g.moveTo(sl.x1, sl.y1 + 2.5); g.lineTo(sl.x2, sl.y2 + 2.5); g.stroke(); g.strokeStyle = 'rgba(255,255,255,.35)'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(sl.x1, sl.y1 + 1.2); g.lineTo(sl.x2, sl.y2 + 1.2); g.stroke(); }
    else texPalSlope(g, sl, PAL[sl.mat] || PAL.stone);
  }
  for (const s of m.solids) if (!s.dyn && !s.noPaint && s.kind === 'plat' && s.h <= 30) { g.fillStyle = 'rgba(0,0,0,.28)'; g.fillRect(s.x + 3, s.y + s.h, s.w - 3, 6); }
  for (const s of m.solids) {
    if (s.dyn || s.noPaint) continue;
    switch (s.mat) {
      case 'deck': texDeck(g, s, rnd); break;
      case 'top': texDeck(g, s, rnd, { base: '#6e4c32' }); break;
      case 'rock': texRockLedge(g, s, rnd); break;
      case 'spar': texSpar(g, s.x, s.y, s.w, s.h); break;
      case 'block': texBlock(g, s, rnd); break;
      case 'steel': texClean(g, s, PAL.steel); g.fillStyle = '#3a424b'; for (let x = s.x + 10; x < s.x + s.w - 6; x += 24) { g.beginPath(); g.arc(x, s.y + s.h / 2, 2, 0, Math.PI * 2); g.fill(); } break;
      case 'steelwall': texClean(g, s, PAL.steelwall); g.fillStyle = '#2d343b'; for (let y = s.y + 10; y < s.y + s.h - 6; y += 22) { g.beginPath(); g.arc(s.x + s.w / 2, y, 2, 0, Math.PI * 2); g.fill(); } break;
      case 'shelf': texClean(g, s, PAL.shelf); if (s.h <= 30 && s.w < 9 * U) { g.fillStyle = '#6b6f75'; for (const fx of [0.18, 0.82]) { const bx = s.x + s.w * fx; g.beginPath(); g.moveTo(bx - 2, s.y + s.h); g.lineTo(bx + 2, s.y + s.h); g.lineTo(bx + 2, s.y + s.h + 14); g.lineTo(bx - 12, s.y + s.h); g.closePath(); g.fill(); } } break;
      default:
        if (s.mat === 'slab') { g.fillStyle = 'rgba(40,25,15,.35)'; g.fillRect(s.x + 4, s.y + s.h, s.w - 4, 7); }
        texClean(g, s, PAL[s.mat] || PAL.stone);
    }
  }
}

export function paintRoof(g, sl) {
  g.save();
  slopeQuad(g, sl);
  const gr = g.createLinearGradient(0, Math.min(sl.y1, sl.y2), 0, Math.max(sl.y1, sl.y2) + sl.t); gr.addColorStop(0, '#ec7048'); gr.addColorStop(1, '#a8391f');
  g.fillStyle = gr; g.fill(); g.clip();
  g.strokeStyle = 'rgba(60,30,15,.45)'; g.lineWidth = 1.4;
  for (let x = sl.x1 + 10; x < sl.x2; x += 13) { const y = slopeY(sl, x); g.beginPath(); g.arc(x, y + 2, 6.5, 0, Math.PI); g.stroke(); }
  g.restore();
  g.strokeStyle = '#2a1209'; g.lineWidth = 2.6; slopeQuad(g, sl); g.stroke();
  g.strokeStyle = 'rgba(255,236,210,.85)'; g.lineWidth = 2.4; g.beginPath(); g.moveTo(sl.x1, sl.y1 + 1); g.lineTo(sl.x2, sl.y2 + 1); g.stroke();
}

export function fogOver(g, col, m) { g.save(); g.globalCompositeOperation = 'source-atop'; g.fillStyle = col; g.fillRect(0, 0, m.W, m.H); g.restore(); }

/* ---------- plantes et cachettes (dessinées devant les joueurs) ---------- */
export function prepHide(m) {
  const r = mulberry32(99);
  for (const z of m.hide) {
    z.rustle = 0; z.blades = [];
    const n = Math.max(6, Math.round((z.x2 - z.x1) / 8));
    for (let i = 0; i < n; i++) z.blades.push({ x: z.x1 + (i + .5) * (z.x2 - z.x1) / n + (r() - .5) * 4, h: 48 + r() * 20, w: 7 + r() * 5, ph: r() * 6, k: r() });
  }
}

export function drawHide(c, m) {
  for (const z of m.hide) {
    z.rustle = Math.max(0, (z.rustle || 0) - 0.04);
    const cx = (z.x1 + z.x2) / 2, w = z.x2 - z.x1;
    if (z.type === 'weed') {
      for (const b of z.blades) {
        const sway = Math.sin(T * 1.4 + b.ph) * 6 + Math.sin(T * 9 + b.ph) * z.rustle * 5;
        c.fillStyle = ['#1f5a40', '#2a6a4c', '#173f30', '#2f7656'][Math.floor(b.k * 4)];
        c.beginPath(); c.moveTo(b.x - b.w / 2, z.y + 1); c.quadraticCurveTo(b.x - b.w / 2 + sway * .4, z.y - b.h * .55, b.x + sway, z.y - b.h); c.quadraticCurveTo(b.x + b.w / 2 + sway * .4, z.y - b.h * .55, b.x + b.w / 2, z.y + 1); c.closePath(); c.fill();
      }
    } else if (z.type === 'cactus') {
      const y = z.y, s = z.rustle * Math.sin(T * 20) * 1.5, k = w / 110;
      c.fillStyle = '#9c7650'; c.beginPath(); c.ellipse(cx, y + 1, w * 0.32, 7, 0, Math.PI, 0); c.fill();
      c.save(); c.translate(cx + s, y); c.scale(k, 1);
      c.fillStyle = '#3f8f4f'; c.strokeStyle = '#1f4f2a'; c.lineWidth = 2;
      rr(c, -16, -104, 32, 104, 15); c.fill(); c.stroke();
      rr(c, -56, -76, 20, 46, 10); c.fill(); c.stroke(); rr(c, -56, -40, 46, 16, 8); c.fill(); c.stroke();
      rr(c, 34, -90, 20, 52, 10); c.fill(); c.stroke(); rr(c, 10, -52, 44, 16, 8); c.fill(); c.stroke();
      c.fillStyle = 'rgba(255,255,255,.22)'; c.fillRect(-7, -98, 3, 92);
      c.strokeStyle = 'rgba(245,240,205,.75)'; c.lineWidth = 1; for (let i = 0; i < 16; i++) { const yy = -96 + i * 6; c.beginPath(); c.moveTo(15, yy); c.lineTo(19, yy - 2); c.moveTo(-15, yy + 3); c.lineTo(-19, yy + 1); c.stroke(); }
      c.fillStyle = '#e8708a'; c.beginPath(); c.arc(0, -106, 5, 0, Math.PI * 2); c.fill();
      c.restore();
    } else if (z.type === 'laundry') {
      c.strokeStyle = '#3a2e26'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(z.x1, z.y - 60); c.quadraticCurveTo(cx, z.y - 52, z.x2, z.y - 60); c.stroke();
      const cols = ['#e85d5d', '#f2d14b', '#5aa0e0', '#f4f4f4', '#7ac36a', '#f09a3e'];
      const n = Math.max(3, Math.round(w / 22)), ww = w / n;
      for (let i = 0; i < n; i++) { const x = z.x1 + i * ww + 2, sw = Math.sin(T * 2 + i) * 2 + z.rustle * Math.sin(T * 18 + i) * 3; c.fillStyle = cols[i % 6]; c.beginPath(); c.moveTo(x, z.y - 57); c.lineTo(x + ww - 4, z.y - 57); c.lineTo(x + ww - 4 + sw, z.y - 12); c.lineTo(x + sw, z.y - 14); c.closePath(); c.fill(); c.strokeStyle = 'rgba(0,0,0,.25)'; c.lineWidth = 1; c.stroke(); c.fillStyle = '#8a7a6a'; c.fillRect(x + 3, z.y - 60, 3, 6); }
    } else if (z.type === 'xmas') {   // buisson de Noël enneigé, avec sa guirlande (carte Neige)
      const s = z.rustle * Math.sin(T * 20) * 2, y = z.y;
      for (const b of z.blades) {
        const sway = Math.sin(T * 1.3 + b.ph) * 1.5 + s;
        c.fillStyle = ['#1f6b45', '#258050', '#1a5a3b', '#2c9058'][Math.floor(b.k * 4)];
        c.beginPath(); c.ellipse(b.x + sway, y - b.h * .42, 12, b.h * .44, (b.x - cx) / w * 0.7, 0, Math.PI * 2); c.fill();
      }
      c.fillStyle = '#fbfdff';
      for (const b of z.blades) if (b.k > .35) { c.beginPath(); c.ellipse(b.x + s, y - b.h * .8, 8, 3.5, 0, 0, Math.PI * 2); c.fill(); }
      c.strokeStyle = '#7a1f2a'; c.lineWidth = 1.2; c.beginPath(); c.moveTo(z.x1 + 4, y - 30); c.quadraticCurveTo(cx, y - 14, z.x2 - 4, y - 34); c.stroke();
      const cols = ['#ff5252', '#ffd34a', '#6ec8ff', '#ff8ad8'];
      for (let i = 0; i < 7; i++) { const t = (i + .5) / 7, xx = lerp(z.x1 + 4, z.x2 - 4, t), yy = lerp(y - 30, y - 34, t) + Math.sin(Math.PI * t) * 8 + 2; c.globalAlpha = (Math.floor(T * 2.5) + i) % 2 ? 1 : .45; c.fillStyle = cols[i % 4]; c.beginPath(); c.arc(xx + s, yy, 3, 0, Math.PI * 2); c.fill(); }
      c.globalAlpha = 1;
    } else if (z.type === 'plant' || z.type === 'pot' || z.type === 'bush') {
      if (z.type !== 'bush') { c.fillStyle = '#b5552f'; c.beginPath(); c.moveTo(cx - w * .3, z.y - 20); c.lineTo(cx + w * .3, z.y - 20); c.lineTo(cx + w * .22, z.y); c.lineTo(cx - w * .22, z.y); c.closePath(); c.fill(); c.strokeStyle = '#6b2e14'; c.lineWidth = 1.5; c.stroke(); c.fillStyle = '#9c4524'; c.fillRect(cx - w * .32, z.y - 22, w * .64, 5); }
      const base = z.type === 'bush' ? z.y + 2 : z.y - 18;
      for (const b of z.blades) {
        const sway = Math.sin(T * 1.6 + b.ph) * 3 + z.rustle * Math.sin(T * 18 + b.ph) * 3;
        c.fillStyle = ['#2f7a3b', '#3e9a4a', '#25602f', '#4caf5a'][Math.floor(b.k * 4)];
        c.beginPath(); c.ellipse(b.x + sway, base - b.h * .5, 10, b.h * .48, (b.x - cx) / w * 0.9, 0, Math.PI * 2); c.fill();
      }
    }
  }
}

export function drawSpikes(g, h) {
  const n = Math.max(1, Math.round(h.w / 14));
  for (let i = 0; i < n; i++) { const x = h.x + i * h.w / n, ww = h.w / n; g.fillStyle = '#cfd6dc'; g.beginPath(); g.moveTo(x, h.y + h.h); g.lineTo(x + ww / 2, h.y); g.lineTo(x + ww, h.y + h.h); g.closePath(); g.fill(); g.strokeStyle = '#59626b'; g.lineWidth = 1.2; g.stroke(); g.fillStyle = 'rgba(255,255,255,.6)'; g.fillRect(x + ww / 2 - 1, h.y + 3, 1.5, h.h - 5); }
}

export function mkSchool(x, y, v, n) { return { x, y, v, fish: Array.from({ length: n }, (_, i) => ({ dx: (i % 4) * 16 + Math.random() * 8 + Math.floor(i / 4) * 9, dy: Math.floor(i / 4) * 11 + Math.random() * 6, ph: Math.random() * 6 })) }; }

export function drawSchools(c, m) {
  const dt = 1 / 60;
  for (const s of m.schools) {
    s.x += s.v * dt;
    if (s.v > 0 && s.x > m.W + 160) { s.x = -160; s.y = 1.2 * U + Math.random() * 3 * U; }
    if (s.v < 0 && s.x < -160) { s.x = m.W + 160; s.y = 2.5 * U + Math.random() * 3.5 * U; }
    c.fillStyle = 'rgba(18,72,80,.5)';
    const d = Math.sign(s.v);
    for (const f of s.fish) {
      const x = s.x + f.dx * d, y = s.y + f.dy + Math.sin(T * 2 + f.ph) * 2;
      c.beginPath(); c.ellipse(x, y, 7, 2.6, 0, 0, Math.PI * 2); c.fill();
      c.beginPath(); c.moveTo(x - 6 * d, y); c.lineTo(x - 12 * d, y - 3.5); c.lineTo(x - 12 * d, y + 3.5); c.closePath(); c.fill();
    }
  }
}

export let flagRGB = [235, 230, 215];
export function setFlagRGB(v) { flagRGB = v; }

export function drawFlagCloth(c, x, y, w = 62, h = 40, net = false) {
  const target = G && G.wolfColor ? hexRgb(G.wolfColor) : [235, 230, 215];
  for (let i = 0; i < 3; i++) flagRGB[i] += (target[i] - flagRGB[i]) * 0.08;
  const col = `rgb(${flagRGB.map(Math.round).join(',')})`;
  c.beginPath(); c.moveTo(x, y);
  for (let i = 1; i <= 10; i++) { const t = i / 10; c.lineTo(x + t * w, y + t * 3 + Math.sin(T * 4 - t * 5) * 5 * t); }
  for (let i = 10; i >= 0; i--) { const t = i / 10; c.lineTo(x + t * w - (i % 3 === 0 && i > 3 ? 6 : 0), y + h - t * 2 + Math.sin(T * 4 - t * 5) * 5 * t); }
  c.closePath(); if (net) { c.lineJoin = 'round'; c.strokeStyle = 'rgba(8,34,42,.85)'; c.lineWidth = 6; c.stroke(); }   // contour sombre : il se détache de l'eau, quelle que soit sa couleur
  c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(0,0,0,.35)'; c.lineWidth = 1.2; c.stroke();
}
