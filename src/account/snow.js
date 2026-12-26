import { ACC, rpc } from './account.js';
import { G, settings } from '../core/state.js';
import { NET } from '../net/session.js';
import { openAccount } from './ui.js';
// Déneigeuse : les points de ligue, un pour cent de ce qu'on pellette (100 kg = 1 point), et un objet perdu vaut de 1 à 5 points. 120 par jour au plus.
// Le jeu annonce ses kilos toutes les demi-minutes ; le serveur (snow_dig, supabase/4-defis.sql) ne croit que ce qui est possible
// dans le temps écoulé, mesuré par lui, et tient le plafond. Sans compte, ou base pas encore à jour : on joue pareil, sans points.
const POINT = 100, EVERY = 30;
let game = null, me = 0, last = 0, owed = 0, at = 0, won = 0, today = 0, state = '', busy = null;   // state : '' pas encore su, 'ok', 'no'
const f1 = n => String(Math.round(n * 10) / 10).replace('.', ',');
const worth = () => { const p = G.players[me]; return p ? p.kg + (p.val || 0) * POINT : last; };
const on = () => ACC.on && !!ACC.user && !NET.watch && !settings.snowT && !settings.demo && state !== 'no';
export const snowPoints = () => state === 'ok' && today < 120;   // les points de ligue tombent bien en ce moment
export const valText = v => snowPoints() ? `+${v} point${v > 1 ? 's' : ''}` : `+${v}`;
export function trackSnow() {
  if (!G || !G.sn || G.state === 'countdown') { if (!G) game = null; return; }
  if (game !== G) { game = G; me = G.net ? NET.you || 0 : Math.max(0, G.players.findIndex(p => !p.bot)); last = worth(); owed = won = 0; at = performance.now(); if (on()) send(); }
  const w = worth(); if (w > last) owed += w - last; last = w; if (G.state === 'play' && performance.now() - at > EVERY * 1000 && owed > 1) send();
}
function send() {
  if (!on() || busy) return busy; at = performance.now(); const kg = Math.round(owed); owed -= kg;
  return busy = rpc('snow_dig', { p_kg: kg }).then(r => { if (!r || r.error) { state = 'no'; return; } state = 'ok'; won += +r.p; today = +r.today; if (today < 120) owed += Math.max(0, kg - Math.round(r.p * 100));   // trop d'un coup (un objet rare) : le reste passe à la prochaine annonce
    }, () => { state = 'no'; }).finally(() => { busy = null; });
}
export async function endSnow(box) {
  if (!box) return; if (!ACC.on) return;
  if (!ACC.user) { box.innerHTML = 'Mode invité : pas de points de ligue. <button class="link inl">Créer un compte</button>'; box.querySelector('button').onclick = () => openAccount('signup'); return; }
  const g = game; trackSnow(); if (busy) await busy; await send(); if (g !== game) return;
  if (state === 'ok') box.innerHTML = `🏆 <b>+${f1(won)}</b> point${won >= 2 ? 's' : ''} de ligue <small>${today >= 120 ? 'les 120 du jour sont faits, ça repart demain' : `${f1(today)} sur 120 aujourd’hui`}</small>`;
}
