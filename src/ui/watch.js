import { $, esc } from '../core/util.js';
import { NET, joinRoom, leave } from '../net/session.js';
import { closeToast, toast } from './toast.js';
import { hideTouch } from '../input/index.js';
import { mainName, offlineNote, showLobby } from './online.js';
import { setG, setTOUR, settings } from '../core/state.js';
import { show } from './screens.js';
// Regarder un ami jouer : on se branche sur son salon en spectateur (sans prendre de place). Sa partie s'affiche en direct,
// qu'il joue en ligne ou seul contre des bots ; entre deux parties, un écran d'attente. On peut le rejoindre pour jouer.
const who = () => esc(NET.watchName || 'ton ami');

export async function watchCode(code, name) {
  if (!navigator.onLine) { offlineNote(true); return false; }
  closeToast(); toast('Connexion à la partie…', [], 4000);
  const own = JSON.parse(JSON.stringify(settings)), ok = await joinRoom(code, mainName(), null, { name, own }), why = NET.status;
  if (ok) { showWait(); return true; }
  toast(esc(why || 'Partie introuvable.'), [], 9000); showLobby();
  return false;
}
// aucune partie en cours chez lui : on attend la prochaine
export function showWait() { hideTouch(); setG(null); setTOUR(null); show('scrWatch'); renderWatch(); }
export async function stopWatch() { hideTouch(); setG(null); setTOUR(null); await leave(); show('scrOnline'); }
// il passe de spectateur à joueur : même salon, il jouera à la prochaine partie
export async function watchToPlay() {
  const code = NET.code; hideTouch(); setG(null); setTOUR(null);
  const ok = await joinRoom(code, mainName()), why = NET.status; showLobby();
  if (!ok) toast(esc(why || 'Salon injoignable.'), [], 9000);
}
// bandeau « Tu regardes… » pendant la partie, œil et nombre de spectateurs pour ceux qui jouent
export function renderWatch() {
  const live = document.body.classList.contains('ingame'), n = NET.role === 'host' ? NET.specs.length : NET.watchers || 0;
  $('watchBar').hidden = !(NET.watch && live);
  if (NET.watch) { $('watchTxt').innerHTML = `👁 Tu regardes <b>${who()}</b>`; $('watchWho').textContent = NET.watchName || 'ton ami'; $('watchSt').textContent = NET.role ? 'La prochaine partie s’affichera ici toute seule.' : 'Connexion…'; }
  $('eyes').hidden = NET.watch || !live || !n || !NET.role; $('eyes').textContent = `👁 ${n}`; $('eyes').title = `${n} spectateur${n > 1 ? 's' : ''}`;
}
export function initWatch() {
  $('watchQuit').onclick = $('watchStop').onclick = stopWatch;
  $('watchPlay').onclick = watchToPlay;
}
