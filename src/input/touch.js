// Écran tactile : deux flèches en bas à gauche, un bouton de saut en bas à droite.
// Fiabilité : on n'accumule aucun état « doigt posé / doigt levé » (un événement perdu suffisait à bloquer une flèche) ;
// à chaque événement tactile, on relit la liste de TOUS les doigts encore posés et on en déduit les flèches tenues.
export const touch = { left: false, right: false };
let jumpPending = false, el = null, autoShow = false, inGame = false;
// vrai dès qu'un doigt a touché l'écran (certains téléphones se disent « souris + tactile » : on se fie au geste réel)
export let touchSeen = false;
const starts = new Map();   // identifiant du doigt -> bouton touché au moment où il s'est posé
let mouseZone = null;       // souris (essais sur ordinateur)

export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
export function takeTouchJump() { const j = jumpPending; jumpPending = false; return j; }
export function resetTouch() { touch.left = touch.right = false; jumpPending = false; starts.clear(); mouseZone = null; paint(); }

// bouton visé : celui qui contient le doigt, ou le plus proche à moins de 22 px (zones de toucher un peu plus larges que les dessins)
function zoneAt(x, y) {
  if (!el) return null;
  let best = null, bd = 22;
  for (const b of el.querySelectorAll('[data-z]')) {
    const r = b.getBoundingClientRect(), dx = Math.max(r.left - x, 0, x - r.right), dy = Math.max(r.top - y, 0, y - r.bottom), d = Math.hypot(dx, dy);
    if (d < bd) { bd = d; best = b.dataset.z; }
  }
  return best;
}
function paint() {
  if (!el) return;
  for (const b of el.querySelectorAll('[data-z]')) b.classList.toggle('on', b.dataset.z === 'jump' ? false : !!touch[b.dataset.z]);
}
// relit tous les doigts posés : une flèche est tenue tant qu'un doigt (qui n'a pas commencé sur le saut) est dessus,
// même s'il a glissé d'une flèche à l'autre
function sync(list) {
  touch.left = touch.right = false;
  const alive = new Set();
  for (const t of list) {
    alive.add(t.identifier);
    if (starts.get(t.identifier) === 'jump') continue;
    const z = zoneAt(t.clientX, t.clientY);
    if (z === 'left' || z === 'right') touch[z] = true;
  }
  for (const id of [...starts.keys()]) if (!alive.has(id)) starts.delete(id);
  if (mouseZone === 'left' || mouseZone === 'right') touch[mouseZone] = true;
  paint();
}
function jumpFlash() { const j = el && el.querySelector('[data-z=jump]'); if (!j) return; j.classList.add('on'); clearTimeout(jumpFlash.t); jumpFlash.t = setTimeout(() => j.classList.remove('on'), 140); }
export function initTouch() {
  // premier doigt posé : on retient le geste, et en partie les boutons apparaissent d'eux-mêmes
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    touchSeen = true;
    if (autoShow && el && !el.classList.contains('on')) { el.classList.add('on'); refreshTouchBtn(); }
  }, { capture: true, passive: true });
  const b = document.getElementById('btnTouch');
  b.innerHTML = '✋ Jouer au doigt';
  b.onclick = () => { el.classList.add('on'); refreshTouchBtn(); };
  el = document.createElement('div'); el.id = 'touchPad';
  el.innerHTML = '<div class="tp-l"><button data-z="left" aria-label="Gauche">◀</button><button data-z="right" aria-label="Droite">▶</button></div><button class="tp-j" data-z="jump" aria-label="Sauter">⤒</button>';
  document.body.appendChild(el);
  const on = () => el.classList.contains('on');
  // doigts : écoutés sur tout le document, pour ne rien perdre quand un doigt glisse hors d'un bouton
  document.addEventListener('touchstart', e => {
    if (!on()) return;
    let mine = false;
    for (const t of e.changedTouches) {
      const tb = t.target && t.target.closest ? t.target.closest('button, a, input, select') : null;
      if (tb && !el.contains(tb)) continue;   // un vrai bouton de l'écran (pause, menu…) reste cliquable
      const z = zoneAt(t.clientX, t.clientY); if (!z) continue;
      mine = true; starts.set(t.identifier, z);
      if (z === 'jump') { jumpPending = true; jumpFlash(); }
    }
    if (mine && e.cancelable) e.preventDefault();   // pas d'appui long, de zoom, de sélection ni de clic simulé
    sync(e.touches);
  }, { passive: false });
  document.addEventListener('touchmove', e => { if (!on()) return; if (starts.size && e.cancelable) e.preventDefault(); sync(e.touches); }, { passive: false });
  for (const t of ['touchend', 'touchcancel']) document.addEventListener(t, e => sync(e.touches), { passive: true });
  // souris (essais sur ordinateur) : seulement les pointeurs qui ne sont pas des doigts
  el.addEventListener('pointerdown', e => {
    if (e.pointerType === 'touch') return;
    const z = zoneAt(e.clientX, e.clientY); if (!z) return; e.preventDefault();
    if (z === 'jump') { jumpPending = true; jumpFlash(); } else { mouseZone = z; sync([]); }
  });
  addEventListener('pointerup', e => { if (e.pointerType !== 'touch' && mouseZone) { mouseZone = null; sync([]); } });
  el.addEventListener('contextmenu', e => e.preventDefault());
  // l'application passe en arrière-plan (appel, notification…) : plus aucun doigt n'est posé
  addEventListener('blur', resetTouch);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetTouch(); });
}
// on : affiché tout de suite ; auto : affiché au premier toucher (si on n'est pas déjà vrai)
export function showTouchPad(on, auto = false) { autoShow = !!auto; if (el) el.classList.toggle('on', !!on); if (!on) resetTouch(); refreshTouchBtn(); }
// bouton « Jouer au doigt » en partie, tant que les commandes tactiles sont cachées : un secours qui marche sur tous
// les téléphones, quoi qu'ils disent d'eux-mêmes ; caché seulement sur un ordinateur sans écran tactile
export const desktopOnly = () => navigator.maxTouchPoints === 0 && !touchSeen && matchMedia('(hover: hover) and (pointer: fine)').matches;
export function setInGame(on) { inGame = on; refreshTouchBtn(); }
function refreshTouchBtn() {
  const b = document.getElementById('btnTouch'); if (!b) return;
  b.style.display = inGame && autoShow && el && !el.classList.contains('on') && !desktopOnly() ? 'flex' : 'none';
}
