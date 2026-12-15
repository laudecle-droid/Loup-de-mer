import { BOT_LVL, botGoal } from './bots/bots.js';
import { BOT_PLANS } from './bots/plans.js';
import { G, cam, held, setG, settings } from './core/state.js';
import { JUMP_V, PH, PLAYER_DEFS, PW } from './core/config.js';
import { MAP_BUILDERS } from './maps/index.js';
import { MODES } from './modes/index.js';
import { NAV } from './bots/nav-data.js';
import { botDropper } from './bots/dropper.js';
import { fpsAvg, frame } from './game/loop.js';
import { free, surfaceAt } from './engine/geometry.js';
import { hazardHits, hazardShape } from './modes/dropper.js';
import { initKeyboard } from './input/keyboard.js';
import { initMenu, refreshMenu } from './ui/menu.js';
import { newPlayer, placeAt, updatePlayer } from './engine/player.js';
import { render } from './render/renderer.js';
import { resize } from './render/canvas.js';
import { sim } from './engine/sim.js';
import { startGame, stepGame } from './game/game.js';
export function boot() {
  addEventListener('resize', resize);
  resize();
  refreshMenu();
  requestAnimationFrame(frame);
  window.__ldm = { get G() { return G; }, settings, startGame, held, MAP_BUILDERS, sim, cam, step: dt => stepGame(dt), get fps() { return fpsAvg; }, MODES, consts: { JUMP_V, PW, PH }, BOT_PLANS, get NAV() { return NAV; }, botGoal: p => botGoal(p), hazardHits, hazardShape, botDropper, placeAt, updatePlayer, surfaceAt, BOT_LVL, render: () => render(),
    freeAt(m, x, y) { const sG = G; setG({ map: m, solids: m.solids, players: [], mode: { canMove: () => true } }); const q = newPlayer(PLAYER_DEFS[0], { x: x + PW / 2, y: y + PH }); const r = free(q, x, y); setG(sG); return r; } };
}

// démarrage : le menu, le clavier, puis la boucle
initMenu();
initKeyboard();
boot();
