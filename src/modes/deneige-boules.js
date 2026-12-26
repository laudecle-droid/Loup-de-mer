import { FULL } from '../input/charge.js';
import { G } from '../core/state.js';
import { PH, PW } from '../core/config.js';
import { baseY } from './deneige-missions.js';
import { circleRect, slopeY } from '../engine/geometry.js';
import { hitFox, manUp, popMan } from './deneige-events.js';
import { hitTarget } from './deneige-cible.js';
import { snowPuff } from '../engine/fx.js';
/* DÉNEIGEUSE — les boules de neige. Un appui, une boule, droit devant soi : pas de visée. Plus on garde le bouton appuyé, plus elle part loin. Elle fige un court instant celui qu'elle touche,
   sans le pousser (aucune projection dans ce jeu), et on ne peut pas l'enchaîner : touché, on est tranquille un moment. Aucun point à la clé.
   Tout vit dans G.nb et sur les joueurs, en données simples : en ligne, l'hôte calcule et les invités reçoivent. */
const SPEED = 470, UP = 150, MORE = [450, 150], GRAV = 760, R = 7, AGAIN = .75, FREEZE = .45, SAFE = 2.6;
export function initBalls() { G.nb = []; G.nbN = 0; G.nbHit = 0; for (const p of G.players) Object.assign(p, { nbT: 0, nbSafe: 0, snowy: 0, by: -1 }); }
export function stepBalls(dt) {
  for (const p of G.players) {
    p.nbT = Math.max(0, p.nbT - dt); p.nbSafe = Math.max(0, p.nbSafe - dt); p.snowy = Math.max(0, p.snowy - dt); if (p.bot) aim(p, dt);
    if (!p.actQ) continue; const k = (Math.max(1, Math.min(FULL, p.actQ)) - 1) / (FULL - 1); p.actQ = 0; if (p.nbT > 0 || p.frozenT > 0 || p.travel || p.out) continue;
    p.nbT = AGAIN; const f = p.face || 1; G.nbN++; G.nb.push({ x: p.x + PW / 2 + f * 15, y: p.y + 7, vx: f * (SPEED + MORE[0] * k), vy: -UP - MORE[1] * k, o: p.id });
  }
  for (const b of G.nb) {
    b.vy += GRAV * dt; b.x += b.vx * dt; b.y += b.vy * dt;
    for (const p of G.players) {
      if (p.id === b.o || p.out || p.travel || !circleRect(b.x, b.y, R, p)) continue;
      b.dead = 1; G.nbHit++; snowPuff(b.x, b.y, 16); p.snowy = 1.6; p.by = b.o;
      if (p.nbSafe <= 0) { p.frozenT = Math.max(p.frozenT, FREEZE); p.frozenMax = Math.max(.01, p.frozenT); p.nbSafe = SAFE; if (p.bot) p.bot.mad = 1; } break;
    }
    if (b.dead) continue; if (hitTarget(b) || hitFox(b)) { b.dead = 1; continue; }
    if (G.ev && G.ev.k === 'bonshommes') { const o = G.ev.l.find(q => manUp(q, G.ev) > .6 && Math.abs(q.x - b.x) < 24 && b.y < baseY(G.map.snow[q.s], q.x) && b.y > baseY(G.map.snow[q.s], q.x) - 84); if (o) { b.dead = 1; G.nbHit++; popMan(o, G.players.find(q => q.id === b.o)); continue; } }
    if (b.x < 0 || b.x > G.map.W || b.y > G.map.fallY || G.solids.some(s => !s.off && b.x > s.x && b.x < s.x + s.w && b.y > s.y && b.y < s.y + Math.min(s.h, 30)) || G.map.slopes.some(s => b.x > s.x1 && b.x < s.x2 && Math.abs(b.y - slopeY(s, b.x) - 6) < 9)) { b.dead = 1; snowPuff(b.x, b.y - 4, 9); }
  }
  if (G.nb.some(b => b.dead)) G.nb = G.nb.filter(b => !b.dead);
}
// un bot ne commence jamais : il rend la boule à celui qui l'a touché, une fois, dès qu'il l'a à portée (il se tourne vers lui)
function aim(p, dt) {
  const b = p.bot; if (!b.mad || p.nbT > 0 || p.frozenT > 0) return; const q = G.players.find(r => r.id === p.by); if (!q || q === p) { b.mad = 0; return; }
  const dx = q.x - p.x, dy = q.y - p.y; if (Math.abs(dx) > 50 && Math.abs(dx) < 270 && Math.abs(dy) < 34 && Math.random() < dt * b.lvl.look * 1.6) { p.face = Math.sign(dx); b.act = true; b.mad = 0; }
}
export function drawBalls(c) {
  for (const p of G.players) {   // la boule grossit dans la main tant qu'on attend, et quelques points montrent son départ (seulement sur l'écran de celui qui lance)
    const k = p.ctrl && p.ctrl.hold ? p.ctrl.hold() : 0; if (k <= 0 || p.out || p.frozenT > 0) continue; const f = p.face || 1, x = (p.rx ?? p.x) + PW / 2 + f * 13, y = (p.ry ?? p.y) + 3, vx = f * (SPEED + MORE[0] * k), vy = -UP - MORE[1] * k, w = k >= 1 ? Math.sin(performance.now() / 45) * 1.2 : 0;
    c.save(); c.fillStyle = '#fff'; for (let i = 1; i < 7; i++) { const t = i * .042; c.globalAlpha = (.75 - i * .1) * Math.min(1, k * 5); c.beginPath(); c.arc(x + vx * t, y + vy * t + GRAV * t * t / 2, 3 - i * .25, 0, 7); c.fill(); }
    c.globalAlpha = 1; c.strokeStyle = k >= 1 ? '#ffd97a' : '#7f95c4'; c.lineWidth = 1.6; c.beginPath(); c.arc(x + w, y, 4 + 5 * k, 0, 7); c.fill(); c.stroke(); c.restore();
  }
  for (const p of G.players) if (p.snowy > 0 && !p.out) {   // de la neige plein la tête
    const x = (p.rx ?? p.x) + PW / 2, y = p.ry ?? p.y; c.save(); c.globalAlpha = Math.min(1, p.snowy * 2); c.fillStyle = '#fff'; c.beginPath(); c.ellipse(x, y + 3, 12, 5, 0, 0, 7); c.fill(); c.beginPath(); c.arc(x - 7, y + 8, 4, 0, 7); c.arc(x + 6, y + 7, 3.4, 0, 7); c.fill(); c.restore();
  }
  for (const b of G.nb || []) {
    const v = Math.hypot(b.vx, b.vy) || 1; c.save(); c.globalAlpha = .35; c.strokeStyle = '#fff'; c.lineCap = 'round'; c.lineWidth = 8; c.beginPath(); c.moveTo(b.x, b.y); c.lineTo(b.x - b.vx / v * 24, b.y - b.vy / v * 24); c.stroke(); c.restore();
    c.fillStyle = '#fff'; c.strokeStyle = '#7f95c4'; c.lineWidth = 1.6; c.beginPath(); c.arc(b.x, b.y, R, 0, 7); c.fill(); c.stroke();
  }
  void PH;
}
