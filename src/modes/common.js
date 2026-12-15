import { G } from '../core/state.js';
import { bubbles, burst } from '../engine/fx.js';
import { placeAt } from '../engine/player.js';
export function mapIdFor(s) { return s.mode === 'loup' ? s.map : s.mode; }

export function respawnAt(p, pt, frz = 0.6) { placeAt(p, pt.x, pt.y); p.frozenT = frz; p.frozenMax = Math.max(frz, 0.01); p.immuneT = 1.2; bubbleOrDust(pt.x, pt.y - 14); }

export function bubbleOrDust(x, y) { if (G.map.bubbles) bubbles(x, y, 8); else burst(x, y, ['rgba(255,255,255,.8)', 'rgba(255,240,200,.8)']); }

export function chipsBasic(fn) { return G.players.map(p => Object.assign({ p }, fn(p))); }
