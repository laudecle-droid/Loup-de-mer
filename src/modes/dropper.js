import { FONT, PH, PLAYER_DEFS, PW, U, VH, VW, Z_MAX } from '../core/config.js';
import { G, cam, settings } from '../core/state.js';
import { T } from '../game/loop.js';
import { burst } from '../engine/fx.js';
import { chipsBasic } from './common.js';
import { clamp, fmtFloor, lerp, rr } from '../core/util.js';
import { drawAnchor, drawCoral, drawEel, drawJelly } from '../render/world-draw.js';
import { endGame } from '../game/game.js';
import { newPlayer, placeAt } from '../engine/player.js';
import { overlapP } from '../engine/geometry.js';
import { recHud } from '../account/records.js';
/* ---------------- DROPPER (course en chute) ---------------- */
export const DROP_FALL = 440, DROP_LAST = 20, DROP_MAX = 150;

export function hazardShape(hz, t) {   // position courante d'un obstacle
  switch (hz.type) {
    case 'bar': return { kind: 'rect', x: hz.x, y: hz.y, w: hz.w, h: hz.h };
    case 'slide': { const k = 0.5 + 0.5 * Math.sin(t * hz.sp + hz.ph); return { kind: 'rect', x: lerp(hz.a, hz.b - hz.w, k), y: hz.y, w: hz.w, h: hz.h }; }
    case 'jelly': return { kind: 'circle', x: hz.x + Math.sin(t * hz.sp + hz.ph) * hz.ax, y: hz.y + Math.cos(t * hz.sp * 1.3 + hz.ph) * hz.ay, r: hz.r };
    case 'spin': { const a = t * hz.sp + hz.ph; return { kind: 'seg', x: hz.x, y: hz.y, dx: Math.cos(a) * hz.len, dy: Math.sin(a) * hz.len, th: hz.th }; }
    case 'gate': { const k = 0.5 + 0.5 * Math.sin(t * hz.sp), gx = lerp(hz.a, hz.b, k); return { kind: 'gate', gx, gw: hz.gw, y: hz.y, h: hz.h }; }
  }
}

export function hazardHits(sh, p, pad = 0) {
  const x0 = p.x + 3 - pad, y0 = p.y + 3 - pad, x1 = p.x + PW - 3 + pad, y1 = p.y + PH - 3 + pad, cx = (x0 + x1) / 2, cy = (y0 + y1) / 2;
  const rect = (x, y, w, h) => x1 > x && x0 < x + w && y1 > y && y0 < y + h;
  if (sh.kind === 'rect') return rect(sh.x, sh.y, sh.w, sh.h);
  if (sh.kind === 'circle') { const nx = clamp(sh.x, x0, x1), ny = clamp(sh.y, y0, y1); return Math.hypot(sh.x - nx, sh.y - ny) < sh.r; }
  if (sh.kind === 'gate') { const W = G.map.W; return rect(0, sh.y, sh.gx - sh.gw / 2, sh.h) || rect(sh.gx + sh.gw / 2, sh.y, W - sh.gx - sh.gw / 2, sh.h); }
  if (sh.kind === 'seg') {   // deux bras opposés
    const l2 = sh.dx * sh.dx + sh.dy * sh.dy, t = clamp(((cx - sh.x) * sh.dx + (cy - sh.y) * sh.dy) / l2, -1, 1);
    return Math.hypot(cx - (sh.x + sh.dx * t), cy - (sh.y + sh.dy * t)) < sh.th / 2 + 11 + pad;
  }
  return false;
}

export const ModeDropper = {
  // —— fiche du mode (menu, préparation) ——
  id: 'dropper', name: 'Dropper',
  desc: "Une course en chute libre dans la fosse : évite coraux, murènes, méduses et ancres. Si tu touches un obstacle, tu repars du dernier palier. Le premier arrivé au fond gagne. On peut pousser les autres.",
  timed: false, maps: ['dropper'], players: { min: 1, max: 6 }, time: null,
  rules: () => `À <b>« Plongez ! »</b> la trappe s’ouvre : c’est une <b>course en chute</b> jusqu’au fond de la fosse. Dirige-toi à gauche et à droite pour éviter les <b>coraux</b>, les <b>murènes</b> qui glissent, les <b>méduses</b> et les <b>ancres</b> qui tournent. Si tu en touches un, tu repars du dernier <b>palier</b> franchi. Tu peux <b>pousser</b> les autres en les cognant. Le <b>premier au fond</b> gagne ; dès qu’un joueur arrive, les autres ont 20 s.`,
  // —— déroulement ——
  maxFall: DROP_FALL,
  init() {
    const m = G.map;
    for (let i = 0; i < settings.players; i++) G.players.push(Object.assign(newPlayer(PLAYER_DEFS[i], m.spawns[i]), { cp: 0, falls: 0, finished: null, deepest: 0 }));
    G.trapOpen = false; G.lastT = null; G.finishOrder = [];
  },
  onStart() { G.trapOpen = true; G.banner = { text: 'Plongez !', t: 1 }; },
  canMove: () => true,
  canUseOrb: () => false,
  onCrush() {},
  respawn(p) {
    const m = G.map, y = m.checkpoints[p.cp], xs = m.cpX[p.cp];
    placeAt(p, xs[(p.id - 1) % xs.length] * U, y + PH); p.immuneT = 0.6; p.falls++;
  },
  update(dt) {
    const m = G.map, t = G.elapsed;
    for (const p of G.players) {
      if (p.finished || p.travel) continue;
      const cy = p.y + PH / 2;
      p.deepest = Math.max(p.deepest, cy);
      while (p.cp + 1 < m.checkpoints.length && cy > m.checkpoints[p.cp + 1] + 10) { p.cp++; if (p.cp > 0) burst(p.x + PW / 2, p.y + PH / 2, ['#bff7ff', '#fff']); }
      if (p.immuneT <= 0 && m.hazards.some(hz => hazardHits(hazardShape(hz, t), p))) { burst(p.x + PW / 2, p.y + PH / 2, [p.color, '#ff8fa3', '#fff']); this.respawn(p); continue; }
      if (cy > m.finishY) {
        p.finished = t; p.finY = m.finishY + 40; p.x = clamp(p.x, 0.6 * U, m.W - 0.6 * U - PW); G.finishOrder.push(p);
        burst(p.x + PW / 2, p.finY, [p.color, '#fff', '#ffe08a']);
        G.banner = { text: G.finishOrder.length === 1 ? `${p.name} touche le fond !` : `${p.name} arrive ${G.finishOrder.length}e`, t: 1.2 };
        if (G.lastT === null && G.players.length > 1) G.lastT = DROP_LAST;
      }
    }
    // on se pousse en se cognant
    const act = G.players.filter(p => !p.finished && !p.travel);
    for (let i = 0; i < act.length; i++) for (let j = i + 1; j < act.length; j++) {
      const a = act[i], b = act[j]; if (!overlapP(a, b)) continue;
      const sx = Math.sign((b.x - a.x) || 1); a.kbVx = -sx * 260; b.kbVx = sx * 260;
    }
    if (G.lastT !== null) G.lastT -= dt;
    if (G.players.every(p => p.finished)) { endGame('Tout le monde est au fond !'); return; }
    if ((G.lastT !== null && G.lastT <= 0) || t >= DROP_MAX) endGame(G.finishOrder.length ? 'Fin de la course !' : 'Temps écoulé !');
  },
  isWolf: () => false,
  cdText: () => ['Premier au fond !', '#bff7ff'],
  center: () => ({ text: G.lastT !== null ? `Encore ${Math.max(0, Math.ceil(G.lastT))} s` : fmtFloor(G.elapsed), sub: recHud(), low: G.lastT !== null && G.lastT <= 5 }),
  chips: () => chipsBasic(p => ({ hot: false, val: p.finished ? `${G.finishOrder.indexOf(p) ? G.finishOrder.indexOf(p) + 1 + 'e' : '1er'} · ${p.finished.toFixed(1)} s` : `palier ${p.cp}` })),
  camera() {
    const m = G.map, act = G.players.filter(p => !p.finished);
    const list = act.length ? act : G.players;
    let y0 = 1e9, y1 = -1e9; for (const p of list) { const y = p.y + PH / 2; y0 = Math.min(y0, y); y1 = Math.max(y1, y); }
    const zMax = Math.min(Z_MAX, VW / m.W), tz = clamp((VH - 60) / (y1 - y0 + 420), 0.42, zMax);   // on dézoome pour garder tout le monde, jusqu'à un certain point
    return { x: m.W / 2, y: (y0 + y1) / 2 + VH * 0.14 / tz, z: tz };
  },
  views() {   // écran toujours partagé (demande de Clément) : une case par joueur, du départ à la fin, même arrivé ; deux rangées au-delà de 3
    const m = G.map, act = G.players;
    if (act.length < 2) return null;
    const n = act.length, rows = n > 3 ? 2 : 1, cols = Math.ceil(n / rows), w = VW / cols, h = VH / rows, zz = clamp(w / m.W, 0.45, Math.min(Z_MAX, VW / m.W));
    G.vcams = G.vcams || {};
    return act.map((p, i) => {
      const half = w / 2 / zz, tx = half * 2 >= m.W ? m.W / 2 : clamp(p.x + PW / 2, half, m.W - half), ty = Math.min(p.y + PH / 2 + h * 0.14 / zz, m.H - h / 2 / zz);
      let c = G.vcams[p.id]; if (!c) c = G.vcams[p.id] = { x: tx, y: ty, z: zz };
      c.x += (tx - c.x) * 0.2; c.y += (ty - c.y) * 0.2; c.z += (zz - c.z) * 0.2;
      return { x: (i % cols) * w, y: Math.floor(i / cols) * h, w, h, cam: c, p, label: p.finished ? `${G.finishOrder.indexOf(p) + 1}${G.finishOrder.indexOf(p) ? 'e' : 'er'} · ${p.finished.toFixed(1)} s` : '' };
    });
  },
  drawWorld(c) {
    const m = G.map, t = G.elapsed;
    // paliers
    m.checkpoints.forEach((y, i) => {
      if (i === 0) return;
      const passed = G.players.some(p => p.cp >= i);
      c.strokeStyle = passed ? 'rgba(160,255,230,.75)' : 'rgba(220,250,255,.45)'; c.setLineDash([4, 10]); c.lineWidth = 3;
      c.beginPath(); c.moveTo(0.5 * U, y); c.lineTo(m.W - 0.5 * U, y); c.stroke(); c.setLineDash([]);
      for (let x = 0.8 * U; x < m.W - 0.5 * U; x += 0.7 * U) { c.fillStyle = 'rgba(230,255,255,.55)'; c.beginPath(); c.arc(x + Math.sin(T * 2 + x) * 3, y, 3.5, 0, Math.PI * 2); c.fill(); }
      c.fillStyle = 'rgba(8,30,44,.7)'; rr(c, 0.6 * U, y - 26, 74, 20, 10); c.fill(); c.fillStyle = '#dffcff'; c.font = `800 12px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(`PALIER ${i}`, 0.6 * U + 37, y - 16);
    });
    // obstacles
    for (const hz of m.hazards) {
      const sh = hazardShape(hz, t);
      if (hz.type === 'bar' || hz.type === 'gate') {
        const parts = sh.kind === 'gate' ? [[0.5 * U, sh.gx - sh.gw / 2], [sh.gx + sh.gw / 2, m.W - 0.5 * U]] : [[sh.x, sh.x + sh.w]];
        for (const [a, b] of parts) drawCoral(c, a, sh.y, b - a, sh.h);
      } else if (hz.type === 'slide') drawEel(c, sh.x, sh.y, sh.w, sh.h, Math.cos(t * hz.sp + hz.ph) >= 0 ? 1 : -1);
      else if (hz.type === 'jelly') drawJelly(c, sh.x, sh.y, sh.r);
      else if (hz.type === 'spin') drawAnchor(c, sh);
    }
    // le fond : arrivée
    c.fillStyle = 'rgba(255,240,170,.18)'; c.fillRect(0.5 * U, m.finishY, m.W - U, 3);
    c.fillStyle = 'rgba(8,30,44,.7)'; rr(c, m.W / 2 - 50, m.finishY - 30, 100, 22, 11); c.fill(); c.fillStyle = '#ffe9a8'; c.font = `900 13px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText('ARRIVÉE', m.W / 2, m.finishY - 19);
  },
  drawScreen(c) {   // flèches au bord de l'écran pour les joueurs hors champ
    for (const p of G.players) {
      if (p.finished) continue;
      const sy = (p.y + PH / 2 - cam.y) * cam.z + VH / 2, sx = (p.x + PW / 2 - cam.x) * cam.z + VW / 2;
      if (sy > 50 && sy < VH - 10) continue;
      const up = sy <= 50, y = up ? 56 : VH - 16;
      c.fillStyle = p.color; c.strokeStyle = 'rgba(0,0,0,.6)'; c.lineWidth = 2;
      c.beginPath(); if (up) { c.moveTo(sx, y - 10); c.lineTo(sx - 9, y + 4); c.lineTo(sx + 9, y + 4); } else { c.moveTo(sx, y + 10); c.lineTo(sx - 9, y - 4); c.lineTo(sx + 9, y - 4); } c.closePath(); c.fill(); c.stroke();
    }
  },
  stats: p => [p.finished !== null ? 1 : 0, 0, p.finished !== null ? Math.round(p.finished * 100) : 0],   // points de ligue
  results() {
    const arr = [...G.players].sort((a, b) => (a.finished === null) - (b.finished === null) || (a.finished || 0) - (b.finished || 0) || b.deepest - a.deepest);
    const top = arr[0], winners = top.finished !== null ? [top] : arr.filter(p => p.deepest === top.deepest);
    const solo = arr.length === 1; return { winners, flop: solo && top.finished === null, title: solo ? top.finished !== null ? 'Arrivé au fond !' : 'Raté, recommence !' : `${top.name} gagne !`, color: top.color, sub: solo ? top.finished !== null ? 'Refais-le plus vite' : 'Le fond de la fosse t’attend' : 'Le premier au fond de la fosse',
      rows: arr.map((p, i) => ({ p, k: p.finished !== null ? 'a' + p.finished : 'd' + p.deepest, tag: p.finished !== null ? i ? `${i + 1}e` : '1er' : '', txt: (p.finished !== null ? `${p.finished.toFixed(1).replace('.', ',')} s` : `pas arrivé (palier ${p.cp})`) + ` · ${p.falls} chute${p.falls > 1 ? 's' : ''}` })) };
  },
};
