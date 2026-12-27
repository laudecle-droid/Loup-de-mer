import { $, hexRgb, shuffle } from '../core/util.js';
import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { IDLE, attachControllers, countIdle, giveBack, hideTouch, idleFor, resetInputs, sampleInputs, standIn } from '../input/index.js';
import { MAP_BUILDERS } from '../maps/index.js';
import { MODES } from '../modes/index.js';
import { NET, backToLobby, castStart, castStop, hostEnd, hostRecord, hostStart, isClient, leave } from '../net/session.js';
import { SEATS, seatName } from '../account/seats.js';
import { buildResults, show } from '../ui/screens.js';
import { dressGame, wornList } from '../cosmetics/looks.js';
import { fitPlayers, mapIdFor } from '../modes/common.js';
import { layersFor } from '../render/layers.js';
import { loadRound, progSig, tourOpen } from './program.js';
import { localNames } from '../ui/online.js';
import { makeBot, setupBots, updateBots } from '../bots/bots.js';
import { modeMult, score, total } from '../account/points.js';
import { pauseCarnet } from '../ui/carnet.js';
import { prepHide, setFlagRGB } from '../maps/kit.js';
import { reportStart } from '../account/report.js';
import { resetClock } from './loop.js';
import { rotVerts } from '../engine/geometry.js';
import { seedGame } from '../core/rng.js';
import { stepCannon, stepRot, updateCrumbles, updateMovers } from '../engine/world.js';
import { updateCamera } from '../engine/camera.js';
import { updatePlayer } from '../engine/player.js';
/* =========================================================
   BOUCLE
   ========================================================= */
let catchUp = 0;
export function stepGame(dt) {
  G.simT = (G.simT || 0) + dt;   // horloge de la simulation (en ligne : datation des instantanés)
  if (G.state === 'countdown') { G.cd -= dt; if (G.cd <= 0) { G.state = 'play'; G.mode.onStart(); if (!G.reported) { G.reported = true; if (!(G.mode.free && G.mode.free())) reportStart(); } } }   // points : un seul ticket par partie, au premier départ (l'Épervier a un compte à rebours par manche)
  updateMovers(dt);
  updateCrumbles(dt);
  stepRot(dt);
  stepCannon(dt);
  if (G.bots) updateBots(dt);
  sampleInputs(G.players);   // une commande par joueur et par pas : clavier, manette, tactile ou bot
  for (const p of G.players) updatePlayer(p, dt);
  if (G.net && G.net.role === 'host') hostRecord();   // positions récentes : contacts compensés du retard des invités
  // en ligne, chez l'hôte : un invité en avance (ses commandes s'accumulent) joue deux pas d'un coup pour rattraper
  // (jamais pendant qu'on devine ses commandes manquantes : elles doivent d'abord toutes arriver)
  // un pas de plus sur trois seulement : deux fois plus vite se voyait comme un « boost » chez les autres
  if (G.net && ++catchUp % 3 === 0) for (const p of G.players) if (p.ctrl && p.ctrl.kind === 'net' && !p.ctrl.debt && p.ctrl.q.length > 10) { const c = p.ctrl.sample(p); if (c) { p.cmd = c; updatePlayer(p, dt); } }
  if (G.state === 'play') { countIdle(G.players, dt); if (!G.net && !settings.demo && !G.mode.calm) G.players.forEach((p, i) => { if (i && !p.bot && !SEATS[i] && idleFor(p) > IDLE && /^(kb|pad|touch)$/.test(p.ctrl.kind)) { standIn(p, makeBot); G.banner = { text: `${p.name} ne bouge pas : un bot joue pour lui`, t: 2 }; } }); }
  if (G.state === 'play') { G.elapsed += dt; G.mode.update(dt); }
}

/* =========================================================
   PARTIE
   ========================================================= */
// partie : en ligne, c'est l'hôte qui lance (et l'invité attend son signal)
// lancement : en ligne si des amis sont dans le salon (l'hôte lance, les invités attendent son signal), sinon sur cet écran
export function startGame() {
  if (NET.role === 'client') return;
  if (NET.role === 'host' && NET.lobby.some(l => l.peer && !l.away)) { hostStart(); return; }
  startLocalGame(true);
}
// local : partie sur cet écran seulement (noms des joueurs de cet écran, places avec compte)
export function startLocalGame(local = false) {
  if (NET.role !== 'client') loadRound();   // tournoi : le mode, la carte et la durée de cette manche
  fitPlayers(settings);
  if (NET.role !== 'client' && settings.format === 'tournament' && !tourOpen()) setTOUR({ bestOf: settings.bestOf, sig: progSig(settings), prog: settings.prog.map(q => ({ ...q })), log: [], n: settings.players, round: 0, wins: Array(6).fill(0), pts: Array(6).fill(0), over: false, id: crypto.randomUUID ? crypto.randomUUID() : null, last: Array(6).fill(0), zones: shuffle([...Array(settings.players).keys()]) });
  if (settings.format !== 'tournament') setTOUR(null);
  const id = mapIdFor(settings);
  const m = MAP_BUILDERS[id]();
  prepHide(m);
  setG({ map: m, solids: m.solids, movers: m.movers, rot: m.rot || null, players: [], parts: [], state: 'countdown', cd: 3.2, elapsed: 0, time: 0, trapOpen: false, banner: null, orb: null });
  if (G.rot) rotVerts(G.rot);
  G.seed = seedGame(Number.isInteger(settings.seed) ? settings.seed : undefined);   // graine du hasard de la partie (affichée par F3)
  G.mode = MODES[settings.mode];
  G.mode.init();
  if (local) { const names = localNames(); G.players.forEach((p, i) => { if (p.bot) return; const n = seatName(i) || names[i]; if (n) p.name = n; }); }   // joueurs de cet écran (et leurs comptes)
  setupBots();
  let nb = 0; for (const p of G.players) if (p.bot) p.name = `Bot ${++nb}`;   // même nom au salon, en jeu et dans les résultats
  attachControllers(G.players);
  if (local) dressGame(NET.wear = wornList());   // tenues et couleurs (en ligne : l'hôte les envoie avec le départ)
  resetClock(); setFlagRGB(hexRgb(G.wolfColor || '#ebe6d7'));
  layersFor(m);
  updateCamera(0, true);
  show(null);
  if (local) castStart();   // des amis regardent
}

export function endGame(text, force) {
  const g = G; if (g.state === 'over' && !force) return;
  g.players.forEach(giveBack);   // aux résultats, un joueur remplacé un moment par un bot redevient un joueur
  hostEnd(text);
  g.state = 'over'; g.banner = { text, t: 1.6 };
  setTimeout(() => { if (G !== g) return; buildResults(); show('scrEnd'); }, 1500);
}

// Tournoi : toutes les manches sont jouées, dans un ou plusieurs modes ; le classement se fait au cumul des points de toutes les manches
// calculés comme les points de ligue (voir account/points.js : touches, place, nids, perle… et l'équilibre entre les modes),
// puis au nombre de victoires en cas d'égalité.
export function tourDecided() { return TOUR.round >= TOUR.bestOf; }

// au classement : les joueurs. Les bots n'y sont que s'il n'y a qu'un joueur (sinon ils jouent, mais hors podium)
export const tourRanked = () => { const b = TOUR.bots || [], h = b.filter(v => !v).length; return tourOrder().filter(i => h < 2 || !b[i]); };
export function tourOrder() { return [...Array(TOUR.n).keys()].sort((a, b) => (TOUR.pts[b] - TOUR.pts[a]) || (TOUR.wins[b] - TOUR.wins[a])); }

// le résultat de la partie, tel qu'envoyé au serveur (en ligne : celui de l'hôte, reçu par tous) :
// [[indice du joueur, place, victoire 1/0, chiffres du mode…], …]. À égalité (même clé k), même place.
export function rankOf(r) { const st = G.mode.stats || (() => [0, 0, 0]); let at = 1; return r.rows.map((o, i) => { const w = r.winners.includes(o.p); if (!i || o.k === undefined || o.k !== r.rows[i - 1].k) at = i + 1; return [G.players.indexOf(o.p), w ? 1 : at, w ? 1 : 0, ...st(o.p)]; }); }

export function tourRecord(r) {
  if (!TOUR || G.counted) return; G.counted = true;
  TOUR.round++;
  let nb = 0; TOUR.names = G.players.map(p => p.bot ? `Bot ${++nb}` : p.name);   // les pseudos (ou les noms de cet écran) ; les bots : Bot 1, Bot 2…
  TOUR.cols = G.players.map(p => [p.color, p.dark]); TOUR.wear = NET.wear || [];   // couleurs et tenues, pour le podium
  for (const w of r.winners) TOUR.wins[w.id - 1]++;
  // (même calcul que le serveur, ldm_tour : il refait le classement pour le bonus du vainqueur)
  const rk = rankOf(r); TOUR.last = Array(6).fill(0);
  const sec = Math.floor(G.elapsed); for (const r1 of rk) { const i = r1[0], v = Math.round(total(score(settings.mode, rk, r1, sec)) * modeMult(settings.mode) * 10 + 1e-7) / 10; TOUR.last[i] = v; TOUR.pts[i] = Math.round((TOUR.pts[i] + v) * 10) / 10; }
  (TOUR.log = TOUR.log || []).push({ mode: settings.mode, map: G.map.id || mapIdFor(settings), pts: TOUR.last.slice(0, TOUR.n), win: r.winners.map(w => w.id - 1) });   // le détail, manche par manche
  TOUR.bots = G.players.map(p => p.bot ? 1 : 0);
  TOUR.lastWinners = r.winners.map(w => w.id - 1);
}

// mode de détente (sans fin) : « Terminer » mène au bilan ; ailleurs, le bouton ramène au salon
const calmStop = () => !!G && !isClient() && G.mode.calm && G.state === 'pause' && G.prev === 'play';
export function pauseQuit() { if (calmStop()) { show(null); endGame('Belle pelletée !'); } else quitToMenu(); }
export function pause() {
  if (isClient()) { resetInputs(); $('btnQuit').textContent = 'Menu'; pauseCarnet(); show('scrPause'); return; }   // en ligne, l'invité ouvre son menu sans arrêter la partie
  if (!G || G.state === 'over') return; G.prev = G.state; G.state = 'pause'; resetInputs(); $('btnQuit').textContent = calmStop() ? 'Terminer' : 'Menu'; pauseCarnet(); show('scrPause'); }

export function resume() {
  if (isClient()) { show(null); return; }
  if (!G || G.state !== 'pause') return; G.state = G.prev; show(null); resetClock(); }

// quitter la partie : retour au salon. En ligne, l'invité quitte le salon de son ami ; l'hôte arrête la partie
// pour tout le monde (chacun retrouve les résultats, puis le salon)
export function quitToMenu() {
  if (G && G.net && NET.role === 'client') leave();
  else if (G && G.net && NET.role === 'host') { hostEnd('Partie arrêtée'); backToLobby(); }
  if (G && !G.net) castStop();
  hideTouch(); setG(null); if (!TOUR || !TOUR.round || TOUR.over || tourDecided()) setTOUR(null);   // tournoi commencé : il attend au salon
  if (NET.role !== 'client') loadRound();   // le salon annonce la prochaine manche
  show('scrOnline');
}
