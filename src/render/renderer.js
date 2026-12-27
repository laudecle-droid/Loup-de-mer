import { FONT, MARGIN, VH, VW } from '../core/config.js';
import { G, TOUR, cam, settings } from '../core/state.js';
import { NET } from '../net/session.js';
import { RES, ctx, cv } from './canvas.js';
import { SEA } from '../account/season.js';
import { T } from '../game/loop.js';
import { blit, layersFor } from './layers.js';
import { drawDyn, drawModeWorld, drawNests, drawParts, drawPearl, drawRides, drawRot, drawTravel, drawZone } from './world-draw.js';
import { drawFrame } from '../cosmetics/extras.js';
import { drawMarkers, drawPlayers } from './skins.js';
import { rr } from '../core/util.js';
export let VIEW = null;
export function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!G) { ctx.fillStyle = '#0a2a30'; ctx.fillRect(0, 0, cv.width, cv.height); return; }
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  const views = G.mode.views ? G.mode.views() : null;
  if (!views) renderWorld(null);
  else {   // écran partagé : une case par joueur
    const keep = { x: cam.x, y: cam.y, z: cam.z };
    for (const v of views) {
      cam.x = v.cam.x; cam.y = v.cam.y; cam.z = v.cam.z;
      const vy = v.y || 0, vh = v.h || VH;
      VIEW = { sx: v.x + v.w / 2, sy: vy + vh / 2 };
      ctx.save(); ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.beginPath(); ctx.rect(v.x, vy, v.w, vh); ctx.clip();
      renderWorld(v);
      ctx.restore();
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      if (v.p) { ctx.fillStyle = v.p.color; ctx.fillRect(v.x, vy + vh - 5, v.w, 5); }
      if (v.label) { const fs = Math.min(26, v.w / 9), X = v.x + v.w / 2, Y = vy + vh * .3; ctx.font = `900 ${fs}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; const lw = ctx.measureText(v.label).width + fs * 1.6; ctx.fillStyle = 'rgba(6,24,38,.78)'; rr(ctx, X - lw / 2, Y - fs, lw, fs * 2, fs); ctx.fill(); ctx.fillStyle = '#ffe9a8'; ctx.fillText(v.label, X, Y); }
      ctx.fillStyle = 'rgba(0,0,0,.85)';
      if (v.x > 0) ctx.fillRect(v.x - 2, vy, 4, vh);
      if (vy > 0) ctx.fillRect(v.x, vy - 2, v.w, 4);
    }
    VIEW = null; cam.x = keep.x; cam.y = keep.y; cam.z = keep.z;
  }
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  if (G.mode.drawScreen && !views) G.mode.drawScreen(ctx);
  // le cadre du casier : seulement sur l'écran de son propriétaire
  if (framed()) drawFrame(ctx, SEA.worn.frame, VW, VH, 11, T);
  drawHUD();
}

export const framed = () => !!(SEA.ready && SEA.worn.frame && !settings.plain && !NET.watch);

// au-delà des bords de la carte (écrans larges, téléphones) : on prolonge les couleurs du fond, assombries, plutôt que du noir
function outsideBands(m, img, z, vx, vy) {
  const x0 = cam.x - vx / z, x1 = cam.x + (VW - vx) / z, y0 = cam.y - vy / z, y1 = cam.y + (VH - vy) / z;
  if (x0 >= 0 && x1 <= m.W && y0 >= 0 && y1 <= m.H) return;
  const k = img.width / (m.W + 2 * MARGIN), ky = img.height / (m.H + 2 * MARGIN);
  ctx.save(); ctx.setTransform(RES * z, 0, 0, RES * z, RES * (vx - cam.x * z), RES * (vy - cam.y * z));
  // plus haut que l'image : la couleur du ciel continue
  if (y0 < -MARGIN + 2) ctx.drawImage(img, MARGIN * k, 2, m.W * k, 1, x0, y0, x1 - x0, -MARGIN + 3 - y0);
  const top = Math.max(y0, -MARGIN), h = Math.min(y1, m.H + MARGIN) - top;   // partie du fond qui existe (avec sa marge)
  const sy = (top + MARGIN) * ky, sh = Math.min(img.height - sy, h * ky);
  if (x0 < 0) ctx.drawImage(img, Math.floor(MARGIN * k) + 2, sy, 1, sh, x0, top, -x0 + 1, h);
  if (x1 > m.W) ctx.drawImage(img, Math.floor((m.W + MARGIN) * k) - 3, sy, 1, sh, m.W - 1, top, x1 - m.W + 1, h);
  ctx.fillStyle = 'rgba(3,14,18,.4)';
  if (x0 < 0) ctx.fillRect(x0, y0, -x0, y1 - y0);
  if (x1 > m.W) ctx.fillRect(m.W, y0, x1 - m.W, y1 - y0);
  ctx.restore();
}

// la bande ouverte au-dessus de la carte (m.sky) : le haut du décor s'y prolonge, sinon on verrait une coupure de couleur
function skyBand(m, L, z, vx, vy, px) {
  if (cam.y - vy / z >= 0) return;
  ctx.save(); ctx.setTransform(RES * z, 0, 0, RES * z, RES * (vx - cam.x * z), RES * (vy - cam.y * z)); ctx.beginPath(); ctx.rect(0, -m.sky, m.W, m.sky + .5); ctx.clip();
  const far = m.W / 2 + (cam.x - m.W / 2) * px - cam.x, row = (cam.y - m.H / 2) * (1 - px);   // le fond lointain suit son propre décalage
  ctx.drawImage(L.far, 0, Math.max(0, Math.round(-row * L.far.height / m.H)) + 1, L.far.width, 1, -far, -m.sky, m.W, m.sky + 1);
  ctx.drawImage(L.back, 0, 1, L.back.width, 1, 0, -m.sky, m.W, m.sky + .5);
  ctx.restore();
}

export function renderWorld(v) {
  const m = G.map, L = layersFor(m), z = cam.z, vx = VIEW ? VIEW.sx : VW / 2, vy = VIEW ? VIEW.sy : VH / 2;
  outsideBands(m, L.far, z, vx, vy);
  // tout est découpé aux limites de la carte
  ctx.save(); ctx.setTransform(RES * z, 0, 0, RES * z, RES * (vx - cam.x * z), RES * (vy - cam.y * z)); ctx.beginPath(); ctx.rect(0, -m.sky, m.W, m.H + m.sky); ctx.restore(); ctx.save(); ctx.clip();
  const px = m.parallax || 0.86;
  blit(L.far, m, m.W / 2 + (cam.x - m.W / 2) * px, m.H / 2 + (cam.y - m.H / 2) * px, z);
  blit(L.back, m, cam.x, cam.y, z);
  if (m.sky) skyBand(m, L, z, vx, vy, px);
  m.dynBack(ctx);
  if (G.mode.drawBehind) G.mode.drawBehind(ctx);
  drawModeWorld(ctx);
  blit(L.fore, m, cam.x, cam.y, z);
  for (const s of G.solids) if (s.dyn) drawDyn(ctx, s);
  if (G.ep) drawNests(ctx);
  if (G.rot) drawRot(ctx, G.rot);
  if (G.orb) { const o = G.orb; drawPearl(ctx, o.a, o.fadeA, o.style); drawPearl(ctx, o.b, o.fadeB, o.style); }
  if (m.zips || m.cannons) drawRides(ctx);
  if (G.zone) drawZone(ctx);
  if (G.mode.drawWorld) G.mode.drawWorld(ctx);
  drawPlayers(ctx);
  if (G.mode.drawFront) G.mode.drawFront(ctx);
  m.dynFront(ctx);
  drawTravel(ctx); drawMarkers(ctx); drawParts(ctx);
  ctx.restore();
}

export function outlinedText(txt, x, y, size, col) {
  ctx.font = `900 ${size}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.lineJoin = 'round'; ctx.lineWidth = Math.max(4, size / 7); ctx.strokeStyle = 'rgba(8,20,28,.85)'; ctx.strokeText(txt, x, y);
  ctx.fillStyle = col; ctx.fillText(txt, x, y);
}

export function drawHUD() {
  const md = G.mode, ce = md.center();
  ctx.font = `900 19px ${FONT}`;
  const cw = Math.max(96, ctx.measureText(ce.text).width + 34);
  rr(ctx, VW / 2 - cw / 2, 6, cw, 32, 16); ctx.fillStyle = 'rgba(8,22,30,.66)'; ctx.fill();
  ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillStyle = ce.low ? (Math.floor(T * 4) % 2 ? '#ff6b6b' : '#fff') : '#fff';
  ctx.fillText(ce.text, VW / 2, 23);
  if (ce.sub) { ctx.font = `800 13px ${FONT}`; const sw = ctx.measureText(ce.sub).width + 24, y = TOUR ? 64 : 42; rr(ctx, VW / 2 - sw / 2, y, sw, 22, 11); ctx.fillStyle = 'rgba(8,22,30,.6)'; ctx.fill(); ctx.fillStyle = '#ffe08a'; ctx.fillText(ce.sub, VW / 2, y + 11.5); }
  const chips = md.chips(), CW = chips.length > 4 ? 112 : 126, chipX = i => [10, VW - 10 - CW, 18 + CW, VW - 18 - 2 * CW, 26 + 2 * CW, VW - 26 - 3 * CW][i];
  chips.forEach((ch, i) => {
    const p = ch.p, x = chipX(i);
    rr(ctx, x, 6, CW, 32, 16); ctx.fillStyle = ch.hot ? (ch.flag ? 'rgba(40,40,40,.75)' : 'rgba(110,15,25,.75)') : 'rgba(8,22,30,.62)'; ctx.fill();
    if (ch.hot) { ctx.strokeStyle = ch.flag ? p.color : '#ff4b4b'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x + 17, 22, 8, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = p.dark; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = `900 14px ${FONT}`; ctx.fillStyle = p.color; ctx.fillText('J' + p.id, x + 30, 23);
    if (ch.hot && !ch.flag && ctx.measureText(ch.val).width < CW - 78) { ctx.fillStyle = '#ff3d3d'; ctx.beginPath(); ctx.moveTo(x + 53, 18); ctx.lineTo(x + 63, 18); ctx.lineTo(x + 58, 26); ctx.closePath(); ctx.fill(); }
    if (ch.hot && ch.flag) { ctx.fillStyle = p.color; ctx.fillRect(x + 53, 15, 2, 14); ctx.fillRect(x + 55, 15, 9, 6); }
    ctx.textAlign = 'right'; ctx.font = `700 12.5px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillText(ch.val, x + CW - 10, 23);
  });
  if (TOUR) {   // tournoi : manche au centre, total de chacun sous son nom, sur fond sombre (sinon illisible devant les branches)
    const tag = (t, x, w, al, col) => { rr(ctx, x, 41, w, 19, 9.5); ctx.fillStyle = 'rgba(8,22,30,.62)'; ctx.fill(); ctx.textAlign = al; ctx.fillStyle = col; ctx.fillText(t, x + w / 2, 51); }, f1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
    ctx.font = `800 12px ${FONT}`; { const t = `Tournoi · manche ${TOUR.round + (G.counted ? 0 : 1)}`, w = ctx.measureText(t).width + 22; tag(t, VW / 2 - w / 2, w, 'center', '#ffe08a'); }
    if (TOUR.round) chips.forEach((ch, i) => { const k = ch.p.id - 1, t = `${f1(TOUR.pts[k])} pts${TOUR.wins[k] ? ` · ${TOUR.wins[k]}★` : ''}`, w = ctx.measureText(t).width + 20; tag(t, chipX(i) + CW / 2 - w / 2, w, 'center', '#fff'); });
  }
  if (G.state === 'countdown') {
    const n = Math.ceil(G.cd), s = 1 + (G.cd - Math.floor(G.cd)) * 0.25;
    ctx.save(); ctx.globalAlpha = 0.8; ctx.translate(VW / 2, 120); ctx.scale(s, s); outlinedText(String(n), 0, 0, 72, '#fff'); ctx.restore();
    const [t, col] = md.cdText(); outlinedText(t, VW / 2, 185, 26, col);
  }
  if (G.banner) { ctx.globalAlpha = Math.min(1, G.banner.t / 0.3); outlinedText(G.banner.text, VW / 2, 250, 44, '#fff'); ctx.globalAlpha = 1; }
}

export function renderIdle() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.fillStyle = '#0b2f36'; ctx.fillRect(0, 0, cv.width, cv.height);
}
