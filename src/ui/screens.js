import { $, esc } from '../core/util.js';
import { G, TOUR, settings } from '../core/state.js';
import { MAPS, MAP_BUILDERS } from '../maps/index.js';
import { MODES, MODE_INFO } from '../modes/index.js';
import { NET, backToLobby } from '../net/session.js';
import { PLAYER_DEFS } from '../core/config.js';
import { drawSkin } from '../render/skins.js';
import { lobbyHome } from './home.js';
import { mapIdFor } from '../modes/common.js';
import { quitToMenu, startGame, tourDecided, tourOrder, tourRecord } from '../game/game.js';
import { recordGame } from '../core/storage.js';
import { refreshInstall, reloadIfIdle } from './install.js';
import { renderEndReady, showLobby } from './online.js';
import { reportEnd } from '../account/report.js';
import { setInGame } from '../input/touch.js';
export let current = 'scrMenu';
export function tourBoxHTML() {
  return `<span class="lbl">Tournoi · manche ${TOUR.round}/${TOUR.bestOf} · classement aux points cumulés</span>` +
    tourOrder().map(i => { const d = PLAYER_DEFS[i], w = TOUR.wins[i]; return `<span class="tp" style="--c:${d.color}">J${d.id} <b>${TOUR.pts[i]} pt${TOUR.pts[i] > 1 ? 's' : ''}</b> <span class="st">${'★'.repeat(w)}</span></span>`; }).join('');
}

// les noms viennent parfois d'autres joueurs (pseudo tapé en ligne) : toujours échappés
export function showPodium() {
  const ord = tourOrder(), skin = MAPS[mapIdFor(settings)].skin, skinFor = MODES[settings.mode].skinFor;
  const champ = ord[0], tie = ord.length > 1 && TOUR.pts[ord[0]] === TOUR.pts[ord[1]] && TOUR.wins[ord[0]] === TOUR.wins[ord[1]];
  $('podTitle').textContent = tie ? 'Égalité au sommet !' : `${PLAYER_DEFS[champ].name} remporte le tournoi !`;
  $('podTitle').style.color = tie ? '#fff' : PLAYER_DEFS[champ].color;
  $('podSub').textContent = `${MODE_INFO[settings.mode].name} · ${MAP_BUILDERS[mapIdFor(settings)]().name} · ${TOUR.round} manche${TOUR.round > 1 ? 's' : ''} jouée${TOUR.round > 1 ? 's' : ''}`;
  const places = [1, 0, 2].filter(k => k < ord.length), H = [96, 70, 50];
  $('podium').innerHTML = places.map(k => { const i = ord[k], d = PLAYER_DEFS[i]; return `<div class="pod" style="--c:${d.color}"><canvas width="144" height="126" data-i="${i}"></canvas><div class="nm">${d.name}</div><div class="wn">${TOUR.pts[i]} pt${TOUR.pts[i] > 1 ? 's' : ''} · ${TOUR.wins[i]} victoire${TOUR.wins[i] > 1 ? 's' : ''}</div><div class="blk" style="height:${H[k]}px">${k + 1}</div></div>`; }).join('');
  document.querySelectorAll('#podium canvas').forEach(cv2 => { const c = cv2.getContext('2d'), i = +cv2.dataset.i, d = PLAYER_DEFS[i]; c.scale(2, 2); c.translate(36, 58); drawSkin(c, skinFor ? skinFor(i) : skin, d.color, d.dark, 1, { sx: 2.2, sy: 2.2 }); });
  $('podRanks').innerHTML = ord.map((i, k) => { const d = PLAYER_DEFS[i]; return `<div class="rk" style="--c:${d.color}"><b>${k + 1}</b><span class="n">${d.name}</span><span class="t">${TOUR.pts[i]} point${TOUR.pts[i] > 1 ? 's' : ''} cumulés · ${TOUR.wins[i]} manche${TOUR.wins[i] > 1 ? 's' : ''} gagnée${TOUR.wins[i] > 1 ? 's' : ''}</span></div>`; }).join('');
  TOUR.over = true;
  show('scrPodium');
}

export function nextOrAgain() {
  if (NET.role) { backToLobby(); showLobby(); return; }   // en ligne : chacun revient au salon (puis « Prêt »)
  if (!TOUR) { startGame(); return; }
  if (tourDecided()) showPodium(); else startGame();
}

export function stopOrMenu() {
  if (NET.role) { quitToMenu(); return; }   // en ligne : quitter le salon (l'hôte le ferme pour tous)
  if (TOUR && TOUR.round > 0 && !TOUR.over) showPodium(); else quitToMenu();
}

export function buildResults() {
  const r = G.mode.results();
  tourRecord(r);
  // statistiques locales (base de la progression)
  recordGame({ mode: settings.mode, map: G.map.id, seconds: G.elapsed, bots: settings.bots || 0, players: r.rows.map((o, i) => ({ id: o.p.id, human: !o.p.bot, rank: i + 1 })) });
  reportEnd(r, $('endPts'));   // compte : statistiques du site et points de ligue
  if (TOUR) {
    $('tourBox').style.display = 'flex'; $('tourBox').innerHTML = tourBoxHTML();
    const done = tourDecided();
    $('btnAgain').textContent = done ? 'Voir le podium' : 'Manche suivante';
    $('btnMenu').textContent = done ? 'Menu' : 'Arrêter le tournoi';
  } else { $('tourBox').style.display = 'none'; $('btnAgain').textContent = 'Rejouer'; $('btnMenu').textContent = 'Menu'; }
  if (NET.role) { $('btnAgain').textContent = 'Retour au salon'; $('btnAgain').className = 'ghost'; $('btnMenu').textContent = NET.role === 'host' ? 'Fermer le salon' : 'Quitter le salon'; }
  else $('btnAgain').className = 'big';
  renderEndReady();
  $('winner').textContent = r.title; $('winner').style.color = r.color;
  $('endSub').textContent = r.sub || '';
  $('ranks').classList.toggle('many', r.rows.length > 4);
  $('ranks').innerHTML = r.rows.map((o, i) => `<div class="rk" style="--c:${o.p.color}"><b>${i + 1}</b><span class="n">${esc(o.p.name)}</span>${o.tag ? `<span class="tag">${esc(o.tag)}</span>` : ''}<span class="t">${esc(o.txt)}</span></div>`).join('');
}

/* =========================================================
   MENU : choix du mode et de la carte
   ========================================================= */
// écrans qui ont besoin d'être prévenus quand on les affiche (le salon : accueil des joueurs connectés)
export const showHooks = {};
export function show(id) {
  if (id === 'scrMenu' && lobbyHome()) id = 'scrOnline';   // connecté : l'accueil, c'est son salon
  // les boutons du haut (compte, ligues, paramètres…) suivent l'écran d'accueil
  const home = id === 'scrOnline' && lobbyHome() ? 'scrOnline' : 'scrMenu';
  document.querySelectorAll('.menuTools').forEach(t => { if (t.parentElement.id !== home) $(home).prepend(t); });
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); current = id; $('btnPause').style.display = id === null ? 'flex' : 'none'; setInGame(id === null); refreshInstall(); if (id === 'scrMenu') reloadIfIdle();
  if (showHooks[id]) showHooks[id]();
}
