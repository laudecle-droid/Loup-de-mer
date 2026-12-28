import { charge, resetCharge } from './charge.js';
// Écran tactile : trois zones sans dessin (gauche, droite, saut), avec de petits repères en bas de l'écran.
// Fiabilité : on n'accumule aucun état « doigt posé / doigt levé » (un événement perdu suffisait à bloquer une flèche) ;
// à chaque événement tactile, on relit la liste de TOUS les doigts encore posés et on en déduit les flèches tenues.
export const touch = { left: false, right: false };
let jumpPending = false, actPending = false, actDown = false, el = null, autoShow = false, inGame = false;
// vrai dès qu'un doigt a touché l'écran (certains téléphones se disent « souris + tactile » : on se fie au geste réel)
export let touchSeen = false;
const starts = new Map();   // identifiant du doigt -> bouton touché au moment où il s'est posé
let mouseZone = null;       // souris (essais sur ordinateur)

export const isTouchDevice = () => matchMedia('(pointer: coarse)').matches || navigator.maxTouchPoints > 0;
export function takeTouchJump() { const j = jumpPending; jumpPending = false; return j; }
export function touchAct() { const j = actPending; actPending = false; return charge('touch', actDown, j); }   // lancer : la force, au relâchement
export function resetTouch() { touch.left = touch.right = false; jumpPending = actPending = actDown = false; resetCharge(); starts.clear(); mouseZone = null; }

// zones de toucher invisibles : moitié gauche de l'écran pour se déplacer — sa partie gauche va à gauche,
// sa partie droite va à droite —, moitié droite pour sauter. Le haut (scores) reste libre.
// Pas de vide entre la droite et le saut : un pouce qui dépassait un peu s'arrêtait net, et un toucher au milieu ne faisait rien.
export const ZONES_TACTILES = { haut: 0.16, coupure: 0.22, saut: 0.51 };
function zoneAt(x, y) {
  if (!el) return null;
  const W = innerWidth, H = innerHeight, Z = ZONES_TACTILES;
  if (y < H * Z.haut) return null;
  return x < W * Z.coupure ? 'left' : x < W * Z.saut ? 'right' : 'jump';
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
}
export function initTouch() {
  // premier doigt posé : on retient le geste, et en partie les boutons apparaissent d'eux-mêmes
  addEventListener('pointerdown', e => {
    if (e.pointerType !== 'touch') return;
    touchSeen = true;
    if (autoShow && el && !el.classList.contains('on')) { el.classList.add('on'); refreshTouchBtn(); }
  }, { capture: true, passive: true });
  const b = document.getElementById('btnTouch');
  b.innerHTML = '👆 Jouer au doigt';
  b.onclick = () => { el.classList.add('on'); refreshTouchBtn(); };
  // le bouton « boule de neige » : un vrai bouton (les zones invisibles l'ignorent), qui réagit dès que le doigt se pose
  const th = document.getElementById('btnThrow'); th.addEventListener('pointerdown', e => { e.preventDefault(); actPending = actDown = true; th.classList.remove('hit'); th.classList.add('hold'); });
  for (const t of ['pointerup', 'pointercancel', 'lostpointercapture']) th.addEventListener(t, () => { if (!th.classList.contains('hold')) return; actDown = false; th.classList.remove('hold'); void th.offsetWidth; th.classList.add('hit'); });
  th.addEventListener('contextmenu', e => e.preventDefault());
  el = document.createElement('div'); el.id = 'touchPad';
  // seuls repères (choix de Clément) : deux petits T renversés, tout en bas, aux limites des zones ; on peut les masquer dans Paramètres
  const Z = ZONES_TACTILES; el.innerHTML = [Z.coupure, Z.saut].map(x => `<i style="left:${x * 100}%"></i>`).join('');
  document.body.appendChild(el); showGuides();
  // seulement pendant le jeu : à la pause, en fin de partie et dans les menus, le doigt fait défiler les listes
  const on = () => inGame && el.classList.contains('on');
  // doigts : écoutés sur tout le document, pour ne rien perdre quand un doigt glisse hors d'un bouton
  document.addEventListener('touchstart', e => {
    if (!on()) return;
    let mine = false;
    for (const t of e.changedTouches) {
      const tb = t.target && t.target.closest ? t.target.closest('button, a, input, select') : null;
      if (tb && !el.contains(tb)) continue;   // un vrai bouton de l'écran (pause, menu…) reste cliquable
      const z = zoneAt(t.clientX, t.clientY); if (!z) continue;
      mine = true; starts.set(t.identifier, z);
      if (z === 'jump') jumpPending = true;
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
    if (z === 'jump') jumpPending = true; else { mouseZone = z; sync([]); }
  });
  addEventListener('pointerup', e => { if (e.pointerType !== 'touch' && mouseZone) { mouseZone = null; sync([]); } });
  el.addEventListener('contextmenu', e => e.preventDefault());
  // l'application passe en arrière-plan (appel, notification…) : plus aucun doigt n'est posé
  addEventListener('blur', resetTouch);
  document.addEventListener('visibilitychange', () => { if (document.hidden) resetTouch(); });
}
let guides = true;   // les réglages sont lus avant que les zones existent
// seulement en jeu : les zones restent prêtes entre deux parties, et les traits restaient dessinés sur l'accueil
export function showGuides(on = guides) { guides = on; if (el) el.classList.toggle('guides', !!on && inGame); }
// on : affiché tout de suite ; auto : affiché au premier toucher (si on n'est pas déjà vrai)
export function showTouchPad(on, auto = false) {
  autoShow = !!auto; if (el) el.classList.toggle('on', !!on); if (!on) resetTouch(); refreshTouchBtn();
}
// bouton « Jouer au doigt » en partie, tant que les commandes tactiles sont cachées : un secours qui marche sur tous
// les téléphones, quoi qu'ils disent d'eux-mêmes ; caché seulement sur un ordinateur sans écran tactile
export const desktopOnly = () => navigator.maxTouchPoints === 0 && !touchSeen && matchMedia('(hover: hover) and (pointer: fine)').matches;
export function setInGame(on) { if (inGame && !on) resetTouch(); inGame = on; showGuides(); refreshTouchBtn(); }
let canAct = false;
export function setAct(on) { if (on === canAct) return; canAct = on; refreshTouchBtn(); }   // le mode a-t-il quelque chose à lancer ?
function refreshTouchBtn() {
  const t = document.getElementById('btnThrow'); if (t) t.style.display = inGame && canAct && el && el.classList.contains('on') ? 'grid' : 'none';
  const b = document.getElementById('btnTouch'); if (!b) return;
  b.style.display = inGame && autoShow && el && !el.classList.contains('on') && !desktopOnly() ? 'flex' : 'none';
}
