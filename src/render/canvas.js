import { $, clamp } from '../core/util.js';
import { VH, VW, Z_MAX } from '../core/config.js';
export let RES = 0, FS = 1;
/* ---------- état global ---------- */
export const cv = $('cv'), ctx = cv.getContext('2d', { alpha: false }), stage = $('stage');

export function resize() {
  const s = Math.max(0.3, Math.min((innerWidth - 24) / VW, (innerHeight - 24) / VH));
  stage.style.transform = `scale(${s})`;
  const r = clamp(s * (devicePixelRatio || 1), 1, 1.5);
  if (Math.abs(r - RES) > 0.05) {
    RES = r; FS = Math.min(1.5, RES * Z_MAX * 1.1);
    cv.width = Math.round(VW * RES); cv.height = Math.round(VH * RES);
  }
}
