import { $ } from '../core/util.js';
import { FONT } from '../core/config.js';
import { MAPS } from '../maps/index.js';
import { MODES } from '../modes/index.js';
import { locked, mapCells, menuHooks, thumbFor } from './menu.js';
import { mapIdFor } from '../modes/common.js';
import { saveSettings } from '../core/storage.js';
import { settings } from '../core/state.js';
// Choix de la carte : une fenêtre qu'on déplace sur le plan des cartes. Au doigt ou à la souris on la fait glisser (elle
// garde son élan) ; à la souris, il suffit aussi de bouger : la vue suit. Un clic choisit la carte et la recentre.
let cv = null, s = settings, cells = [], box = { w: 1, h: 1 }, key = '', raf = 0, last = 0;
const V = { x: 0, y: 0, tx: 0, ty: 0, vx: 0, vy: 0, free: false };   // coin haut gauche de la vue, but à rejoindre, élan
let drag = null, hover = null;

export function setPicker(set) {
  cv = $('mapCv'); s = set; const md = MODES[s.mode] || MODES[settings.mode], sel = mapIdFor(s), many = md.maps.length > 1;
  $('mapLbl').textContent = locked() ? 'Carte choisie par le chef du salon' : many ? 'Glisse pour explorer, touche pour choisir' : 'Glisse pour explorer la carte';
  cv.setAttribute('aria-label', `Carte : ${MAPS[sel].name}`);
  const k = `${md.id}|${sel}|${cv.clientWidth}x${cv.clientHeight}`;
  if (k !== key) { const fresh = key.split('|')[0] !== md.id || key.split('|')[2] !== k.split('|')[2]; key = k; layout(md); center(sel, fresh); }
  wake();
}
// le plan : assez grand pour qu'une carte remplisse presque la fenêtre et que les voisines dépassent
function layout(md) {
  const W = cv.clientWidth || 1, H = cv.clientHeight || 1, c = mapCells(md), x0 = Math.min(...c.map(q => q.x)), y0 = Math.min(...c.map(q => q.y));
  const bw = Math.max(...c.map(q => q.x + q.w)) - x0, bh = Math.max(...c.map(q => q.y + q.h)) - y0, one = c.length === 1;
  const k = one ? Math.max(W / bw, H / bh) * 1.12 : Math.max(W / bw, H / bh, Math.min(W * .94 / Math.max(...c.map(q => q.w)), H * .94 / Math.max(...c.map(q => q.h))));
  cells = c.map(q => ({ id: q.id, x: (q.x - x0) * k, y: (q.y - y0) * k, w: q.w * k, h: q.h * k })); box = { w: bw * k, h: bh * k };
}
const lim = (v, size, view) => size <= view ? (size - view) / 2 : Math.max(0, Math.min(size - view, v));
const limX = v => lim(v, box.w, cv.clientWidth), limY = v => lim(v, box.h, cv.clientHeight);
function center(id, now) {
  const q = cells.find(c => c.id === id) || cells[0]; if (!q) return;
  V.tx = limX(q.x + q.w / 2 - cv.clientWidth / 2); V.ty = q.h > 3 * q.w ? 0 : limY(q.y + q.h / 2 - cv.clientHeight / 2); V.vx = V.vy = 0; V.free = false;
  if (now) { V.x = V.tx; V.y = V.ty; }
}
export function wake() { if (!raf && cv && cv.offsetParent) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  raf = 0; if (!cv.offsetParent) return;
  if (!cells.length || key.split('|')[2] !== `${cv.clientWidth}x${cv.clientHeight}`) { key = ''; setPicker(s); return; }
  const dt = Math.min(.05, (now - last) / 1000); last = now;
  let move = false;
  if (!drag) {
    if (V.free) {   // élan après un glissé : il s'éteint doucement
      V.x += V.vx * dt; V.y += V.vy * dt; const f = Math.exp(-dt * 4.2); V.vx *= f; V.vy *= f;
      const lx = limX(V.x), ly = limY(V.y); if (lx !== V.x) { V.x += (lx - V.x) * Math.min(1, dt * 14); V.vx *= .7; } if (ly !== V.y) { V.y += (ly - V.y) * Math.min(1, dt * 14); V.vy *= .7; }
      move = Math.hypot(V.vx, V.vy) > 6 || Math.hypot(lx - V.x, ly - V.y) > .4; if (!move) { V.free = false; V.x = V.tx = lx; V.y = V.ty = ly; }
    } else { const e = 1 - Math.exp(-dt * 9); V.x += (V.tx - V.x) * e; V.y += (V.ty - V.y) * e; move = Math.hypot(V.tx - V.x, V.ty - V.y) > .3; if (!move) { V.x = V.tx; V.y = V.ty; } }
  } else move = true;
  draw(); if (move) raf = requestAnimationFrame(frame);
}
function draw() {
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2.5, devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'), sel = mapIdFor(s), many = cells.length > 1; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high';
  c.fillStyle = '#0a2028'; c.fillRect(0, 0, W, H); c.save(); c.translate(-V.x, -V.y);
  for (const q of cells) {
    if (q.x > V.x + W || q.x + q.w < V.x || q.y > V.y + H || q.y + q.h < V.y) continue;
    c.drawImage(thumbFor(q.id), q.x, q.y, q.w, q.h);
    if (many && q.id !== sel) { c.fillStyle = `rgba(4,16,20,${hover === q.id ? .16 : .38})`; c.fillRect(q.x, q.y, q.w, q.h); }
  }
  const on = cells.find(q => q.id === sel);
  if (on && many) { c.strokeStyle = '#c9fbff'; c.lineWidth = 4; c.strokeRect(on.x + 2, on.y + 2, on.w - 4, on.h - 4); }
  // le nom reste dans la partie visible de sa carte
  const fs = Math.max(13, Math.min(20, W / 15)); c.font = `900 ${fs}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  for (const q of cells) {
    const l = Math.max(q.x, V.x), r = Math.min(q.x + q.w, V.x + W), t = Math.max(q.y, V.y), b = Math.min(q.y + q.h, V.y + H); if (r - l < W * .2 || b - t < fs * 2.4) continue;
    const name = MAPS[q.id].name, tw = c.measureText(name).width / 2 + 8, x = Math.max(q.x + tw, Math.min(q.x + q.w - tw, (l + r) / 2)), y = b - fs;
    c.lineWidth = fs * .3; c.strokeStyle = 'rgba(0,0,0,.72)'; c.strokeText(name, x, y); c.fillStyle = q.id === sel ? '#fff' : 'rgba(255,255,255,.82)'; c.fillText(name, x, y);
  }
  c.restore();
}
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
const under = (x, y) => cells.find(q => x + V.x >= q.x && x + V.x <= q.x + q.w && y + V.y >= q.y && y + V.y <= q.y + q.h);
function choose(id) {
  if (cells.length < 2 || locked()) return;
  if (id !== mapIdFor(settings)) { settings.map = id; saveSettings(); menuHooks.changed(); } else { center(id); wake(); }
}
export function initPicker() {
  cv = $('mapCv');
  cv.addEventListener('pointerdown', e => {
    if (e.button || drag) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); cv.focus({ preventScroll: true });
    const [x, y] = at(e); drag = { id: e.pointerId, x, y, x0: x, y0: y, t: e.timeStamp, far: false }; V.vx = V.vy = 0; V.free = false; cv.classList.add('grab'); wake();
  });
  cv.addEventListener('pointermove', e => {
    const [x, y] = at(e);
    if (drag && e.pointerId === drag.id) {
      if (!drag.far && Math.hypot(x - drag.x0, y - drag.y0) > 7) drag.far = true;
      const dx = drag.x - x, dy = drag.y - y, dt = Math.max(4, e.timeStamp - drag.t) / 1000, soft = (v, l) => v === l ? 1 : .35;   // au bord, ça résiste
      if (drag.far) { V.x += dx * soft(V.x, limX(V.x)); V.y += dy * soft(V.y, limY(V.y)); V.vx = V.vx * .6 + dx / dt * .4; V.vy = V.vy * .6 + dy / dt * .4; }
      Object.assign(drag, { x, y, t: e.timeStamp });
    } else if (e.pointerType === 'mouse') {   // souris sans cliquer : la vue suit le mouvement
      const W = cv.clientWidth, H = cv.clientHeight; if (V.free) { V.free = false; V.tx = V.x; V.ty = V.y; }
      V.tx = limX(V.tx + e.movementX / W * Math.max(0, box.w - W) * 1.15); V.ty = limY(V.ty + e.movementY / H * Math.max(0, box.h - H) * 1.15);
      const q = under(x, y); hover = q ? q.id : null; cv.style.cursor = cells.length > 1 && !locked() && q ? 'pointer' : 'grab';
    }
    wake();
  });
  const end = e => {
    if (!drag || e.pointerId !== drag.id) return; const d = drag; drag = null; cv.classList.remove('grab');
    if (!d.far && e.type === 'pointerup') { V.tx = V.x; V.ty = V.y; const q = under(d.x, d.y); if (q) choose(q.id); }
    else { if (e.timeStamp - d.t > 90) V.vx = V.vy = 0; const m = 2600; V.vx = Math.max(-m, Math.min(m, V.vx)); V.vy = Math.max(-m, Math.min(m, V.vy)); V.free = true; }
    wake();
  };
  cv.addEventListener('pointerup', end); cv.addEventListener('pointercancel', end);
  cv.addEventListener('pointerleave', () => { hover = null; wake(); });
  cv.addEventListener('contextmenu', e => e.preventDefault());
  cv.addEventListener('wheel', e => { e.preventDefault(); V.free = false; V.tx = limX(V.tx + (e.shiftKey ? e.deltaY : e.deltaX)); V.ty = limY(V.ty + (e.shiftKey ? 0 : e.deltaY)); wake(); }, { passive: false });
  // au clavier : les flèches passent d'une carte à l'autre
  cv.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || cells.length < 2) return; e.preventDefault(); e.stopPropagation(); const i = cells.findIndex(q => q.id === mapIdFor(settings)); choose(cells[(i + d + cells.length) % cells.length].id); });
  new ResizeObserver(() => { if (cv.offsetParent) setPicker(s); }).observe(cv);
}
