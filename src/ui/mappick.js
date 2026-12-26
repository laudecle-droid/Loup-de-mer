import { $, onResize } from '../core/util.js';
import { FONT } from '../core/config.js';
import { MAPS } from '../maps/index.js';
import { MODES } from '../modes/index.js';
import { locked, mapCells, menuHooks, paintMenu, thumbFor } from './menu.js';
import { mapIdFor } from '../modes/common.js';
import { saveSettings } from '../core/storage.js';
import { setOpen } from './sheet.js';
import { settings } from '../core/state.js';
// Choix de la carte : les cartes ne bougent pas, c'est le cadre qui glisse dessus. À la souris il suit le mouvement, un clic
// choisit ; au doigt (ou bouton enfoncé) on l'emmène, et la carte sur laquelle on le lâche est choisie.
let cv = null, s = settings, cells = [], key = '', raf = 0, last = 0, drag = null, over = null;
const F = { x: 0, y: 0, w: 0, h: 0 };   // le cadre, là où il est dessiné

export function setPicker(set) {
  cv = $('mapCv'); s = set; const md = MODES[s.mode] || MODES[settings.mode], sel = mapIdFor(s), many = md.maps.length > 1;
  $('mapLbl').textContent = locked() ? 'Carte choisie par le chef du salon' : many ? 'Glisse le cadre sur la carte de ton choix' : MAPS[sel].name;
  cv.setAttribute('aria-label', `Carte : ${MAPS[sel].name}`); cv.style.cursor = many && !locked() ? 'pointer' : 'default';
  if (key.split('|')[0] !== md.id) shape(md);
  const k = `${md.id}|${cv.clientWidth}x${cv.clientHeight}`;
  if (k !== key) { key = k; layout(); over = drag = null; const q = target(); if (q) Object.assign(F, { x: q.x, y: q.y, w: q.w, h: q.h }); }
  if (cv.offsetParent && cells.length) draw();   // tout de suite, sans attendre l'image suivante : le panneau ne s'ouvre jamais sur un cadre vide
  wake();
}
// le plan des cartes, entier : la fenêtre prend sa forme (--r) ; une carte toute en hauteur (la Fosse) montre seulement son début
let plan = [], pw = 1, ph = 1;
function shape(md) {
  const c = mapCells(md), x0 = Math.min(...c.map(q => q.x)), y0 = Math.min(...c.map(q => q.y)); pw = Math.max(...c.map(q => q.x + q.w)) - x0; ph = Math.max(...c.map(q => q.y + q.h)) - y0;
  plan = c.map(q => ({ id: q.id, x: q.x - x0, y: q.y - y0, w: q.w, h: q.h })); if (ph > 3 * pw) { ph = pw * 1.4; plan = [{ id: c[0].id, x: 0, y: 0, w: pw, h: ph, crop: true }]; }
  cv.style.setProperty('--r', (pw / ph).toFixed(3));
}
function layout() {
  const W = cv.clientWidth || 1, H = cv.clientHeight || 1, k = Math.min(W / pw, H / ph), ox = (W - pw * k) / 2, oy = (H - ph * k) / 2;
  cells = plan.map(q => ({ ...q, x: ox + q.x * k, y: oy + q.y * k, w: q.w * k, h: q.h * k }));
}
const sel = () => cells.find(q => q.id === mapIdFor(s)) || cells[0];
const near = (x, y) => cells.reduce((a, q) => { const d = Math.hypot(Math.max(q.x - x, 0, x - q.x - q.w), Math.max(q.y - y, 0, y - q.y - q.h)); return !a || d < a.d ? { d, q } : a; }, null).q;
// où le cadre veut aller : sous le doigt pendant qu'on l'emmène, sinon la carte survolée ou la carte choisie
function target() {
  if (drag && drag.far) {
    const q = near(drag.x, drag.y), x0 = Math.min(...cells.map(c => c.x)), y0 = Math.min(...cells.map(c => c.y)), x1 = Math.max(...cells.map(c => c.x + c.w)), y1 = Math.max(...cells.map(c => c.y + c.h));
    return { x: Math.max(x0, Math.min(x1 - q.w, drag.x - q.w / 2)), y: Math.max(y0, Math.min(y1 - q.h, drag.y - q.h / 2)), w: q.w, h: q.h };
  }
  return cells.find(q => q.id === over) || sel();
}
export function wake() { if (!raf && cv && cv.offsetParent) { last = performance.now(); raf = requestAnimationFrame(frame); } }
function frame(now) {
  raf = 0; if (!cv.offsetParent) return;
  if (!cells.length || key.split('|')[1] !== `${cv.clientWidth}x${cv.clientHeight}`) { key = ''; setPicker(s); return; }
  const dt = Math.min(.05, (now - last) / 1000), t = target(), e = 1 - Math.exp(-dt * (drag && drag.far ? 22 : 13)); last = now; let d = 0;
  for (const k of ['x', 'y', 'w', 'h']) { F[k] += (t[k] - F[k]) * e; d = Math.max(d, Math.abs(t[k] - F[k])); }
  if (d < .3) Object.assign(F, { x: t.x, y: t.y, w: t.w, h: t.h });
  draw(); if (d >= .3 || drag) raf = requestAnimationFrame(frame);
}
function draw() {
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2.5, devicePixelRatio || 1);
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d', { willReadFrequently: true }), many = cells.length > 1; c.setTransform(dpr, 0, 0, dpr, 0, 0); c.imageSmoothingQuality = 'high'; c.clearRect(0, 0, W, H);
  const pic = q => { const im = thumbFor(q.id); if (q.crop) c.drawImage(im, 0, 0, im.width, im.width * q.h / q.w, q.x, q.y, q.w, q.h); else c.drawImage(im, q.x, q.y, q.w, q.h); };
  for (const q of cells) { pic(q); if (many) { c.fillStyle = 'rgba(4,16,22,.5)'; c.fillRect(q.x, q.y, q.w, q.h); } }
  // sous le cadre, les cartes sont en pleine lumière
  if (many) { c.save(); c.beginPath(); c.rect(F.x, F.y, F.w, F.h); c.clip(); cells.forEach(pic); c.restore(); }
  const fs = Math.max(11, Math.min(18, W / 17)); c.font = `900 ${fs}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
  if (many) for (const q of cells) { const n = MAPS[q.id].name, y = q.y + q.h - fs; c.lineWidth = fs * .3; c.strokeStyle = 'rgba(0,0,0,.75)'; c.strokeText(n, q.x + q.w / 2, y, q.w - 8); c.fillStyle = '#fff'; c.fillText(n, q.x + q.w / 2, y, q.w - 8); }
  if (many) { c.strokeStyle = 'rgba(4,20,28,.8)'; c.lineWidth = 7; c.strokeRect(F.x + 3, F.y + 3, F.w - 6, F.h - 6); c.strokeStyle = '#c9fbff'; c.lineWidth = 4; c.strokeRect(F.x + 3, F.y + 3, F.w - 6, F.h - 6); }
}
const at = e => { const r = cv.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
function choose(id) { over = null; if (id !== mapIdFor(settings)) { settings.map = id; saveSettings(); menuHooks.changed(); } wake(); }
export function initPicker() {
  cv = $('mapCv'); const free = () => cells.length > 1 && !locked();
  cv.addEventListener('pointerdown', e => { if (e.button || drag || !free()) return; e.preventDefault(); cv.setPointerCapture(e.pointerId); cv.focus({ preventScroll: true }); const [x, y] = at(e); drag = { id: e.pointerId, x, y, x0: x, y0: y, far: false }; over = near(x, y).id; wake(); });
  cv.addEventListener('pointermove', e => {
    if (!free()) return; const [x, y] = at(e);
    if (drag && e.pointerId === drag.id) { drag.x = x; drag.y = y; if (Math.hypot(x - drag.x0, y - drag.y0) > 6) drag.far = true; over = near(x, y).id; } else if (e.pointerType === 'mouse') over = near(x, y).id;
    wake();
  });
  cv.addEventListener('pointerup', e => { if (!drag || e.pointerId !== drag.id) return; drag = null; const [x, y] = at(e); choose(near(x, y).id); });
  cv.addEventListener('pointercancel', () => { drag = over = null; wake(); });
  cv.addEventListener('pointerleave', () => { if (!drag) { over = null; wake(); } });   // parti sans cliquer : le cadre revient sur la carte choisie
  cv.addEventListener('contextmenu', e => e.preventDefault());
  // au clavier : les flèches passent d'une carte à l'autre
  cv.addEventListener('keydown', e => { const d = { ArrowRight: 1, ArrowDown: 1, ArrowLeft: -1, ArrowUp: -1 }[e.key]; if (!d || !free()) return; e.preventDefault(); e.stopPropagation(); const i = cells.findIndex(q => q.id === mapIdFor(settings)); choose(cells[(i + d + cells.length) % cells.length].id); });
  onResize(cv, () => { if (cv.offsetParent) setPicker(s); });
  setOpen(() => { if (cv.offsetParent) { paintMenu(); setPicker(s); } });
  // de retour dans le jeu : le téléphone a pu effacer les images pendant ce temps, on les redessine
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { paintMenu(); wake(); } });
}
