import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { MAP_BUILDERS } from '../maps/index.js';
import { MODES } from '../modes/index.js';
import { NET, hostEnd, hostStart, isClient, leave } from '../net/session.js';
import { attachControllers, hideTouch, resetInputs, sampleInputs } from '../input/index.js';
import { buildResults, show } from '../ui/screens.js';
import { carryRot, rotVerts } from '../engine/geometry.js';
import { clamp, hexRgb } from '../core/util.js';
import { drawMapPicker } from '../ui/menu.js';
import { fitPlayers, mapIdFor } from '../modes/common.js';
import { layersFor } from '../render/layers.js';
import { prepHide, setFlagRGB } from '../maps/kit.js';
import { resetClock } from './loop.js';
import { seedGame } from '../core/rng.js';
import { setupBots, updateBots } from '../bots/bots.js';
import { updateCamera } from '../engine/camera.js';
import { updateCrumbles, updateMovers } from '../engine/world.js';
import { updatePlayer } from '../engine/player.js';
/* =========================================================
   BOUCLE
   ========================================================= */
export function stepGame(dt) {
  if (G.state === 'countdown') { G.cd -= dt; if (G.cd <= 0) { G.state = 'play'; G.mode.onStart(); } }
  updateMovers(dt);
  updateCrumbles(dt);
  if (G.rot) {
    const R = G.rot;
    if (R.w1 !== undefined) {   // accélération progressive, selon la durée de la partie (rapide à la fin, sans s'affoler)
      const k = clamp(G.elapsed / Math.max(10, settings.duration || 120), 0, 1);
      R.w = R.w0 + (R.w1 - R.w0) * Math.pow(k, 1.4);
    }
    R.dA = R.w * dt; R.ang += R.dA; rotVerts(R);
    for (const p of G.players) if (!p.travel && p.ground && p.ground.rot) carryRot(p, R);
  }
  if (G.bots) updateBots(dt);
  sampleInputs(G.players);   // une commande par joueur et par pas : clavier, manette, tactile ou bot
  for (const p of G.players) updatePlayer(p, dt);
  if (G.state === 'play') { G.elapsed += dt; G.mode.update(dt); }
}

/* =========================================================
   PARTIE
   ========================================================= */
// partie : en ligne, c'est l'hôte qui lance (et l'invité attend son signal)
export function startGame() {
  if (NET.role === 'host') { hostStart(); return; }
  if (NET.role === 'client') return;
  startLocalGame();
}
export function startLocalGame() {
  fitPlayers(settings);
  if (settings.format === 'tournament' && (!TOUR || TOUR.over)) setTOUR({ bestOf: settings.bestOf, n: settings.players, round: 0, wins: [0, 0, 0, 0], pts: [0, 0, 0, 0], over: false });
  if (settings.format !== 'tournament') setTOUR(null);
  const id = mapIdFor(settings);
  const m = MAP_BUILDERS[id]();
  prepHide(m);
  setG({ map: m, solids: m.solids, movers: m.movers, rot: m.rot || null, players: [], parts: [], state: 'countdown', cd: 3.2, elapsed: 0, time: 0, trapOpen: false, banner: null, orb: null });
  if (G.rot) rotVerts(G.rot);
  G.seed = seedGame(Number.isInteger(settings.seed) ? settings.seed : undefined);   // graine du hasard de la partie (affichée par F3)
  G.mode = MODES[settings.mode];
  G.mode.init();
  setupBots();
  attachControllers(G.players);
  resetClock(); setFlagRGB(hexRgb(G.wolfColor || '#ebe6d7'));
  layersFor(m);
  updateCamera(0, true);
  show(null);
}

export function endGame(text, force) {
  const g = G; if (g.state === 'over' && !force) return;
  hostEnd(text);
  g.state = 'over'; g.banner = { text, t: 1.6 };
  setTimeout(() => { if (G !== g) return; buildResults(); show('scrEnd'); }, 1500);
}

export const tourNeed = () => Math.floor(TOUR.bestOf / 2) + 1;

export function tourDecided() { return TOUR.round >= TOUR.bestOf || TOUR.wins.some(w => w >= tourNeed()); }

export function tourOrder() { return [...Array(TOUR.n).keys()].sort((a, b) => (TOUR.wins[b] - TOUR.wins[a]) || (TOUR.pts[b] - TOUR.pts[a])); }

export function tourRecord(r) {
  if (!TOUR || G.counted) return; G.counted = true;
  TOUR.round++;
  for (const w of r.winners) TOUR.wins[w.id - 1]++;
  const n = r.rows.length; r.rows.forEach((o, i) => TOUR.pts[o.p.id - 1] += n - 1 - i);
  TOUR.lastWinners = r.winners.map(w => w.id - 1);
}

export function pause() {
  if (isClient()) { resetInputs(); show('scrPause'); return; }   // en ligne, l'invité ouvre son menu sans arrêter la partie
  if (!G || G.state === 'over') return; G.prev = G.state; G.state = 'pause'; resetInputs(); show('scrPause'); }

export function resume() {
  if (isClient()) { show(null); return; }
  if (!G || G.state !== 'pause') return; G.state = G.prev; show(null); resetClock(); }

export function quitToMenu() { if (NET.role) leave(); hideTouch(); setG(null); setTOUR(null); show('scrMenu'); drawMapPicker(); }
