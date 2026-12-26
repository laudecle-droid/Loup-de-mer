import { G } from '../core/state.js';
import { VERSION } from '../core/config.js';
import { checkUpdate, updateNow, verNum } from './install.js';
import { closeModal, openModal } from './modal.js';
import { enterHome, joinCode } from './online.js';
import { esc } from '../core/util.js';
import { saveRoom } from '../core/storage.js';
import { toast } from './toast.js';
/* En ligne, tout le monde doit avoir la même version (l'hôte calcule, les invités devinent : la moindre différence se voit).
   L'hôte refuse l'entrée si elles diffèrent ; ici on dit à la bonne personne quoi faire, avec un bouton. */
const KEY = 'ldm-join', tried = v => { try { return sessionStorage.getItem(KEY) === v; } catch (e) { return false; } };
const box = (t, p, go, f, shut) => openModal(`<h2>${t}</h2><p>${p}</p><div class="row mActs"><button class="ghost" data-close>Plus tard</button><button class="big" id="vGo">${go}</button></div>`, b => { b.querySelector('#vGo').onclick = () => f(b.querySelector('#vGo')); }, shut);
// l'entrée a été refusée : hv = la version du salon
export function refusedFor({ hv, code, watch }) {
  let gone = false; const home = () => { if (!gone) enterHome(); };
  if (verNum(hv) > verNum(VERSION)) {
    const again = tried(hv);
    box('Mets le jeu à jour', again ? `La version <b>${esc(hv)}</b> arrive encore sur les serveurs. Réessaie dans une minute.` : `Ton ami joue avec la version <b>${esc(hv)}</b>, et toi avec la ${VERSION}. Recharge le jeu${watch ? ' pour regarder sa partie' : ' : tu entreras tout de suite dans son salon'}.`, watch ? '↻ Recharger' : '↻ Recharger et rejoindre', b => {
      gone = true; b.disabled = true; b.textContent = 'Un instant…'; try { sessionStorage.setItem(KEY, hv); } catch (e) { /* stockage bloqué */ }
      if (!watch) { saveRoom(null); const u = new URL(location.href); u.searchParams.set('salon', code); window.history.replaceState(null, '', u.pathname + u.search + u.hash); } updateNow();
    }, home);
  } else box('Ton ami doit mettre à jour', `Tu as la version ${VERSION}, mais son salon est encore en <b>${esc(hv)}</b>. C’est à lui de recharger son jeu ; un message le lui propose.`, 'Réessayer', () => { gone = true; closeModal(); joinCode(code); }, home);
}
// chez l'hôte : quelqu'un de plus récent n'a pas pu entrer. On ne le croit pas sur parole : on demande au site si une version est sortie
export async function guestNewer(name) {
  const v = await checkUpdate(true); if (!v || G && G.state !== 'over') return;   // en pleine partie, la barre attendra le retour au menu
  toast(`<b>${esc(name)}</b> n’a pas pu entrer : ton jeu n’est pas à jour. Ton salon se rouvrira avec le même code.`, [['↻ Recharger', updateNow]], 20000);
}
