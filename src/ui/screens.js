import { $, esc, safeHue, safeNum } from '../core/util.js';
import { G, TOUR, setTOUR, settings } from '../core/state.js';
import { MAPS } from '../maps/index.js';
import { MODES, MODE_INFO, MODE_LIST } from '../modes/index.js';
import { NET, backToLobby, hostTourEnd } from '../net/session.js';
import { PLAYER_DEFS } from '../core/config.js';
import { closeModal, openModal } from './modal.js';
import { closeSheets } from './sheet.js';
import { closeToast } from './toast.js';
import { closeTour, reportEnd } from '../account/report.js';
import { drawBag } from './carnet.js';
import { fitTour, tourTakes } from '../game/tournament.js';
import { gameLook, lookFor } from '../cosmetics/looks.js';
import { mapIdFor } from '../modes/common.js';
import { menuHooks, thumbFor } from './menu.js';
import { passCheck } from './season.js';
import { playPodium } from './podium.js';
import { quitToMenu, rankOf, startGame, tourOrder, tourRanked, tourRecord } from '../game/game.js';
import { recordGame, saveSettings } from '../core/storage.js';
import { refreshInstall, reloadIfIdle } from './install.js';
import { renderEndReady, showLobby } from './online.js';
import { renderWatch, watchToPlay } from './watch.js';
import { replayEnd } from './replay.js';
import { setInGame } from '../input/touch.js';
export let current = 'scrOnline';
// nom d'un joueur du tournoi : son pseudo en ligne (ou celui de cet écran), sinon J1, J2…
const tourCol = i => { const c = (TOUR.cols || [])[i]; return c ? { color: safeHue(c[0]), dark: safeHue(c[1]) } : { color: PLAYER_DEFS[i].color, dark: PLAYER_DEFS[i].dark }; };
const f1 = v => String(Math.round(safeNum(+v) * 10) / 10).replace('.', ',');
const tourName = i => (TOUR.names && TOUR.names[i]) || `J${i + 1}`;
// les joueurs du tournoi, classés, pour le podium
function podiumList() {
  const skin = MAPS[mapIdFor(settings)].skin, skinFor = MODES[settings.mode].skinFor;
  return tourRanked().map(i => ({ name: tourName(i), ...tourCol(i), look: lookFor((TOUR.wear || [])[i], tourCol(i), mapIdFor(settings)), skin: skinFor ? skinFor(i) : skin, pts: TOUR.pts[i], last: (TOUR.last || [])[i] || 0, wins: TOUR.wins[i] }));
}

// tournoi en cours, au salon : manche, points de chacun
export function tourCardHTML() {
  const done = safeNum(TOUR.round), rk = tourRanked(), bots = tourOrder().filter(i => !rk.includes(i));
  return `<div class="tcH"><b class="tcT">🏆 Tournoi</b><span class="tcM">${done} manche${done > 1 ? 's' : ''} jouée${done > 1 ? 's' : ''} : ${esc((TOUR.log || []).slice(-4).map(q => (MODE_INFO[q.mode] || {}).name || '').join(', '))}</span></div>
    <div class="tcP">${rk.map((i, k) => `<span style="--c:${tourCol(i).color}"><em>${k + 1}</em><u>${esc(tourName(i))}</u><b>${f1(TOUR.pts[i])} pts</b></span>`).join('')}${bots.length ? `<small>Bots, hors classement : ${bots.map(i => f1(TOUR.pts[i])).join(' · ')}</small>` : ''}</div>`;
}

// les noms viennent parfois d'autres joueurs (pseudo tapé en ligne) : toujours échappés
// le détail du tournoi : une ligne par manche (mode, points de chacun ; ★ : gagnée)
const tourTable = (ord, bots) => `<summary>Détail des manches</summary><div class="tdW"><table><thead><tr><th>Manche</th>${[...ord, ...bots].map(i => `<th style="--c:${tourCol(i).color}">${esc(tourName(i))}</th>`).join('')}</tr></thead><tbody>${(TOUR.log || []).slice(0, 40).map((q, k) => `<tr><th>${k + 1}. ${esc((MODE_INFO[q.mode] || {}).name || '')}</th>${[...ord, ...bots].map(i => `<td>${f1((q.pts || [])[i] || 0)}${(q.win || []).includes(i) ? ' ★' : ''}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
export function showPodium() {
  const ord = tourRanked(), bots = tourOrder().filter(i => !ord.includes(i));
  const champ = ord[0], tie = ord.length > 1 && TOUR.pts[ord[0]] === TOUR.pts[ord[1]] && TOUR.wins[ord[0]] === TOUR.wins[ord[1]];
  $('podTitle').textContent = tie ? 'Égalité au sommet !' : `${tourName(champ)} remporte le tournoi !`;
  $('podTitle').style.color = tie ? '#fff' : '#ffd34d';
  const modes = [...new Set((TOUR.log || []).map(q => q.mode))].filter(k => MODE_INFO[k]);
  $('podSub').textContent = `${modes.length ? modes.map(k => MODE_INFO[k].name).join(', ') : MODE_INFO[settings.mode].name} · ${safeNum(TOUR.round)} manche${TOUR.round > 1 ? 's' : ''}`;
  $('podRanks').innerHTML = [...ord, ...bots].map((i, k) => { const d = tourCol(i); return `<div class="rk${k < ord.length ? '' : ' off'}" style="--c:${d.color}"><b>${k < ord.length ? k + 1 : '🤖'}</b><span class="n">${esc(tourName(i))}</span><span class="t">${f1(TOUR.pts[i])} point${TOUR.pts[i] >= 2 ? 's' : ''} · ${safeNum(TOUR.wins[i])} victoire${TOUR.wins[i] > 1 ? 's' : ''}</span></div>`; }).join('');
  $('podMore').innerHTML = tourTable(ord, bots); $('podMore').hidden = !(TOUR.log || []).length; $('podMore').open = false; $('podPts').innerHTML = ''; closeTour($('podPts'));
  TOUR.over = true;
  $('scrPodium').classList.remove('done'); show('scrPodium');
  playPodium($('podCv'), podiumList(), true, () => $('scrPodium').classList.add('done'));   // le classement et les boutons arrivent après la cérémonie
}

const onlineEnd = () => !!(G && G.net);
/* tournoi, entre deux manches : « On continue avec… ». Un mode touché devient le suivant ; ses carte et durée sont celles du salon */
export function nextPick() {
  const box = $('nextBox'), on = !!TOUR && !TOUR.over && TOUR.round > 0 && !NET.watch, chef = NET.role !== 'client' || !onlineEnd(), now = chef ? settings.mode : (NET.remoteSettings || settings).mode, many = MODES[now].maps.length > 1, carte = esc(MAPS[mapIdFor(chef ? settings : NET.remoteSettings || settings)].name); box.hidden = !on; if (!on) return;
  box.innerHTML = `<p>${chef ? 'On continue avec…' : `Ensuite : <b>${esc((MODE_INFO[now] || {}).name || '')}</b>${many ? `, ${carte}` : ''} (au choix du chef)`}</p>${chef ? `<div class="nxL">${MODE_LIST.filter(m => tourTakes(m.id, TOUR.n)).map(m => `<button data-next="${m.id}" class="${m.id === now ? 'sel' : ''}" aria-pressed="${m.id === now}">${esc(m.name)}</button>`).join('')}</div>${many ? `<button class="nxMap" data-map>🗺️ ${carte} <u>Changer</u></button>` : ''}<button class="link" data-end>Terminer le tournoi</button>` : ''}`;
  if (!onlineEnd()) $('btnAgain').textContent = `Jouer : ${MODE_INFO[now].name}`;
}
// la carte de la prochaine manche : une fenêtre s'ouvre dès qu'un mode en a plusieurs (demande de Clément)
function pickMap() {
  const ids = MODES[settings.mode].maps, sel = mapIdFor(settings); if (ids.length < 2) return;
  openModal(`<h2>${esc(MODE_INFO[settings.mode].name)} : quelle carte ?</h2><div class="nxMaps">${ids.map(id => `<button data-m="${id}" class="${id === sel ? 'sel' : ''}" aria-pressed="${id === sel}"><canvas></canvas><b>${esc(MAPS[id].name)}</b></button>`).join('')}</div>`, box => {
    box.classList.add('wideBox');
    for (const b of box.querySelectorAll('[data-m]')) {
      const t = thumbFor(b.dataset.m), c = b.querySelector('canvas'); c.width = 480; c.height = 288; const k = Math.max(480 / t.width, 288 / t.height); c.getContext('2d').drawImage(t, (480 - t.width * k) / 2, (288 - t.height * k) / 2, t.width * k, t.height * k);
      b.onclick = () => { settings.map = b.dataset.m; saveSettings(); menuHooks.changed(); nextPick(); closeModal(); };
    }
  });
}
export function initNext() {
  $('nextBox').onclick = e => {
    const b = e.target.closest('button'); if (!b) return; if ('end' in b.dataset) { endTour(); return; } if ('map' in b.dataset) { pickMap(); return; }
    settings.mode = b.dataset.next; fitTour(settings); saveSettings(); menuHooks.changed(); nextPick(); pickMap();
  };
}
// fin du tournoi, quand on veut : le podium (chez tout le monde en ligne), puis le bonus de ligue
export function endTour() { if (!TOUR || !TOUR.round) { setTOUR(null); menuHooks.changed(); return; } hostTourEnd(); showPodium(); }
export function nextOrAgain() {
  if (onlineEnd()) {   // en ligne : tournoi fini → le podium ; sinon chacun revient au salon (puis « Prêt »)
    if (NET.watch) { watchToPlay(); return; }
    backToLobby(); showLobby(); return;
  }
  startGame();
}

export function stopOrMenu() {
  if (onlineEnd()) { quitToMenu(); return; }   // en ligne : l'invité quitte le salon de son ami
  quitToMenu();   // un tournoi commencé reste en attente au salon
}

export function buildResults() {
  const r = G.mode.results();
  tourRecord(r);
  replayEnd(r);
  // statistiques locales (base de la progression)
  if (!NET.watch) recordGame({ mode: settings.mode, map: G.map.id, seconds: G.elapsed, bots: settings.bots || 0, players: r.rows.map((o, i) => ({ id: o.p.id, human: !o.p.bot, rank: i + 1 })) });
  if (NET.watch) $('endPts').innerHTML = '👁 Tu regardais cette partie.'; else reportEnd(r, $('endPts'));   // compte : statistiques du site et points de ligue
  $('scrEnd').classList.toggle('podLay', !!TOUR || !r.flop); $('tourBox').hidden = !TOUR;
  if (TOUR) {
    $('tourBox').textContent = `Tournoi · manche ${TOUR.round} · ${MODE_INFO[settings.mode].name}`; $('btnMenu').textContent = '‹ Salon';
    showHooks.scrEnd = () => { if (TOUR) playPodium($('endCv'), podiumList(), false, null, `Tournoi · classement après ${TOUR.round} manche${TOUR.round > 1 ? 's' : ''}`); };
  } else {
    $('btnAgain').textContent = 'Rejouer'; $('btnMenu').textContent = '‹ Salon';
    // podium à chaque fin de partie : le vainqueur y fait sa danse
    const l = r.rows.map(o => { const p = o.p, sk = MODES[settings.mode].skinFor; return { name: p.name, color: p.color, dark: p.dark, look: gameLook(p), skin: sk ? p.role || sk(G.players.indexOf(p)) : G.map.skin, pts: null, last: 0, wins: 0 }; });
    showHooks.scrEnd = () => { if (!TOUR && !r.flop) playPodium($('endCv'), l, false); };   // raté en solo : pas de marche en or
  }
  $('btnMenu').hidden = false;
  if (onlineEnd()) {   // en ligne : « Prêt ! » pour la suite, ou retour au salon ; l'invité peut quitter le salon de son ami
    $('btnAgain').textContent = 'Retour au salon'; $('btnAgain').className = 'ghost';
    $('btnMenu').textContent = 'Quitter le salon'; $('btnMenu').hidden = NET.role !== 'client';
  } else $('btnAgain').className = 'big';
  if (NET.watch) { $('btnAgain').textContent = 'Rejoindre pour jouer'; $('btnMenu').textContent = 'Arrêter de regarder'; $('btnMenu').hidden = false; }
  renderEndReady(); nextPick(); if (!NET.watch) passCheck();
  $('winner').textContent = r.title; $('winner').style.color = r.color;
  $('endSub').textContent = r.sub || '';
  $('ranks').hidden = !!r.group || !!r.bag && r.rows.length < 2; drawBag(r.bag && !NET.watch ? r.bag : null);   // fin de balade : ce qu'on a fait et trouvé
  $('ranks').classList.toggle('many', r.rows.length > 4);
  const place = rankOf(r).map(e => e[1]);   // à égalité, même place
  $('ranks').innerHTML = r.rows.map((o, i) => `<div class="rk" style="--c:${safeHue(o.p.color)}"><b>${place[i]}</b><span class="n">${esc(o.p.name)}</span>${o.tag ? `<span class="tag">${esc(o.tag)}</span>` : ''}<span class="t">${esc(o.txt)}</span>${TOUR && TOUR.last ? `<span class="plus">+${f1(TOUR.last[G.players.indexOf(o.p)])}</span>` : ''}</div>`).join('');
}

/* =========================================================
   MENU : choix du mode et de la carte
   ========================================================= */
// écrans qui ont besoin d'être prévenus quand on les affiche (le salon : accueil des joueurs connectés)
export const showHooks = {};
// barre du haut : si le titre ou les boutons touchent les onglets, on ne garde que les icônes, puis on resserre
// la plus grande taille qui tient, sans que rien ne se touche ni ne dépasse (classes t1 à t4 dans style.css)
export function fitBar() {
  const b = $('topBar'), T = $('tabs'); if (b.hidden) return; const R = e => e.getBoundingClientRect();
  const hit = () => { const a = R($('title')), t = R(T), r = R($('btnAcc').hidden ? $('btnMus') : $('btnAcc')), same = t.top < a.bottom - 4; return a.right + 10 > r.left || T.scrollWidth > T.clientWidth + 1 || t.left < 2 || t.right > innerWidth - 2 || (same && (a.right + 16 > t.left || t.right + 16 > r.left)); };
  b.classList.remove('t1', 't2', 't3', 't4'); for (const c of ['t1', 't2', 't3', 't4']) { if (!hit()) return; b.classList.remove('t1', 't2', 't3'); b.classList.add(c); }
}
export function show(id) {
  if (document.querySelector('#modal.on .nxMaps')) closeModal();   // la manche démarre : le choix de la carte ne reste pas par-dessus
  if (id === 'scrMenu') id = 'scrOnline';   // l'accueil, c'est le salon (pour tout le monde ; ancien nom gardé pour les retours « Menu »)
  if (id !== current || id === null) closeSheets();   // un panneau du salon ne reste jamais ouvert par-dessus autre chose
  if (id === null) closeToast();
  document.querySelectorAll('.screen').forEach(s => s.classList.toggle('on', s.id === id)); current = id; document.body.classList.toggle('ingame', id === null); $('topBar').hidden = !['scrOnline', 'scrFriends', 'scrLeague', 'scrLocker', 'scrPass', 'scrShop', 'scrCoral'].includes(id); $('topBar').classList.toggle('solid', id !== 'scrOnline'); $('tabs').querySelectorAll('button').forEach(b => b.classList.toggle('on', b.dataset.go === id)); $('btnPause').style.display = id === null ? 'flex' : 'none'; setInGame(id === null); refreshInstall(); if (id === 'scrOnline') reloadIfIdle();
  // podium en ligne : chacun retourne au salon (pas de « nouveau tournoi » lancé d'un seul appareil)
  if (id === 'scrPodium') { const on = !!NET.role && !!(G && G.net); $('btnPodAgain').textContent = on ? 'Retour au salon' : 'Nouveau tournoi'; $('btnPodMenu').hidden = on; }
  renderWatch(); fitBar();
  if (showHooks[id]) showHooks[id]();
}
