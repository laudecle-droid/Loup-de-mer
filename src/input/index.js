import { held, resetKeyboard, takeKey } from './keyboard.js';
import { padConnected, padDir, pollPads, resetPads, takePad } from './gamepad.js';
import { resetTouch, showTouchPad, takeTouchJump, touch, touchSeen } from './touch.js';
import { settings } from '../core/state.js';
// Entrées unifiées : chaque joueur a un contrôleur qui fournit, à chaque pas de simulation,
// une commande { dir: -1 | 0 | 1, jump: appui depuis le pas précédent }.
// La physique ne lit que p.cmd : clavier, manette, tactile, bot (et plus tard le réseau) passent tous par là.

export const NEUTRAL = Object.freeze({ dir: 0, jump: false });

// appareils possibles par joueur : 'kb' (ses touches), 'pad0'…'pad3', 'touch', 'bot'
export function deviceOf(i) {
  const d = (settings.devices && settings.devices[i]) || 'kb';
  if (d.startsWith('pad') && !padConnected(+d.slice(3))) return 'kb';   // manette débranchée : retour au clavier
  return d;
}
export function makeController(device, p) {
  if (device === 'bot') return { kind: 'bot', sample() { const b = p.bot; const c = { dir: b ? b.dir : 0, jump: !!(b && b.jump) }; if (b) b.jump = false; return c; } };
  if (device.startsWith('pad')) { const i = +device.slice(3); return { kind: 'pad', index: i, sample: () => ({ dir: padDir(i), jump: takePad(i, 'jump') }) }; }
  const k = p.keys, kbDir = () => (held[k.right] ? 1 : 0) - (held[k.left] ? 1 : 0);
  if (device === 'touch') return { kind: 'touch', sample: () => ({ dir: touchDir() || kbDir(), jump: !!(takeTouchJump() | takeKey(k.jump)) }) };
  return { kind: 'kb', sample: () => ({ dir: kbDir(), jump: takeKey(k.jump) }) };
}
const touchDir = () => (touch.right ? 1 : 0) - (touch.left ? 1 : 0);
// les boutons à l'écran pilotent un joueur « Tactile », sinon le premier joueur humain au clavier :
// ainsi un doigt posé sur l'écran suffit, même si la carte de préparation est restée sur Clavier
export function attachControllers(players) {
  players.forEach((p, i) => { p.ctrl = makeController(p.bot ? 'bot' : deviceOf(i), p); p.cmd = NEUTRAL; });
  if (players.some(p => p.ctrl.kind === 'touch')) { showTouchPad(true); return; }
  const fb = players.find(p => p.ctrl.kind === 'kb');
  if (!fb) { showTouchPad(false); return; }
  const kb = fb.ctrl.sample;
  fb.ctrl.sample = () => { const c = kb(), j = takeTouchJump(); return { dir: touchDir() || c.dir, jump: c.jump || j }; };
  showTouchPad(touchSeen, true);
}
// appelé une fois par pas de simulation, après les bots et avant la physique
export function sampleInputs(players) {
  pollPads();
  for (const p of players) p.cmd = p.ctrl ? p.ctrl.sample(p) : NEUTRAL;
}
export function resetInputs() { resetKeyboard(); resetPads(); resetTouch(); }
export function hideTouch() { showTouchPad(false); }
