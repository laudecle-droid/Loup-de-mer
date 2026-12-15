import { G } from '../core/state.js';
import { STEP } from '../core/config.js';
import { render, renderIdle } from '../render/renderer.js';
import { stepGame } from './game.js';
import { updateCamera } from '../engine/camera.js';
import { updateFx } from '../engine/fx.js';
export let last = 0, acc = 0, fpsAvg = 60, T = 0;
export function resetClock() { last = performance.now(); acc = 0; }

export function frame(now) {
  let dt = (now - last) / 1000; last = now;
  if (dt > 0.1) dt = 0.1;
  fpsAvg = fpsAvg * 0.95 + (1 / Math.max(dt, 1e-3)) * 0.05;
  T += dt;
  if (G && (G.state === 'countdown' || G.state === 'play')) {
    acc += dt;
    let n = 0;
    while (acc >= STEP && n < 12) { stepGame(STEP); acc -= STEP; n++; if (G.state === 'over') break; }
    if (n >= 12) acc = 0;
  }
  if (G && G.state !== 'pause') updateFx(dt);
  if (G && G.state !== 'pause') updateCamera(dt, false);
  if (G) render(); else renderIdle();
  requestAnimationFrame(frame);
}
