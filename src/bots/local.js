import { BOT_PLANS } from './plans.js';
import { G, setG } from '../core/state.js';
import { PH, PLAYER_DEFS, PW, RUN, STEP } from '../core/config.js';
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

// Temps de réflexion permis par image affichée, tous bots confondus : au-delà, les coups d'œil attendent l'image suivante. Le jeu reste fluide sur un appareil lent.
let spent = 0; const ALLOW = 4; export const newFrame = () => { spent = 0; }, tired = () => spent > ALLOW;
export function dynSim(...a) { const t = performance.now(); try { return simulate(...a); } finally { spent += performance.now() - t; } }
function simulate(p, sc0, maxT, onTick) {
  const saveG = G;
  const clones = new Map();
  const movers = (saveG.movers || []).map(o => { const c = Object.assign({}, o); clones.set(o, c); return c; });
  const far = 420 * maxT + 90, solids = []; for (const s of saveG.solids) if (clones.has(s)) solids.push(clones.get(s)); else if (s.x < p.x + far && s.x + (s.w || 0) > p.x - far || s.x === undefined) solids.push(s);   // ce qu'il ne peut pas atteindre d'ici là ne compte pas
  let rot = null;
  if (saveG.rot) { rot = Object.assign({}, saveG.rot); rot.verts = saveG.rot.verts.map(v => v.slice()); clones.set(saveG.rot, rot); }
  const md = saveG.mode;
  setG({ map: saveG.map, solids, movers, rot, players: [], parts: [], state: 'play', trapOpen: saveG.trapOpen, elapsed: saveG.elapsed, zone: saveG.zone,
        mode: { canMove: () => true, onCrush() {}, maxFall: md.maxFall, canUseOrb: () => false, noSlide: md.noSlide }, ep: saveG.ep });
  const q = newPlayer(PLAYER_DEFS[0], { x: p.x + PW / 2, y: p.y + PH });
  Object.assign(q, { x: p.x, y: p.y, vx: p.vx, vy: p.vy, mvx: p.mvx, kbVx: p.kbVx, onGround: p.onGround, coyote: p.coyote, launchT: p.launchT, launchVx: p.launchVx, face: p.face, iceT: p.iceT, jumpBuf: 0 });
  q.hawk = p.hawk; q.gone = p.gone;
  if (p.ground) q.ground = p.ground.s ? { s: clones.get(p.ground.s) || p.ground.s } : p.ground.rot ? { rot } : Object.assign({}, p.ground);
  G.players.push(q); const one = saveG.mouse === p ? solids.filter(s => s.solidFor) : []; for (const s of one) if (s.solidFor.has(p)) s.solidFor.add(q);   // hachures du Parcours déjà franchies par la souris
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
      q.cmd = { dir: r.dir || 0, jump: !!r.jump };
      updatePlayer(q, STEP); t += STEP; for (const s of one) if (q.y + PH <= s.y && q.x + PW > s.x && q.x < s.x + s.w) s.solidFor.add(q);
      const v = onTick && onTick(q, t, sc);
      if (v !== undefined && v !== null) { res = { hit: v }; break; }
      if (q.y > saveG.map.H + 200) break;
    }
  } finally { setG(saveG); for (const s of one) s.solidFor.delete(q); }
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

// Le saut prévu par le graphe réussit-il vraiment d'ici, avec cet élan, cette sensibilité et ces plateformes qui bougent ? Sinon, un autre
// saut qui mène au même endroit, ou au moins plus près du but. Rend null s'il n'y en a pas : inutile de sauter pour rien.
export function checkJump(p, g, to, pl, left) {
  const x = p.x + PW / 2, t0 = performance.now(), land = q => { const r = dynSim(p, { xs: x, dA: 0, pl: q }, 2.6), j = r.ground && r.sup && !isDyn(r.sup) ? surfAt(g, r.x, r.y, false) : -1; return j; };
  if (land(pl) === to) return pl;
  const here = left ? left[surfAt(g, x, p.y + PH, false)] ?? 1e9 : 0; let best = null, bd = here - .25;
  for (const q of BOT_PLANS) {
    if (performance.now() - t0 > 6) break; if (q === pl) continue;
    const j = land(q); if (j === to) return q; if (j >= 0 && left && left[j] < bd) { bd = left[j]; best = q; }
  }
  return best;
}

// Épervier : l'oiseau serré de près essaie en pensée ses sauts et ses courses, et garde celui qui passe le plus loin des éperviers
// (prévus : en l'air ils continuent leur saut, au sol ils courent sur lui). dir : sens du nid d'arrivée.
// val : intérêt de l'endroit où l'on retombe ; air : déjà en plein saut, il ne reste qu'à diriger.
export function dodgeSearch(p, hawks, dir, air, w, val) {
  const lag = w.eL;
  const x = p.x + PW / 2, cands = [], t0 = performance.now(); let best = null;
  const d1 = dir || Math.sign(p.x - hawks[0].x) || 1;
  if (air) cands.push([d1, 0, -1, 0], [-d1, 0, -1, 0], [0, 0, -1, 0], [d1, 0, .2, -d1], [-d1, 0, .2, d1]);
  else { for (const d of [d1, -d1]) for (const pl of [[d, 1, -1, 0], [d, 0, -1, 0], [d, 1, .3, -d], [d, 1, .18, 0]]) cands.push(pl); cands.push([0, 1, -1, 0]); }
  for (const pl of cands) {
    if (performance.now() - t0 > 4) break;
    let near = 1e9, tn = 0;
    const r = dynSim(p, { xs: x, dA: 0, pl }, w.eH, (q, t) => {
      for (const h of hawks) {
        const tt = Math.max(0, t - Math.max(0, h.frozenT) - lag), v = h.mvx || 0;
        // au sol, il court sur nous ; en l'air, il finit son saut
        const hx = h.onGround ? h.x + Math.sign(q.x - h.x) * Math.min(Math.abs(q.x - h.x), RUN * tt) : h.x + v * t, hy = h.onGround ? h.y : h.y + h.vy * t + 700 * t * t;
        const dd = Math.hypot(Math.max(0, Math.abs(q.x - hx) - PW), Math.max(0, Math.abs(q.y - hy) - PH)); if (dd < near) { near = dd; tn = t; }
      }
      return near < 3 ? tn : null;
    });
    const out = r.y > G.map.fallY ? 90 : 0;   // tomber fait revenir au centre : pas dramatique, mais du temps perdu
    const score = (r.hit !== undefined ? -900 + r.hit * 300 : Math.min(near, w.eM)) + (r.x - x) * dir * .25 - out + (val ? val(r.x, r.y) : 0);
    if (!best || score > best.score) best = { score, sc: { xs: x, dA: 0, pl } };
  }
  return best;
}

// Épervier : le bond (ou la course) qui touche l'oiseau le plus tôt, en supposant qu'il continue sur sa lancée
export function pounceSearch(p, q, air, w) {
  const x = p.x + PW / 2, d = Math.sign(q.x - p.x) || p.face || 1, t0 = performance.now(); let best = null;
  const flee = w.cF * RUN, dir = Math.sign(q.x - p.x);   // une proie au sol accélère pour s'éloigner
  for (const pl of air ? [[d, 0, -1, 0], [0, 0, -1, 0], [-d, 0, -1, 0], [d, 0, .18, 0], [d, 0, .25, -d]] : [[d, 1, -1, 0], [d, 0, -1, 0], [d, 1, .2, 0], [0, 1, -1, 0], [d, 1, .35, -d], [0, 1, .12, d]]) {
    if (performance.now() - t0 > 4) break;
    const r = dynSim(p, { xs: x, dA: 0, pl }, w.cH, (h, t) => {
      const bx = q.x + (q.mvx || 0) * t + (q.onGround ? dir * flee * t * t : 0), by = q.onGround ? q.y : q.y + q.vy * t + 700 * t * t;
      return Math.abs(h.x - bx) < PW - 3 && Math.abs(h.y - by) < PH - 3 ? t : null;
    });
    if (r.hit !== undefined && (!best || r.hit < best.t)) best = { t: r.hit, sc: { xs: x, dA: 0, pl } };
  }
  return best;
}

export function startLocal(p, best) { const b = p.bot; b.state = 'lexec'; b.sc = Object.assign({}, best.sc, { phase: 0, tau: 0, air: false }); b.edge = null; b.runup = false; }

export function canSearch(p) {   // une recherche à la fois, et pas trop souvent
  const b = p.bot; if (tired()) return false;
  if (G.elapsed < b.lsT || (G.lsAt !== undefined && G.elapsed - G.lsAt < 0.03 && G.elapsed >= G.lsAt)) return false;
  G.lsAt = G.elapsed; b.lsT = G.elapsed + b.lvl.ls * (0.8 + Math.random() * 0.4); return true;
}
