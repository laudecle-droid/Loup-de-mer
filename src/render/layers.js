import { FS, RES, ctx } from './canvas.js';
import { MARGIN, VH, VW } from '../core/config.js';
import { VIEW } from './renderer.js';
/* =========================================================
   COUCHES STATIQUES (dessinées une fois : c'est ce qui rend le jeu fluide)
   ========================================================= */
export const layerCache = {};

// pale : voile clair posé sur le décor seul (0 à 1), pour que les personnages ressortent
export function buildLayer(m, paint, sc, pale = 0) {
  const c = document.createElement('canvas');
  c.width = Math.ceil((m.W + 2 * MARGIN) * sc); c.height = Math.ceil((m.H + 2 * MARGIN) * sc);
  const g = c.getContext('2d');
  { const kx = c.width / (m.W + 2 * MARGIN), ky = c.height / (m.H + 2 * MARGIN); g.setTransform(kx, 0, 0, ky, MARGIN * kx, MARGIN * ky); }   // jusqu'au dernier pixel : sinon un fin trait noir au bord de la carte
  paint(g);
  if (pale) { g.save(); g.setTransform(1, 0, 0, 1, 0, 0); g.globalCompositeOperation = 'source-atop'; g.fillStyle = `rgba(250,234,232,${pale})`; g.fillRect(0, 0, c.width, c.height); g.restore(); }
  c.g = g;
  // Android peut vider un canvas quand l'appli passe en arrière-plan (la carte devenait noire) : on le refait
  c.addEventListener('contextrestored', () => { for (const k in layerCache) delete layerCache[k]; });
  return c;
}

// budget de pixels par calque : moins sur les petits appareils (téléphones, tablettes) pour ménager la mémoire
const lowMem = (navigator.deviceMemory && navigator.deviceMemory < 4) || matchMedia('(pointer: coarse)').matches;
const LAYER_PX = lowMem ? 5e6 : 11e6;
const KEEP = 2;   // cartes gardées en cache (la partie en cours + celle préparée) : au-delà on libère la mémoire

const lost = L => ['far', 'back', 'fore'].some(k => L[k].g && L[k].g.isContextLost && L[k].g.isContextLost());
// retour au premier plan : par prudence, tous les calques sont redessinés (quelques dixièmes de seconde)
document.addEventListener('visibilitychange', () => { if (!document.hidden) for (const k in layerCache) delete layerCache[k]; });
export function layersFor(m) {
  const key = m.id + '@' + FS.toFixed(2);
  if (layerCache[key] && lost(layerCache[key])) delete layerCache[key];
  if (!layerCache[key]) {
    for (const k in layerCache) if (k.startsWith(m.id + '@')) delete layerCache[k];
    const keys = Object.keys(layerCache).sort((a, b) => layerCache[a].used - layerCache[b].used);
    while (keys.length >= KEEP) delete layerCache[keys.shift()];
    const fs = Math.min(FS, Math.sqrt(LAYER_PX / ((m.W + 2 * MARGIN) * (m.H + 2 * MARGIN))));   // pas de calque géant
    layerCache[key] = { far: buildLayer(m, m.paintFar, fs * 0.45, m.pale && m.pale[0]), back: buildLayer(m, m.paintBack, fs * 0.7, m.pale && m.pale[1]), fore: buildLayer(m, m.paintFore, fs) };
  }
  layerCache[key].used = performance.now();
  return layerCache[key];
}

// Dessine un calque précalculé. Seule la partie visible de l'image est copiée (source recadrée) :
// bien moins de travail pour le navigateur sur les grandes cartes.
export function blit(img, m, cx, cy, z) {
  const vx = VIEW ? VIEW.sx : VW / 2, vy = VIEW ? VIEW.sy : VH / 2;
  ctx.setTransform(RES * z, 0, 0, RES * z, RES * (vx - cx * z), RES * (vy - cy * z));
  const fw = m.W + 2 * MARGIN, fh = m.H + 2 * MARGIN, kx = img.width / fw, ky = img.height / fh;
  // rectangle du monde visible à l'écran (avec une petite marge contre les bords flous)
  const x0 = Math.max(-MARGIN, cx - vx / z - 4), x1 = Math.min(m.W + MARGIN, cx + (VW - vx) / z + 4);
  const y0 = Math.max(-MARGIN, cy - vy / z - 4), y1 = Math.min(m.H + MARGIN, cy + (VH - vy) / z + 4);
  if (x1 <= x0 || y1 <= y0) return;
  const sx = Math.floor((x0 + MARGIN) * kx), sy = Math.floor((y0 + MARGIN) * ky);
  const sw = Math.min(img.width - sx, Math.ceil((x1 + MARGIN) * kx) - sx), sh = Math.min(img.height - sy, Math.ceil((y1 + MARGIN) * ky) - sy);
  if (sw <= 0 || sh <= 0) return;
  ctx.drawImage(img, sx, sy, sw, sh, sx / kx - MARGIN, sy / ky - MARGIN, sw / kx, sh / ky);
}
