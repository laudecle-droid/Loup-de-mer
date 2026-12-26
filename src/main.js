import { ACC, initAccount } from './account/account.js';
import { BOT_LVL, botGoal } from './bots/bots.js';
import { BOT_PLANS } from './bots/plans.js';
import { G, TOUR, cam, setG, settings } from './core/state.js';
import { JUMP_V, PH, PLAYER_DEFS, PW, VERSION } from './core/config.js';
import { MAP_BUILDERS, registerMaps } from './maps/index.js';
import { MODES, registerModes } from './modes/index.js';
import { NAV } from './bots/nav-data.js';
import { NET } from './net/session.js';
import { botDropper } from './bots/dropper.js';
import { endGame, startGame, stepGame } from './game/game.js';
import { ensureFresh } from './core/fresh.js';
import { fitBar, show } from './ui/screens.js';
import { fpsAvg, frame, initBackgroundBeat, perf } from './game/loop.js';
import { free, surfaceAt } from './engine/geometry.js';
import { hazardHits, hazardShape } from './modes/dropper.js';
import { held, initKeyboard } from './input/keyboard.js';
import { initAccountUI } from './account/ui.js';
import { initAdmin, openAdmin } from './account/admin.js';
import { initDebug } from './ui/debug.js';
import { initFeu } from './ui/feu.js';
import { initFriends } from './account/friends.js';
import { initInstall } from './ui/install.js';
import { initIntro } from './ui/intro.js';
import { initLeague } from './account/league.js';
import { initMenu, menuHooks } from './ui/menu.js';
import { initMusic } from './core/music.js';
import { initMusicUI } from './ui/musicpanel.js';
import { initNoel } from './ui/noel.js';
import { initOnline, renderOnline } from './ui/online.js';
import { initRecap } from './ui/recap.js';
import { initReplay } from './ui/replay.js';
import { initReport } from './account/report.js';
import { initSeason } from './account/season.js';
import { initSeasonUI } from './ui/season.js';
import { initSeats } from './account/seats.js';
import { initTouch } from './input/touch.js';
import { newFrame } from './bots/local.js';
import { newPlayer, placeAt, updatePlayer } from './engine/player.js';
import { onResize } from './core/util.js';
import { render } from './render/renderer.js';
import { resize, sizeStale } from './render/canvas.js';
import { sim } from './engine/sim.js';
export function boot() {
  addEventListener('resize', resize);
  resize(); addEventListener('resize', fitBar);
  // toute occasion de reprendre la bonne taille : l'élément qui change, l'appareil qu'on tourne (en plusieurs fois, Safari se décide tard), et une vérification par seconde
  const refit = () => { if (sizeStale()) { resize(); fitBar(); } }; onResize(document.getElementById('wrap'), refit); setInterval(refit, 1000);
  for (const e of ['orientationchange', 'pageshow']) addEventListener(e, () => [60, 250, 600, 1200].forEach(t => setTimeout(refit, t)));
  if (window.visualViewport) visualViewport.addEventListener('resize', refit);
 onResize(document.getElementById('btnAcc'), fitBar);
  show('scrOnline');   // l'accueil : le salon
  requestAnimationFrame(frame);
  window.__tour = () => TOUR;   // tests : le tournoi en cours
  window.__ldm = { get G() { return G; }, get ACC() { return ACC; }, settings, startGame, endGame, openAdmin, salonChanged: () => menuHooks.changed(), held, get perf() { return perf; }, get NET() { return NET; }, MAP_BUILDERS, sim, cam, step: dt => (newFrame(), stepGame(dt)), get fps() { return fpsAvg; }, MODES, consts: { JUMP_V, PW, PH }, BOT_PLANS, get NAV() { return NAV; }, botGoal: p => botGoal(p), hazardHits, hazardShape, botDropper, placeAt, updatePlayer, surfaceAt, BOT_LVL, render: () => render(),
    freeAt(m, x, y) { const sG = G; setG({ map: m, solids: m.solids, players: [], mode: { canMove: () => true } }); const q = newPlayer(PLAYER_DEFS[0], { x: x + PW / 2, y: y + PH }); const r = free(q, x, y); setG(sG); return r; } };
}

// démarrage : erreurs visibles d'abord, puis menu, entrées et boucle
await ensureFresh(VERSION);   // page et scripts de la même version, sinon on recharge proprement (avant tout le reste)
initDebug();
registerMaps();
registerModes();
initMenu();
initKeyboard();
initTouch();
initOnline();
initInstall();
initAccountUI();
initBackgroundBeat();
initSeats(renderOnline);
initFriends();
initLeague();
initMusic(); initMusicUI(); initAdmin(); initReport(); initSeason(); initSeasonUI(); initNoel(); initFeu(); initReplay(); initRecap();
boot();
initIntro();   // écran de chargement, trailer à la première visite, ambiance de Noël
initAccount();   // comptes : en dernier, le jeu est déjà jouable pendant le chargement
