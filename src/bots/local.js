import { BUFFER, PH, PLAYER_DEFS, PW, STEP } from '../core/config.js';
import { G, held, setG } from '../core/state.js';
import { carryRot, rotVerts } from '../engine/geometry.js';
import { clamp } from '../core/util.js';
import { isDyn } from './bots.js';
import { newPlayer, updatePlayer } from '../engine/player.js';
import { surfAt } from './nav.js';
import { updateMovers } from '../engine/world.js';
/* ---------- planification locale : on simule les sauts avec les plateformes qui bougent ---------- */
export const LOCAL_PLANS = d => [[d, 1, -1, 0], [d, 1, 0.18, 0], [d, 1, 0.32, 0], [0, 1, -1, 0], [d, 1, 0.25, -d], [d, 0, -1, 0], [-d, 1, -1, 0], [0, 1, 0.12, d]];

export function scriptStep(sc, q, dt) {   // même pilotage dans la simulation et dans la partie
  if (sc.phase === 0) {
    const x = q.x + PW / 2;
    if (sc.dA === 0 || (x - sc.xs) * sc.dA >= -1) { sc.phase = 1; sc.tau = 0; sc.air = false; return { dir: sc.pl[0], jump: !!sc.pl[1] }; }
    sc.tau += dt; if (sc.tau > 1.5) return { done: true };
    return { dir: sc.dA };
  }
  sc.tau += dt; if (!q.onGround) sc.air = true;
  if ((sc.air && q.onGround) || sc.tau > 2.2) return { done: true };
  return { dir: (sc.pl[2] >= 0 && sc.tau >= sc.pl[2]) ? sc.pl[3] : sc.pl[0] };
}

export function dynSim(p, sc0, maxT, onTick) {
  const saveG = G, saveH = Object.assign({}, held);
  for (const k in held) held[k] = false;
  const clones = new Map();
  const movers = (saveG.movers || []).map(o => { const c = Object.assign({}, o); clones.set(o, c); return c; });
  const solids = saveG.solids.map(s => clones.get(s) || s);
  let rot = null;
  if (saveG.rot) { rot = Object.assign({}, saveG.rot); rot.verts = saveG.rot.verts.map(v => v.slice()); clones.set(saveG.rot, rot); }
  const md = saveG.mode;
  setG({ map: saveG.map, solids, movers, rot, players: [], parts: [], state: 'play', trapOpen: saveG.trapOpen, elapsed: saveG.elapsed, zone: saveG.zone,
        mode: { canMove: () => true, speed: () => 1, onCrush() {}, maxFall: md.maxFall, canUseOrb: () => false } });
  const q = newPlayer(PLAYER_DEFS[0], { x: p.x + PW / 2, y: p.y + PH });
  Object.assign(q, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, mvx: p.mvx, kbVx: p.kbVx, onGround: p.onGround, coyote: p.coyote, launchT: p.launchT, launchVx: p.launchVx, face: p.face, jumpBuf: 0 });
  if (p.ground) q.ground = p.ground.s ? { s: clones.get(p.ground.s) || p.ground.s } : p.ground.rot ? { rot } : Object.assign({}, p.ground);
  G.players.push(q);
  const sc = Object.assign({}, sc0, { phase: 0, tau: 0, air: false });
  let t = 0, res = null;
  try {
    for (let first = true; t < maxT; first = false) {
      if (!first) {
        updateMovers(STEP);
        if (rot) { rot.dA = rot.w * STEP; rot.ang += rot.dA; rotVerts(rot); if (q.ground && q.ground.rot) carryRot(q, rot); }
        G.elapsed += STEP;
      }
      const r = scriptStep(sc, q, STEP);
      if (r.done) { res = { land: true }; break; }
      held[q.keys.left] = r.dir < 0; held[q.keys.right] = r.dir > 0; if (r.jump) q.jumpBuf = BUFFER;
      updatePlayer(q, STEP); t += STEP;
      const v = onTick && onTick(q, t, sc);
      if (v !== undefined && v !== null) { res = { hit: v }; break; }
      if (q.y > saveG.map.H + 200) break;
    }
  } finally { setG(saveG); for (const k in held) held[k] = !!saveH[k]; }
  let sup = null;
  if (q.onGround && q.ground) { const o = q.ground.s || q.ground.rot || q.ground.sl; for (const [k, c] of clones) if (c === o) sup = k; if (!sup) sup = o; }
  return Object.assign(res || {}, { x: q.x + PW / 2, y: q.y + PH, t, sup, ground: q.onGround });
}

// mode : 'onto' (atterrir sur un support / une surface), 'stomp' (retomber sur la tête), 'exit' (quitter un support mobile)
export function localSearch(p, mode, info) {
  const x = p.x + PW / 2, d = Math.sign((info.tx !== undefined ? info.tx : x) - x) || (p.face || 1);
  const cands = [];
  const P = LOCAL_PLANS(d), offs = mode === 'stomp' ? [40, -40] : [45, 95, -50];
  for (const pl of mode === 'stomp' ? P.slice(0, 5) : P) cands.push([x, 0, pl]);
  for (const off of offs) for (const pl of P.slice(0, mode === 'stomp' ? 2 : 4)) cands.push([x + d * off, Math.sign(off) * d, pl]);
  const g = info.g, d0 = mode === 'onto' ? Math.hypot(info.tx - x, info.ty - (p.y + PH)) : 0;
  let best = null; const t0 = performance.now();
  for (const [xs, dA, pl] of cands) {
    if (performance.now() - t0 > 4 || (best && best.score >= 900)) break;   // budget de calcul ; un bon saut suffit
    const sc = { xs, dA, pl };
    let onTick = null;
    if (mode === 'stomp') {
      const tq = info.q, vx = clamp(tq.mvx || 0, -260, 260) * 0.6;
      onTick = (q, t, s) => { if (s.phase !== 1 || q.vy <= 120) return null; const bx = tq.x + vx * t; return (q.x < bx + PW && q.x + PW > bx && q.y < tq.y + PH && q.y + PH > tq.y && q.y + PH - tq.y < PH * 0.55) ? t : null; };
    }
    const r = dynSim(p, sc, mode === 'stomp' ? 1.3 : 2.2, onTick);
    let score = -1e9;
    if (mode === 'stomp') { if (r.hit !== undefined) score = 2000 - r.hit * 100; }
    else if (mode === 'onto') {
      if (!r.ground) continue;
      const okSup = info.sup && r.sup === info.sup, okSurf = info.surf !== undefined && info.surf >= 0 && surfAt(g, r.x, r.y, false) === info.surf;
      if (okSup || okSurf) score = 1000 - r.t * 20 - Math.abs(r.x - info.tx) * 0.3;
      else { const dd = Math.hypot(r.x - info.tx, r.y - info.ty); if (dd < d0 - 50 && r.y <= p.y + PH + 4) score = -dd - r.t * 20; }
    } else if (mode === 'exit') {
      if (!r.ground || isDyn(r.sup)) continue;
      const j = surfAt(g, r.x, r.y, false); if (j < 0 || info.dist[j] > 1e8) continue;
      score = 900 - info.dist[j] * 80 - r.t * 20;
    }
    if (score > -1e9 && (!best || score > best.score)) best = { score, sc };
  }
  return best;
}

export function startLocal(p, best) { const b = p.bot; b.state = 'lexec'; b.sc = Object.assign({}, best.sc, { phase: 0, tau: 0, air: false }); b.edge = null; b.runup = false; }

export function canSearch(p) {   // une recherche à la fois, et pas trop souvent
  const b = p.bot;
  if (G.elapsed < b.lsT || (G.lsAt !== undefined && G.elapsed - G.lsAt < 0.03 && G.elapsed >= G.lsAt)) return false;
  G.lsAt = G.elapsed; b.lsT = G.elapsed + b.lvl.ls * (0.8 + Math.random() * 0.4); return true;
}
