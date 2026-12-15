import { DROP_FALL, hazardHits, hazardShape } from '../modes/dropper.js';
import { G, settings } from '../core/state.js';
import { PW, RUN, U, handlingFor } from '../core/config.js';
import { clamp } from '../core/util.js';
export function botDropper(p, dt) {   // essaie des manœuvres avec la vraie physique et garde la plus sûre
  const b = p.bot, L = b.lvl, m = G.map;
  if (b.man) { b.mt += dt; b.dir = b.mt < b.man[1] ? b.man[0] : b.man[2]; }
  b.t -= dt;
  if (b.t > 0) return;
  if (G.dropAt === G.elapsed) { b.t = 0.01; return; }   // un seul bot réfléchit par image
  G.dropAt = G.elapsed; b.t = Math.max(0.06, L.replan * 0.35);
  if (Math.random() < L.hesit * 0.3) { b.man = [0, 0.3, 0]; b.mt = 0; b.t = 0.3; return; }
  const H = handlingFor(settings.sens), RUNX = RUN * H.run, sdt = 1 / 60, n = Math.round(L.look / sdt);
  const lo = 0.5 * U + 1, hi = m.W - 0.5 * U - PW - 1, fake = { x: 0, y: 0 };
  const hz = m.hazards.filter(h => h.y > p.y - 100 && h.y < p.y + L.look * DROP_FALL + 200);
  let best = null;
  for (const d of [0, -1, 1]) for (const tau of [0.12, 0.25, 0.45, 0.7, 1.0]) for (const e of [0, -1, 1]) {
    if (tau === 0.12 && e !== d && d !== 0) { /* court coup de volant */ }
    let x = p.x, v = p.mvx || 0, y = p.y, vy = p.vy, t = G.elapsed, alive = n, moved = 0;
    for (let i = 0; i < n; i++) {
      const dd = i * sdt < tau ? d : e, target = dd * RUNX;
      let acc = dd ? H.aa : H.ad; if (dd && v * dd < 0) acc += 2 * H.ga + H.gd;
      v = v < target ? Math.min(target, v + acc * sdt) : Math.max(target, v - acc * sdt);
      x = clamp(x + v * sdt, lo, hi); vy = Math.min(vy + 1550 * sdt, DROP_FALL); y += vy * sdt; t += sdt; moved += Math.abs(v) * sdt;
      if (p.immuneT - (t - G.elapsed) > 0) continue;
      fake.x = x; fake.y = y;
      if (hz.some(h => hazardHits(hazardShape(h, t), fake, L.pad || 3))) { alive = i; break; }
    }
    const score = alive * 10 - moved * 0.02 - (d !== b.dir ? 1 : 0) - Math.abs(x + PW / 2 - m.W / 2) * 0.004;
    if (!best || score > best.score) best = { score, man: [d, tau, e] };
  }
  b.man = best.man; b.mt = 0; b.dir = b.man[0];
}
