import { G, cam } from '../core/state.js';
import { PH, PW, VH, VW, Z_MAX } from '../core/config.js';
import { VIEW_BOOST } from '../render/canvas.js';
import { clamp } from '../core/util.js';
import { storm } from '../modes/deneige-events.js';
/* =========================================================
   CAMÉRA
   ========================================================= */
export function zMin(m) { return Math.min(VW / m.W, (VH - 44) / m.H); }

const calm = () => matchMedia('(prefers-reduced-motion:reduce)').matches;
export function updateCamera(dt, snap) {
  if (!G) return;
  const m = G.map;
  let tx = m.W / 2, ty = m.H / 2, tz = zMin(m);
  if (G.mode.camera) { const r = G.mode.camera(); tx = r.x; ty = r.y; tz = r.z; }
  else if (!(G.state === 'countdown' && G.cd > 1.4 && G.elapsed === 0)) {
    let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
    for (const p of G.players) {
      if (p.out && G.players.some(q => !q.out)) continue;
      const x = p.travel ? p.travel.to.x : p.x + PW / 2, y = p.travel ? p.travel.to.y - PH / 2 : p.y + PH / 2;
      x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y);
    }
    const b = VIEW_BOOST, bw = (x1 - x0) + 2 * 300 / b, bh = (y1 - y0) + 2 * 220 / b;   // petit écran : marges réduites, on voit mieux
    tz = clamp(Math.min(VW / bw, VH / bh), zMin(m), Z_MAX * b);
    tx = (x0 + x1) / 2; ty = (y0 + y1) / 2;
  }
  cam.z += (tz - cam.z) * (snap ? 1 : 1 - Math.exp(-dt * 3));
  // la bande du haut (HUD) peut déborder au-dessus de la carte
  const top = -Math.max(44 / cam.z, m.sky);
  const fit = (t, half, a, b) => 2 * half >= b - a ? (a + b) / 2 : clamp(t, a + half, b - half);
  const hw = VW / 2 / cam.z, hh = VH / 2 / cam.z;
  tx = fit(tx, hw, 0, m.W); ty = fit(ty, hh, top, m.H);
  const k = snap ? 1 : 1 - Math.exp(-dt * 5);
  cam.x = fit(cam.x + (tx - cam.x) * k, hw, 0, m.W); cam.y = fit(cam.y + (ty - cam.y) * k, hh, top, m.H);
  { const w = !calm() && G.mode.drag && G.ev ? storm() : 0; if (w > 0) { const t = performance.now() / 1000; cam.x += (Math.sin(t * 2.1) * 2.6 + Math.sin(t * 5.3) * .8) * w; cam.y += Math.sin(t * 3.4) * 1.1 * w; } }   // la tempête balance l'image doucement (un tremblement rapide passait pour des à-coups)
  if (G.quake > 0 && !calm()) { const a = Math.min(1, G.quake) * 11, t = performance.now() / 1000; cam.x += Math.sin(t * 71) * a * .5; cam.y += Math.sin(t * 93) * a; }   // le sol tremble (Déneigeuse)
}
