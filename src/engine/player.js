import { BUFFER, COYOTE, GEY_ACC, GEY_V, GRAV_DOWN, GRAV_UP, JUMP_V, MAX_FALL, PH, PW, RUN, SNAP_DOWN, STEP_UP, bounceV, handlingFor } from '../core/config.js';
import { G, settings } from '../core/state.js';
import { bubbles } from './fx.js';
import { grabZip, inGeyser, updateRide } from './world.js';
import { moveX, moveY, resolvePolys, resolveRot, surfaceAt } from './geometry.js';
/* ---------- joueur ---------- */
export function newPlayer(d, s) {
  return { ...d, x: s.x - PW / 2, y: s.y - PH, vx: 0, vy: 0, kbVx: 0, face: s.x < (G ? G.map.W / 2 : 800) ? 1 : -1, onGround: false, ground: null, coyote: 0, jumpBuf: 0, frozenT: 0, frozenMax: 1, immuneT: 0, walkT: 0, squash: 0, hidden: false, travel: null, launchT: 0, launchVx: 0, bonks: 0, score: 0, out: false };
}

export function placeAt(p, x, y) { p.x = x - PW / 2; p.y = y - PH; p.vx = p.vy = p.kbVx = 0; p.mvx = 0; p.onGround = false; p.ground = null; p.launchT = 0; p.travel = null; }

export function updatePlayer(p, dt) {
  if (p.travel) {
    p.travel.t += dt;
    if (p.travel.t >= p.travel.dur) {
      const tr = p.travel; p.travel = null;
      placeAt(p, tr.to.x, tr.to.y);
      if (tr.done) tr.done(p);
      bubbles(tr.to.x, tr.to.y - 12, 6);
    }
    return;
  }
  if (p.cmd && p.cmd.jump) { p.jumpBuf = BUFFER; p.cmd = { dir: p.cmd.dir, jump: false }; }   // un saut par appui
  if (p.out) return;
  if (p.finished) { p.y = p.finY + Math.sin(G.elapsed * 3 + p.id) * 3; p.vx = p.vy = 0; return; }
  if (p.fly || p.zip) { updateRide(p, dt); return; }
  if (p.zipCD > 0) p.zipCD -= dt;
  if (G.state === 'play' && p.frozenT > 0) p.frozenT -= dt;
  if (p.immuneT > 0) p.immuneT -= dt;
  p.jumpBuf -= dt;
  const can = G.state === 'play' && p.frozenT <= 0 && G.mode.canMove(p);
  let dir = 0;
  if (can && p.cmd) dir = p.cmd.dir;   // la commande vient du contrôleur du joueur (clavier, manette, tactile, bot…)
  p.kbVx *= Math.exp(-dt * 7); if (Math.abs(p.kbVx) < 5) p.kbVx = 0;
  const H = handlingFor(G.net && G.netSens ? G.netSens : settings.sens);   // bots et humains : exactement la même conduite (en ligne : celle de l'hôte)
  const target = dir * RUN * H.run;   // aucun bonus ni malus de vitesse, pour personne, dans aucun mode
  if (p.mvx === undefined) p.mvx = 0;
  if (p.launchT <= 0 && Math.abs(p.mvx) > RUN * 1.35) p.mvx = Math.sign(p.mvx) * RUN * 1.35;   // fin de propulsion
  let acc = p.onGround ? (dir ? H.ga : H.gd) : (dir ? H.aa : H.ad);
  if (dir && p.mvx * dir < 0) acc += p.onGround ? H.gd : 2 * H.ga + H.gd;   // demi-tour : vif, même en l'air
  if (p.mvx < target) p.mvx = Math.min(target, p.mvx + acc * dt); else if (p.mvx > target) p.mvx = Math.max(target, p.mvx - acc * dt);
  let vx = p.mvx;
  if (p.launchT > 0) { p.launchT -= dt; vx = p.mvx = p.launchVx; }
  const carry = (p.onGround && p.ground && p.ground.s && p.ground.s.conv) || 0;   // tapis roulant (coulée)
  p.vx = vx + p.kbVx + carry;
  if (dir) p.face = dir;
  if (p.onGround) p.coyote = COYOTE; else p.coyote -= dt;
  if (can && p.launchT <= 0 && p.jumpBuf > 0 && p.coyote > 0 && p.vy >= 0) {   // un saut par appui : rester appuyé ne relance pas
    if (dir && p.mvx * dir < 0) p.mvx = dir * Math.abs(p.mvx) * 0.6;           // on change de sens au moment du saut
    p.vy = -JUMP_V; p.onGround = false; p.ground = null; p.coyote = 0; p.jumpBuf = 0;
    if (dir && p.mvx * dir < 0) p.mvx = dir * Math.abs(p.mvx) * 0.7;   // sauter en changeant de sens : on repart aussitôt de l'autre côté
    if (G.map.bubbles) bubbles(p.x + PW / 2, p.y + PH, 2);
  }
  const wasGround = p.onGround, vyBefore = p.vy;
  const onRot = p.ground && p.ground.rot;
  const onBridgeLevel = p.onGround && G.solids.some(s => s.bridge && Math.abs(s.y - (p.y + PH)) < 3);   // posé au niveau d'un pont : on traverse sans décoller
  const gz = G.map.geysers && !onBridgeLevel && inGeyser(p);
  if (gz) { if (p.vy > -GEY_V) p.vy = Math.max(p.vy - GEY_ACC * dt, -GEY_V); if (p.onGround) { p.onGround = false; p.ground = null; } }
  else if (!p.onGround || onRot) p.vy = Math.min(p.vy + (p.vy < 0 ? GRAV_UP : GRAV_DOWN) * dt, G.mode.maxFall || MAX_FALL);
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(p.vx), Math.abs(p.vy)) * dt / 6));
  const sdt = dt / n;
  for (let i = 0; i < n; i++) {
    const x0 = p.x; moveX(p, p.vx * sdt); if (p.vx && Math.abs(p.x - x0) < Math.abs(p.vx * sdt) * 0.3) { p.mvx = Math.sign(p.mvx) * Math.min(Math.abs(p.mvx), 120); p.kbVx = 0; }   // contre un mur : on garde un peu d'élan pour s'engouffrer dans une ouverture
    if (p.onGround && p.vy >= 0 && !(p.ground && p.ground.rot)) {
      const sup = surfaceAt(p, STEP_UP, SNAP_DOWN);
      if (sup) { p.y = sup.y - PH; p.vy = 0; p.ground = sup.g; }
      else { p.onGround = false; p.ground = null; }
    } else {
      if (p.ground && p.ground.rot) { p.onGround = false; p.ground = null; }
      moveY(p, p.vy * sdt);
    }
    if (G.rot) resolveRot(p, G.rot);
    if (G.map.polys.length) resolvePolys(p);
  }
  if (p.onGround && p.ground && p.ground.s) {
    const s = p.ground.s;
    if (s.kind === 'bounce' && !wasGround) { p.vy = -bounceV(s.power); p.onGround = false; p.ground = null; p.coyote = 0; s.anim = 1; if (G.map.bubbles) bubbles(p.x + PW / 2, p.y + PH, 6); }
    else if (s.kind === 'launch') { p.launchT = s.time; p.launchVx = s.vx; p.vy = -s.vy; p.onGround = false; p.ground = null; p.coyote = 0; s.anim = 1; p.face = Math.sign(s.vx); }
  }
  if (G.map.zips && !p.onGround && !(p.zipCD > 0) && !gz) grabZip(p);
  if (p.onGround && !wasGround) p.squash = Math.min(0.7, Math.max(vyBefore, 250) / 1000);
  p.squash = Math.max(0, p.squash - dt * 6);
  p.walkT += Math.abs(p.vx) * dt;
  const cx = p.x + PW / 2, cy = p.y + PH / 2;
  p.hidden = false;
  for (const z of G.map.hide) if (cx > z.x1 - 2 && cx < z.x2 + 2 && cy > z.y - 56 && cy < z.y + 2) { p.hidden = true; if (dir || !p.onGround) z.rustle = Math.min(1, (z.rustle || 0) + 0.08); }
}
