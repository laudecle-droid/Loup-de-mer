import { G } from '../core/state.js';
import { MODES } from './index.js';
import { bubbles, burst } from '../engine/fx.js';
import { placeAt } from '../engine/player.js';
// carte jouée : celle choisie si le mode l'accepte, sinon la première du mode
export function mapIdFor(s) { const md = MODES[s.mode]; return md.maps.includes(s.map) ? s.map : md.maps[0]; }
// nombre de joueurs ramené dans ce qu'accepte le mode, bots compris (il reste toujours un humain)
export function fitPlayers(s) {
  const { min, max } = MODES[s.mode].players;
  s.players = Math.max(min, Math.min(max, s.players));
  s.bots = Math.max(0, Math.min(s.demo ? s.players : s.players - 1, s.bots || 0));   // demo : partie 100 % bots (tests, écran d'attente)
}

export function respawnAt(p, pt, frz = 0.6) { placeAt(p, pt.x, pt.y); p.frozenT = frz; p.frozenMax = Math.max(frz, 0.01); p.immuneT = 1.2; bubbleOrDust(pt.x, pt.y - 14); }

export function bubbleOrDust(x, y) { if (G.map.bubbles) bubbles(x, y, 8); else burst(x, y, ['rgba(255,255,255,.8)', 'rgba(255,240,200,.8)']); }

export function chipsBasic(fn) { return G.players.map(p => Object.assign({ p }, fn(p))); }
