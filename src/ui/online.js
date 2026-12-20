import { $ } from '../core/util.js';
import { BOT_LVL } from '../bots/bots.js';
import { G, setG, settings } from '../core/state.js';
import { MAPS } from '../maps/index.js';
import { MODES, MODE_LIST } from '../modes/index.js';
import { NET, hostBroadcastLobby, hostRoom, hostStart, joinRoom, leave, setNetHooks } from '../net/session.js';
import { NET_KIND } from '../net/transport.js';
import { PLAYER_DEFS } from '../core/config.js';
import { endGame, startLocalGame } from '../game/game.js';
import { fitPlayers, mapIdFor } from '../modes/common.js';
import { hideTouch } from '../input/index.js';
import { qrModal } from './install.js';
import { saveSettings } from '../core/storage.js';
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
export function renderOnline() {
  const inRoom = !!NET.role;
  $('onStart').hidden = inRoom; $('onLobby').hidden = !inRoom;
  $('onStatus').textContent = NET.status || '';
  if (!inRoom) return;
  $('onCodeShow').textContent = NET.code;
  const host = NET.role === 'host', md = MODES[settings.mode];
  const humans = NET.lobby.length, max = md.players.max;
  $('onPlayers').innerHTML = NET.lobby.map((l, i) => `<li style="--c:${PLAYER_DEFS[i].color}"><b>J${i + 1}</b> ${esc(l.name)}${i === 0 ? ' <span>hôte</span>' : ''}</li>`).join('')
    + (host ? [...Array(Math.max(0, Math.min(settings.bots || 0, max - humans))).keys()].map(k => `<li class="bot" style="--c:${PLAYER_DEFS[humans + k].color}"><b>J${humans + k + 1}</b> bot</li>`).join('') : '');
  $('onHostCfg').hidden = !host; $('onGuestCfg').hidden = host;
  $('btnGo').hidden = !host;
  if (host) {
    fitPlayers(settings);
    const maxBots = Math.max(0, max - humans);
    if ((settings.bots || 0) > maxBots) settings.bots = maxBots;
    $('onMode').innerHTML = opts(MODE_LIST.map(m => [m.id, m.name]), settings.mode);
    $('onMap').innerHTML = opts(md.maps.map(id => [id, MAPS[id].name]), mapIdFor(settings));
    $('onMap').disabled = md.maps.length < 2;
    $('onTime').innerHTML = opts(timeChoices(md), md.time === 'round' ? settings.epRound : settings.duration);
    $('onTime').disabled = !md.time;
    $('onBots').innerHTML = opts([...Array(maxBots + 1).keys()].map(n => [n, n ? String(n) : 'Aucun']), settings.bots || 0);
    $('onLevel').innerHTML = opts(Object.entries(BOT_LVL).map(([k, v]) => [k, v.label]), settings.botLevel);
    $('onLevel').disabled = !settings.bots;
    const tooMany = humans > max;
    $('btnGo').disabled = tooMany || humans + (settings.bots || 0) < md.players.min;
    $('onHint').textContent = tooMany ? `${md.name} se joue à ${max} au plus.` : humans + (settings.bots || 0) < md.players.min ? 'Il faut au moins 2 joueurs : attends un ami ou ajoute un bot.' : '';
  } else {
    $('onGuestCfg').textContent = NET.remoteSettings ? summary(NET.remoteSettings) : '';
  }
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
  $('btnLeave').onclick = async () => { await leave(); NET.status = ''; renderOnline(); };
  $('btnOnBack').onclick = async () => { await leave(true); NET.status = ''; show('scrMenu'); };
  $('btnGo').onclick = () => hostStart();
  const inviteUrl = () => `${location.origin}${location.pathname.replace(/index\.html$/, '')}?salon=${NET.code}${NET_KIND === 'local' ? '&net=local' : ''}`;
  $('btnRoomQr').onclick = () => qrModal(inviteUrl(), `Rejoindre le salon ${NET.code}`, 'Scanne-le avec un téléphone pour rejoindre la partie directement.', `qr-salon-${NET.code}.png`);
  $('btnCopy').onclick = async () => {
    const url = inviteUrl();
    try { await navigator.clipboard.writeText(url); $('btnCopy').textContent = 'Lien copié !'; } catch (e) { $('btnCopy').textContent = url; }
    setTimeout(() => { $('btnCopy').textContent = 'Copier le lien'; }, 2500);
  };
  const cfg = (id, f) => $(id).addEventListener('change', e => { f(e.target.value); saveSettings(); renderOnline(); hostBroadcastLobby(); });
  cfg('onMode', v => { settings.mode = v; });
  cfg('onMap', v => { settings.map = v; });
  cfg('onTime', v => { if (MODES[settings.mode].time === 'round') settings.epRound = +v; else settings.duration = +v; });
  cfg('onBots', v => { settings.bots = +v; });
  cfg('onLevel', v => { settings.botLevel = v; });
  // lien d'invitation : ?salon=CODE ouvre directement l'écran pour rejoindre
  const code = new URLSearchParams(location.search).get('salon');
  if (code) { $('onCode').value = code.toUpperCase(); NET.status = 'Choisis ton pseudo puis « Rejoindre ».'; showLobby(); }
}
export const inOnlineGame = () => !!(G && G.net);
