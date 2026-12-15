import { mulberry32, rr } from '../core/util.js';
import { poly } from '../engine/geometry.js';
/* =========================================================
   TEXTURES (dessin statique, pré-rendu une seule fois)
   ========================================================= */
export const WOOD = { base: '#b07c4a', light: '#d6a676', dark: '#6e4a2a', line: '#24140a' };

export const ROCK = { base: '#6c7c82', light: '#9aa9ad', dark: '#48555c', line: '#2b353a' };

export function woodFill(g, x, y, w, h, rnd, o = {}) {
  const ph = o.ph || 10;
  g.fillStyle = o.base || WOOD.base; g.fillRect(x, y, w, h);
  for (let yy = y; yy < y + h; yy += ph) {
    const v = (rnd() - .5) * 0.22;
    g.fillStyle = v > 0 ? `rgba(255,225,180,${v})` : `rgba(15,8,0,${-v})`; g.fillRect(x, yy, w, ph);
    g.strokeStyle = 'rgba(35,20,8,.25)'; g.lineWidth = 0.7;
    const gy = yy + 2 + rnd() * (ph - 4), p = rnd() * 6;
    g.beginPath(); g.moveTo(x, gy);
    for (let xx = x; xx <= x + w; xx += 18) g.lineTo(xx, gy + Math.sin(xx * 0.07 + p) * 0.7);
    g.stroke();
    g.fillStyle = 'rgba(20,10,4,.55)'; g.fillRect(x, yy + ph - 1, w, 1);
    let xx = x + rnd() * 70;
    while (xx < x + w) { g.fillStyle = 'rgba(20,10,4,.5)'; g.fillRect(xx, yy, 1, ph); g.fillStyle = 'rgba(25,30,30,.6)'; g.fillRect(xx + 3, yy + 2, 1.5, 1.5); xx += 60 + rnd() * 80; }
  }
  if (o.algae !== false) {
    const n = Math.ceil(w * h / 1800);
    for (let i = 0; i < n; i++) { g.fillStyle = `rgba(70,120,80,${0.08 + rnd() * 0.16})`; g.beginPath(); g.ellipse(x + rnd() * w, y + rnd() * h, 3 + rnd() * 10, 2 + rnd() * 4, rnd() * 3, 0, Math.PI * 2); g.fill(); }
  }
}

export function texDeck(g, s, rnd, o = {}) {
  const { x, y, w, h } = s;
  g.save(); g.beginPath(); g.rect(x, y, w, h); g.clip();
  woodFill(g, x, y, w, h, rnd, { ph: 6, base: o.base, algae: o.algae });
  g.fillStyle = 'rgba(255,225,180,.38)'; g.fillRect(x, y, w, 2.5);
  g.fillStyle = 'rgba(15,8,0,.45)'; g.fillRect(x, y + h - 3, w, 3);
  g.fillStyle = 'rgba(15,8,0,.35)'; for (let xx = x + 18; xx < x + w - 4; xx += 36) g.fillRect(xx, y + 4, 7, h - 7);
  g.restore();
  g.strokeStyle = WOOD.line; g.lineWidth = 1.4; g.strokeRect(x + .7, y + .7, w - 1.4, h - 1.4);
}

export function texSpar(g, x, y, w, h) {
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, '#dcb07c'); gr.addColorStop(.45, '#a7764a'); gr.addColorStop(1, '#5c3d22');
  g.fillStyle = gr; rr(g, x, y, w, h, h / 2); g.fill();
  g.strokeStyle = WOOD.line; g.lineWidth = 1.2; g.stroke();
  g.strokeStyle = '#c9b48a'; g.lineWidth = 1.3;
  for (const cx of [x + 8, x + w - 14]) for (let k = 0; k < 3; k++) { g.beginPath(); g.moveTo(cx + k * 2.2, y); g.lineTo(cx + k * 2.2 + 1.5, y + h); g.stroke(); }
}

export function roughV(pts, x, y1, y2, inward, rnd, amp = 5) {
  const n = Math.max(2, Math.round(Math.abs(y2 - y1) / 10));
  const p1 = rnd() * 6;
  for (let i = 1; i < n; i++) { const yy = y1 + (y2 - y1) * i / n; pts.push([x + inward * ((0.5 + 0.5 * Math.sin(yy * 0.06 + p1)) * amp + rnd() * 1.2), yy]); }
  pts.push([x, y2]);
}

export function rockShape(g, pts, rnd, tops, pal = ROCK) {
  g.save(); poly(g, pts);
  const xs = pts.map(p => p[0]), ys = pts.map(p => p[1]);
  const x0 = Math.min(...xs), x1 = Math.max(...xs), y0 = Math.min(...ys), y1 = Math.max(...ys);
  const gr = g.createLinearGradient(x0, y0, x0 + (x1 - x0) * 0.3, y1);
  gr.addColorStop(0, pal.light); gr.addColorStop(.35, pal.base); gr.addColorStop(1, pal.dark);
  g.fillStyle = gr; g.fill(); g.clip();
  const area = (x1 - x0) * (y1 - y0);
  for (let i = 0; i < area / 1400; i++) {
    const cx = x0 + rnd() * (x1 - x0), cy = y0 + rnd() * (y1 - y0), r = 6 + rnd() * 20;
    g.fillStyle = rnd() < .5 ? `rgba(255,255,255,${0.04 + rnd() * 0.06})` : `rgba(10,20,25,${0.06 + rnd() * 0.1})`;
    g.beginPath(); const k = 5 + Math.floor(rnd() * 3);
    for (let j = 0; j < k; j++) { const a = j / k * Math.PI * 2 + rnd() * .5, r2 = r * (.6 + rnd() * .5); g.lineTo(cx + Math.cos(a) * r2, cy + Math.sin(a) * r2 * .7); }
    g.closePath(); g.fill();
  }
  g.strokeStyle = 'rgba(20,28,32,.4)'; g.lineWidth = 1;
  for (let i = 0; i < area / 5000; i++) { let cx = x0 + rnd() * (x1 - x0), cy = y0 + rnd() * (y1 - y0); g.beginPath(); g.moveTo(cx, cy); for (let j = 0; j < 3; j++) { cx += (rnd() - .5) * 16; cy += 4 + rnd() * 8; g.lineTo(cx, cy); } g.stroke(); }
  for (let i = 0; i < area / 1500; i++) { g.fillStyle = 'rgba(220,215,195,.6)'; g.beginPath(); g.arc(x0 + rnd() * (x1 - x0), y0 + rnd() * (y1 - y0), 0.8 + rnd() * 1.3, 0, Math.PI * 2); g.fill(); }
  g.restore();
  g.strokeStyle = pal.line; g.lineWidth = 1.6; g.lineJoin = 'round'; poly(g, pts); g.stroke();
  for (const [ax, bx, ty] of tops) {
    g.strokeStyle = 'rgba(215,230,225,.65)'; g.lineWidth = 2; g.beginPath(); g.moveTo(ax + 3, ty + 1.5); g.lineTo(bx - 3, ty + 1.5); g.stroke();
    for (let x = ax + 4; x < bx - 4; x += 3 + rnd() * 4) { g.strokeStyle = rnd() < .5 ? '#3f7a52' : '#5a9566'; g.lineWidth = 1.2; g.beginPath(); g.moveTo(x, ty + 2); g.lineTo(x + (rnd() - .5) * 3, ty - 1 - rnd() * 3); g.stroke(); }
  }
}

export function texRockLedge(g, s, rnd) {
  const { x, y, w, h } = s;
  const pts = [[x + 2, y], [x + w - 2, y], [x + w, y + 4]];
  pts.push([x + w - 3, y + h * 0.6], [x + w - 10, y + h]);
  for (let i = 1; i < 6; i++) pts.push([x + w - 10 - (w - 20) * i / 6, y + h - rnd() * 4]);
  pts.push([x + 8, y + h], [x + 2, y + h * 0.5], [x, y + 4]);
  rockShape(g, pts, rnd, [[x, x + w, y]]);
}

// plateforme "propre" (modes Épervier / Drapeau / Parcours)
export function texClean(g, s, pal) {
  const { x, y, w, h } = s;
  const gr = g.createLinearGradient(0, y, 0, y + h);
  gr.addColorStop(0, pal.top); gr.addColorStop(.25, pal.base); gr.addColorStop(1, pal.dark);
  g.fillStyle = gr; rr(g, x, y, w, h, pal.r ?? 4); g.fill();
  g.fillStyle = pal.hi; rr(g, x + 2, y + 1, w - 4, 3, 1.5); g.fill();
  if (pal.joint) { g.fillStyle = pal.joint; for (let xx = x + pal.jw; xx < x + w - 6; xx += pal.jw) g.fillRect(xx, y + 4, 2, h - 6); }
  g.strokeStyle = pal.line; g.lineWidth = 1.6; rr(g, x + .8, y + .8, w - 1.6, h - 1.6, pal.r ?? 4); g.stroke();
}

export function texCleanSlope(g, sl, pal) {
  g.beginPath(); g.moveTo(sl.x1, sl.y1); g.lineTo(sl.x2, sl.y2); g.lineTo(sl.x2, sl.y2 + sl.t); g.lineTo(sl.x1, sl.y1 + sl.t); g.closePath();
  g.fillStyle = pal.base; g.fill(); g.strokeStyle = pal.line; g.lineWidth = 1.6; g.stroke();
  g.strokeStyle = pal.hi; g.lineWidth = 3; g.lineCap = 'round'; g.beginPath(); g.moveTo(sl.x1 + 2, sl.y1 + 2); g.lineTo(sl.x2 - 2, sl.y2 + 2); g.stroke();
}

export function texWoodSlope(g, sl, rnd, kind) {
  const t = sl.t, ang = Math.atan2(sl.y2 - sl.y1, sl.x2 - sl.x1), len = Math.hypot(sl.x2 - sl.x1, sl.y2 - sl.y1);
  g.save(); g.translate(sl.x1, sl.y1); g.rotate(ang);
  if (kind === 'mast') {
    const gr = g.createLinearGradient(0, 0, 0, t); gr.addColorStop(0, '#a98257'); gr.addColorStop(.45, '#6d4a2f'); gr.addColorStop(1, '#3a2617');
    g.fillStyle = gr; rr(g, -4, 0, len + 8, t, t / 2); g.fill(); g.strokeStyle = WOOD.line; g.lineWidth = 1.4; g.stroke();
    g.fillStyle = '#3a3a38'; for (let xx = 40; xx < len; xx += 90) g.fillRect(xx, 0, 5, t);
    g.fillStyle = 'rgba(80,130,90,.35)'; for (let i = 0; i < 6; i++) { g.beginPath(); g.ellipse(rnd() * len, 3 + rnd() * (t - 6), 6 + rnd() * 8, 2, 0, 0, Math.PI * 2); g.fill(); }
    // bout cassé
    g.fillStyle = '#d2b48a'; g.beginPath(); g.moveTo(len + 4, 2); g.lineTo(len + 10, t * 0.4); g.lineTo(len + 3, t * 0.6); g.lineTo(len + 9, t - 2); g.lineTo(len + 4, t); g.closePath(); g.fill();
  } else {
    g.beginPath(); g.rect(-2, 0, len + 4, t); g.clip();
    woodFill(g, -2, 0, len + 4, t, rnd, { ph: 6 });
    g.fillStyle = 'rgba(255,225,180,.35)'; g.fillRect(-2, 0, len + 4, 2.5);
    if (kind === 'stairs') { g.fillStyle = 'rgba(25,14,6,.55)'; for (let xx = 10; xx < len; xx += 14) g.fillRect(xx, 1, 2, t - 2); }
  }
  g.restore();
  if (kind !== 'mast') { g.strokeStyle = WOOD.line; g.lineWidth = 1.3; g.beginPath(); g.moveTo(sl.x1, sl.y1 + .6); g.lineTo(sl.x2, sl.y2 + .6); g.lineTo(sl.x2, sl.y2 + t); g.lineTo(sl.x1, sl.y1 + t); g.closePath(); g.stroke(); }
}

// béton (favelas)
export function texSlab(g, s, rnd) {
  const { x, y, w, h } = s;
  const gr = g.createLinearGradient(0, y, 0, y + h); gr.addColorStop(0, '#d9d2c6'); gr.addColorStop(1, '#8e877c');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.fillStyle = 'rgba(255,255,255,.55)'; g.fillRect(x, y, w, 2);
  g.fillStyle = 'rgba(60,50,40,.25)'; for (let i = 0; i < w / 30; i++) g.fillRect(x + rnd() * w, y + 3 + rnd() * (h - 5), 2 + rnd() * 6, 1);
  g.strokeStyle = '#6d6252'; g.lineWidth = 1.2; g.strokeRect(x + .6, y + .6, w - 1.2, h - 1.2);
  g.strokeStyle = '#5b4a3a'; g.lineWidth = 1.5; // fers à béton qui dépassent
  for (const ex of [x, x + w]) { const d = ex === x ? -1 : 1; g.beginPath(); g.moveTo(ex, y + h * .45); g.lineTo(ex + d * 5, y + h * .45 - 2); g.stroke(); }
}

/* =========================================================
   DÉCORS (arrière-plans) — toujours voilés et désaturés pour que
   les plateformes, nettes et contrastées, ressortent bien.
   ========================================================= */
export function texBlock(g, s, rnd) {
  const { x, y, w, h } = s;
  const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, '#7b6f80'); gr.addColorStop(1, '#5a5062');
  g.fillStyle = gr; g.fillRect(x, y, w, h);
  g.strokeStyle = 'rgba(30,22,36,.45)'; g.lineWidth = 1.2;
  for (let yy = y + 18; yy < y + h; yy += 26 + rnd() * 18) { g.beginPath(); g.moveTo(x, yy); for (let xx = x; xx <= x + w; xx += 12) g.lineTo(xx, yy + (rnd() - .5) * 5); g.stroke(); }
  g.fillStyle = 'rgba(120,170,90,.55)'; g.fillRect(x, y, w, 4);
  g.strokeStyle = '#231c27'; g.lineWidth = 1.6; g.strokeRect(x + .8, y + .8, w - 1.6, h - 1.6);
}

export function gear(c, x, y, r, teeth, ang, col, hole) {
  c.save(); c.translate(x, y); c.rotate(ang);
  c.fillStyle = col; c.beginPath();
  for (let i = 0; i < teeth * 2; i++) { const a = i / (teeth * 2) * Math.PI * 2, rr2 = i % 2 ? r : r + r * 0.16; const a2 = a + Math.PI / teeth; c.lineTo(Math.cos(a) * rr2, Math.sin(a) * rr2); c.lineTo(Math.cos(a2 - 0.02) * rr2, Math.sin(a2 - 0.02) * rr2); }
  c.closePath(); c.fill();
  c.fillStyle = hole; c.beginPath(); c.arc(0, 0, r * 0.32, 0, Math.PI * 2); c.fill();
  c.strokeStyle = hole; c.lineWidth = r * 0.12; for (let i = 0; i < 4; i++) { const a = i * Math.PI / 2; c.beginPath(); c.moveTo(Math.cos(a) * r * .35, Math.sin(a) * r * .35); c.lineTo(Math.cos(a) * r * .8, Math.sin(a) * r * .8); c.stroke(); }
  c.restore();
}

/* ---------------- ZONE : LE VOLCAN ---------------- */
export function fracRidge(n, rough, seed) { const r = mulberry32(seed), pts = new Array(n + 1).fill(0); let step = n, amp = 1; pts[0] = r() - .5; pts[n] = r() - .5; while (step > 1) { const h = step / 2; for (let i = h; i < n; i += step) pts[i] = (pts[i - h] + pts[i + h]) / 2 + (r() - .5) * amp; amp *= rough; step = h; } return pts; }
