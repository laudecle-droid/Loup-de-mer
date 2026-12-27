import { $ } from '../core/util.js';
import { ACC, initAccount, provisional } from '../account/account.js';
import { BOT_LVL } from '../bots/bots.js';
import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { MAPS } from '../maps/index.js';
import { MAX_PLAYERS, PLAYER_DEFS } from '../core/config.js';
import { MODES } from '../modes/index.js';
import { NET, backToLobby, devicePlayers, hostBroadcastLobby, hostCheckGo, hostResetReady, hostRoom, humansIn, joinRoom, leave, sendDance, sendTag, setExtra, setNetHooks, setReady } from '../net/session.js';
import { NET_KIND } from '../net/transport.js';
import { SEA, onSeason } from '../account/season.js';
import { SEATS, seatHTML } from '../account/seats.js';
import { botRoom, chooseDevice, deviceHTML, fitSettings, flashCard, menuHooks, paintCfg } from './menu.js';
import { closeToast, toast } from './toast.js';
import { colorsFor, drawWho, lookFor, wornList } from '../cosmetics/looks.js';
import { connectedPads } from '../input/gamepad.js';
import { danceNow, setStage } from './stage.js';
import { deviceOf, hideTouch } from '../input/index.js';
import { drawMini } from './minis.js';
import { endGame, startGame, startLocalGame } from '../game/game.js';
import { guestNewer, refusedFor } from './versions.js';
import { initNews } from './news.js';
import { initSheets, openSheet } from './sheet.js';
import { initWatch, renderWatch, showWait } from './watch.js';
import { isTour, progOf, progSig, roundsOf, tourMin } from '../game/program.js';
import { loadRoom, saveRoom, saveSettings } from '../core/storage.js';
import { lobbyHome } from './home.js';
import { mapIdFor } from '../modes/common.js';
import { qrModal } from './install.js';
import { renderFriends, syncFriends } from '../account/friends.js';
import { renderRecords } from '../account/records.js';
import { sfx } from '../core/sfx.js';
import { show, showHooks, showPodium, tourCardHTML } from './screens.js';
import { testNetwork } from '../net/ice.js';
// Le salon : l'écran d'accueil de tout le monde, avec ou sans compte.
// - La scène prend tout l'écran ; en bas à gauche, la partie en résumé (un clic ouvre tous les réglages, ou ceux du chef chez un ami).
// - En bas au centre, les joueurs de cet écran : J1, puis ceux qu'on ajoute (un clic ouvre leur panneau),
//   chacun avec ses commandes (clavier, manette, tactile) et, s'il a un compte, sa place (code à 6 chiffres).
// - L'onglet Amis (src/account/friends.js) : code du salon, lien, QR, rejoindre, liste d'amis.
// Sans ami en ligne, « Lancer la partie » joue sur cet écran ; avec des amis, chacun clique « Prêt ! ».

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));

export function showLobby() { setG(null); hideTouch(); show('scrOnline'); renderOnline(); }

// les joueurs de cet écran : J1 (le pseudo du compte, sinon le nom tapé), puis ceux qu'on a ajoutés
const account = () => !!(ACC.prof && !provisional(ACC.prof.pseudo));
export const mainName = () => account() ? ACC.prof.pseudo : (settings.netName || 'Joueur 1');
export const localNames = () => [mainName(), ...(settings.localExtra || []).map((n, i) => n || PLAYER_DEFS[i + 1].name)];
const myEntry = () => NET.lobby[NET.role === 'host' ? 0 : NET.me];
const friendsHere = () => NET.role === 'host' && NET.lobby.some(l => l.peer && !l.away);
// la partie se joue en ligne (amis dans le salon, ou invité chez un ami) ; sinon sur cet écran
export const sharedGame = () => NET.role === 'client' || friendsHere();
// dans un salon en ligne, chaque appareil apporte au plus 4 joueurs (lui + 3) ; sur cet écran seul, jusqu'à 6
const maxExtra = () => NET.role ? 3 : MAX_PLAYERS - 1;

// le salon reçoit les joueurs de cet écran (noms) dès qu'ils changent
function syncLocal() {
  if (!NET.role) return;
  const me = myEntry();
  if (!me) { const ex = localNames().slice(1, 1 + maxExtra()); if (ex.length) setExtra(ex); return; }   // invité : sa place dans le salon arrive juste après
  let changed = false;
  if (NET.role === 'host' && me.name !== mainName()) { me.name = NET.name = mainName(); changed = true; }
  const ex = localNames().slice(1, 1 + maxExtra());
  if (JSON.stringify(me.extra || []) !== JSON.stringify(ex)) setExtra(ex);
  else if (changed) hostBroadcastLobby();
}

// le compte a changé (connexion, pseudo) : J1 prend le pseudo, le salon le voit
export function refreshSalon() { syncLocal(); localKey = ''; if (document.querySelector('#scrOnline.on')) renderOnline(); }

// Fin de partie en ligne : « Prêt ! » directement sur les résultats ; quand tous les présents sont prêts
// (aux résultats ou au salon), la partie suivante part pour tout le monde sans repasser par le salon
export function toggleEndReady() { const me = myEntry(); setReady(!(me && me.ready)); renderEndReady(); }
export function renderEndReady() {
  const on = !!(NET.role && sharedGame() && !NET.watch), b = $('btnEndReady'), p = $('endReady');
  b.hidden = p.hidden = !on;
  $('endHint').textContent = NET.watch ? 'La prochaine partie s’affichera toute seule' : on ? 'Entrée : prêt pour la suivante' : TOUR ? 'Entrée pour continuer' : 'Entrée pour rejouer';
  if (!on) return;
  const me = myEntry(), act = NET.lobby.filter(l => !l.away);
  const ready = !!(me && me.ready), n = act.filter(l => l.ready).length;
  b.textContent = ready ? 'Pas prêt' : 'Prêt !'; b.classList.toggle('big', !ready); b.classList.toggle('ghost', ready); b.classList.toggle('on', ready);
  const names = act.filter(l => !l.ready).map(l => esc(l.name));
  p.innerHTML = NET.go ? `<b>La partie suivante commence dans ${NET.go}…</b>`
    : `Prêts : <b>${n}/${act.length}</b>` + (names.length ? ` · on attend ${names.join(', ')}` : '');
  p.classList.toggle('go', !!NET.go);
}
const STATE_TXT = { ok: 'prêt', wait: 'pas prêt', end: 'aux résultats', away: 'reconnexion' };
const STATE = l => l.away ? 'away' : l.where === 'game' || l.where === 'end' ? 'end' : l.ready ? 'ok' : 'wait';

/* ---------- les joueurs de cet écran ---------- */
// redessinés seulement quand quelque chose change, et jamais pendant qu'on tape un nom (sinon la saisie s'efface)
let localKey = '', localCols = PLAYER_DEFS, localWorn = [], localMap = 'epave';
const cols4key = () => localCols.map(c => c.color).join() + JSON.stringify(localWorn);
function drawLocal(humans, cap, skinOf, off) {
  const box = $('onLocal');
  const names = localNames().slice(0, 1 + (NET.role ? maxExtra() : MAX_PLAYERS - 1));
  const canAdd = names.length - 1 < maxExtra() && humans < cap && !(NET.role && myEntry() && myEntry().where !== 'lobby');
  const seats = ACC.on && !sharedGame();   // les places avec compte (J2, J3…) comptent pour les parties sur cet écran
  const key = JSON.stringify([names, names.map((_, k) => deviceOf(k)), connectedPads(), canAdd, seats, Object.keys(SEATS), account(), cols4key(), skinOf(off), skinOf(off + 1), NET.role, off]);
  const typing = document.activeElement && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  if (key === localKey || typing) return;
  localKey = key;
  box.innerHTML = names.map((nm, k) => {
    // couleur : celle de sa place dans la partie (chez un ami, ses joueurs viennent après ceux du chef…) ;
    // les touches restent celles de J1, J2… de cet écran
    const d = PLAYER_DEFS[k], col = localCols[off + k] || PLAYER_DEFS[Math.min(5, off + k)], fixed = k === 0 ? account() : !!SEATS[k];   // pseudo du compte : pas modifiable ici
    return `<div class="lc" data-lc="${k}" style="--c:${col.color}">
      <canvas width="64" height="56" data-sk="${k}"></canvas>
      <div class="lcMain">${fixed ? `<b class="lcName">${esc(k === 0 ? nm : SEATS[k].pseudo)}</b>` : `<input class="lcName" data-name="${k}" maxlength="13" value="${esc(nm)}" aria-label="Nom du joueur ${k + 1}"${NET.role === 'client' && k === 0 ? ' readonly' : ''}>`}
        ${seats ? seatHTML(k, names.length) : ''}</div>
      <div class="lcDev">${deviceHTML(k, d)}</div>
      ${k ? `<button class="ghost x" data-del="${k}" aria-label="Retirer ce joueur">✕</button>` : '<span class="x"></span>'}</div>`;
  }).join('') + (canAdd ? '<button class="ghost" data-add>+ Ajouter un joueur</button>' : '');
  $('dkLoc').innerHTML = names.map((nm, k) => { return `<button class="dk" style="--c:${(localCols[off + k] || PLAYER_DEFS[Math.min(5, off + k)]).color}" title="Nom, commandes et compte de ${esc(SEATS[k] && k ? SEATS[k].pseudo : nm)}"><canvas width="76" height="64" data-sk="${k}"></canvas><span>${esc(SEATS[k] && k ? SEATS[k].pseudo : nm)}</span></button>`; }).join('') + (canAdd || names.length > 1 ? `<div class="dkBots${names.length > 1 ? '' : ' none'}" role="group" aria-label="Joueurs sur cet écran"><button id="btnLessLocal" aria-label="Retirer le dernier joueur"${names.length > 1 ? '' : ' hidden'}>−</button><span>${names.length > 1 ? `🙂 ${names.length}<u> joueurs</u>` : '🙂<u> Joueur</u>'}</span><button id="btnAddLocal" aria-label="Ajouter un joueur sur cet écran"${canAdd ? '' : ' disabled'}>+</button></div>` : '');
  // en bas de l'accueil, chaque joueur est montré par son personnage (la main et le clavier ne disaient rien à personne)
  for (const root of [box, $('dkLoc')]) root.querySelectorAll('canvas[data-sk]').forEach(cv => { const k = off + +cv.dataset.sk, d = localCols[k] || PLAYER_DEFS[Math.min(5, k)], c = cv.getContext('2d'); c.scale(2, 2); c.translate(root === box ? 16 : 19, root === box ? 26.5 : 30.5); drawWho(c, { skin: skinOf(k), look: lookFor(localWorn[k], d, localMap), color: d.color, dark: d.dark }, .78, 1, 1); });
}
function onLocalEvent(e) {
  const t = e.target, ex = [...(settings.localExtra || [])];
  const done = () => { settings.localExtra = ex; saveSettings(); localKey = ''; syncLocal(); renderOnline(); };
  if (e.type === 'click') {
    if (t.closest('#btnAddLocal') || t.closest('[data-add]')) { ex.push(''); return done(); }
    if (t.closest('#btnLessLocal')) { const k = ex.length; if (!k) return; ex.pop(); if (SEATS[k]) delete SEATS[k]; return done(); }
    const del = t.closest('[data-del]'); if (del) { const k = +del.dataset.del; ex.splice(k - 1, 1); if (SEATS[k]) delete SEATS[k]; return done(); }
    const dv = t.closest('.devPick button'); if (dv && !dv.disabled) { chooseDevice(+dv.dataset.p, dv.dataset.d, localNames().length); localKey = ''; renderOnline(); return; }
  }
  if (e.type === 'change' && t.dataset.name) {
    const k = +t.dataset.name, v = t.value.trim().slice(0, 13);
    if (k === 0) settings.netName = v; else ex[k - 1] = v === PLAYER_DEFS[k].name ? '' : v;
    return done();
  }
}
// une manette appuie sur A dans le salon : elle prend le premier joueur au clavier, sinon elle ajoute un joueur
function padJoin(i) {
  const n = localNames().length;
  for (let k = 0; k < n; k++) if (deviceOf(k) === 'pad' + i) { flashCard(k); return; }
  for (let k = 0; k < n; k++) if (deviceOf(k) === 'kb') { settings.devices[k] = 'pad' + i; saveSettings(); localKey = ''; renderOnline(); flashCard(k); return; }
  if (n - 1 < maxExtra()) { settings.localExtra = [...(settings.localExtra || []), '']; settings.devices[n] = 'pad' + i; saveSettings(); localKey = ''; syncLocal(); renderOnline(); }
}

/* ---------- le salon ---------- */
export function renderOnline() {
  const host = NET.role === 'host', client = NET.role === 'client', shared = sharedGame();
  const s = client ? (NET.remoteSettings || settings) : settings, md = MODES[s.mode] || MODES[settings.mode];
  const act = NET.lobby.filter(l => !l.away);
  const humans = shared ? humansIn(act) : localNames().length, cap = Math.min(md.players.max, MAX_PLAYERS);
  if (!client) fitSettings(Math.min(humans, cap));
  paintCfg(s, client, humans);
  // la scène : chacun posé au sol, moi devant ; les persos suivent la carte choisie
  const mapId = mapIdFor(s), skinFor = md.skinFor, skinOf = k => skinFor ? skinFor(k) : MAPS[mapId].skin;
  // tenues et couleurs : les mêmes qu'en partie (casier de chacun, couleur prise si elle est libre)
  const worn = wornList(), nBots = Math.max(0, Math.min(s.bots || 0, cap - humans)), cols = SEA.live ? colorsFor([...Array(Math.min(6, humans)).keys()].map(k => ({ worn: worn[k] })).concat(Array(Math.min(nBots, 6 - Math.min(6, humans))).fill({ bot: true }))) : PLAYER_DEFS, colOf = k => cols[Math.max(0, Math.min(cols.length - 1, k))] || PLAYER_DEFS[0];
  let people;
  if (NET.role) {
    const meI = host ? 0 : NET.me; let n = 0;   // numéro de joueur : seuls les présents comptent
    people = NET.lobby.flatMap((l, i) => devicePlayers(l).map((name, j) => {
      const k = l.away ? -1 : n++, d = colOf(k), st = STATE(l);
      return { name, color: k >= 0 ? d.color : '#8899aa', dark: k >= 0 ? d.dark : '#445566', skin: skinOf(Math.max(0, k)), look: lookFor(k >= 0 ? worn[k] : null, d, mapId), key: `${i}.${j}`, chef: i === 0 && j === 0 && shared, me: i === meI, state: shared ? st : 'none' };
    }));
  } else people = localNames().map((name, k) => { const d = colOf(k); return { name, color: d.color, dark: d.dark, skin: skinOf(k), look: lookFor(worn[k], d, mapId), key: `0.${k}`, me: true, state: 'none' }; });
  const bots = s.bots || 0, lvl = BOT_LVL[s.botLevel] ? BOT_LVL[s.botLevel].label : '';
  const botsShown = [...Array(Math.max(0, Math.min(bots, cap - humans))).keys()].map(j => { const k = humans + j, d = colOf(k); return { name: `Bot ${j + 1}`, color: d.color, dark: d.dark, skin: skinOf(k), bot: true, label: lvl, state: 'ok' }; });
  $('scrOnline').classList.toggle('crowd', people.length + botsShown.length > 3);   // à quatre et plus : la une se fait petite
  setStage($('onStage'), [...people.filter(e => e.me), ...people.filter(e => !e.me), ...botsShown], mapId);
  $('onPlayers').innerHTML = [...people, ...botsShown].map(e => `<li>${esc(e.name)}${e.chef ? ' (chef)' : ''}${e.bot ? ' : bot' : STATE_TXT[e.state] ? ' : ' + STATE_TXT[e.state] : ''}</li>`).join('');   // pour les lecteurs d'écran
  const off = client ? NET.lobby.slice(0, Math.max(0, NET.me)).filter(l => !l.away).reduce((a, l) => a + devicePlayers(l).length, 0) : 0;
  PEOPLE.list = people.filter(p => p.state !== 'bot' && !p.bot); localCols = cols; localWorn = worn; localMap = mapId; drawLocal(humans, cap, skinOf, off);
  // les bots s'ajoutent et se retirent ici (leur niveau se règle dans « La partie ») ; chez un ami, c'est le chef qui choisit
  $('dkBots').hidden = client || !!(md.free && md.free()); $('dkBots').classList.toggle('none', !bots);
  $('botN').innerHTML = bots ? `🤖 ${+bots}<u> bot${bots > 1 ? 's' : ''}</u>` : '🤖<u> Bot</u>';
  $('botLess').hidden = !bots; $('botMore').disabled = bots >= botRoom(md, humans, s);
  drawParty(s, md, mapId, bots, lvl, client);
  // tournoi en cours : manche et points bien en vue ; on peut l'arrêter (podium)
  const inTour = !!TOUR && TOUR.round > 0 && !TOUR.over && TOUR.round < TOUR.bestOf && s.format === 'tournament' && TOUR.sig === progSig(s) && humans + bots === TOUR.n;
  $('tourCard').hidden = !inTour; $('scrOnline').classList.toggle('inTour', inTour);
  if (inTour) $('tourCard').innerHTML = tourCardHTML() + (client ? '' : '<button class="link" data-stop>Arrêter le tournoi</button>');
  // les amis : code du salon, ou « Inviter des amis » ; « Rejoindre » reste possible
  $('onRoom').hidden = !NET.role; $('btnHost').hidden = !!NET.role;
  const chip = $('roomChip'), others = act.length - 1;
  chip.hidden = false; chip.innerHTML = NET.role ? `👥 Salon <b>${esc(NET.code)}</b>${others > 0 ? ` · ${others} ami${others > 1 ? 's' : ''}` : ' · Inviter ou rejoindre'}${host && NET.specs.length ? ` · 👁 ${NET.specs.length}` : ''}` : '👥 Inviter ou rejoindre un ami';
  $('onCodeShow').textContent = NET.code || '';
  $('btnCopy').hidden = $('btnRoomQr').hidden = !host; $('btnOut').hidden = !client; $('rmJoin').hidden = client; $('rmTi').hidden = !NET.role && NET.joining;
  $('rmTi').textContent = client ? `Tu es chez ${(NET.lobby[0] || {}).name || 'ton ami'}` : 'Inviter des amis'; $('rmSub').textContent = client ? 'Code du salon' : 'Ton code';
  $('rmNote').textContent = host ? 'Après l’envoi, reviens ici : quand tu quittes le jeu, ton téléphone le met en pause et tes amis attendent à la porte.' : '';
  $('btnHost').hidden = !!NET.role || !!NET.joining; $('btnJoin').hidden = !!NET.joining; $('btnJoinStop').hidden = !NET.joining; { const busy = !!NET.joining || /…$/.test(NET.status || ''); $('onStatus').classList.toggle('go', busy); $('onStatus').classList.toggle('ko', !busy && !NET.role); }
  $('btnLeave').hidden = !client;
  // le bouton principal : « Lancer la partie » sur cet écran, « Prêt ! » avec des amis
  const me = myEntry(), ready = !!(me && me.ready), tooMany = humans > cap, few = humans + bots < Math.max(md.players.min, isTour(s) ? tourMin(s) : 1);
  const go = $('btnReady');
  if (shared) { go.textContent = ready ? 'Pas prêt' : 'Prêt !'; go.classList.toggle('on', ready); go.disabled = !me || me.where === 'game'; }
  else { go.textContent = inTour ? `Jouer la manche ${TOUR.round + 1}` : settings.format === 'tournament' ? 'Lancer le tournoi' : 'Lancer la partie'; go.classList.remove('on'); go.disabled = tooMany || few; }
  const waitEnd = act.filter(l => l.where !== 'lobby').length, waitReady = act.filter(l => l.where === 'lobby' && !l.ready).length;
  $('onHint').textContent = NET.go ? `La partie commence dans ${NET.go}…`
    : tooMany ? `${md.name} se joue à ${cap} au plus : retire un joueur.`
    : few ? (client ? 'Il faut au moins 2 joueurs : le chef du salon peut ajouter un bot.' : 'Il faut au moins 2 joueurs : ajoute un joueur sur cet écran, un bot, ou invite un ami.')
    : !shared ? ''
    : client && /perdue|Reconnexion|reconnexion/.test(NET.status || '') ? NET.status
    : waitEnd ? `En attente de ${waitEnd} joueur${waitEnd > 1 ? 's' : ''} encore aux résultats.`
    : waitReady ? (waitReady === 1 && !ready ? 'Clique sur « Prêt ! » : on n’attend plus que toi.' : `En attente : ${waitReady} joueur${waitReady > 1 ? 's' : ''} pas encore prêt${waitReady > 1 ? 's' : ''}.`)
    : '';
  $('onHint').classList.toggle('go', !!NET.go);
  $('onStatus').textContent = NET.status || '';
}

// la partie en résumé, en bas à gauche
function drawParty(s, md, mapId, bots, lvl, client) {
  $('ptMode').textContent = md.name; $('ptEdit').textContent = client ? 'La partie du chef' : 'Modifier la partie';
  const t = md.time === 'neige' ? (s.snowT ? `course ${s.snowT / 60} min` : 'balade') : md.time === 'round' ? `${s.epRound} s / manche` : md.time ? `${Math.round(s.duration / 60 * 10) / 10} min`.replace('.', ',') : '';
  $('ptMap').textContent = [MAPS[mapId].name, t].filter(Boolean).join(' · ');
  $('ptBots').textContent = [bots ? `${bots} bot${bots > 1 ? 's' : ''} ${lvl.toLowerCase()}${bots > 1 ? 's' : ''}` : 'Sans bot', s.format === 'tournament' ? `tournoi en ${roundsOf(progOf(s))} manches` : ''].filter(Boolean).join(' · ');
  drawMini($('ptCv'), md.id, mapId); renderRecords();
}

// jeu en ligne impossible faute d'Internet : on le dit une fois par coupure, et le reste du jeu continue
let offTold = false;
export function offlineNote(force) {
  if (offTold && !force) return; offTold = true;
  toast(navigator.onLine ? '<b>Le serveur qui relie les joueurs ne répond pas.</b> Ta connexion va bien : réessaie dans un instant. Le reste du jeu marche.' : '<b>Pas de connexion Internet</b> : impossible de jouer en ligne. Tu peux jouer sur cet écran.', [], 9000);
}
// ouvre mon salon en ligne ; prévient si le réseau manque
// auto : ouverture toute seule à l'arrivée ; si elle rate, pas d'alerte (rien n'a été demandé) : on réessaie en silence
let again = 0, tries = 0;
async function openRoom(auto) {
  const ok = await hostRoom(mainName()); syncLocal();
  clearTimeout(again);
  if (ok || NET.role) { offTold = false; tries = 0; } else if (!auto) offlineNote(true);
  else again = setTimeout(() => { if (!NET.role && !NET.joining && document.querySelector('#scrOnline.on')) enterHome(); }, Math.min(120000, 15000 * 2 ** tries++));
  renderOnline(); return ok;
}

// « Lancer la partie » : sur cet écran (sans ami en ligne), avec les joueurs et les bots du salon
function launch() {
  if (sharedGame()) { const me = myEntry(); setReady(!(me && me.ready)); renderOnline(); return; }
  const n = localNames().length; fitSettings(n);
  if (settings.players < (isTour(settings) ? tourMin(settings) : MODES[settings.mode].players.min)) return;
  saveSettings(); startGame();
}

export function initOnline() {
  if (!Array.isArray(settings.localExtra)) settings.localExtra = [];
  menuHooks.changed = () => { if (NET.role === 'host') { hostResetReady(); hostCheckGo(); hostBroadcastLobby(); } renderOnline(); };
  menuHooks.padJoin = padJoin;
  menuHooks.toLobby = () => { if (NET.watch) { showWait(); return; } backToLobby(); showLobby(); };
  let crowd = 1;   // un ami entre pendant que l'hôte regarde son code : on passe au salon, où l'on se dit prêt
  NET.onChange = () => { renderWatch(); if (NET.watch) return; const n = NET.role === 'host' ? NET.lobby.length : 1; if (n > crowd && document.querySelector('#scrFriends.on') && !G) { toast(`<b>${esc(NET.lobby[n - 1].name || 'Ton ami')}</b> est entré dans ton salon`, [], 4000); show('scrOnline'); } crowd = n; if (document.querySelector('#scrOnline.on, #scrFriends.on')) renderOnline(); if (document.querySelector('#scrEnd.on')) renderEndReady(); };
  $('btnEndReady').onclick = toggleEndReady;
  initWatch();
  setNetHooks({
    watchWait: showWait, refusedFor, guestNewer,
    startLocal: () => startLocalGame(),
    endLocal: text => endGame(text, true),
    toLobby: () => showLobby(),
    toMenu: msg => { NET.status = msg; showLobby(); toast(esc(msg)); },
  });
  initSheets();
  initNews();
  $('btnParty').onclick = () => openSheet('shCfg');
  $('roomChip').onclick = () => show('scrFriends');
  // danse au salon : la mienne, vue par tous
  const danceMe = () => { if (!SEA.live) return; const k = NET.role === 'client' ? `${NET.me}.0` : '0.0'; if (NET.role) sendDance(); else danceNow(k); sfx.tap(); };
  $('btnDance').onclick = danceMe; NET.onDance = i => danceNow(`${i}.0`);
  onSeason(() => { localKey = ''; sendTag(); $('btnDance').hidden = !SEA.live; if (document.querySelector('#scrOnline.on')) renderOnline(); });
  $('btnDance').hidden = !SEA.live;
  $('dkPl').addEventListener('click', e => { if (e.target.closest('#btnAddLocal, #btnLessLocal')) onLocalEvent(e); else if (e.target.closest('.dk') && !e.target.closest('#btnDance')) openSheet('shLoc'); });
  for (const [id, d] of [['botLess', -1], ['botMore', 1]]) $(id).onclick = () => { settings.bots = Math.max(0, (settings.bots || 0) + d); saveSettings(); menuHooks.changed(); };
  $('tourCard').onclick = e => { if (e.target.closest('[data-stop]')) { if (NET.role) { setTOUR(null); menuHooks.changed(); } else showPodium(); } };
  $('tabs').onclick = e => { const b = e.target.closest('[data-go]'); if (b) show(b.dataset.go); };
  // la connexion coupe ou revient : on prévient, puis on rouvre le salon et les comptes tout seuls
  addEventListener('offline', () => { if (!G || G.net) offlineNote(); });
  addEventListener('online', () => { offTold = false; if (ACC.state === 'error') initAccount(); if (document.querySelector('#scrOnline.on')) enterHome(); });
  if (!navigator.onLine) offlineNote();
  $('onLocal').addEventListener('click', onLocalEvent);
  $('onLocal').addEventListener('change', onLocalEvent);
  $('onLocal').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
  $('btnReady').onclick = launch;
  // inviter des amis : le salon s'ouvre en ligne (avec un compte, il est déjà ouvert)
  $('btnHost').onclick = async () => { $('btnHost').disabled = true; await openRoom(); $('btnHost').disabled = false; };
  $('btnJoin').onclick = joinFriend;
  $('onCode').addEventListener('keydown', e => { if (e.key === 'Enter') joinFriend(); e.stopPropagation(); });
  // l'écran des amis : le salon s'ouvre tout seul, le code est là tout de suite (avec ou sans compte)
  showHooks.scrFriends = () => { renderOnline(); renderFriends(); syncFriends(); if (!NET.role && !NET.joining && !resuming && !autoBusy && navigator.onLine && !$('onCode').value) { autoBusy = true; openRoom(true).finally(() => { autoBusy = false; }); } };
  $('btnLeave').onclick = async () => { await leave(); NET.status = ''; showLobby(); enterHome(); };   // retour dans son propre salon
  $('btnNetTest').onclick = async () => {
    $('btnNetTest').disabled = true; $('onNetTest').textContent = 'Test en cours…';
    try { const r = await testNetwork(); $('onNetTest').textContent = r.text + (r.types ? ` (${r.types.join(', ') || 'rien'})` : ''); } catch (e) { $('onNetTest').textContent = 'Test impossible : ' + e.message; }
    $('btnNetTest').disabled = false;
  };
  const inviteUrl = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?salon=${NET.code}${NET_KIND === 'local' ? '&net=local' : ''}`;
  $('btnRoomQr').onclick = () => qrModal(inviteUrl(), `Rejoindre le salon ${NET.code}`, 'Scanne-le avec un téléphone pour rejoindre la partie directement.', `qr-salon-${NET.code}.png`);
  $('btnOut').onclick = () => $('btnLeave').click();
  $('btnJoinStop').onclick = async () => { await leave(true); NET.joining = false; NET.status = ''; $('btnJoin').disabled = false; enterHome(); };
  $('btnCopy').onclick = async () => {
    const url = inviteUrl();
    // sur téléphone, le menu de partage s'ouvre par-dessus le jeu : on peut envoyer le lien sans le mettre en pause
    if (navigator.share && matchMedia('(pointer: coarse)').matches) try { await navigator.share({ title: 'Loup de mer', text: `Viens jouer à Loup de mer avec moi ! Code : ${NET.code}`, url }); return; } catch (e) { if (e && e.name === 'AbortError') return; }
    try { await navigator.clipboard.writeText(url); $('btnCopy').textContent = 'Lien copié !'; } catch (e) { $('btnCopy').textContent = url; }
    setTimeout(() => { $('btnCopy').textContent = 'Envoyer le lien'; }, 2500);
  };
  showHooks.scrOnline = enterHome;
  // lien d'invitation : ?salon=CODE rejoint directement le salon de l'ami
  const code = new URLSearchParams(location.search).get('salon');
  const back = loadRoom(10 * 60000);   // la page a été quittée ou rechargée : on retourne dans son salon
  if (back && (!code || code.toUpperCase() === back.code)) resumeRoom(back);
  else if (code) { $('onCode').value = code.toUpperCase(); setTimeout(() => { if (document.querySelector('#scrOnline.on')) show('scrFriends'); joinFriend(); }, 0); }   // sur l'écran Amis, on voit où en est la connexion
}
let resuming = false;
async function resumeRoom(r) {
  $('onCode').value = r.role === 'client' ? r.code : '';
  resuming = true; showLobby();
  const ok = r.role === 'host' ? await hostRoom(r.name, r.code) : await joinRoom(r.code, r.name, r.token);
  resuming = false;
  if (!ok) { saveRoom(null); NET.status = `Le salon ${r.code} n’est plus joignable. ` + (NET.status || ''); }
  else syncLocal();
  $('onCode').value = '';
  if (!ok) enterHome(); else renderOnline();
}
// à l'arrivée dans le salon : avec un compte, il s'ouvre tout seul en ligne (s'il ne l'est pas déjà)
let autoBusy = false;
export async function enterHome() {
  renderOnline();
  if (!lobbyHome() || NET.role || NET.joining || autoBusy || resuming) return;
  autoBusy = true;
  try { if (navigator.onLine) await openRoom(true); else offlineNote(); } finally { autoBusy = false; }
}
const joinFriend = () => joinCode($('onCode').value.trim().toUpperCase());
// rejoindre un salon (code tapé, lien, ou bouton « Rejoindre » d'un ami) : une fois dedans, on arrive au salon
export const PEOPLE = { list: [] };   // ceux du salon (avec leur tenue), pour le coin du feu
export async function joinCode(code) {
  if (code.length < 4) { NET.status = 'Entre le code du salon de ton ami.'; renderOnline(); return false; }
  if (code === NET.code) { show('scrOnline'); return true; }
  if (!navigator.onLine) { offlineNote(true); return false; }
  $('btnJoin').disabled = true; closeToast();
  const ok = await joinRoom(code, mainName()), why = NET.status;   // quitte d'abord son propre salon
  $('btnJoin').disabled = false; $('onCode').value = '';
  if (ok) { syncLocal(); show('scrOnline'); syncFriends(); return true; }
  if (!document.querySelector('#scrFriends.on')) toast(esc(why || 'Salon injoignable.'), [], 9000);
  if (lobbyHome() && !NET.role) await hostRoom(mainName());   // on retrouve son propre salon
  NET.status = why; renderOnline(); return false;
}
export const inOnlineGame = () => !!(G && G.net);
