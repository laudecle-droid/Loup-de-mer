import { $, esc } from '../core/util.js';
import { G, setG, setTOUR, settings } from '../core/state.js';
import { NET, joinRoom, leave } from '../net/session.js';
import { closeToast, toast } from './toast.js';
import { hideTouch } from '../input/index.js';
import { mainName, offlineNote, showLobby } from './online.js';
import { show } from './screens.js';
// Regarder un ami jouer : on se branche sur son salon en spectateur (sans prendre de place). Sa partie s'affiche en direct,
// qu'il joue en ligne ou seul contre des bots ; entre deux parties, un écran d'attente. On peut le rejoindre pour jouer.
const who = () => esc(NET.watchName || 'ton ami');

// l'écran d'attente s'affiche tout de suite et dit où on en est ; en cas d'échec il dit pourquoi, avec « Réessayer »
let last = null, tryN = 0, t0 = 0, tick = 0;
export async function watchCode(code, name) {
  if (!navigator.onLine) { offlineNote(true); return false; }
  closeToast(); last = { code, name }; const n = ++tryN; t0 = performance.now(); setG(null); setTOUR(null); show('scrWatch'); state('go'); clearInterval(tick); tick = setInterval(() => { if (n === tryN && NET.joining) state('go'); }, 1000);
  const own = JSON.parse(JSON.stringify(settings)), ok = await joinRoom(code, mainName(), null, { name, own }), why = NET.status; clearInterval(tick);
  if (n !== tryN) return false;   // annulé ou relancé entre-temps
  if (ok) { if (!G) showWait(); return true; }
  state('ko', why || 'Partie introuvable.'); return false;
}
function state(k, why) {
  const s = Math.round((performance.now() - t0) / 1000), nm = (last && last.name) || 'ton ami';
  $('watchTi').textContent = k === 'ko' ? 'Impossible de regarder' : k === 'go' ? 'Connexion…' : 'Tu regardes'; $('watchWho').textContent = nm; $('watchSpin').hidden = k !== 'go'; $('watchRetry').hidden = k !== 'ko'; $('watchPlay').hidden = k !== 'on';
  if (k !== 'on') $('watchSt').textContent = k === 'ko' ? why : s < 6 ? 'On cherche sa partie.' : s < 18 ? 'Vos deux appareils essaient de se joindre…' : 'C’est long : le réseau de l’un des deux bloque peut-être. On essaie encore.';
}
// aucune partie en cours chez lui : on attend la prochaine
export function showWait() { hideTouch(); setG(null); setTOUR(null); show('scrWatch'); state('on'); renderWatch(); }
export async function stopWatch() { tryN++; clearInterval(tick); hideTouch(); setG(null); setTOUR(null); await leave(); show('scrOnline'); }
// il passe de spectateur à joueur : même salon, il jouera à la prochaine partie
export async function watchToPlay() {
  const code = NET.code; hideTouch(); setG(null); setTOUR(null);
  const ok = await joinRoom(code, mainName()), why = NET.status; showLobby();
  if (!ok) toast(esc(why || 'Salon injoignable.'), [], 9000);
}
// bandeau « Tu regardes… » pendant la partie, œil et nombre de spectateurs pour ceux qui jouent
export function renderWatch() {
  const live = document.body.classList.contains('ingame'), n = NET.role === 'host' ? NET.specs.length : NET.watchers || 0;
  $('watchBar').hidden = !(NET.watch && live) || !!(NET.link && NET.link.replay);
  if (NET.watch) { $('watchTxt').innerHTML = `👁 Tu regardes <b>${who()}</b>`; $('watchWho').textContent = NET.watchName || 'ton ami'; $('watchSt').textContent = NET.role ? 'La prochaine partie s’affichera ici toute seule.' : 'Connexion…'; }
  $('eyes').hidden = NET.watch || !live || !n || !NET.role; $('eyes').textContent = `👁 ${n}`; $('eyes').title = `${n} spectateur${n > 1 ? 's' : ''}`;
}
export function initWatch() {
  $('watchQuit').onclick = $('watchStop').onclick = stopWatch;
  $('watchRetry').onclick = () => { if (last) watchCode(last.code, last.name); };
  $('watchPlay').onclick = watchToPlay;
}
