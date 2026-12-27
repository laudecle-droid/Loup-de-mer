import { G } from '../core/state.js';
import { PEARL_TRAVEL, PH, PORTAL_R, PW } from '../core/config.js';
import { circleRect } from './geometry.js';
import { gint, grand } from '../core/rng.js';
/* ---------- perles de téléportation (paires) ---------- */
// une seule paire à la fois ; elle reste jusqu'à ce qu'on la prenne ;
// la seconde perle disparaît quand le joueur y arrive ; puis une autre paire revient
// hauteur du centre de la perle ; h (au-dessus du sol) se règle là où le plafond est bas
export const orbY = s => s.y - (s.h || 26);
export function orbsInit(firstDelay) { G.orb = null; G.nextOrbAt = G.elapsed + firstDelay; G.lastPair = -1; }

export function orbsUpdate() {
  const pairs = G.map.orbPairs;
  if (!pairs.length) return;
  if (!G.orb && G.elapsed >= G.nextOrbAt) {
    let idx = pairs.length > 1 ? (G.lastPair + 1 + gint(pairs.length - 1)) % pairs.length : 0;
    const pr = pairs[idx];
    const near = s => G.players.some(p => !p.out && Math.hypot(p.x + PW / 2 - s.x, p.y + PH / 2 - orbY(s)) < 70);
    if (near(pr.a) || near(pr.b)) { G.nextOrbAt = G.elapsed + 1; return; }
    G.orb = { a: pr.a, b: pr.b, style: pr.style, used: false, fadeA: 1, fadeB: 1 }; G.lastPair = idx;
  }
  const o = G.orb;
  if (!o) return;
  if (o.used) {
    const tr = o.user.travel;
    if (!tr) { G.orb = null; G.nextOrbAt = G.elapsed + grand(20, 30); return; }
    o.fadeA = tr.t < 0.2 ? 1 : Math.max(0, 1 - (tr.t - 0.2) * 5);
    o.fadeB = tr.t < 0.62 ? 1 : Math.max(0, 1 - (tr.t - 0.62) * 6);
    return;
  }
  for (const p of G.players) {
    if (p.travel || p.out || !G.mode.canUseOrb(p)) continue;
    for (const [A, B] of [[o.a, o.b], [o.b, o.a]]) {
      if (circleRect(A.x, orbY(A), PORTAL_R, p)) {
        o.used = true; o.user = p; o.a = A; o.b = B;
        p.travel = { t: 0, dur: PEARL_TRAVEL, from: { x: A.x, y: A.y, h: A.h }, to: { x: B.x, y: B.y, h: B.h }, sx: p.x + PW / 2, sy: p.y + PH };
        return;
      }
    }
  }
}
