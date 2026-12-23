import { $, esc } from '../core/util.js';
import { G, TOUR, settings } from '../core/state.js';
import { MAPS, MAP_BUILDERS } from '../maps/index.js';
import { MODES, MODE_INFO } from '../modes/index.js';
import { NET, backToLobby } from '../net/session.js';
import { PLAYER_DEFS } from '../core/config.js';
import { closeSheets } from './sheet.js';
import { closeToast } from './toast.js';
import { drawSkin } from '../render/skins.js';
import { mapIdFor } from '../modes/common.js';
import { quitToMenu, startGame, tourDecided, tourOrder, tourRecord } from '../game/game.js';
import { recordGame } from '../core/storage.js';
import { refreshInstall, reloadIfIdle } from './install.js';
import { renderEndReady, showLobby } from './online.js';
import { reportEnd } from '../account/report.js';
import { setInGame } from '../input/touch.js';
export let current = 'scrOnline';
// nom d'un joueur du tournoi : son pseudo en ligne (ou celui de cet écran), sinon J1, J2…
const tourName = i => (TOUR.names && TOUR.names[i]) || `J${i + 1}`;
export function tourBoxHTML() {
  return `<span class="lbl">Tournoi · manche ${TOUR.round}/${TOUR.bestOf} · classement aux points cumulés</span>` +
    tourOrder().map(i => { const d = PLAYER_DEFS[i], w = TOUR.wins[i]; return `<span class="tp" style="--c:${d.color}">${esc(tourName(i))} <b>${TOUR.pts[i]} pt${TOUR.pts[i] > 1 ? 's' : ''}</b> <span class="st">${'★'.repeat(w)}</span></span>`; }).join('');
}

// les noms viennent parfois d'autres joueurs (pseudo tapé en ligne) : toujours échappés
export function showPodium() {
  const ord = tourOrder(), skin = MAPS[mapIdFor(settings)].skin, skinFor = MODES[settings.mode].skinFor;
  const champ = ord[0], tie = ord.length > 1 && TOUR.pts[ord[0]] === TOUR.pts[ord[1]] && TOUR.wins[ord[0]] === TOUR.wins[ord[1]];
  $('podTitle').textContent = tie ? 'Égalité au sommet !' : `${tourName(champ)} remporte le tournoi !`;
  $('podTitle').style.color = tie ? '#fff' : PLAYER_DEFS[champ].color;
  $('podSub').textContent = `${MODE_INFO[settings.mode].name} · ${MAP_BUILDERS[mapIdFor(settings)]().name} · ${TOUR.round} manche${TOUR.round > 1 ? 's' : ''} jouée${TOUR.round > 1 ? 's' : ''}`;
  const places = [1, 0, 2].filter(k => k < ord.length), H = [96, 70, 50];
  $('podium').innerHTML = places.map(k => { const i = ord[k], d = PLAYER_DEFS[i]; return `<div class="pod" style="--c:${d.color}"><canvas width="144" height="126" data-i="${i}"></canvas><div class="nm">${esc(tourName(i))}</div><div class="wn">${TOUR.pts[i]} pt${TOUR.pts[i] > 1 ? 's' : ''} · ${TOUR.wins[i]} victoire${TOUR.wins[i] > 1 ? 's' : ''}</div><div class="blk" style="height:${H[k]}px">${k + 1}</div></div>`; }).join('');
  document.querySelectorAll('#podium canvas').forEach(cv2 => { const c = cv2.getContext('2d'), i = +cv2.dataset.i, d = PLAYER_DEFS[i]; c.scale(2, 2); c.translate(36, 58); drawSkin(c, skinFor ? skinFor(i) : skin, d.color, d.dark, 1, { sx: 2.2, sy: 2.2 }); });
  $('podRanks').innerHTML = ord.map((i, k) => { const d = PLAYER_DEFS[i]; return `<div class="rk" style="--c:${d.color}"><b>${k + 1}</b><span class="n">${esc(tourName(i))}</span><span class="t">${TOUR.pts[i]} point${TOUR.pts[i] > 1 ? 's' : ''} cumulés · ${TOUR.wins[i]} manche${TOUR.wins[i] > 1 ? 's' : ''} gagnée${TOUR.wins[i] > 1 ? 's' : ''}</span></div>`; }).join('');
  TOUR.over = true;
  show('scrPodium');
}

const onlineEnd = () => !!(G && G.net);
export function nextOrAgain() {
  if (onlineEnd()) {   // en ligne : tournoi fini → le podium ; sinon chacun revient au salon (puis « Prêt »)
    if (TOUR && tourDecided()) { showPodium(); return; }
    backToLobby(); showLobby(); return;
  }
  if (!TOUR) { startGame(); return; }
  if (tourDecided()) showPodium(); else startGame();
}

export function stopOrMenu() {
  if (onlineEnd()) { quitToMenu(); return; }   // en ligne : l'invité quitte le salon de son ami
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
    $('btnMenu').textContent = done ? '‹ Salon' : 'Arrêter le tournoi';
  } else { $('tourBox').style.display = 'none'; $('btnAgain').textContent = 'Rejouer'; $('btnMenu').textContent = '‹ Salon'; }
  $('btnMenu').hidden = false;
  if (onlineEnd()) {   // en ligne : « Prêt ! » pour la suite, ou retour au salon ; l'invité peut quitter le salon de son ami
    $('btnAgain').textContent = TOUR && tourDecided() ? 'Voir le podium' : 'Retour au salon'; $('btnAgain').className = 'ghost';
    $('btnMenu').textContent = 'Quitter le salon'; $('btnMenu').hidden = NET.role !== 'client';
  } else $('btnAgain').className = 'big';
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
  if (id === 'scrMenu') id = 'scrOnline';   // l'accueil, c'est le salon (pour tout le monde ; ancien nom gardé pour les retours « Menu »)
  if (id !== current || id === null) closeSheets();   // un panneau du salon ne reste jamais ouvert par-dessus autre chose
  if (id === null) closeToast();
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); current = id; document.body.classList.toggle('ingame', id === null); $('topBar').hidden = !['scrOnline', 'scrFriends', 'scrLeague'].includes(id); $('topBar').classList.toggle('solid', id !== 'scrOnline'); $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.go === id)); $('btnPause').style.display = id === null ? 'flex' : 'none'; setInGame(id === null); refreshInstall(); if (id === 'scrOnline') reloadIfIdle();
  // podium en ligne : chacun retourne au salon (pas de « nouveau tournoi » lancé d'un seul appareil)
  if (id === 'scrPodium') { const on = !!NET.role && !!(G && G.net); $('btnPodAgain').textContent = on ? 'Retour au salon' : 'Nouveau tournoi'; $('btnPodMenu').hidden = on; }
  if (showHooks[id]) showHooks[id]();
}
