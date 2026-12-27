import { CORNER, EPS, LEDGE, PH, PW, STEP_UP } from '../core/config.js';
import { G } from '../core/state.js';
import { clamp } from '../core/util.js';
export const slopeY = (sl, x) => sl.y1 + (x - sl.x1) * (sl.y2 - sl.y1) / (sl.x2 - sl.x1);

export function poly(g, pts) { g.beginPath(); pts.forEach(([x, y], i) => i ? g.lineTo(x, y) : g.moveTo(x, y)); g.closePath(); }

/* =========================================================
   PHYSIQUE
   Types de solides :
   plat (plateforme), wall (trait vertical : bloque mais on ne peut pas
   marcher dessus), bounce (tremplin), launch (propulseur horizontal),
   trap (trappe), gate (porte), oneway (hachuré : traversable par dessous)
   ========================================================= */
export const hitR = (x, y, s) => x < s.x + s.w - EPS && x + PW > s.x + EPS && y < s.y + s.h - EPS && y + PH > s.y + EPS;

export function blocks(p, s) {
  if (s.off || (s.only && !s.only(p))) return false;   // only : solide pour certains joueurs seulement (planche des nids)
  switch (s.kind) {
    case 'plat': case 'wall': case 'bounce': case 'launch': return true;
    case 'trap': return !G.trapOpen;
    case 'gate': return s.on(p);
    case 'oneway': return !!(s.solidFor && s.solidFor.has(p));
  }
  return false;
}

export function stands(p, s) {
  if (s.off || (s.only && !s.only(p))) return false;   // only : solide pour certains joueurs seulement (planche des nids)
  switch (s.kind) {
    case 'plat': case 'bounce': case 'launch': return true;
    case 'trap': return !G.trapOpen;
    case 'oneway': return !!(s.solidFor && s.solidFor.has(p));
  }
  return false;
}

/* pentes (diagonales praticables) : bande d'épaisseur sl.t sous la ligne
   (x1,y1)-(x2,y2). On marche dessus ; par en dessous et par les côtés
   elles sont aussi solides qu'une plateforme. */
export const slClamp = (sl, x) => slopeY(sl, clamp(x, sl.x1, sl.x2));

export function slOver(sl, x, y) {
  const xa = Math.max(x, sl.x1), xb = Math.min(x + PW, sl.x2);
  if (xb - xa < 0.5) return null;
  const sa = slopeY(sl, xa), sb = slopeY(sl, xb);
  const lo = Math.min(sa, sb), hi = Math.max(sa, sb) + sl.t;
  return (y < hi - EPS && y + PH > lo + EPS) ? { lo, hi } : null;
}

// la pente bloque si le joueur la chevauche alors que ses pieds sont sous la surface
// (courbe faite de plusieurs pentes, sl.chain : on compare à la courbe entière sous le centre du joueur,
// sinon dans le creux les coins du joueur accrochent la pente voisine et il décolle)
export const chainY = (ch, x) => { const a = ch[0], b = ch[ch.length - 1], xx = clamp(x, a.x1, b.x2); for (const sl of ch) if (xx <= sl.x2) return slopeY(sl, xx); return b.y2; };
const surfUnder = (sl, x) => sl.chain ? chainY(sl.chain, x) : slClamp(sl, x);
export function slBlocks(sl, x, y) { return !sl.oneway && !!slOver(sl, x, y) && y + PH > surfUnder(sl, x + PW / 2) + 2; }

/* murs obliques et carré tournant : polygones convexes (séparation des axes) */
export function polyPen(verts, x, y) {
  const box = [[x, y], [x + PW, y], [x + PW, y + PH], [x, y + PH]];
  const axes = [[1, 0], [0, 1]];
  for (let i = 0; i < verts.length; i++) { const a = verts[i], b = verts[(i + 1) % verts.length], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey); axes.push([-ey / l, ex / l]); }
  let best = Infinity, bax = null;
  for (const ax of axes) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [px, py] of box) { const d = px * ax[0] + py * ax[1]; if (d < a0) a0 = d; if (d > a1) a1 = d; }
    for (const [px, py] of verts) { const d = px * ax[0] + py * ax[1]; if (d < b0) b0 = d; if (d > b1) b1 = d; }
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0.01) return null;
    if (o < best) { best = o; bax = ax; }
  }
  return { d: best, ax: bax };
}

export function free(p, x, y) {
  if (x < 0 || x + PW > G.map.W || y < -G.map.sky) return false;
  for (const s of G.solids) if (blocks(p, s) && hitR(x, y, s)) return false;
  for (const sl of G.map.slopes) if (slBlocks(sl, x, y)) return false;
  for (const w of G.map.polys) if (polyPen(w.verts, x, y)) return false;
  return true;
}

export function surfaceAt(p, up, down) {
  const feet = p.y + PH, cx = p.x + PW / 2;
  let best = null, by = Infinity;
  for (const s of G.solids) {
    if (!stands(p, s)) continue;
    if (p.x + PW > s.x + EPS && p.x < s.x + s.w - EPS && s.y >= feet - up - EPS && s.y <= feet + down + EPS && s.y < by) { by = s.y; best = { s }; }
  }
  for (const sl of G.map.slopes) {
    if (p.x + PW < sl.x1 + 1 || p.x > sl.x2 - 1) continue;
    const y = surfUnder(sl, cx);
    if (y >= feet - up - EPS && y <= feet + down + EPS && y < by) { by = y; best = { sl }; }
  }
  return best ? { y: by, g: best } : null;
}

export function moveX(p, dx) {
  if (!dx) return;
  const ox = p.x;
  p.x = clamp(p.x + dx, 0, G.map.W - PW);
  if (p.x === ox) return;
  for (const s of G.solids) {
    if (!blocks(p, s) || !hitR(p.x, p.y, s)) continue;
    const lift = p.y + PH - s.y;
    const vert = s.kind === 'wall' || s.kind === 'gate';
    const maxLift = vert ? -1 : (p.onGround ? s.step || STEP_UP : (p.vy > -60 ? LEDGE : -1));
    if (lift > 0 && lift <= maxLift && free(p, p.x, s.y - PH)) { p.y = s.y - PH; if (!p.onGround) { p.onGround = true; p.vy = 0; } p.ground = { s }; continue; }
    p.x = (p.x + PW / 2 < s.x + s.w / 2) ? s.x - PW : s.x + s.w;
    p.launchT = 0;
  }
  for (const sl of G.map.slopes) {
    if (!slBlocks(sl, p.x, p.y)) continue;
    const top = surfUnder(sl, p.x + PW / 2), lift = p.y + PH - top;
    const maxLift = p.onGround ? STEP_UP : (p.vy >= 0 ? LEDGE : 0);
    if (lift > 0 && lift <= maxLift && free(p, p.x, top - PH)) { p.y = top - PH; p.onGround = true; p.vy = Math.max(0, p.vy); p.ground = { sl }; continue; }
    p.x = ox; p.launchT = 0; return;
  }
  for (const w of G.map.polys) if (polyPen(w.verts, p.x, p.y)) { p.x = ox; p.launchT = 0; return; }
}

export function moveY(p, dy) {
  const prevTop = p.y, prevBot = p.y + PH;
  p.y += dy;
  const cx = p.x + PW / 2;
  if (dy < 0) {
    for (const s of G.solids) {
      if (!blocks(p, s) || !hitR(p.x, p.y, s)) continue;
      const ovL = (p.x + PW) - s.x, ovR = (s.x + s.w) - p.x;
      if (ovL <= CORNER && free(p, s.x - PW, p.y)) { p.x = s.x - PW; continue; }
      if (ovR <= CORNER && free(p, s.x + s.w, p.y)) { p.x = s.x + s.w; continue; }
      p.y = s.y + s.h; p.vy = 0; p.bonks++;
    }
    for (const sl of G.map.slopes) {
      if (sl.oneway) continue;   // le fil : on le traverse par en dessous
      const o = slOver(sl, p.x, p.y);
      if (!o || p.y + PH <= surfUnder(sl, cx) + 2) continue;
      p.y = prevTop >= o.hi - 0.5 ? o.hi : prevTop; p.vy = 0; p.bonks++;
    }
    if (p.y < -G.map.sky) { p.y = -G.map.sky; p.vy = 0; }
  } else {
    let land = null;
    for (const s of G.solids) {
      if (!hitR(p.x, p.y, s)) continue;
      if ((s.kind === 'wall' || s.kind === 'gate') && blocks(p, s)) {
        if (prevBot <= s.y + 1) { // on ne tient pas debout sur un trait vertical : on glisse à côté
          const nx = (p.x + PW / 2 < s.x + s.w / 2) ? s.x - PW : s.x + s.w;
          if (free(p, nx, p.y)) p.x = nx; else { p.y = prevTop; p.vy = 0; }
        }
        continue;
      }
      if (stands(p, s) && prevBot <= s.y + 1 && (!land || s.y < land.y)) land = { y: s.y, g: { s } };
    }
    for (const sl of G.map.slopes) {
      if (p.x + PW < sl.x1 + 1 || p.x > sl.x2 - 1) continue;
      const y = surfUnder(sl, cx);
      if (prevBot <= y + 1.5 && p.y + PH >= y && (!land || y < land.y)) land = { y, g: { sl } };
    }
    if (land) { p.y = land.y - PH; p.vy = 0; p.onGround = true; p.ground = land.g; }
    else {
      for (const s of G.solids) if (blocks(p, s) && s.kind !== 'wall' && s.kind !== 'gate' && hitR(p.x, p.y, s)) { p.y = prevTop; p.vy = 0; }
      for (const sl of G.map.slopes) if (slBlocks(sl, p.x, p.y)) { p.y = prevTop; p.vy = 0; }
    }
  }
}

export function resolvePolys(p) {
  for (const w of G.map.polys) {
    const r = polyPen(w.verts, p.x, p.y); if (!r) continue;
    let [nx, ny] = r.ax; const c = polyCenter(w);
    if ((p.x + PW / 2 - c[0]) * nx + (p.y + PH / 2 - c[1]) * ny < 0) { nx = -nx; ny = -ny; }
    p.x += nx * r.d; p.y += ny * r.d;
    if (ny > 0.5 && p.vy < 0) p.vy = 0;
    if (ny < -0.5 && p.vy > 0) p.vy *= 0.5; // mur oblique : on glisse
    p.x = clamp(p.x, 0, G.map.W - PW);
  }
}

export function polyCenter(w) { if (!w.c) { let x = 0, y = 0; for (const v of w.verts) { x += v[0]; y += v[1]; } w.c = [x / w.verts.length, y / w.verts.length]; } return w.c; }

/* ---------- carré ou étoile qui tourne (séparation des axes) ----------
   Le carré est un seul polygone convexe ; l'étoile (carte Neige) est découpée en pièces convexes :
   un pentagone au centre et une dent trapézoïdale par branche (bout aplati : on peut s'y tenir). */
export function rotVerts(R) {
  const c = Math.cos(R.ang), s = Math.sin(R.ang), at = (x, y) => [R.cx + x * c - y * s, R.cy + x * s + y * c];
  if (R.shape === 'star') {
    const n = R.n, step = Math.PI * 2 / n, tw = R.tip / R.rOut;   // demi-angle du bout aplati
    const inner = [], tips = [];
    for (let i = 0; i < n; i++) {
      const a = -Math.PI / 2 + i * step, ai = a + step / 2;
      tips.push([at(Math.cos(a - tw) * R.rOut, Math.sin(a - tw) * R.rOut), at(Math.cos(a + tw) * R.rOut, Math.sin(a + tw) * R.rOut)]);
      inner.push(at(Math.cos(ai) * R.rIn, Math.sin(ai) * R.rIn));
    }
    R.parts = [inner.slice()];
    R.verts = [];
    for (let i = 0; i < n; i++) { const prev = inner[(i + n - 1) % n]; R.parts.push([prev, tips[i][0], tips[i][1], inner[i]]); R.verts.push(tips[i][0], tips[i][1], inner[i]); }
    return;
  }
  const h = R.half;
  R.verts = [[-h, -h], [h, -h], [h, h], [-h, h]].map(([x, y]) => at(x, y));
  R.parts = null;
}

export function resolveRot(p, R) { const far = (R.rOut || R.half * 1.42) + PW + PH; if (Math.abs(p.x + PW / 2 - R.cx) > far || Math.abs(p.y + PH / 2 - R.cy) > far) return; if (R.parts) for (const v of R.parts) resolveConvex(p, R, v); else resolveConvex(p, R, R.verts, R.cx, R.cy); }

function resolveConvex(p, R, v, cx, cy) {
  const box = [[p.x, p.y], [p.x + PW, p.y], [p.x + PW, p.y + PH], [p.x, p.y + PH]];
  const axes = [[1, 0], [0, 1]];
  for (let i = 0; i < v.length; i++) { const a = v[i], b = v[(i + 1) % v.length], ex = b[0] - a[0], ey = b[1] - a[1], l = Math.hypot(ex, ey); if (l > 0.5) axes.push([-ey / l, ex / l]); }
  let best = Infinity, bax = null;
  for (const ax of axes) {
    let a0 = Infinity, a1 = -Infinity, b0 = Infinity, b1 = -Infinity;
    for (const [x, y] of box) { const d = x * ax[0] + y * ax[1]; a0 = Math.min(a0, d); a1 = Math.max(a1, d); }
    for (const [x, y] of v) { const d = x * ax[0] + y * ax[1]; b0 = Math.min(b0, d); b1 = Math.max(b1, d); }
    const o = Math.min(a1, b1) - Math.max(a0, b0);
    if (o <= 0) return;
    if (o < best) { best = o; bax = ax; }
  }
  if (cx === undefined) { cx = 0; cy = 0; for (const q of v) { cx += q[0]; cy += q[1]; } cx /= v.length; cy /= v.length; }
  let nx = bax[0], ny = bax[1];
  const pcx = p.x + PW / 2 - cx, pcy = p.y + PH / 2 - cy;
  if (pcx * nx + pcy * ny < 0) { nx = -nx; ny = -ny; }
  p.x += nx * best; p.y += ny * best;
  if (ny < -0.55) { if (p.vy > 0) p.vy = 0; p.onGround = true; p.ground = { rot: R }; }
  else if (ny > 0.55 && p.vy < 0) p.vy = 0;
}

export function carryRot(p, R) {
  const fx = p.x + PW / 2 - R.cx, fy = p.y + PH - R.cy, c = Math.cos(R.dA), s = Math.sin(R.dA);
  const nx = fx * c - fy * s, ny = fx * s + fy * c;
  const tx = R.cx + nx - PW / 2, ty = R.cy + ny - PH;
  if (free(p, tx, ty)) { p.x = tx; p.y = ty; }
}

// contact entre deux joueurs ; en ligne, l'hôte ajoute une vérification qui tient compte du retard des invités
let contactHook = null;
let seenHook = null;
export function setContactHook(f, seen = null) { contactHook = f; seenHook = seen; }
// position de other telle que viewer l'avait à l'écran (en ligne, chez l'hôte) ; sinon sa position actuelle
export function seenPos(viewer, other) { const s = seenHook && seenHook(viewer, other); return s ? { x: s[0], y: s[1] } : other; }
export const overlapP = (a, b) => (a.x < b.x + PW && a.x + PW > b.x && a.y < b.y + PH && a.y + PH > b.y) || (contactHook !== null && contactHook(a, b));

export function circleRect(cx, cy, r, p) { const nx = clamp(cx, p.x, p.x + PW), ny = clamp(cy, p.y, p.y + PH); return (cx - nx) ** 2 + (cy - ny) ** 2 < r * r; }

export const rectTouch = (p, h) => p.x < h.x + h.w && p.x + PW > h.x && p.y < h.y + h.h && p.y + PH > h.y;
