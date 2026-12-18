import { MAX_PLAYERS } from '../core/config.js';
import { connectedPads, padConnected, padDir, pollPads, resetPads, takePad } from './gamepad.js';
import { held, resetKeyboard, takeKey } from './keyboard.js';
import { resetTouch, showTouchPad, takeTouchJump, touch } from './touch.js';
import { settings } from '../core/state.js';
// Entrées unifiées : chaque joueur a un contrôleur qui fournit, à chaque pas de simulation,
// une commande { dir: -1 | 0 | 1, jump: appui depuis le pas précédent }.
// La physique ne lit que p.cmd : clavier, manette, tactile, bot (et plus tard le réseau) passent tous par là.

export const NEUTRAL = Object.freeze({ dir: 0, jump: false });

// appareils possibles par joueur : 'kb' (ses touches), 'touch', 'pad0'…'pad3' (une manette précise),
// 'pad' (« une manette », la première libre ; en attente tant qu'aucune n'est branchée), 'bot'
// Le choix du joueur est respecté : une manette débranchée est remplacée par une autre manette libre, jamais par le clavier.
function resolveDevices() {
  const n = Math.min(MAX_PLAYERS, settings.players || 0), raw = i => (settings.devices && settings.devices[i]) || 'kb', out = [], taken = new Set();
  for (let i = 0; i < n; i++) { const d = raw(i), k = +d.slice(3); if (/^pad\d$/.test(d) && padConnected(k) && !taken.has(k)) { out[i] = d; taken.add(k); } }
  for (let i = 0; i < n; i++) {
    if (out[i]) continue;
    const d = raw(i); if (!d.startsWith('pad')) { out[i] = d; continue; }
    const f = connectedPads().find(k => !taken.has(k));
    if (f === undefined) out[i] = 'pad'; else { out[i] = 'pad' + f; taken.add(f); }
  }
  return out;
}
export function deviceOf(i) { return i < settings.players ? resolveDevices()[i] : (settings.devices[i] || 'kb'); }
export function makeController(device, p) {
  if (device === 'bot') return { kind: 'bot', sample() { const b = p.bot; const c = { dir: b ? b.dir : 0, jump: !!(b && b.jump) }; if (b) b.jump = false; return c; } };
  if (device === 'pad') {   // manette pas encore branchée : elle sera prise dès qu'une manette libre apparaît
    const c = { kind: 'pad', index: -1, sample() {
      if (c.index < 0 || !padConnected(c.index)) c.index = connectedPads().find(k => !claimed.has(k)) ?? -1;
      if (c.index < 0) return NEUTRAL;
      claimed.add(c.index); return { dir: padDir(c.index), jump: takePad(c.index, 'jump') };
    } };
    return c;
  }
  if (device.startsWith('pad')) { const i = +device.slice(3); return { kind: 'pad', index: i, sample: () => ({ dir: padDir(i), jump: takePad(i, 'jump') }) }; }
  const k = p.keys, kbDir = () => (held[k.right] ? 1 : 0) - (held[k.left] ? 1 : 0);
  if (device === 'touch') return { kind: 'touch', sample: () => ({ dir: touchDir() || kbDir(), jump: !!(takeTouchJump() | takeKey(k.jump)) }) };
  return { kind: 'kb', sample: () => ({ dir: kbDir(), jump: takeKey(k.jump) }) };
}
const touchDir = () => (touch.right ? 1 : 0) - (touch.left ? 1 : 0);
const claimed = new Set();   // manettes déjà attribuées dans la partie en cours
// chaque joueur joue avec ce qu'il a choisi sur sa carte de préparation ; les boutons à l'écran
// n'apparaissent que si un joueur a choisi « Tactile »
export function attachControllers(players) {
  claimed.clear();
  players.forEach((p, i) => { p.ctrl = makeController(p.bot ? 'bot' : deviceOf(i), p); p.cmd = NEUTRAL; if (p.ctrl.kind === 'pad' && p.ctrl.index >= 0) claimed.add(p.ctrl.index); });
  showTouchPad(players.some(p => p.ctrl.kind === 'touch'));
}
// appelé une fois par pas de simulation, après les bots et avant la physique
export function sampleInputs(players) {
  pollPads();
  // un joueur en ligne dont la commande n'est pas encore arrivée attend (netWait) : l'hôte rejoue ainsi exactement
  // la suite de commandes que l'invité a simulée chez lui, et sa prédiction tombe juste
  for (const p of players) { const c = p.ctrl ? p.ctrl.sample(p) : NEUTRAL; p.netWait = c === null; p.cmd = c || NEUTRAL; }
}
export function resetInputs() { resetKeyboard(); resetPads(); resetTouch(); }
export function hideTouch() { showTouchPad(false); }
