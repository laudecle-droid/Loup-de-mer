import { G, settings } from '../core/state.js';
import { JUMP_V, PH, PW, U, ZIP_V } from '../core/config.js';
import { T } from '../game/loop.js';
import { blocks, carryRot, circleRect, free, hitR, rotVerts, slopeY, stands } from './geometry.js';
import { clamp, lerp } from '../core/util.js';
import { dust, snowPuff } from './fx.js';
import { grand } from '../core/rng.js';
import { placeAt } from './player.js';
export function geyserOn(gy) { if (gy.always) return true; const t = ((G.elapsed || 0) + gy.phase) % gy.period; return t < gy.on; }

export function inGeyser(p) {
  const cx = p.x + PW / 2, cy = p.y + PH / 2;
  for (const gy of G.map.geysers) if (cx > gy.x1 && cx < gy.x2 && cy < gy.bot && cy > gy.top && geyserOn(gy)) return gy;
  return null;
}

export function updateCrumbles(dt) {
  for (const s of G.solids) {
    if (s.bridge) {   // pont-levis au-dessus du geyser : s'ouvre quand quelqu'un monte dans la colonne juste en dessous
      const open = G.players.some(p => !p.out && !p.travel && p.x + PW > s.x && p.x < s.x + s.w && p.y + PH > s.y + 2 && p.y < s.y + 1.5 * U && !p.onGround && p.vy < 0);
      s.off = open; s.openK = clamp((s.openK || 0) + (open ? dt * 8 : -dt * 5), 0, 1);
      continue;
    }
    if (!s.crumble) continue;
    if (!s.state) s.state = 'ok';
    if (s.state === 'ok') { if (G.players.some(p => !p.out && p.onGround && p.ground && p.ground.s === s)) { s.state = 'shake'; s.t = 0.6; } }
    else if (s.state === 'shake') { s.t -= dt; s.shake = Math.sin(T * 70) * 1.5; if (s.t <= 0) { s.state = 'gone'; s.off = true; s.shake = 0; s.t = 4; dust(s.x + s.w / 2, s.y + s.h); for (const p of G.players) if (p.ground && p.ground.s === s) { p.onGround = false; p.ground = null; } } }
    else if (s.state === 'gone') { if (s.once) continue; s.t -= dt; if (s.t <= 0 && !G.players.some(p => !p.out && hitR(p.x, p.y, s))) { s.state = 'ok'; s.off = false; } }
  }
}

export function zipPoint(z, t) { return { x: lerp(z.x1, z.x2, t), y: lerp(z.y1, z.y2, t) }; }

export function grabZip(p) {
  const hx = p.x + PW / 2, hy = p.y + 3;
  for (const z of G.map.zips) {
    const dx = z.x2 - z.x1, dy = z.y2 - z.y1, l2 = dx * dx + dy * dy;
    const t = ((hx - z.x1) * dx + (hy - z.y1) * dy) / l2;
    if (t < 0.03 || t > 0.97) continue;
    const q = zipPoint(z, t);
    if (Math.hypot(hx - q.x, hy - q.y) < 12) {
      const want = (p.cmd ? p.cmd.dir : 0) || Math.sign(p.vx) || p.face || 1;
      const d = want * Math.sign(dx) > 0 ? 1 : -1;      // sens choisi : celui où l'on va
      p.zip = { z, t, l: Math.sqrt(l2), d }; p.vx = p.vy = 0; p.mvx = 0; p.kbVx = 0; p.onGround = false; p.ground = null; p.face = Math.sign(dx) * d; return;
    }
  }
}

export function fire(p, k) {
  p.fly = { t: 0, T: k.T, x0: p.x + PW / 2, y0: p.y + PH, x1: k.tx, y1: k.ty, h: k.h };
  p.onGround = false; p.ground = null; p.face = Math.sign(k.tx - p.x) || p.face; k.anim = 1;
  dust(p.x + PW / 2, p.y + PH);
}

export function updateRide(p, dt) {
  if (p.immuneT > 0) p.immuneT -= dt;
  if (p.zip) {
    const r = p.zip, z = r.z;
    r.t += r.d * ZIP_V * dt / r.l;
    const q = zipPoint(z, clamp(r.t, 0, 1));
    p.x = q.x - PW / 2; p.y = q.y + 5; p.walkT += ZIP_V * dt;
    const jump = G.state === 'play' && p.jumpBuf > 0;
    p.jumpBuf -= dt;
    if (r.t >= 1 || r.t <= 0 || jump) {   // on lâche : l'élan continue
      const dir = Math.sign(z.x2 - z.x1) * r.d;
      p.zip = null; p.zipCD = 0.35; p.kbVx = dir * ZIP_V * 0.55; p.vy = jump ? -JUMP_V * 0.85 : 0; p.jumpBuf = 0;
      if (!free(p, p.x, p.y)) p.y -= 6;
    }
    return;
  }
  const f = p.fly; f.t += dt; const k = Math.min(1, f.t / f.T);
  const x = lerp(f.x0, f.x1, k), y = lerp(f.y0, f.y1, k) - 4 * f.h * k * (1 - k);
  p.x = x - PW / 2; p.y = y - PH; p.walkT += 600 * dt;
  if (k >= 1) { p.fly = null; placeAt(p, f.x1, f.y1); p.squash = 0.5; dust(f.x1, f.y1); }
}

/* ---------- plateformes mobiles, mur qui tombe ---------- */
// carré tournant : vitesse qui monte avec le temps de jeu, et ceux qui sont dessus tournent avec lui
// (aussi appelé chez l'invité en ligne pour son propre personnage : players = [moi])
export function stepRot(dt, players = G.players) {
  const R = G.rot; if (!R) return;
  if (R.w1 !== undefined) {   // accélération progressive, selon la durée de la partie (rapide à la fin, sans s'affoler)
    const k = clamp(G.elapsed / Math.max(10, settings.duration || 120), 0, 1);
    R.w = R.w0 + (R.w1 - R.w0) * Math.pow(k, 1.4);
  }
  R.dA = R.w * dt; R.ang += R.dA; rotVerts(R);
  for (const p of players) if (!p.travel && p.ground && p.ground.rot) carryRot(p, R);
}

// plateformes mobiles ; chez l'invité en ligne, players = [moi] et crush = false (c'est l'hôte qui décide des écrasements)
export function updateMovers(dt, players = G.players, crush = true) {
  for (const m of G.movers) {
    const ox = m.x, oy = m.y;
    m.update(m, dt);
    const dx = m.x - ox, dy = m.y - oy;
    if (!dx && !dy) continue;
    for (const p of players) {
      if (p.travel || p.out) continue;
      if (p.ground && p.ground.s === m) {
        if (dy < 0 && p.y + dy < 2) { slideOff(p, m); continue; }   // le bloc remonte jusqu'au plafond : on glisse sur le côté
        if (free(p, p.x + dx, p.y + dy) || dy > 0) { p.x += dx; p.y += dy; }
        continue;
      }
      if (!blocks(p, m) || !hitR(p.x, p.y, m)) continue;
      if (dy < 0 && m.y - PH < 2) { slideOff(p, m); continue; }
      if (dy < 0 && p.y + PH - m.y <= -dy + 8) { p.y = m.y - PH; if (p.vy > 0) p.vy = 0; if (stands(p, m)) { p.onGround = true; p.ground = { s: m }; } }
      else if (dy > 0 && m.y + m.h - p.y <= dy + 8) { p.y = m.y + m.h; if (p.vy < 0) p.vy = 0; }
      else if (dx) p.x = dx > 0 ? m.x + m.w : m.x - PW;
      else p.y = m.y - PH;
      let crushed = p.x < 0 || p.x + PW > G.map.W;
      for (const s of G.solids) if (s !== m && blocks(p, s) && hitR(p.x, p.y, s)) { crushed = true; break; }
      if (crushed && crush) G.mode.onCrush(p);
    }
  }
}

export function slideOff(p, m) {
  const left = p.x + PW / 2 < m.x + m.w / 2;
  for (const nx of left ? [m.x - PW - 1, m.x + m.w + 1] : [m.x + m.w + 1, m.x - PW - 1]) if (free(p, nx, Math.max(p.y, 2))) { p.x = nx; p.y = Math.max(p.y, 2); break; }
  p.onGround = false; p.ground = null; if (p.vy < 0) p.vy = 0;
}

export function oscMover(s, ax, ay, period, phase = 0) {
  s.bx = s.x; s.by = s.y; s.t = phase * period;
  s.update = (m, dt) => { m.t += dt; const k = 0.5 - 0.5 * Math.cos(m.t / period * Math.PI * 2); m.x = m.bx + ax * k; m.y = m.by + ay * k; };
  return s;
}

export function thwompMover(s, groundY) {
  s.topY = s.y; s.groundY = groundY; s.state = 'up'; s.t = grand(2, 4); s.vy = 0;
  s.update = (m, dt) => {
    m.t -= dt;
    if (m.state === 'up' && m.t <= 0) { m.state = 'shake'; m.t = 0.6; }
    else if (m.state === 'shake') { m.shake = Math.sin(T * 60) * 2; if (m.t <= 0) { m.state = 'fall'; m.vy = 300; m.shake = 0; } }
    else if (m.state === 'fall') {
      m.vy = Math.min(m.vy + 3000 * dt, 1400); m.y += m.vy * dt;
      if (m.y + m.h >= m.groundY) { m.y = m.groundY - m.h; m.state = 'down'; m.t = 0.8; dust(m.x + m.w / 2, m.groundY); }
    }
    else if (m.state === 'down' && m.t <= 0) m.state = 'rise';
    else if (m.state === 'rise') { m.y -= 70 * dt; if (m.y <= m.topY) { m.y = m.topY; m.state = 'up'; m.t = grand(2.5, 4.5); } }
  };
  return s;
}

/* ---------- canon à boules de neige (carte Neige) ----------
   Tire à intervalle régulier ; une boule qui touche un joueur le bouscule un peu (sans le figer) puis éclate.
   L'état vit dans G.snow (données simples) : en ligne, l'hôte le calcule et les invités le reçoivent. */
export function stepCannon(dt) {
  const k = G.map.cannon; if (!k) return;
  const S = G.snow || (G.snow = { t: k.first, balls: [], fire: 0 });
  S.fire = Math.max(0, S.fire - dt * 3);
  if (G.state === 'play') { S.t -= dt; if (S.t <= 0) { S.t = k.period; S.fire = 1; S.balls.push({ x: k.x + k.dir * 30, y: k.y, vx: k.dir * k.speed }); } }
  for (const b of S.balls) {
    b.x += b.vx * dt;
    for (const p of G.players) {
      if (p.out || p.travel || !circleRect(b.x, b.y, k.r, p)) continue;
      p.kbVx = Math.sign(b.vx) * k.push; p.mvx *= 0.5;
      if (k.freeze && p.frozenT < k.freeze) { p.frozenT = k.freeze; p.frozenMax = k.freeze; }   // la boule fige un instant
      if (p.onGround) { p.vy = -k.hop; p.onGround = false; p.ground = null; }
      b.dead = true; snowPuff(b.x, b.y, 12); break;
    }
    if (b.dead) continue;
    if (b.x < 0 || b.x > G.map.W) { b.dead = true; continue; }
    const hit = G.solids.some(s => !s.off && s.kind !== 'oneway' && b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + s.h)
      || G.map.slopes.some(sl => b.x > sl.x1 && b.x < sl.x2 && Math.abs(b.y - slopeY(sl, b.x) - sl.t / 2) < sl.t / 2 + k.r * 0.6);
    if (hit) { b.dead = true; snowPuff(b.x, b.y, 10); }
  }
  S.balls = S.balls.filter(b => !b.dead);
}
