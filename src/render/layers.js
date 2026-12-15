import { FS, RES, ctx } from './canvas.js';
import { MARGIN, VH, VW } from '../core/config.js';
import { VIEW } from './renderer.js';
/* =========================================================
   COUCHES STATIQUES (dessinées une fois : c'est ce qui rend le jeu fluide)
   ========================================================= */
export const layerCache = {};

export function buildLayer(m, paint, sc) {
  const c = document.createElement('canvas');
  c.width = Math.ceil((m.W + 2 * MARGIN) * sc); c.height = Math.ceil((m.H + 2 * MARGIN) * sc);
  const g = c.getContext('2d');
  g.setTransform(sc, 0, 0, sc, MARGIN * sc, MARGIN * sc);
  paint(g);
  return c;
}

export function layersFor(m) {
  const key = m.id + '@' + FS.toFixed(2);
  if (!layerCache[key]) {
    for (const k in layerCache) if (k.startsWith(m.id + '@')) delete layerCache[k];
    const fs = Math.min(FS, Math.sqrt(11e6 / ((m.W + 2 * MARGIN) * (m.H + 2 * MARGIN))));   // pas de calque géant
    layerCache[key] = { far: buildLayer(m, m.paintFar, fs * 0.45), back: buildLayer(m, m.paintBack, fs * 0.7), fore: buildLayer(m, m.paintFore, fs) };
  }
  return layerCache[key];
}

   // vue courante (écran partagé) : centre à l'écran
export function blit(img, m, cx, cy, z) {
  const vx = VIEW ? VIEW.sx : VW / 2, vy = VIEW ? VIEW.sy : VH / 2;
  ctx.setTransform(RES * z, 0, 0, RES * z, RES * (vx - cx * z), RES * (vy - cy * z));
  ctx.drawImage(img, -MARGIN, -MARGIN, m.W + 2 * MARGIN, m.H + 2 * MARGIN);
}
