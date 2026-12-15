// Écran tactile : deux flèches en bas à gauche, un bouton de saut en bas à droite.
// Plusieurs doigts à la fois (pointer events) ; les boutons sont hors du canvas, à taille fixe en pixels d'écran.
export const touch = { left: false, right: false };
let jumpPending = false, el = null;
const zones = new Map();   // pointerId -> 'left' | 'right' | 'jump'

export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
export function takeTouchJump() { const j = jumpPending; jumpPending = false; return j; }
export function resetTouch() { touch.left = touch.right = false; jumpPending = false; zones.clear(); if (el) el.querySelectorAll('.on').forEach(b => b.classList.remove('on')); }

function refresh() {
  touch.left = touch.right = false;
  for (const z of zones.values()) if (z === 'left') touch.left = true; else if (z === 'right') touch.right = true;
  el.querySelectorAll('[data-z]').forEach(b => b.classList.toggle('on', [...zones.values()].includes(b.dataset.z)));
}
function zoneAt(x, y) {
  const b = document.elementFromPoint(x, y); const z = b && b.closest && b.closest('[data-z]');
  return z && el.contains(z) ? z.dataset.z : null;
}
export function initTouch() {
  el = document.createElement('div'); el.id = 'touchPad';
  el.innerHTML = '<div class="tp-l"><button data-z="left" aria-label="Gauche">◀</button><button data-z="right" aria-label="Droite">▶</button></div><button class="tp-j" data-z="jump" aria-label="Sauter">⤒</button>';
  document.body.appendChild(el);
  const down = e => { const z = zoneAt(e.clientX, e.clientY); if (!z) return; e.preventDefault(); zones.set(e.pointerId, z); if (z === 'jump') jumpPending = true; refresh(); };
  const move = e => {   // on peut glisser le doigt d'une flèche à l'autre
    if (!zones.has(e.pointerId)) return; const z = zoneAt(e.clientX, e.clientY);
    if (z && z !== zones.get(e.pointerId) && z !== 'jump' && zones.get(e.pointerId) !== 'jump') { zones.set(e.pointerId, z); refresh(); }
  };
  const up = e => { if (zones.delete(e.pointerId)) refresh(); };
  el.addEventListener('pointerdown', down); el.addEventListener('pointermove', move);
  for (const t of ['pointerup', 'pointercancel', 'pointerleave']) el.addEventListener(t, up);
  el.addEventListener('contextmenu', e => e.preventDefault());
}
export function showTouchPad(on) { if (el) el.classList.toggle('on', !!on); if (!on) resetTouch(); }
