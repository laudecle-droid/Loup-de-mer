import { $ } from '../core/util.js';
import { ACC, provisional } from '../account/account.js';
import { BOT_LVL } from '../bots/bots.js';
import { G, setG, settings } from '../core/state.js';
import { HOME, lobbyHome } from './home.js';
import { MAPS } from '../maps/index.js';
import { MAX_PLAYERS, PLAYER_DEFS } from '../core/config.js';
import { MODES, MODE_LIST } from '../modes/index.js';
import { NET, devicePlayers, hostBroadcastLobby, hostCheckGo, hostResetReady, hostRoom, humansIn, joinRoom, leave, setExtra, setNetHooks, setReady } from '../net/session.js';
import { NET_KIND } from '../net/transport.js';
import { endGame, startLocalGame } from '../game/game.js';
import { hideTouch } from '../input/index.js';
import { isTouchDevice } from '../input/touch.js';
import { loadRoom, saveRoom, saveSettings } from '../core/storage.js';
import { mapIdFor } from '../modes/common.js';
import { qrModal } from './install.js';
import { setStage } from './stage.js';
import { show, showHooks } from './screens.js';
import { testNetwork } from '../net/ice.js';
// Écran « Jouer en ligne » : créer un salon ou en rejoindre un avec un code, puis lancer la partie.
// L'hôte choisit le mode, la carte, la durée et les bots ; les invités voient ces choix en direct.

const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const opts = (list, sel) => list.map(([v, t]) => `<option value="${esc(v)}"${String(v) === String(sel) ? ' selected' : ''}>${esc(t)}</option>`).join('');

export function showLobby() { setG(null); hideTouch(); show('scrOnline'); renderOnline(); }

function timeChoices(md) { return md.time === 'round' ? [[30, '30 s'], [45, '45 s'], [60, '1 min']] : [[60, '1 min'], [120, '2 min'], [180, '3 min'], [240, '4 min'], [300, '5 min']]; }
function summary(s) {
  const md = MODES[s.mode]; if (!md) return '';
  const t = md.time === 'round' ? `${s.epRound} s par manche` : md.time ? `${s.duration / 60} min` : '';
  return [md.name, MAPS[mapIdFor(s)].name, t, s.bots ? `${s.bots} bot${s.bots > 1 ? 's' : ''} ${BOT_LVL[s.botLevel] ? BOT_LVL[s.botLevel].label : ''}` : ''].filter(Boolean).join(' · ');
}
// « Sur cet écran » : les joueurs ajoutés sur cet appareil (nom et commandes de chacun) ; redessiné seulement
// quand ça change et qu'on n'est pas en train d'écrire un nom (sinon chaque message du salon effaçait la saisie)
let localsKey = '';
const DEV_LBL = { kb: 'Clavier', pad: 'Manette', touch: 'Tactile' };
function devOf(k) { const d = (settings.devices && settings.devices[k]) || 'kb'; return d.startsWith('pad') ? 'pad' : d === 'touch' ? 'touch' : 'kb'; }
function drawLocals(me, humans, cap) {
  const box = $('onLocal'); if (!box) return;
  const extra = (me && me.extra) || [], names = me ? devicePlayers(me) : [];
  const can = !!me && extra.length < 3 && humans < cap && me.where === 'lobby';
  const key = JSON.stringify([names, extra.length ? names.map((_, k) => devOf(k)) : [], can]);
  const typing = document.activeElement && box.contains(document.activeElement) && document.activeElement.tagName === 'INPUT';
  if (key === localsKey || typing) return;
  localsKey = key;
  const devSel = k => `<select data-dev="${k}" aria-label="Commandes">${['kb', 'pad'].concat(isTouchDevice() ? ['touch'] : []).map(d => `<option value="${d}" ${devOf(k) === d ? 'selected' : ''}>${DEV_LBL[d]}${d === 'kb' ? ' ' + PLAYER_DEFS[k].labels.join(' ') : ''}</option>`).join('')}</select>`;
  box.innerHTML = (extra.length ? `<div class="locHead">Sur cet écran</div>` + names.map((nm, k) => `<div class="locRow" style="--c:${PLAYER_DEFS[Math.min(5, k)].color}">
      ${k === 0 ? `<b>${esc(nm)}</b>` : `<input data-name="${k}" maxlength="13" value="${esc(nm)}" aria-label="Nom du joueur">`}${devSel(k)}
      ${k ? `<button class="ghost x" data-del="${k}" aria-label="Retirer ce joueur">✕</button>` : '<span class="x"></span>'}</div>`).join('') : '')
    + (can ? `<button class="ghost" id="btnAddLocal">+ Joueur sur cet écran</button>` : '');
}
function onLocalsEvent(e) {
  const me = NET.lobby[NET.role === 'host' ? 0 : NET.me]; if (!me) return;
  const extra = [...(me.extra || [])], t = e.target;
  if (t.id === 'btnAddLocal') { extra.push(''); setExtra(extra); localsKey = ''; return; }
  if (t.dataset.del) { extra.splice(+t.dataset.del - 1, 1); setExtra(extra); localsKey = ''; return; }
  if (e.type === 'change' && t.dataset.name) { extra[+t.dataset.name - 1] = t.value; setExtra(extra); localsKey = ''; return; }
  if (e.type === 'change' && t.dataset.dev) { const k = +t.dataset.dev; settings.devices = settings.devices || []; settings.devices[k] = t.value; saveSettings(); localsKey = ''; renderOnline(); }
}
// Fin de partie en ligne : « Prêt ! » directement sur les résultats ; quand tous les présents sont prêts
// (aux résultats ou au salon), la partie suivante part pour tout le monde sans repasser par le salon
export function toggleEndReady() { const me = NET.lobby[NET.role === 'host' ? 0 : NET.me]; setReady(!(me && me.ready)); renderEndReady(); }
export function renderEndReady() {
  const on = !!NET.role, b = $('btnEndReady'), p = $('endReady');
  b.hidden = p.hidden = !on;
  $('endHint').textContent = on ? 'Entrée : prêt pour la suivante' : 'Entrée pour rejouer';
  if (!on) return;
  const me = NET.lobby[NET.role === 'host' ? 0 : NET.me], act = NET.lobby.filter(l => !l.away);
  const ready = !!(me && me.ready), n = act.filter(l => l.ready).length;
  b.textContent = ready ? 'Pas prêt' : 'Prêt !'; b.classList.toggle('big', !ready); b.classList.toggle('ghost', ready); b.classList.toggle('on', ready);
  const names = act.filter(l => !l.ready).map(l => esc(l.name));
  p.innerHTML = NET.go ? `<b>La partie suivante commence dans ${NET.go}…</b>`
    : `Prêts : <b>${n}/${act.length}</b>` + (names.length ? ` · on attend ${names.join(', ')}` : '');
  p.classList.toggle('go', !!NET.go);
}
const STATE_TXT = { ok: 'prêt', wait: 'pas prêt', end: 'aux résultats', away: 'reconnexion' };
const STATE = l => l.away ? ['Reconnexion…', 'away'] : l.where === 'game' ? ['En partie', 'end'] : l.where === 'end' ? ['Aux résultats', 'end'] : l.ready ? ['Prêt', 'ok'] : ['Pas prêt', 'wait'];
export function renderOnline() {
  const inRoom = !!NET.role, home = lobbyHome();
  $('scrOnline').classList.toggle('home', home);
  $('onHead').textContent = home ? 'Ton salon' : 'Jouer en ligne';
  $('onSide').hidden = !home;
  $('onStart').hidden = inRoom; $('onLobby').hidden = !inRoom;
  document.querySelector('.onName').hidden = inRoom;   // dans le salon, ton nom est au-dessus de ton perso
  $('btnOnBack').hidden = inRoom;   // dans un salon, on en sort par « Quitter le salon » (pas par mégarde)
  if (home) $('btnOnBack').hidden = true;   // c'est l'accueil : rien derrière
  $('onStatus').textContent = NET.status || '';
  if (!inRoom) return;
  $('onCodeShow').textContent = NET.code;
  const host = NET.role === 'host', s = host ? settings : (NET.remoteSettings || settings), md = MODES[s.mode] || MODES[settings.mode];
  const act = NET.lobby.filter(l => !l.away), humans = humansIn(act), max = md.players.max, bots = s.bots || 0;
  const meI = host ? 0 : NET.me, me = NET.lobby[meI];
  // la scène : chacun sur sa flaque, moi devant ; les persos suivent la carte choisie
  const mapId = mapIdFor(s), skinFor = MODES[s.mode] && MODES[s.mode].skinFor, skinOf = k => skinFor ? skinFor(k) : MAPS[mapId].skin;
  let n = 0;   // numéro de joueur : seuls les présents comptent ; chaque appareil apporte ses joueurs (principal + ajoutés)
  const people = NET.lobby.flatMap((l, i) => devicePlayers(l).map((name, j) => {
    const k = l.away ? -1 : n++, d = PLAYER_DEFS[Math.max(0, Math.min(5, k))];
    return { name, color: k >= 0 ? d.color : '#8899aa', dark: k >= 0 ? d.dark : '#445566', skin: skinOf(Math.max(0, k)), chef: i === 0 && j === 0, me: i === meI, main: j === 0, state: STATE(l)[1] === 'ok' ? 'ok' : l.away ? 'away' : l.where !== 'lobby' ? 'end' : 'wait' };
  }));
  const lvl = BOT_LVL[s.botLevel] ? BOT_LVL[s.botLevel].label : '';
  const botsShown = [...Array(Math.max(0, Math.min(bots, max - humans))).keys()].map(j => { const k = humans + j, d = PLAYER_DEFS[k]; return { name: `Bot ${j + 1}`, color: d.color, dark: d.dark, skin: skinOf(k), bot: true, label: lvl, state: 'ok' }; });
  const mine = people.filter(e => e.me);
  setStage($('onStage'), [...mine, ...people.filter(e => !e.me), ...botsShown], mapId);
  $('onPlayers').innerHTML = [...people, ...botsShown].map(e => `<li>${esc(e.name)}${e.chef ? ' (chef)' : ''} : ${e.bot ? 'bot' : STATE_TXT[e.state]}</li>`).join('');   // pour les lecteurs d'écran
  drawLocals(me, humans, Math.min(max, MAX_PLAYERS));
  $('onHostCfg').hidden = !host; $('onGuestCfg').hidden = host;
  if (host) {
    const maxBots = Math.max(0, max - humans);   // les places libres (et non « joueurs locaux − 1 »)
    if (bots > maxBots) settings.bots = maxBots;
    $('onMode').innerHTML = opts(MODE_LIST.map(m => [m.id, m.name]), settings.mode);
    $('onMap').innerHTML = opts(md.maps.map(id => [id, MAPS[id].name]), mapIdFor(settings));
    $('onMap').disabled = md.maps.length < 2;
    $('onTime').innerHTML = opts(timeChoices(md), md.time === 'round' ? settings.epRound : settings.duration);
    $('onTime').disabled = !md.time;
    $('onBots').innerHTML = opts([...Array(maxBots + 1).keys()].map(k => [k, k ? String(k) : 'Aucun']), settings.bots || 0);
    $('onBots').disabled = !maxBots;
    $('onLevel').innerHTML = opts(Object.entries(BOT_LVL).map(([k, v]) => [k, v.label]), settings.botLevel);
    $('onLevel').disabled = !settings.bots;
  } else $('onGuestCfg').textContent = NET.remoteSettings ? summary(NET.remoteSettings) : '';
  // bouton « Prêt » : la partie part toute seule quand tous les joueurs présents sont prêts
  const ready = !!(me && me.ready), tooMany = humans > max, few = humans + (s.bots || 0) < md.players.min;
  const waitEnd = act.filter(l => l.where !== 'lobby').length, waitReady = act.filter(l => l.where === 'lobby' && !l.ready).length;
  $('btnReady').textContent = ready ? 'Pas prêt' : 'Prêt !';
  $('btnReady').classList.toggle('on', ready);
  $('btnReady').disabled = !me || me.where === 'game';
  $('onHint').textContent = NET.go ? `La partie commence dans ${NET.go}…`
    : tooMany ? `${md.name} se joue à ${max} au plus.`
    : few ? (host ? 'Il faut au moins 2 joueurs : attends un ami ou ajoute un bot.' : "Il faut au moins 2 joueurs : le chef du salon peut ajouter un bot.")
    : waitEnd ? `En attente de ${waitEnd} joueur${waitEnd > 1 ? 's' : ''} encore aux résultats.`
    : waitReady ? (waitReady === 1 && !ready ? 'Clique sur « Prêt ! » : on n’attend plus que toi.' : `En attente : ${waitReady} joueur${waitReady > 1 ? 's' : ''} pas encore prêt${waitReady > 1 ? 's' : ''}.`)
    : '';
  $('onHint').classList.toggle('go', !!NET.go);
  $('btnLeave').textContent = host ? 'Fermer le salon' : 'Quitter le salon';
  $('btnLeave').hidden = home && host && NET.lobby.length < 2;   // seul dans son propre salon : rien à quitter
}

export function initOnline() {
  NET.onChange = () => { if (document.querySelector('#scrOnline.on')) renderOnline(); if (document.querySelector('#scrEnd.on')) renderEndReady(); };
  $('btnEndReady').onclick = toggleEndReady;
  setNetHooks({
    startLocal: () => startLocalGame(),
    endLocal: text => endGame(text, true),
    toLobby: () => showLobby(),
    toMenu: msg => { NET.status = msg; showLobby(); },
  });
  $('onName').value = settings.netName || '';
  const name = () => { const n = $('onName').value.trim().slice(0, 13) || 'Joueur'; settings.netName = n; saveSettings(); return n; };
  $('btnHost').onclick = async () => { $('btnHost').disabled = true; await hostRoom(name()); $('btnHost').disabled = false; renderOnline(); };
  $('btnJoin').onclick = async () => {
    const code = $('onCode').value.trim().toUpperCase(); if (code.length < 4) { NET.status = 'Entre le code du salon.'; renderOnline(); return; }
    $('btnJoin').disabled = true; await joinRoom(code, name()); $('btnJoin').disabled = false; renderOnline();
  };
  $('btnNetTest').onclick = async () => {
    $('btnNetTest').disabled = true; $('onNetTest').textContent = 'Test en cours…';
    try { const r = await testNetwork(); $('onNetTest').textContent = r.text + (r.types ? ` (${r.types.join(', ') || 'rien'})` : ''); } catch (e) { $('onNetTest').textContent = 'Test impossible : ' + e.message; }
    $('btnNetTest').disabled = false;
  };
  $('onCode').addEventListener('keydown', e => { if (e.key === 'Enter') $('btnJoin').click(); e.stopPropagation(); });
  $('onName').addEventListener('keydown', e => e.stopPropagation());
  $('btnLeave').onclick = async () => { await leave(); NET.status = ''; show('scrMenu'); };   // quitter le salon : retour à l'accueil (connecté : un salon neuf)
  $('btnOnBack').onclick = async () => { await leave(true); NET.status = ''; show('scrMenu'); };
  $('btnLocal').onclick = goLocal;
  $('onLocal').addEventListener('click', onLocalsEvent);
  $('onLocal').addEventListener('change', onLocalsEvent);
  $('onLocal').addEventListener('keydown', e => { e.stopPropagation(); if (e.key === 'Enter') e.target.blur(); });
  $('btnJoin2').onclick = joinFriend;
  $('onCode2').addEventListener('keydown', e => { if (e.key === 'Enter') joinFriend(); e.stopPropagation(); });
  showHooks.scrOnline = enterHome;
  // menu habituel d'un joueur connecté : « 🌐 En ligne » devient le retour vers son salon
  $('btnOnline').onclick = () => {
    if (ACC.prof && !provisional(ACC.prof.pseudo)) { HOME.local = false; show('scrMenu'); return; }
    NET.status = NET_KIND === 'local' ? 'Mode test (même navigateur).' : ''; showLobby();
  };
  $('btnReady').onclick = () => { const me = NET.lobby[NET.role === 'host' ? 0 : NET.me]; setReady(!(me && me.ready)); renderOnline(); };
  const inviteUrl = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?salon=${NET.code}${NET_KIND === 'local' ? '&net=local' : ''}`;
  $('btnRoomQr').onclick = () => qrModal(inviteUrl(), `Rejoindre le salon ${NET.code}`, 'Scanne-le avec un téléphone pour rejoindre la partie directement.', `qr-salon-${NET.code}.png`);
  $('btnCopy').onclick = async () => {
    const url = inviteUrl();
    try { await navigator.clipboard.writeText(url); $('btnCopy').textContent = 'Lien copié !'; } catch (e) { $('btnCopy').textContent = url; }
    setTimeout(() => { $('btnCopy').textContent = 'Copier le lien'; }, 2500);
  };
  // seul le chef du salon change les réglages ; chaque changement remet tout le monde « pas prêt »
  const cfg = (id, f) => $(id).addEventListener('change', e => { if (NET.role !== 'host') return; f(e.target.value); saveSettings(); hostResetReady(); renderOnline(); hostCheckGo(); hostBroadcastLobby(); });
  cfg('onMode', v => { settings.mode = v; });
  cfg('onMap', v => { settings.map = v; });
  cfg('onTime', v => { if (MODES[settings.mode].time === 'round') settings.epRound = +v; else settings.duration = +v; });
  cfg('onBots', v => { settings.bots = +v; });
  cfg('onLevel', v => { settings.botLevel = v; });
  // lien d'invitation : ?salon=CODE ouvre directement l'écran pour rejoindre
  const code = new URLSearchParams(location.search).get('salon');
  const back = loadRoom(10 * 60000);   // la page a été quittée ou rechargée : on retourne dans son salon
  if (back && (!code || code.toUpperCase() === back.code)) resumeRoom(back);
  else if (code) { $('onCode').value = code.toUpperCase(); NET.status = 'Choisis ton pseudo puis « Rejoindre ».'; showLobby(); }
}
let resuming = false;
async function resumeRoom(r) {
  $('onName').value = r.name || $('onName').value; $('onCode').value = r.code;
  resuming = true; showLobby();
  const ok = r.role === 'host' ? await hostRoom(r.name, r.code) : await joinRoom(r.code, r.name, r.token);
  resuming = false;
  if (!ok) { saveRoom(null); NET.status = `Le salon ${r.code} n’est plus joignable. ` + (NET.status || ''); }
  if (!ok && lobbyHome()) enterHome(); else renderOnline();
}
// accueil d'un joueur connecté : son salon s'ouvre tout seul (s'il n'en a pas déjà un)
let autoBusy = false;
export async function enterHome() {
  renderOnline();
  if (!lobbyHome() || NET.role || autoBusy || resuming) return;
  autoBusy = true;
  try { await hostRoom(ACC.prof.pseudo); } finally { autoBusy = false; }
  renderOnline();
}
let localSure = false;
function goLocal() {
  // des amis dans le salon : on confirme avant de le quitter
  if (NET.role && NET.lobby.length > 1 && !localSure) { localSure = true; $('btnLocal').textContent = 'Quitter le salon et jouer ici ?'; setTimeout(() => { localSure = false; $('btnLocal').textContent = '🎮 Jouer sur cet écran'; }, 4000); return; }
  localSure = false; $('btnLocal').textContent = '🎮 Jouer sur cet écran';
  if (NET.role) leave(true);
  NET.status = ''; HOME.local = true; show('scrMenu');
}
async function joinFriend() {
  const code = $('onCode2').value.trim().toUpperCase();
  if (code.length < 4) { NET.status = 'Entre le code du salon de ton ami.'; renderOnline(); return; }
  if (code === NET.code) return;
  $('btnJoin2').disabled = true;
  const ok = await joinRoom(code, ACC.prof ? ACC.prof.pseudo : $('onName').value.trim().slice(0, 13) || 'Joueur');   // quitte d'abord son propre salon
  $('btnJoin2').disabled = false; $('onCode2').value = '';
  if (!ok) enterHome(); else renderOnline();
}
export const inOnlineGame = () => !!(G && G.net);
