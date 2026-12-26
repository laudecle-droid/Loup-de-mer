import { ACC, rpc } from './account.js';
import { G, settings } from '../core/state.js';
import { ITEMS } from '../cosmetics/catalog.js';
import { NET } from '../net/session.js';
import { SEA } from './season.js';
import { openAccount } from './ui.js';
import { reveal } from '../ui/season.js';
import { snowBook, snowFind, snowOwe } from '../core/storage.js';
import { toast } from '../ui/toast.js';
// Déneigeuse : les points de ligue, un pour cent de ce qu'on pellette (100 kg = 1 point), et un objet perdu vaut de 1 à 5 points. 120 par jour au plus.
// Le jeu annonce ses kilos toutes les demi-minutes ; le serveur (snow_dig, supabase/4-defis.sql) ne croit que ce qui est possible
// dans le temps écoulé, mesuré par lui, et tient le plafond. Sans compte, ou base pas encore à jour : on joue pareil, sans points.
const POINT = 100, EVERY = 30;
let game = null, me = 0, last = 0, owed = 0, at = 0, won = 0, today = 0, done = 0, cuts = 0, state = '', busy = null;   // state : '' pas encore su, 'ok', 'no'
const f1 = n => String(Math.round(n * 10) / 10).replace('.', ',');
const worth = () => { const p = G.players[me]; return p ? p.kg + (p.val || 0) * POINT : last; };
const on = () => ACC.on && !!ACC.user && !NET.watch && !settings.snowT && !settings.demo && state !== 'no';
export const snowPoints = () => state === 'ok' && today < 120;   // les points de ligue tombent bien en ce moment
export const valText = v => { const t = `${v} point${v > 1 ? 's' : ''} de ligue`; return snowPoints() ? `+${t}` : state === 'ok' ? 'Points du jour : c’est plein' : `Vaut ${t}`; };
export function trackSnow() {
  if (!G || !G.sn || G.state === 'countdown') { if (!G) game = null; return; }
  if (game !== G) { game = G; me = G.net ? NET.you || 0 : Math.max(0, G.players.findIndex(p => !p.bot)); last = worth(); owed = won = 0; done = G.w ? G.w.done : 0; cuts = G.w ? G.w.cuts || 0 : 0; at = performance.now(); if (on()) send(); }
  if (G.w && !settings.snowT && !NET.watch && (G.w.done > done || (G.w.cuts || 0) > cuts)) { snowOwe(G.w.done - done, (G.w.cuts || 0) - cuts); done = G.w.done; cuts = G.w.cuts || 0; }
  const w = worth(); if (w > last) owed += w - last; last = w; if (G.state === 'play' && performance.now() - at > EVERY * 1000 && owed > 1) send();
}
// Les objets exclusifs : le serveur compte de son côté kilos, missions et trouvailles (snowbooks). On lui dit ce qu'il ne sait pas encore.
export const SNOW = { book: null };   // ce que le serveur sait de mes balades : { kg, mis, cut, finds }
let old = false, gifts = [];   // old : la base n'a pas encore la nouvelle fonction, on compte les points comme avant
async function call(kg) {
  const b = snowBook(), w = b.owe || {}; if (old) return rpc('snow_dig', { p_kg: kg });
  const got = new Set(SNOW.book ? SNOW.book.finds : []), found = Object.keys(b.finds || {}).filter(o => !got.has(o));
  try {
    const r = await rpc('snow_dig', { p_kg: kg, p_found: found, p_mis: w.mis || 0, p_cut: w.cut || 0 }); if (!r || r.error) return r;
    SNOW.book = r.book; snowOwe(-r.m, r.m ? -(w.cut || 0) : 0); for (const o of r.book.finds) if (!(b.finds || {})[o]) snowFind(o);   // trouvé sur un autre appareil
    if (r.c) { SEA.coral += 1; tell({ o: 'corail', name: 'Un corail !', n: 'un par jour, au plus' }); }
    for (const x of r.g || []) { SEA.items.add(x.i); gifts.push(x); tell({ o: 'cadeau', item: x.i, name: ITEMS[x.i].name, n: 'Objet exclusif : dans ton casier' }); }
    return r;
  } catch (e) { const r = await rpc('snow_dig', { p_kg: kg }); old = true; return r; }
}
const tell = m => { const p = G && G === game && G.players[me]; if (p && !G.net) p.got = { v: 0, t: 0, ...m }; else toast(`<b>${m.name}</b> ${m.n}`, [], 6000); };
function send() {
  if (!on() || busy) return busy; at = performance.now(); const kg = Math.round(owed); owed -= kg;
  return busy = call(kg).then(r => { if (!r || r.error) { state = 'no'; return; } state = 'ok'; won += +r.p; today = +r.today; if (today < 120) owed += Math.max(0, kg - Math.round(r.p * 100));   // trop d'un coup (un objet rare) : le reste passe à la prochaine annonce
    }, () => { state = 'no'; }).finally(() => { busy = null; });
}
export async function endSnow(box) {
  if (!box) return; if (!ACC.on) return;
  if (!ACC.user) { box.innerHTML = 'Mode invité : pas de points de ligue. <button class="link inl">Créer un compte</button>'; box.querySelector('button').onclick = () => openAccount('signup'); return; }
  const g = game; trackSnow(); if (busy) await busy; await send(); if (g !== game) return;
  if (state === 'ok') box.innerHTML = `🏆 <b>+${f1(won)}</b> point${won >= 2 ? 's' : ''} de ligue <small>${today >= 120 ? 'les 120 du jour sont faits, ça repart demain' : `${f1(today)} sur 120 aujourd’hui`}</small>`;
  if (gifts.length) { reveal(gifts); gifts = []; }   // les objets exclusifs gagnés pendant cette balade
}
