import { $ } from '../core/util.js';
import { ACC, provisional } from '../account/account.js';
import { BOT_LVL } from '../bots/bots.js';
import { G, setG, settings } from '../core/state.js';
import { MAPS } from '../maps/index.js';
import { MAX_PLAYERS, PLAYER_DEFS } from '../core/config.js';
import { MODES } from '../modes/index.js';
import { NET, backToLobby, devicePlayers, hostBroadcastLobby, hostCheckGo, hostResetReady, hostRoom, humansIn, joinRoom, leave, setExtra, setNetHooks, setReady } from '../net/session.js';
import { NET_KIND } from '../net/transport.js';
import { SEATS, seatHTML } from '../account/seats.js';
import { chooseDevice, deviceHTML, fitSettings, flashCard, menuHooks, paintCfg } from './menu.js';
import { connectedPads } from '../input/gamepad.js';
import { deviceOf, hideTouch } from '../input/index.js';
import { drawSkin } from '../render/skins.js';
import { endGame, startGame, startLocalGame } from '../game/game.js';
import { loadRoom, saveRoom, saveSettings } from '../core/storage.js';
import { lobbyHome } from './home.js';
import { mapIdFor } from '../modes/common.js';
import { qrModal } from './install.js';
import { setStage } from './stage.js';
import { show, showHooks } from './screens.js';
import { testNetwork } from '../net/ice.js';
// Le salon : l'écran d'accueil de tout le monde, avec ou sans compte.
// - Réglages de la partie à gauche : chacun règle les siens ; dans le salon d'un ami, on voit ceux du chef.
// - Au centre, la scène (les persos sur leurs flaques) et les joueurs de cet écran : J1, puis ceux qu'on ajoute,
//   chacun avec ses commandes (clavier, manette, tactile) et, s'il a un compte, sa place (code à 6 chiffres).
// - À droite, la carte et les amis : « Inviter des amis » ouvre le salon en ligne (code, lien, QR), « Rejoindre ».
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
  const on = !!(NET.role && sharedGame()), b = $('btnEndReady'), p = $('endReady');
  b.hidden = p.hidden = !on;
  $('endHint').textContent = on ? 'Entrée : prêt pour la suivante' : 'Entrée pour rejouer';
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
let localKey = '';
function drawLocal(humans, cap, skinOf, off) {
  const box = $('onLocal');
  const names = localNames().slice(0, 1 + (NET.role ? maxExtra() : MAX_PLAYERS - 1));
  const canAdd = names.length - 1 < maxExtra() && humans < cap && !(NET.role && myEntry() && myEntry().where !== 'lobby');
  const seats = ACC.on && !sharedGame();   // les places avec compte (J2, J3…) comptent pour les parties sur cet écran
  const key = JSON.stringify([names, names.map((_, k) => deviceOf(k)), connectedPads(), canAdd, seats, Object.keys(SEATS), account(), skinOf(off), skinOf(off + 1), NET.role, off]);
  const typing = document.activeElement && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  if (key === localKey || typing) return;
  localKey = key;
  box.innerHTML = `<div class="locHead">Sur cet écran</div>` + names.map((nm, k) => {
    // couleur : celle de sa place dans la partie (chez un ami, ses joueurs viennent après ceux du chef…) ;
    // les touches restent celles de J1, J2… de cet écran
    const d = PLAYER_DEFS[k], col = PLAYER_DEFS[Math.min(5, off + k)], fixed = k === 0 ? account() : !!SEATS[k];   // pseudo du compte : pas modifiable ici
    return `<div class="lc" data-lc="${k}" style="--c:${col.color}">
      <canvas width="64" height="56" data-sk="${k}"></canvas>
      <div class="lcMain">${fixed ? `<b class="lcName">${esc(k === 0 ? nm : SEATS[k].pseudo)}</b>` : `<input class="lcName" data-name="${k}" maxlength="13" value="${esc(nm)}" aria-label="Nom du joueur ${k + 1}"${NET.role === 'client' && k === 0 ? ' readonly' : ''}>`}
        ${seats ? seatHTML(k, names.length) : ''}</div>
      <div class="lcDev">${deviceHTML(k, d)}</div>
      ${k ? `<button class="ghost x" data-del="${k}" aria-label="Retirer ce joueur">✕</button>` : '<span class="x"></span>'}</div>`;
  }).join('') + (canAdd ? `<button class="ghost addLocal" id="btnAddLocal">+ Joueur sur cet écran</button>` : '');
  box.querySelectorAll('canvas[data-sk]').forEach(cv => { const k = off + +cv.dataset.sk, d = PLAYER_DEFS[Math.min(5, k)], c = cv.getContext('2d'); c.scale(2, 2); c.translate(16, 25); drawSkin(c, skinOf(k), d.color, d.dark, 1, { sx: 0.95, sy: 0.95 }); });
}
function onLocalEvent(e) {
  const t = e.target, ex = [...(settings.localExtra || [])];
  const done = () => { settings.localExtra = ex; saveSettings(); localKey = ''; syncLocal(); renderOnline(); };
  if (e.type === 'click') {
    if (t.id === 'btnAddLocal') { ex.push(''); return done(); }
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
  // la scène : chacun sur sa flaque, moi devant ; les persos suivent la carte choisie
  const mapId = mapIdFor(s), skinFor = md.skinFor, skinOf = k => skinFor ? skinFor(k) : MAPS[mapId].skin;
  let people;
  if (NET.role) {
    const meI = host ? 0 : NET.me; let n = 0;   // numéro de joueur : seuls les présents comptent
    people = NET.lobby.flatMap((l, i) => devicePlayers(l).map((name, j) => {
      const k = l.away ? -1 : n++, d = PLAYER_DEFS[Math.max(0, Math.min(5, k))], st = STATE(l);
      return { name, color: k >= 0 ? d.color : '#8899aa', dark: k >= 0 ? d.dark : '#445566', skin: skinOf(Math.max(0, k)), chef: i === 0 && j === 0 && shared, me: i === meI, state: shared ? st : 'none' };
    }));
  } else people = localNames().map((name, k) => { const d = PLAYER_DEFS[k]; return { name, color: d.color, dark: d.dark, skin: skinOf(k), me: true, state: 'none' }; });
  const bots = s.bots || 0, lvl = BOT_LVL[s.botLevel] ? BOT_LVL[s.botLevel].label : '';
  const botsShown = [...Array(Math.max(0, Math.min(bots, cap - humans))).keys()].map(j => { const k = humans + j, d = PLAYER_DEFS[k]; return { name: `Bot ${j + 1}`, color: d.color, dark: d.dark, skin: skinOf(k), bot: true, label: lvl, state: 'ok' }; });
  setStage($('onStage'), [...people.filter(e => e.me), ...people.filter(e => !e.me), ...botsShown], mapId);
  $('onPlayers').innerHTML = [...people, ...botsShown].map(e => `<li>${esc(e.name)}${e.chef ? ' (chef)' : ''}${e.bot ? ' : bot' : STATE_TXT[e.state] ? ' : ' + STATE_TXT[e.state] : ''}</li>`).join('');   // pour les lecteurs d'écran
  const off = client ? NET.lobby.slice(0, Math.max(0, NET.me)).filter(l => !l.away).reduce((a, l) => a + devicePlayers(l).length, 0) : 0;
  drawLocal(humans, cap, skinOf, off);
  // les amis : code du salon, ou « Inviter des amis » ; « Rejoindre » reste possible
  $('onRoom').hidden = !NET.role; $('btnHost').hidden = !!NET.role;
  $('onCodeShow').textContent = NET.code || '';
  $('btnCopy').hidden = $('btnRoomQr').hidden = !host;
  $('btnLeave').hidden = !client;
  // le bouton principal : « Lancer la partie » sur cet écran, « Prêt ! » avec des amis
  const me = myEntry(), ready = !!(me && me.ready), tooMany = humans > cap, few = humans + bots < md.players.min;
  const go = $('btnReady');
  if (shared) { go.textContent = ready ? 'Pas prêt' : 'Prêt !'; go.classList.toggle('on', ready); go.disabled = !me || me.where === 'game'; }
  else { go.textContent = settings.format === 'tournament' ? 'Lancer le tournoi' : 'Lancer la partie'; go.classList.remove('on'); go.disabled = tooMany || few; }
  const waitEnd = act.filter(l => l.where !== 'lobby').length, waitReady = act.filter(l => l.where === 'lobby' && !l.ready).length;
  $('onHint').textContent = NET.go ? `La partie commence dans ${NET.go}…`
    : tooMany ? `${md.name} se joue à ${cap} au plus : retire un joueur.`
    : few ? (client ? 'Il faut au moins 2 joueurs : le chef du salon peut ajouter un bot.' : 'Il faut au moins 2 joueurs : ajoute un joueur sur cet écran, un bot, ou invite un ami.')
    : !shared ? ''
    : waitEnd ? `En attente de ${waitEnd} joueur${waitEnd > 1 ? 's' : ''} encore aux résultats.`
    : waitReady ? (waitReady === 1 && !ready ? 'Clique sur « Prêt ! » : on n’attend plus que toi.' : `En attente : ${waitReady} joueur${waitReady > 1 ? 's' : ''} pas encore prêt${waitReady > 1 ? 's' : ''}.`)
    : '';
  $('onHint').classList.toggle('go', !!NET.go);
  $('onStatus').textContent = NET.status || '';
}

// « Lancer la partie » : sur cet écran (sans ami en ligne), avec les joueurs et les bots du salon
function launch() {
  if (sharedGame()) { const me = myEntry(); setReady(!(me && me.ready)); renderOnline(); return; }
  const n = localNames().length; fitSettings(n);
  if (settings.players < MODES[settings.mode].players.min) return;
  saveSettings(); startGame();
}

export function initOnline() {
  if (!Array.isArray(settings.localExtra)) settings.localExtra = [];
  menuHooks.changed = () => { if (NET.role === 'host') { hostResetReady(); hostCheckGo(); hostBroadcastLobby(); } renderOnline(); };
  menuHooks.padJoin = padJoin;
  menuHooks.toLobby = () => { backToLobby(); showLobby(); };
  NET.onChange = () => { if (document.querySelector('#scrOnline.on')) renderOnline(); if (document.querySelector('#scrEnd.on')) renderEndReady(); };
  $('btnEndReady').onclick = toggleEndReady;
  setNetHooks({
    startLocal: () => startLocalGame(),
    endLocal: text => endGame(text, true),
    toLobby: () => showLobby(),
    toMenu: msg => { NET.status = msg; showLobby(); },
  });
  $('onLocal').addEventListener('click', onLocalEvent);
  $('onLocal').addEventListener('change', onLocalEvent);
  $('onLocal').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
  $('btnReady').onclick = launch;
  // inviter des amis : le salon s'ouvre en ligne (avec un compte, il est déjà ouvert)
  $('btnHost').onclick = async () => { $('btnHost').disabled = true; await hostRoom(mainName()); syncLocal(); $('btnHost').disabled = false; renderOnline(); };
  $('btnJoin').onclick = joinFriend;
  $('onCode').addEventListener('keydown', e => { if (e.key === 'Enter') joinFriend(); e.stopPropagation(); });
  $('btnLeave').onclick = async () => { await leave(); NET.status = ''; showLobby(); enterHome(); };   // retour dans son propre salon
  $('btnNetTest').onclick = async () => {
    $('btnNetTest').disabled = true; $('onNetTest').textContent = 'Test en cours…';
    try { const r = await testNetwork(); $('onNetTest').textContent = r.text + (r.types ? ` (${r.types.join(', ') || 'rien'})` : ''); } catch (e) { $('onNetTest').textContent = 'Test impossible : ' + e.message; }
    $('btnNetTest').disabled = false;
  };
  const inviteUrl = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?salon=${NET.code}${NET_KIND === 'local' ? '&net=local' : ''}`;
  $('btnRoomQr').onclick = () => qrModal(inviteUrl(), `Rejoindre le salon ${NET.code}`, 'Scanne-le avec un téléphone pour rejoindre la partie directement.', `qr-salon-${NET.code}.png`);
  $('btnCopy').onclick = async () => {
    const url = inviteUrl();
    try { await navigator.clipboard.writeText(url); $('btnCopy').textContent = 'Lien copié !'; } catch (e) { $('btnCopy').textContent = url; }
    setTimeout(() => { $('btnCopy').textContent = 'Copier le lien'; }, 2500);
  };
  showHooks.scrOnline = enterHome;
  // lien d'invitation : ?salon=CODE rejoint directement le salon de l'ami
  const code = new URLSearchParams(location.search).get('salon');
  const back = loadRoom(10 * 60000);   // la page a été quittée ou rechargée : on retourne dans son salon
  if (back && (!code || code.toUpperCase() === back.code)) resumeRoom(back);
  else if (code) { $('onCode').value = code.toUpperCase(); setTimeout(joinFriend, 0); }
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
  if (!lobbyHome() || NET.role || autoBusy || resuming) return;
  autoBusy = true;
  try { await hostRoom(mainName()); syncLocal(); } finally { autoBusy = false; }
  renderOnline();
}
async function joinFriend() {
  const code = $('onCode').value.trim().toUpperCase();
  if (code.length < 4) { NET.status = 'Entre le code du salon de ton ami.'; renderOnline(); return; }
  if (code === NET.code) return;
  $('btnJoin').disabled = true;
  const ok = await joinRoom(code, mainName());   // quitte d'abord son propre salon
  $('btnJoin').disabled = false; $('onCode').value = '';
  if (ok) syncLocal();
  if (!ok) enterHome(); else renderOnline();
}
export const inOnlineGame = () => !!(G && G.net);
