import { FONT, VH, VW } from '../core/config.js';
import { G, TOUR, cam } from '../core/state.js';
import { RES, ctx, cv } from './canvas.js';
import { T } from '../game/loop.js';
import { blit, layersFor } from './layers.js';
import { drawDyn, drawModeWorld, drawParts, drawPearl, drawRides, drawRot, drawTravel, drawZone } from './world-draw.js';
import { drawMarkers, drawPlayers } from './skins.js';
import { rr } from '../core/util.js';
import { tourNeed } from '../game/game.js';
export let VIEW = null;
export function render() {
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!G) { ctx.fillStyle = '#0a2a30'; ctx.fillRect(0, 0, cv.width, cv.height); return; }
  ctx.fillStyle = '#000'; ctx.fillRect(0, 0, cv.width, cv.height);
  const views = G.mode.views ? G.mode.views() : null;
  if (!views) renderWorld(null);
  else {   // écran partagé : une colonne par joueur
    const keep = { x: cam.x, y: cam.y, z: cam.z };
    for (const v of views) {
      cam.x = v.cam.x; cam.y = v.cam.y; cam.z = v.cam.z;
      VIEW = { sx: v.x + v.w / 2, sy: VH / 2 };
      ctx.save(); ctx.setTransform(RES, 0, 0, RES, 0, 0); ctx.beginPath(); ctx.rect(v.x, 0, v.w, VH); ctx.clip();
      renderWorld(v);
      ctx.restore();
      ctx.setTransform(RES, 0, 0, RES, 0, 0);
      if (v.p) { ctx.fillStyle = v.p.color; ctx.fillRect(v.x, VH - 5, v.w, 5); }
      if (v.x > 0) { ctx.fillStyle = 'rgba(0,0,0,.85)'; ctx.fillRect(v.x - 2, 0, 4, VH); }
    }
    VIEW = null; cam.x = keep.x; cam.y = keep.y; cam.z = keep.z;
  }
  ctx.setTransform(RES, 0, 0, RES, 0, 0);
  if (G.mode.drawScreen && !views) G.mode.drawScreen(ctx);
  drawHUD();
}

export function renderWorld(v) {
  const m = G.map, L = layersFor(m), z = cam.z, vx = VIEW ? VIEW.sx : VW / 2, vy = VIEW ? VIEW.sy : VH / 2;
  // tout est découpé aux limites de la carte : au-delà, bord noir
  ctx.save(); ctx.setTransform(RES * z, 0, 0, RES * z, RES * (vx - cam.x * z), RES * (vy - cam.y * z)); ctx.beginPath(); ctx.rect(0, 0, m.W, m.H); ctx.restore(); ctx.save(); ctx.clip();
  const px = m.parallax || 0.86;
  blit(L.far, m, m.W / 2 + (cam.x - m.W / 2) * px, m.H / 2 + (cam.y - m.H / 2) * px, z);
  blit(L.back, m, cam.x, cam.y, z);
  m.dynBack(ctx);
  drawModeWorld(ctx);
  blit(L.fore, m, cam.x, cam.y, z);
  for (const s of G.solids) if (s.dyn) drawDyn(ctx, s);
  if (G.rot) drawRot(ctx, G.rot);
  if (G.orb) { const o = G.orb, col = o.style === 'ring' ? '#f4fffb' : null; drawPearl(ctx, o.a, o.fadeA, o.style, col); drawPearl(ctx, o.b, o.fadeB, o.style, col); }
  if (m.zips || m.cannons) drawRides(ctx);
  if (G.zone) drawZone(ctx);
  if (G.mode.drawWorld) G.mode.drawWorld(ctx);
  drawPlayers(ctx);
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
  md.chips().forEach((ch, i) => {
    const p = ch.p, x = [10, VW - 136, 144, VW - 270][i];
    rr(ctx, x, 6, 126, 32, 16); ctx.fillStyle = ch.hot ? (ch.flag ? 'rgba(40,40,40,.75)' : 'rgba(110,15,25,.75)') : 'rgba(8,22,30,.62)'; ctx.fill();
    if (ch.hot) { ctx.strokeStyle = ch.flag ? p.color : '#ff4b4b'; ctx.lineWidth = 2.5; ctx.stroke(); }
    ctx.fillStyle = p.color; ctx.beginPath(); ctx.arc(x + 17, 22, 8, 0, Math.PI * 2); ctx.fill(); ctx.strokeStyle = p.dark; ctx.lineWidth = 2; ctx.stroke();
    ctx.textAlign = 'left'; ctx.font = `900 14px ${FONT}`; ctx.fillStyle = p.color; ctx.fillText('J' + p.id, x + 30, 23);
    if (ch.hot && !ch.flag) { ctx.fillStyle = '#ff3d3d'; ctx.beginPath(); ctx.moveTo(x + 53, 18); ctx.lineTo(x + 63, 18); ctx.lineTo(x + 58, 26); ctx.closePath(); ctx.fill(); }
    if (ch.hot && ch.flag) { ctx.fillStyle = p.color; ctx.fillRect(x + 53, 15, 2, 14); ctx.fillRect(x + 55, 15, 9, 6); }
    ctx.textAlign = 'right'; ctx.font = `700 12.5px ${FONT}`; ctx.fillStyle = 'rgba(255,255,255,.92)'; ctx.fillText(ch.val, x + 116, 23);
  });
  if (TOUR) { ctx.font = `800 12px ${FONT}`; ctx.textAlign = 'center'; ctx.fillStyle = 'rgba(255,255,255,.85)'; ctx.fillText(`Tournoi · manche ${TOUR.round + (G.counted ? 0 : 1)}/${TOUR.bestOf}`, VW / 2, 50);
    md.chips().forEach((ch, i) => { const x = [10, VW - 136, 144, VW - 270][i], w = TOUR.wins[ch.p.id - 1]; for (let k = 0; k < tourNeed(); k++) { ctx.fillStyle = k < w ? '#ffd60a' : 'rgba(255,255,255,.25)'; ctx.beginPath(); ctx.arc(x + 20 + k * 11, 45, 3.5, 0, Math.PI * 2); ctx.fill(); } }); }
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
