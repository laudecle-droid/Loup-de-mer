import { G, settings } from '../core/state.js';
import { PH, PW, SKIN_SCALE } from '../core/config.js';
import { T } from '../game/loop.js';
import { TRAIL_LIFE, drawPuff } from '../cosmetics/extras.js';
import { ZONE_HP, ZONE_TICK } from '../modes/zone.js';
import { drawPet } from '../cosmetics/draw.js';
import { drawWho, gameLook } from '../cosmetics/looks.js';
import { rr } from '../core/util.js';
/* =========================================================
   PERSONNAGES (le "skin" dépend de la carte)
   ========================================================= */
export function eye(c, x, y, r, look = 1.5) {
  const d = (X, Y, R, f) => { c.fillStyle = f; c.beginPath(); c.arc(X, Y, R, 0, Math.PI * 2); c.fill(); };
  d(x + .1, y + .25, r + .35, 'rgba(12,14,44,.28)'); d(x, y, r, '#cfdcf2'); d(x, y - r * .1, r * .93, '#fff'); d(x + look, y, r * .54, '#0b1a2a'); d(x + look * 1.1, y + r * .16, r * .3, '#24425f'); d(x + look + r * .2, y - r * .24, r * .2, '#fff'); d(x + look - r * .2, y + r * .24, r * .09, 'rgba(255,255,255,.8)');
}

export function drawSkin(c, skin, col, dark, face, o) {
  c.save(); c.scale(face * (o.sx || 1), o.sy || 1);
  const wolf = o.wolf, wg = o.wag || 0;
  if (skin === 'fish') {
    c.fillStyle = dark; c.beginPath(); c.moveTo(-6, -12); c.lineTo(-11, -19 + wg); c.lineTo(-11, -5 + wg); c.closePath(); c.fill();
    rr(c, -7, -24, 18, 24, 8); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = dark; c.stroke();
    c.fillStyle = 'rgba(255,255,255,.3)'; rr(c, -3, -9, 12, 6, 3); c.fill();
    if (!wolf) { c.fillStyle = dark; c.beginPath(); c.moveTo(-3, -23.5); c.quadraticCurveTo(1, -30, 6, -23.5); c.closePath(); c.fill(); }
    eye(c, 5, -15, 5);
  } else if (skin === 'kid' || skin === 'knight' || skin === 'elf') {
    c.fillStyle = dark; rr(c, -6, -4, 5, 4, 2); c.fill(); rr(c, 3, -4, 5, 4, 2); c.fill();
    rr(c, -8, -24, 18, 21, 8); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = dark; c.stroke();
    if (skin === 'kid' && !wolf && !o.nohat) { c.fillStyle = dark; c.beginPath(); c.moveTo(-9, -19); c.quadraticCurveTo(1, -30, 11, -19); c.lineTo(15, -18); c.lineTo(11, -16); c.lineTo(-9, -16); c.closePath(); c.fill(); }
    if (skin === 'elf' && !wolf && !o.nohat) {   // bonnet de laine à pompon (carte Neige)
      c.fillStyle = dark; c.beginPath(); c.moveTo(-9, -18); c.quadraticCurveTo(-6, -31, 4, -30); c.quadraticCurveTo(11, -29, 12, -22 + wg * .3); c.lineTo(11, -18); c.closePath(); c.fill();
      c.fillStyle = '#f4f8ff'; rr(c, -10, -20, 22, 5, 2.5); c.fill(); c.beginPath(); c.arc(12.5, -22 + wg * .3, 3.6, 0, Math.PI * 2); c.fill();
    }
    if (skin === 'knight') { c.fillStyle = '#2b2b2b'; c.fillRect(-8, -20, 18, 4); c.beginPath(); c.moveTo(-8, -18); c.lineTo(-14, -15 + wg * .5); c.lineTo(-12, -20); c.closePath(); c.fill(); }
    eye(c, 4, -12, 4);
  } else if (skin === 'golem') {   // petit golem de lave : corps de la couleur du joueur, carapace de basalte, fissures qui brillent
    c.fillStyle = '#2a2026'; rr(c, -7, -5, 6, 5, 2); c.fill(); rr(c, 3, -5, 6, 5, 2); c.fill();
    rr(c, -9, -23, 20, 20, 7); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = dark; c.stroke();
    c.fillStyle = '#3a3038'; c.beginPath(); c.moveTo(-10, -15); c.lineTo(-9, -24); c.lineTo(-2, -28); c.lineTo(6, -27); c.lineTo(12, -22); c.lineTo(12, -15); c.lineTo(6, -17); c.lineTo(0, -15); c.lineTo(-5, -17); c.closePath(); c.fill();
    c.strokeStyle = '#ffb347'; c.lineWidth = 1.4; c.beginPath(); c.moveTo(-4, -26); c.lineTo(-2, -21); c.lineTo(1, -23); c.moveTo(5, -26); c.lineTo(7, -20); c.stroke();
    c.fillStyle = 'rgba(255,255,255,.25)'; rr(c, -6, -11, 6, 5, 2); c.fill();
    eye(c, 4, -12, 4);
  } else if (skin === 'bird') {
    c.fillStyle = '#e8902a'; c.fillRect(-4, -3, 2, 3); c.fillRect(3, -3, 2, 3);
    c.beginPath(); c.ellipse(1, -12, 11, 11, 0, 0, Math.PI * 2); c.fillStyle = col; c.fill(); c.lineWidth = 2; c.strokeStyle = dark; c.stroke();
    c.fillStyle = dark; c.beginPath(); c.ellipse(-3, -10 + wg * .4, 6, 4, -0.4, 0, Math.PI * 2); c.fill();
    c.fillStyle = 'rgba(255,255,255,.35)'; c.beginPath(); c.ellipse(4, -7, 5, 3.5, 0, 0, Math.PI * 2); c.fill();
    if (wolf) { // épervier : bec crochu, sourcils
      c.fillStyle = '#4a4a4a'; c.beginPath(); c.moveTo(10, -15); c.quadraticCurveTo(17, -15, 15, -9); c.lineTo(11, -11); c.closePath(); c.fill();
      eye(c, 5, -15, 3.6, 1.2); c.strokeStyle = '#111'; c.lineWidth = 2.2; c.beginPath(); c.moveTo(1, -20); c.lineTo(9, -17); c.stroke();
      c.fillStyle = '#5a4636'; c.beginPath(); c.moveTo(-6, -22); c.lineTo(-1, -27); c.lineTo(2, -22); c.closePath(); c.fill();
    } else {
      c.fillStyle = '#f2a33a'; c.beginPath(); c.moveTo(11, -14); c.lineTo(16, -12); c.lineTo(11, -10); c.closePath(); c.fill();
      eye(c, 5, -15, 3.6, 1.2);
    }
  } else if (skin === 'cat') {
    c.strokeStyle = '#d0782f'; c.lineWidth = 3; c.lineCap = 'round'; c.beginPath(); c.moveTo(-8, -8); c.quadraticCurveTo(-16, -14 + wg, -13, -24); c.stroke();
    rr(c, -8, -20, 19, 20, 8); c.fillStyle = '#f0923f'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#8a4a17'; c.stroke();
    c.fillStyle = '#f0923f'; c.beginPath(); c.moveTo(-6, -18); c.lineTo(-4, -27); c.lineTo(1, -19); c.closePath(); c.fill(); c.stroke();
    c.beginPath(); c.moveTo(4, -19); c.lineTo(9, -27); c.lineTo(11, -17); c.closePath(); c.fill(); c.stroke();
    c.fillStyle = col; c.fillRect(-8, -7, 19, 3);
    eye(c, 5, -13, 3.6, 1.2); c.strokeStyle = '#5a2d0c'; c.lineWidth = 1; c.beginPath(); c.moveTo(9, -9); c.lineTo(15, -10); c.moveTo(9, -8); c.lineTo(15, -7); c.stroke();
  } else if (skin === 'mouse') {
    c.strokeStyle = '#d99aa5'; c.lineWidth = 1.6; c.beginPath(); c.moveTo(-7, -4); c.quadraticCurveTo(-16, -2 + wg, -18, -10); c.stroke();
    c.beginPath(); c.ellipse(1, -9, 10, 8.5, 0, 0, Math.PI * 2); c.fillStyle = '#b9b4ad'; c.fill(); c.lineWidth = 2; c.strokeStyle = '#6a645c'; c.stroke();
    c.beginPath(); c.arc(-2, -17, 5, 0, Math.PI * 2); c.fillStyle = '#b9b4ad'; c.fill(); c.stroke();
    c.fillStyle = '#e9a7b3'; c.beginPath(); c.arc(-2, -17, 2.6, 0, Math.PI * 2); c.fill();
    c.fillStyle = '#e07a8c'; c.beginPath(); c.arc(11, -8, 1.8, 0, Math.PI * 2); c.fill();
    c.fillStyle = col; c.fillRect(-6, -3, 13, 2.5);
    eye(c, 5, -11, 3, 1);
  }
  if (wolf && (skin === 'fish' || skin === 'kid' || skin === 'knight' || skin === 'elf')) {
    const top = skin === 'fish' ? -23 : -22;
    c.fillStyle = '#4b5361';
    c.beginPath(); c.moveTo(-4, top + 1); c.lineTo(-1, top - 9); c.lineTo(3, top); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(3, top); c.lineTo(7, top - 9); c.lineTo(10, top + 2); c.closePath(); c.fill();
    c.strokeStyle = '#0b1a2a'; c.lineWidth = 2; c.beginPath(); c.moveTo(0, top + 2); c.lineTo(9, top + 4.5); c.stroke();
    c.fillStyle = '#fff'; const my = skin === 'fish' ? -6 : -7;
    c.beginPath(); c.moveTo(4, my); c.lineTo(6, my + 3.5); c.lineTo(8, my); c.closePath(); c.fill();
  }
  c.restore();
}

export function skinOf(p) { if (G.map.id === 'parcours') return p.role; return G.map.skin; }

export function drawPlayerAt(c, p, x, y, sc, rot) {
  c.save(); c.translate(x, y); if (rot) c.rotate(rot);
  const sq = p.squash || 0;
  const sk = skinOf(p);
  // une perruque ou un chapeau n'aide ni ne gêne : la zone de contact reste celle du corps
  drawWho(c, { skin: sk, look: gameLook(p), color: p.color, dark: p.dark }, sc, p.face, T, { sx: 1 + sq * .22, sy: 1 - sq * .22, wag: Math.sin(p.walkT * 0.12) * 3, game: true });
  c.restore();
}

// traînées et animaux : seulement pour l'œil (calculés sur chaque appareil, sans toucher à la partie)
function drawExtras(c) {
  for (const p of G.players) {
    const L = gameLook(p); if (!L || !(L.trail || L.pet) || settings.plain) continue;
    const x = p.x + PW / 2, y = p.y + PH, hide = p.travel || p.out || p.safe || (G.mode.sink && G.mode.sink(p) > 0), H = L.path || (L.path = []), dirt = L.puffs || (L.puffs = []), last = H[H.length - 1];
    if (hide || (last && Math.hypot(last.x - x, last.y - y) > 120)) { H.length = 0; if (hide) dirt.length = 0; }
    if (!last || T - last.t > .015) H.push({ x, y, t: T, g: p.onGround });
    while (H.length > 2 && T - H[0].t > .5) H.shift();
    if (L.trail) {
      const life = TRAIL_LIFE[L.trail] || .9, step = L.trail === 't-pas' ? 17 : 11;
      if (L.trail === 't-pas' ? !hide && p.onGround && Math.abs(x - (L.lx ?? x + 99)) > step : !hide && Math.hypot(x - (L.lx ?? x + 99), y - (L.ly ?? y)) > step) { L.lx = x; L.ly = y; if (dirt.length < 26) { const x0 = x - p.face * 7; dirt.push({ x: x0, y, t: T, q: Math.random(), d: p.face, f: floorUnder(x0 - p.face * 8, y) - y }); } }
      for (let i = dirt.length - 1; i >= 0; i--) { const d = dirt[i], a = T - d.t; if (a >= life || a < 0) { dirt.splice(i, 1); continue; } c.save(); c.translate(d.x, d.y); drawPuff(c, L.trail, a, d.q, d.d, d.f); c.restore(); }
    }
    if (L.pet && !hide && H.length) {   // l'animal refait le chemin de son joueur, un tiers de seconde plus tard, et s'arrête juste derrière lui
      const q = H.find(h => T - h.t <= .3) || H[0], stop = Math.abs(q.x - x) < 24 && q.g && Math.abs(q.y - y) < 4, tx = stop ? x - p.face * 22 : q.x, on = stop && G.players.length ? solidUnder(tx, y) : true;
      L.px = L.px === undefined || Math.abs(L.px - tx) > 120 ? tx : L.px + ((on ? tx : x) - L.px) * .25; L.py = L.py === undefined || Math.abs(L.py - q.y) > 160 ? q.y : L.py + ((stop ? y : q.y) - L.py) * .4;
      const v = Math.abs(p.mvx || 0) > 30 ? 100 : 0; c.save(); c.globalAlpha = .92; c.translate(L.px, L.py); c.scale(.78, .78); drawPet(c, L.pet, T, p.face, v); c.restore();
    }
  }
}
// le sol sous un point : c'est là que retombent les traînées
function floorUnder(x, y) { let f = G.map.H; for (const s of G.solids) if (!s.off && s.kind !== 'wall' && s.kind !== 'gate' && x > s.x && x < s.x + s.w && s.y >= y - 3 && s.y < f) f = s.y; for (const l of G.map.slopes) if (x > l.x1 && x < l.x2) { const v = l.y1 + (x - l.x1) * (l.y2 - l.y1) / (l.x2 - l.x1); if (v >= y - 6 && v < f) f = v; } return f; }
const solidUnder = (x, y) => G.solids.some(s => !s.off && s.kind !== 'wall' && x > s.x + 4 && x < s.x + s.w - 4 && Math.abs(s.y - y) < 5) || y >= G.map.H - 4;

export function drawPlayers(c) {
  drawExtras(c);
  for (const p of G.players) {
    if (p.travel || p.out) continue;
    let a = 1;
    if (p.frozenT > 0 && G.state === 'play') a = 0.55 + 0.25 * Math.sin(T * 30);
    else if (p.immuneT > 0) a = Math.floor(T * 12) % 2 ? 0.55 : 1;
    if (p.safe) a = 0.6;
    c.globalAlpha = a;
    const sink = G.mode.sink ? G.mode.sink(p) : 0;   // Épervier : il sort du creux du tronc pendant le compte à rebours
    if (sink > 0) { c.save(); c.beginPath(); c.rect(0, 0, G.map.W, p.y + PH); c.clip(); }
    drawPlayerAt(c, p, p.x + PW / 2, p.y + PH + sink, SKIN_SCALE);
    if (sink > 0) c.restore();
    c.globalAlpha = 1;
    if (p.frozenT > 0 && G.state === 'play') { // anneau de gel
      const k = p.frozenT / p.frozenMax; c.strokeStyle = 'rgba(255,255,255,.85)'; c.lineWidth = 2.5;
      c.beginPath(); c.arc(p.x + PW / 2, p.y - 10, 6, -Math.PI / 2, -Math.PI / 2 + k * Math.PI * 2); c.stroke();
    }
  }
}

export function drawMarkers(c) {
  for (const p of G.players) {
    if (p.out) continue;
    const x = p.travel ? p.travel.to.x : p.x + PW / 2, y = p.travel ? p.travel.to.y - PH : p.y;
    if (G.mode.isWolf(p) && !p.travel) {
      const b = Math.sin(T * 6) * 2;
      c.fillStyle = '#ff3b30'; c.strokeStyle = 'rgba(20,10,10,.8)'; c.lineWidth = 2;
      // seul signe du loup ou de l'épervier : une flèche bien rouge, bordée de blanc puis de noir, lisible sur tous les décors, au-dessus des chapeaux
      const Y = y - 21 + b; c.lineJoin = 'round'; c.beginPath(); c.moveTo(x - 9, Y - 13); c.lineTo(x + 9, Y - 13); c.lineTo(x, Y); c.closePath(); c.strokeStyle = 'rgba(20,10,10,.75)'; c.lineWidth = 6; c.stroke(); c.strokeStyle = '#fff'; c.lineWidth = 3.2; c.stroke(); c.fill();
    }
    if (G.mode.hpBars && !p.travel) {
      const n = Math.max(ZONE_HP, p.hp), pw = 6, gap = 2, tw = n * pw + (n - 1) * gap, x0 = x - tw / 2, yy = y - 12;
      c.fillStyle = 'rgba(10,6,10,.7)'; rr(c, x0 - 3, yy - 3, tw + 6, 10, 4); c.fill();
      for (let i = 0; i < n; i++) { c.fillStyle = i < p.hp ? (p.hurtT > 0 && Math.floor(T * 20) % 2 ? '#fff' : (i >= ZONE_HP ? '#ffd23f' : '#ff4d5e')) : 'rgba(255,255,255,.18)'; c.fillRect(x0 + i * (pw + gap), yy, pw, 4); }
      if (p.zoneT > 0 && G.zone && G.zone.on && Math.hypot(x - G.zone.cx, y + PH / 2 - G.zone.cy) > G.zone.r) { c.fillStyle = '#ffb060'; c.fillRect(x0, yy + 5, tw * (p.zoneT / ZONE_TICK), 2); }
    }
    if (G.flag && G.flag.carrier === p && !p.travel) drawSmallFlag(c, x - 2, y - 18, p.color);
  }
}

export function drawSmallFlag(c, x, y, col) {
  c.fillStyle = '#3a2e22'; c.fillRect(x, y - 30, 3, 30);
  c.beginPath(); c.moveTo(x + 3, y - 30);
  for (let i = 1; i <= 6; i++) { const t = i / 6; c.lineTo(x + 3 + t * 24, y - 30 + Math.sin(T * 6 - t * 4) * 2 * t); }
  for (let i = 6; i >= 0; i--) { const t = i / 6; c.lineTo(x + 3 + t * 24, y - 14 + Math.sin(T * 6 - t * 4) * 2 * t); }
  c.closePath(); c.fillStyle = col; c.fill(); c.strokeStyle = 'rgba(0,0,0,.45)'; c.lineWidth = 1.2; c.stroke();
}
