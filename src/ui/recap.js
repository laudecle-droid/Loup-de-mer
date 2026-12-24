import { $, esc } from '../core/util.js';
import { ACC, rpc } from '../account/account.js';
import { ITEMS, SEASON } from '../cosmetics/catalog.js';
import { MODE_INFO } from '../modes/index.js';
import { PLAYER_DEFS } from '../core/config.js';
import { current, show } from './screens.js';
import { fpts } from '../account/ui.js';
import { lookFor } from '../cosmetics/looks.js';
import { modalOpen } from './modal.js';
import { playPodium, skipPodium } from './podium.js';
import { toast } from './toast.js';
// Fin de saison, une fois par compte et par appareil : le podium de la ligue (toute la saison), puis « ta saison » en chiffres.
// Les données viennent du serveur (season_recap). « ?recap » dans l'adresse : aperçu avec la saison en cours.
const demo = () => /[?&]recap\b/.test(location.search), K = id => 'ldm-recap-' + id, day = () => new Date().toLocaleDateString('sv', { timeZone: 'Europe/Paris' });
let asked = false, data = null, live = false;   // live : ouvert depuis les Ligues, saison en cours
const seen = id => { try { return localStorage.getItem(K(id)); } catch (e) { return '1'; } };
const nm = x => x.pseudo ? esc(x.pseudo) : 'Joueur privé', th = n => n === 1 ? '1<sup>er</sup>' : `${+n}<sup>e</sup>`;
async function look() {
  if (asked || !ACC.on || current !== 'scrOnline' || modalOpen() || !$('reveal').hidden || $('load') || $('film') || document.getElementById('noelJ')) return;
  if (!demo() && (day() <= SEASON.to || seen(SEASON.id) || !ACC.user)) return;
  asked = true; let d = null; try { d = await rpc('season_recap', { p_now: demo() }); } catch (e) { return; }
  if (!d || !d.top || !d.top.length || current !== 'scrOnline' || (!demo() && seen(d.id))) return; openRecap(d);
}
// bouton « La saison jusqu'ici » de la page Ligues
export async function seasonSoFar(b) {
  b.disabled = true; let d = null, bad = false; try { d = await rpc('season_recap', { p_now: true }); } catch (e) { bad = true; } b.disabled = false; if (current !== 'scrLeague') return;
  if (!d || !d.top || !d.top.length) { toast(bad ? 'Le podium de la saison n’est pas disponible pour le moment.' : 'Personne n’a encore de points cette saison. Sois le premier !'); return; }
  live = true; openRecap(d);
}
export function openRecap(d) {
  data = d; if (!demo() && !live) try { localStorage.setItem(K(d.id), '1'); } catch (e) { /* stockage bloqué */ }
  // chacun dans sa tenue ; sans couleur choisie, les couleurs des places
  const list = d.top.slice(0, 6).map((x, i) => { const w = x.worn || {}, k = ITEMS[w.color], q = PLAYER_DEFS[i], c = { color: k ? k.hex : q.color, dark: k ? k.dk : q.dark }; return { name: x.pseudo || 'Privé', ...c, look: lookFor(w, c, null), skin: 'fish', pts: +x.pts, last: 0, wins: 0 }; });
  $('scrRecap').classList.remove('done'); show('scrRecap'); board(); playPodium($('rcCv'), list, true, () => $('scrRecap').classList.add('done'));
}
function board() {
  const d = data; $('rcBox').innerHTML = `<h2 class="head">${esc(d.name)}</h2><p class="sub2">Saison ${+d.id} ${live || demo() ? 'en cours' : 'terminée'} · ${+d.players} joueur${d.players > 1 ? 's' : ''} classé${d.players > 1 ? 's' : ''}</p><div class="ranks small">${d.top.map((x, i) => `<div class="rk" style="--c:${['#ffd34d', '#c9d6e6', '#e0955a'][i] || '#8fc4e0'}"><b>${i + 1}</b><span class="n">${nm(x)}${x.me ? ' (toi)' : ''}</span><span class="t">${fpts(x.pts)} pts</span></div>`).join('')}</div>
    <div class="row">${d.me ? '<button class="big" data-me>Ma saison ›</button>' : '<button class="big" data-out>Continuer</button>'}</div>`;
}
function mine() {
  const m = data.me, fav = (m.modes || []).filter(x => MODE_INFO[x.mode]).sort((a, b) => b.games - a.games)[0], C = []; const add = (v, t, w) => C.push(`<div${w ? ' class="w"' : ''} style="--i:${C.length}"><b>${v}</b><small>${t}</small></div>`);
  if (m.rank) add(th(m.rank), `place de la saison, sur ${+data.players}`, true); add(fpts(m.pts), 'points gagnés'); add(+m.games, `partie${m.games > 1 ? 's' : ''} jouée${m.games > 1 ? 's' : ''}`); add(+m.wins, `victoire${m.wins > 1 ? 's' : ''}`);
  if (fav) add(esc(MODE_INFO[fav.mode].name), `ton mode préféré, ${+fav.games} partie${fav.games > 1 ? 's' : ''}`); if (m.best) add(fpts(m.best.pts), `points le ${new Date(m.best.day + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' })}, ton meilleur jour`);
  if (m.quests) add(+m.quests, `défi${m.quests > 1 ? 's' : ''} réussi${m.quests > 1 ? 's' : ''}`); if (m.items) add(+m.items, `objet${m.items > 1 ? 's' : ''} obtenu${m.items > 1 ? 's' : ''}`);
  $('rcBox').innerHTML = `<h2 class="head">Ta saison${live ? ' jusqu’ici' : ''}</h2><p class="sub2">${ACC.prof ? esc(ACC.prof.pseudo) : ''} · ${esc(data.name)}</p><div class="rcG">${C.join('')}</div><div class="row"><button class="ghost" data-top>‹ Podium</button><button class="big" data-out>Terminer</button></div>`;
}
export function initRecap() {
  setInterval(look, 1500); $('rcSkip').onclick = () => skipPodium();
  $('rcBox').onclick = e => { const b = e.target.closest('button'); if (!b) return; if ('me' in b.dataset) mine(); else if ('top' in b.dataset) board(); else { show(live ? 'scrLeague' : 'scrOnline'); live = false; } };
}
