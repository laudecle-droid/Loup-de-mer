import { G } from '../core/state.js';
import { NET, clientFrame, hostTick, isClient, withMyOffset } from '../net/session.js';
import { STEP } from '../core/config.js';
import { drawDebug } from '../ui/debug.js';
import { gameSounds } from './sounds.js';
import { newFrame } from '../bots/local.js';
import { padUiTick } from '../ui/menu.js';
import { qualityTick } from '../render/canvas.js';
import { render, renderIdle } from '../render/renderer.js';
import { setAct } from '../input/touch.js';
import { stepGame } from './game.js';
import { storyTry } from '../ui/histoire.js';
import { trackFinds } from '../ui/carnet.js';
import { trackSnow } from '../account/snow.js';
import { updateCamera } from '../engine/camera.js';
import { updateFx } from '../engine/fx.js';
// Boucle principale : simulation à pas fixe (1/120 s) + affichage à la fréquence de l'écran.
// L'affichage est interpolé entre les deux derniers pas : fluide sur les écrans 60, 75, 120 ou 144 Hz.

export let last = 0, acc = 0, fpsAvg = 60, T = 0;
export const perf = { update: 0, render: 0, steps: 0 };   // temps moyens (ms) pour l'affichage de débogage
export function resetClock() { last = performance.now(); acc = 0; }

const MAX_STEPS = 12;   // au-delà (onglet en arrière-plan, gros ralentissement) on lâche du temps plutôt que de rattraper
const TELEPORT = 60;    // un saut de position plus grand n'est pas interpolé (perle, réapparition)

const portrait = matchMedia('(orientation:portrait) and (pointer:coarse)');   // la même règle que #rotateHint (style.css)
const upright = () => portrait.matches && document.body.classList.contains('ingame');
function snapshot() {   // positions avant le pas, pour l'interpolation
  for (const p of G.players) { p.px = p.x; p.py = p.y; }
  for (const s of G.movers || []) { s.px = s.x; s.py = s.y; }
}
// place temporairement chaque objet entre sa position précédente et l'actuelle, dessine, puis remet tout
function withInterpolation(a, draw) {
  const saved = [];
  const lerpObj = o => {
    if (o.px === undefined || Math.abs(o.x - o.px) > TELEPORT || Math.abs(o.y - o.py) > TELEPORT) return;
    saved.push(o, o.x, o.y); o.x = o.px + (o.x - o.px) * a; o.y = o.py + (o.y - o.py) * a;
  };
  for (const p of G.players) lerpObj(p);
  for (const s of G.movers || []) lerpObj(s);
  try { draw(); } finally { for (let i = 0; i < saved.length; i += 3) { saved[i].x = saved[i + 1]; saved[i].y = saved[i + 2]; } }
}

// avance la partie (commandes, simulation, envoi aux invités) sans dessiner
function advance(now) {
  let dt = (now - last) / 1000; last = now;
  // hôte en ligne : il rattrape jusqu'à 0,25 s d'un coup (téléphone qui hoquette), sinon la partie
  // prend du retard sur les invités et leurs commandes s'accumulent
  const hosting = G && G.net && G.net.role === 'host';
  if (dt > (hosting ? 0.25 : 0.1)) dt = hosting ? 0.25 : 0.1;
  fpsAvg = fpsAvg * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  T += dt;
  padUiTick();
  const t0 = performance.now();
  let n = 0;
  if (isClient()) clientFrame(dt);   // invité en ligne : sa prédiction + l'état reçu de l'hôte
  else if (G && !G.net && upright()) acc = 0;   // téléphone encore debout (« Tourne l'appareil ») : la partie attend
  else if (G && (G.state === 'countdown' || G.state === 'play')) {
    acc += dt;
    const maxSteps = hosting ? 30 : MAX_STEPS;
    while (acc >= STEP && n < maxSteps) { snapshot(); stepGame(STEP); acc -= STEP; n++; if (G.state === 'over') break; }
    if (n >= maxSteps) acc = 0;
  }
  hostTick(now);   // hôte en ligne : instantané pour les invités
  perf.update = perf.update * 0.9 + (performance.now() - t0) * 0.1; perf.steps = n;
  return dt;
}

let lastFrame = 0, prevNow = 0;
// l'image suivante est demandée quoi qu'il arrive : une erreur pendant une image ne doit jamais figer la partie
export function frame(now) { try { oneFrame(now); } finally { requestAnimationFrame(frame); } }
function oneFrame(now) {
  lastFrame = performance.now();
  newFrame(); if (G && G.state === 'play') qualityTick(now - prevNow); prevNow = now;
  const dt = advance(now);
  const t1 = performance.now();
  if (G && G.state !== 'pause') updateFx(dt);
  if (G) {
    const a = !isClient() && (G.state === 'countdown' || G.state === 'play') ? acc / STEP : 1;
    withInterpolation(a, () => withMyOffset(() => { if (G.state !== 'pause') updateCamera(dt, false); render(); }));
  } else renderIdle();
  const t2 = performance.now();
  perf.render = perf.render * 0.9 + (t2 - t1) * 0.1;
  drawDebug(); gameSounds(); trackSnow(); trackFinds(); storyTry(); setAct(!!(G && G.mode && G.mode.act) && !NET.watch);
}

// Onglet caché ou fenêtre masquée : le navigateur n'appelle plus (ou presque plus) requestAnimationFrame. Pour l'hôte d'une partie en ligne, la partie
// se figeait alors pour tout le monde (hôte passé sur une autre fenêtre). Un petit « battement » dans un worker
// (dont les minuteries ne sont pas bridées comme celles de la page) la fait avancer, sans dessiner.
let beat = null;
// (onglet caché, ou fenêtre derrière une autre : requestAnimationFrame ne vient plus, ou une fois par seconde)
function onBeat() { const now = performance.now(); if (now - lastFrame > 50 && G && G.net && G.net.role === 'host') advance(now); }
export function initBackgroundBeat() {
  try {
    const src = 'setInterval(() => postMessage(0), 1000 / 60);';
    beat = new Worker(URL.createObjectURL(new Blob([src], { type: 'text/javascript' })));
    beat.onmessage = onBeat;
  } catch (e) { beat = setInterval(onBeat, 1000 / 60); }   // workers refusés : minuterie de la page (bridée, mieux que rien)
}
