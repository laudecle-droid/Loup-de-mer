import { $ } from '../core/util.js';
import { BOT_LVL } from '../bots/bots.js';
import { G, setG, settings } from '../core/state.js';
import { MAPS } from '../maps/index.js';
import { MODES, MODE_LIST } from '../modes/index.js';
import { NET, hostBroadcastLobby, hostCheckGo, hostResetReady, hostRoom, joinRoom, leave, setNetHooks, setReady } from '../net/session.js';
import { NET_KIND } from '../net/transport.js';
import { PLAYER_DEFS } from '../core/config.js';
import { endGame, startLocalGame } from '../game/game.js';
import { hideTouch } from '../input/index.js';
import { loadRoom, saveRoom, saveSettings } from '../core/storage.js';
import { mapIdFor } from '../modes/common.js';
import { qrModal } from './install.js';
import { show } from './screens.js';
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
const STATE = l => l.away ? ['Reconnexion…', 'away'] : l.where === 'game' ? ['En partie', 'end'] : l.where === 'end' ? ['Aux résultats', 'end'] : l.ready ? ['Prêt', 'ok'] : ['Pas prêt', 'wait'];
export function renderOnline() {
  const inRoom = !!NET.role;
  $('onStart').hidden = inRoom; $('onLobby').hidden = !inRoom;
  $('btnOnBack').hidden = inRoom;   // dans un salon, on en sort par « Quitter le salon » (pas par mégarde)
  $('onStatus').textContent = NET.status || '';
  if (!inRoom) return;
  $('onCodeShow').textContent = NET.code;
  const host = NET.role === 'host', s = host ? settings : (NET.remoteSettings || settings), md = MODES[s.mode] || MODES[settings.mode];
  const act = NET.lobby.filter(l => !l.away), humans = act.length, max = md.players.max, bots = s.bots || 0;
  const meI = host ? 0 : NET.me, me = NET.lobby[meI];
  let n = 0;   // numéro de joueur : seuls les présents comptent
  $('onPlayers').innerHTML = NET.lobby.map((l, i) => {
    const [txt, cls] = STATE(l), k = l.away ? -1 : n++, c = k >= 0 ? PLAYER_DEFS[k].color : '#8899aa';
    return `<li class="${cls}${i === meI ? ' me' : ''}" style="--c:${c}"><b>${k >= 0 ? 'J' + (k + 1) : '…'}</b> ${esc(l.name)}${i === 0 ? ' <span>👑 chef</span>' : ''} <em>${txt}</em></li>`;
  }).join('') + [...Array(Math.max(0, Math.min(bots, max - humans))).keys()].map(k => `<li class="bot" style="--c:${PLAYER_DEFS[humans + k].color}"><b>J${humans + k + 1}</b> bot</li>`).join('');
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
}

export function initOnline() {
  NET.onChange = () => { if (document.querySelector('#scrOnline.on')) renderOnline(); };
  setNetHooks({
    startLocal: () => startLocalGame(),
    endLocal: text => endGame(text, true),
    toLobby: () => showLobby(),
    toMenu: msg => { NET.status = msg; showLobby(); },
  });
  $('onName').value = settings.netName || '';
  const name = () => { const n = $('onName').value.trim().slice(0, 12) || 'Joueur'; settings.netName = n; saveSettings(); return n; };
  $('btnOnline').onclick = () => { NET.status = NET_KIND === 'local' ? 'Mode test (même navigateur).' : ''; showLobby(); };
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
  $('btnLeave').onclick = async () => { await leave(); NET.status = ''; show('scrMenu'); };   // quitter le salon : retour au menu
  $('btnOnBack').onclick = async () => { await leave(true); NET.status = ''; show('scrMenu'); };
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
async function resumeRoom(r) {
  $('onName').value = r.name || $('onName').value; $('onCode').value = r.code;
  showLobby();
  const ok = r.role === 'host' ? await hostRoom(r.name, r.code) : await joinRoom(r.code, r.name, r.token);
  if (!ok) { saveRoom(null); NET.status = `Le salon ${r.code} n’est plus joignable. ` + (NET.status || ''); }
  renderOnline();
}
export const inOnlineGame = () => !!(G && G.net);
