import { BONUS, GOT, KITE, MIS, MIS_PTS, PAS, birdX, howTo, kiteAt, spot } from './deneige-missions.js';
import { EV, YSTEP, isEv, manUp, plowX, sleighX, sleighY, yetiX } from './deneige-events.js';
import { FONT, PW, U, VH, VW } from '../core/config.js';
import { G, cam } from '../core/state.js';
import { GEN, carrying, drawGen, drawGifts } from './deneige-porter.js';
import { OBJ, bird, cat, drawObj, feeder, fox, neighbor, plow, sleigh, snowman, yeti } from '../maps/cour-objets.js';
import { T } from '../game/loop.js';
import { drawItem } from '../cosmetics/extras.js';
import { drawTarget } from './deneige-cible.js';
import { framed } from '../render/renderer.js';
import { mine } from '../game/sounds.js';
import { rr } from '../core/util.js';
import { shown, snowH } from '../maps/cour.js';
import { slopeY } from '../engine/geometry.js';
import { snowPoints, valText } from '../account/snow.js';
// Déneigeuse : le dessin de ce qui vit dans la cour (bonhomme, mangeoire, chat, voisin, voiture qui démarre), de ce que la mission cherche et de sa carte.
const TAU = Math.PI * 2;
const glow = (c, x, y, r, col, a) => { const q = c.createRadialGradient(x, y, 0, x, y, r); q.addColorStop(0, `rgba(${col},${a})`); q.addColorStop(1, `rgba(${col},0)`); c.fillStyle = q; c.fillRect(x - r, y - r, 2 * r, 2 * r); };
const at = (c, x, y, f) => { c.save(); c.translate(x, y); f(c); c.restore(); };
const ease = k => k < .5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
export function drawLife(c) {
  const W = G.w, m = G.map, F = m.FLOOR; if (!W) return;
  at(c, 13.5 * U, F - 6, g => snowman(g, W.snow, T)); at(c, 6.28 * U, m.L(3) + 14, g => feeder(g, W.birds));
  if (W.birds) {   // trois oiseaux : deux sur le plateau, un qui va et vient
    const y = m.L(3) + 14 + 57; bird(c, 6.2 * U, y, 1, 0, '#e2605a'); bird(c, 6.38 * U, y + (Math.sin(T * 5) > .8 ? 2 : 0), -1, 0, '#5fb8ff'); const k = T * .7; bird(c, 6.28 * U + Math.cos(k) * 92, m.L(3.75) + Math.sin(k * 2) * 26, Math.sin(k) > 0 ? -1 : 1, .5 + .5 * Math.sin(T * 24), '#ffd04d');
  }
  if (W.door > 0) at(c, 10.7 * U, F, g => neighbor(g, Math.min(1, W.door * 2, (9 - W.door) * 2), T));
  if (W.post) { c.fillStyle = '#ffd04d'; c.fillRect(3.2 * U + 36, F - 108, 4, 20); c.fillRect(3.2 * U + 36, F - 108, 15, 9); }
  drawGifts(c); drawGen(c); drawTarget(c);
  if (W.car > 0) { const k = Math.min(1, W.car), x = 2.15 * U; c.save(); c.globalCompositeOperation = 'lighter'; glow(c, x + 94, F - 42, 30, '255,226,150', .75 * k); c.fillStyle = `rgba(255,240,190,${.2 * k})`; c.beginPath(); c.moveTo(x + 96, F - 47); c.lineTo(x + 153, F - 62); c.lineTo(x + 153, F - 4); c.lineTo(x + 96, F - 36); c.fill(); c.restore(); for (let i = 0; i < 4; i++) { const q = (T * 1.4 + i / 4) % 1; c.fillStyle = `rgba(230,220,240,${.45 * (1 - q) * k})`; c.beginPath(); c.arc(x - 104 - q * 46, F - 20 - q * 22, 5 + q * 13, 0, TAU); c.fill(); } }
  if (W.cat === 1) { const s = m.slopes[1], y = slopeY(s, W.catX); cat(c, W.catX, y - 10, -1, 1, T); if (Math.sin(T * 1.7) > .2) { c.font = '900 15px system-ui,sans-serif'; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(40,18,60,.8)'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText('miaou', W.catX - 6, y - 58); c.fillText('miaou', W.catX - 6, y - 58); } }
  if (W.cat === 3 && !G.fly.some(f => f.o === 'chat')) cat(c, 11.2 * U, m.L(1), -1, 1, T);
}
const twinkle = (c, x, y, r) => { c.beginPath(); for (let i = 0; i < 8; i++) { const a = i * Math.PI / 4, q = i % 2 ? r * .22 : r; c.lineTo(x + Math.cos(a) * q, y + Math.sin(a) * q); } c.closePath(); c.fill(); };
// l'objet qui rejoint sa place
export function drawFly(c) {
  const M = G.mis;
  if (G.kite) { const [x, y, dx] = kiteAt(T); at(c, x, y, g => { g.rotate(Math.max(-.6, Math.min(.6, dx / 420)) + Math.sin(T * 2.7) * .14); drawObj(g, 'cerf', 0, 0, 1.35); }); }
  else if (M && M.k === 'cerf') at(c, KITE[0] * U, G.map.L(KITE[1]), g => { g.rotate(-.35 + Math.sin(T * 1.9) * .09); drawObj(g, 'cerf', 0, 0, 1.25); });
  for (const f of G.fly) {
    const k = Math.min(1, f.t), e = ease(k), x = f.x + (f.tx - f.x) * (f.free ? k : e), y = f.y + (f.ty - f.y) * (f.o === 'chat' ? k * k : e) - (f.free ? 0 : Math.sin(Math.PI * k) * 110);
    if (f.o === 'chat') cat(c, x, y - Math.sin(Math.PI * k) * 30, -1, 0, T); else if (f.val) { const u = 1 - Math.pow(1 - k, 3), Y = f.y + (f.ty - f.y) * u; c.save(); c.globalAlpha = Math.min(1, (1 - k) * 3); glow(c, f.x, Y, 30 + f.val * 8, f.val > 2 ? '255,226,122' : '255,255,255', .65); drawObj(c, f.o, f.x - 13, Y, 1.05); c.font = `900 17px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'middle'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeStyle = 'rgba(40,18,60,.8)'; const t = snowPoints() ? `+${f.val} pt${f.val > 1 ? 's' : ''}` : ''; c.strokeText(t, f.x + 4, Y); c.fillStyle = '#ffe27a'; c.fillText(t, f.x + 4, Y); c.restore(); } else { if (!f.free) glow(c, x, y, 40, '255,226,122', .7); drawObj(c, f.o, x, y + (f.free ? Math.sin(T * 5) * 8 : 0), 1.2, f.i || 0); }
  }
}
// ce qui est enfoui : le bout dépasse de la neige, avec un petit éclat de temps en temps. Rien d'autre : on cherche par soi-même.
// (si une mission traîne sans rien trouver, ses objets brillent un peu plus)
export function drawHidden(c) {
  if (!G.hid) return; const late = G.mis && G.mis.q > 50;
  G.hid.forEach((h, n) => {
    const q = spot(h), y = q.y - q.top; c.save(); c.beginPath(); c.rect(q.x - 24, y - 40, 48, 41); c.clip(); c.translate(q.x, y + 3); c.rotate((h.i % 5 - 2) * .16); drawObj(c, h.o, 0, 0, h.m ? .95 : .72, h.i); c.restore();
    const k = Math.sin(T * (late && h.m ? 3 : 1.5) + n * 1.9 + h.i) - (late && h.m ? 0 : .72); if (k > 0) { c.save(); c.globalAlpha = Math.min(1, k * 3.5); c.fillStyle = h.m ? '#fff2c0' : '#fff'; twinkle(c, q.x + 8, y - 13, late && h.m ? 13 : 8); c.restore(); }
  });
}
// le coin où s'affichent la mission et la chance : plus à l'intérieur quand un cadre fait le tour de l'écran
export const corner = () => { const f = framed(); return [f ? 27 : 10, G.players.length > 1 ? 46 : f ? 26 : 8]; };
export const zoom = () => Math.max(1, Math.min(1.3, 560 / innerHeight));   // petit écran : un peu plus grand, pour rester lisible
/* ---------- la carte de mission : petite, en haut à gauche, hors du passage ---------- */
export function drawMission(c) {
  const M = G.mis, e = !M && G.ev && (G.ev.t < 5 || G.ev.got) ? G.ev : null, w = G.win; if ((!M && !w && !e) || G.state === 'over') return; const d = M ? MIS[M.k] : e ? EV[e.k] : MIS[w.k], t = M ? M.t : e ? e.t : w.t, a = Math.max(0, Math.min(1, t * 4, M || e && e.got ? 1 : ((e ? Math.min(5, e.d) : 4.2) - t) * 3));
  const title = e && e.got ? 'Au voleur de pelle !' : M || e ? d.t : 'Mission réussie !', line = M ? howTo() : e ? (e.got ? 'Rattrape-le, ou vise-le à la boule de neige' : e.out ? 'Ils s’en vont…' : d.how) : `${d.end}  +${BONUS} kg${snowPoints() ? `, +${MIS_PTS} points de ligue` : ''}`, nb = M && !M.st ? d.items && d.items.length > 1 ? `${M.n}/${M.of}` : d.items || M.n <= 0 ? '' : `${Math.round(M.n * 100)} %` : '';
  c.save(); c.globalAlpha = a; c.font = `900 13px ${FONT}`; const w1 = c.measureText(title).width + (nb ? c.measureText(nb).width + 12 : 0); c.font = `700 11.5px ${FONT}`; const ww = Math.max(w1, c.measureText(line).width) + 50, z = zoom();
  const [x0, y0] = corner(); c.translate(x0 - (1 - a) * 24, y0); c.scale(z, z); rr(c, 0, 0, ww, 38, 12); c.fillStyle = M || e ? 'rgba(9,20,34,.92)' : 'rgba(18,84,62,.88)'; c.fill(); c.strokeStyle = M ? 'rgba(255,217,122,.8)' : e ? 'rgba(159,216,255,.8)' : '#7fe8b0'; c.lineWidth = 1.5; c.stroke();
  drawObj(c, d.ic, 21, 19, .84); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = `900 13px ${FONT}`; c.fillText(title, 40, 13); if (nb) { c.fillStyle = '#ffd97a'; c.textAlign = 'right'; c.fillText(nb, ww - 10, 13); c.textAlign = 'left'; } c.fillStyle = M ? '#ffe9bd' : e ? '#d4ecff' : '#d6ffe8'; c.font = `700 11.5px ${FONT}`; c.fillText(line, 40, 27.5); c.restore();
}
// une trouvaille : en grand, au milieu, le temps de la lire (demandé par Clément). Chacun ne voit que les siennes.
const NAMES = { ampoule: 'Une ampoule', carotte: 'La carotte', chapeau: 'Le chapeau', echarpe: 'L’écharpe', bouton: 'Un bouton', graines: 'Un sac de graines', lettre: 'Une lettre', cadeau: 'Un cadeau', fusible: 'Un fusible', pelle: 'Pelle récupérée !', corail: 'Un corail !' };
export function drawGot(c) {
  const p = G.players.find((q, i) => q.got && !q.bot && mine(i)); if (!p || G.state === 'over') return; const q = p.got, life = GOT[q.v || q.item ? 1 : 0], z = zoom() * 1.05, a = Math.max(0, Math.min(1, q.t * 5, (life - q.t) * 2.5)), k = Math.min(1, q.t * 4), pop = 1 + Math.sin(k * Math.PI) * .12 - (1 - k) * .25;
  const name = q.name || (q.v ? OBJ[q.o].n : NAMES[q.o] || ''), sub = q.v ? valText(q.v) : q.n, F1 = `900 23px ${FONT}`, F2 = `900 19px ${FONT}`; c.save(); c.font = F1; const w1 = c.measureText(name).width; c.font = F2; const ww = Math.max(w1, sub ? c.measureText(sub).width : 0) + 118, hh = 78;
  c.globalAlpha = a; c.translate(VW / 2, VH * (G.stp ? .74 : .33)); c.scale(z * pop, z * pop); if (q.v) glow(c, 0, 0, 170, q.v > 2 ? '255,226,122' : '255,255,255', .35); rr(c, -ww / 2, -hh / 2, ww, hh, 24); c.fillStyle = 'rgba(9,26,38,.9)'; c.fill(); c.strokeStyle = q.v ? '#ffd97a' : '#9fd8ff'; c.lineWidth = 2.5; c.stroke();
  if (q.item) { c.save(); c.translate(-ww / 2 + 8, -hh / 2 + 1); drawItem(c, q.item, 76, 76, T); c.restore(); } else drawObj(c, q.o, -ww / 2 + 46, 0, 1.9); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.font = F1; c.fillText(name, -ww / 2 + 90, sub ? -13 : 0); if (sub) { c.fillStyle = q.v ? '#ffd97a' : '#bfe6ff'; c.font = F2; c.fillText(sub, -ww / 2 + 90, 15); } c.restore();
}
/* ---------- les événements ---------- */
export function drawPlow(c) { if (!isEv('chasse')) return; const x = plowX(G.ev.t), y = G.map.FLOOR - 30; c.save(); c.translate(x, y + Math.sin(T * 30) * .8); c.scale(.86, .86); plow(c, T); c.restore(); c.fillStyle = 'rgba(255,255,255,.92)'; for (let i = 0; i < 16; i++) { const k = (T * 1.9 + i / 16) % 1; c.beginPath(); c.arc(x + 78 - k * 60 + Math.sin(i * 7) * 14, y - 14 - Math.sin(k * Math.PI) * (46 + i % 5 * 9), 4 + (i % 4) * 1.8, 0, TAU); c.fill(); } }
export function drawSleigh(c) { const e = G.ev; if (!isEv('noel') || e.t < 1) return; const x = sleighX(e), y = sleighY(e); c.save(); c.fillStyle = 'rgba(255,230,150,.9)'; for (let i = 0; i < 26; i++) { const k = (T * .8 + i / 26) % 1; c.globalAlpha = 1 - k; twinkle(c, x + 50 + k * 240, y + 10 + Math.sin(i * 3.7) * 22 + k * 40, 3 + (i % 3) * 2); } c.restore(); at(c, x, y, g => { g.scale(1.05, 1.05); sleigh(g, T); }); }
export function drawTracks(c) {   // petites pattes d'oiseau, dessinées une à une
  for (const t of G.tracks ? [G.tracks] : []) { const s = G.map.snow[t.s], n = Math.floor(Math.abs(t.b - t.a) / 15), d = Math.sign(t.b - t.a); c.save(); c.globalAlpha = 1; c.strokeStyle = 'rgba(110,84,160,.85)'; c.lineWidth = 2.2; c.lineCap = 'round'; for (let i = 0; i < Math.min(n, t.t * PAS); i++) { const x = t.a + d * i * 15, k = Math.max(0, Math.min(s.n - 1, Math.floor((x - s.x1) / (s.x2 - s.x1) * s.n))), h = snowH(s, G.sn[t.s][k]); if (h < 5) continue; const y = s.y1 - shown(s, k, h) * .9 + 6 + (i % 2) * 4; c.beginPath(); c.moveTo(x + d * 5, y); c.lineTo(x - d * 3, y - 3); c.moveTo(x + d * 5, y); c.lineTo(x - d * 4, y); c.moveTo(x + d * 5, y); c.lineTo(x - d * 3, y + 3); c.stroke(); }
    c.restore(); const k = Math.min(1, t.t * PAS / Math.max(1, n)), x = birdX(t), end = t.t * PAS / Math.max(1, n) - 1;
    if (k < 1) { const wait = !t.on, y = s.y1 - 30 - (wait ? Math.max(0, Math.sin(T * 3)) * 5 : Math.abs(Math.sin(t.t * 9)) * 9); c.save(); c.translate(x, y); c.scale(1.35, 1.35); bird(c, 0, 0, wait ? (Math.sin(T * .9) > 0 ? d : -d) : d, 0, '#e2605a'); c.restore(); if (wait && Math.sin(T * 2.1) > .1) { c.font = `900 14px ${FONT}`; c.textAlign = 'center'; c.fillStyle = '#fff'; c.strokeStyle = 'rgba(40,18,60,.8)'; c.lineWidth = 4; c.lineJoin = 'round'; c.strokeText('cui cui !', x, y - 28); c.fillText('cui cui !', x, y - 28); } }
    else if (end < .9) { const q = Math.max(0, end - .3) / .6; c.save(); c.translate(t.b + d * q * 260, s.y1 - 30 - (q ? q * 330 : Math.abs(Math.sin(T * 8)) * 4)); c.scale(1.35, 1.35); bird(c, 0, 0, d, q ? .5 + .5 * Math.sin(T * 26) : 0, '#e2605a'); c.restore(); } }
}
export function drawYeti(c) { const e = G.ev; if (!isEv('yeti')) return; const w = (e.t - .6) / YSTEP * Math.PI, x = yetiX(e); at(c, x, G.map.FLOOR - 26 - Math.abs(Math.sin(w)) * 9, g => { g.scale(1.32, 1.32); g.rotate(Math.sin(w) * .035); yeti(g, w); }); }
export function drawBall(c) {   // la boule géante : elle roule, et de la neige gicle dessous
  const e = G.ev; if (!isEv('boule') || e.v) return; const r = e.r, y = G.map.FLOOR - r + 3; c.save(); c.translate(e.x, y); c.save(); c.globalAlpha = .28; c.fillStyle = '#3a2a5c'; c.beginPath(); c.ellipse(0, r - 3, r * .95, 7, 0, 0, TAU); c.fill(); c.restore();
  const q = c.createRadialGradient(-r * .35, -r * .4, r * .1, 0, 0, r); q.addColorStop(0, '#fff'); q.addColorStop(.7, '#ece4fa'); q.addColorStop(1, '#bfb0dc'); c.fillStyle = q; c.strokeStyle = '#8f7db8'; c.lineWidth = 2.4; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.fill(); c.stroke(); c.rotate(e.x / r); c.strokeStyle = 'rgba(150,130,190,.75)'; c.lineWidth = 3; c.lineCap = 'round'; for (const [a, k] of [[0, .62], [1.3, .4], [2.5, .7], [3.8, .5], [5.1, .68]]) { c.beginPath(); c.arc(0, 0, r * k, a, a + .8); c.stroke(); }
  drawObj(c, 'carotte', r * .5, -r * .2, .8); c.restore(); c.fillStyle = '#fff'; for (let i = 0; i < 12; i++) { const k = (T * 2.4 + i / 12) % 1; c.globalAlpha = 1 - k; c.beginPath(); c.arc(e.x + r * .3 + k * 70, G.map.FLOOR - 4 - Math.sin(k * Math.PI) * (26 + i % 4 * 10), 3 + i % 3 * 2, 0, TAU); c.fill(); } c.globalAlpha = 1;
}
export function drawStars(c) {   // les étoiles filantes : une traînée en biais, puis elles brillent dans la neige
  const e = G.ev; if (!isEv('etoiles')) return;
  for (const o of e.l) { if (!o.on || e.t < o.at) continue; const p = spot(o), y = p.y - Math.min(p.h, 16) - 10, k = (e.t - o.at) / .8, left = o.at + 11.8 - e.t;
    if (k < 1) { const x0 = p.x + 520, y0 = y - 620, x = x0 + (p.x - x0) * k, Y = y0 + (y - y0) * k, g = c.createLinearGradient(x, Y, x + 150, Y - 178); g.addColorStop(0, 'rgba(255,240,170,.95)'); g.addColorStop(1, 'rgba(255,240,170,0)'); c.strokeStyle = g; c.lineWidth = 7; c.lineCap = 'round'; c.beginPath(); c.moveTo(x, Y); c.lineTo(x + 150, Y - 178); c.stroke(); drawObj(c, 'etoile', x, Y, .9); }
    else { const b = left < 3 ? .55 + .45 * Math.sin(T * 14) : 1; c.save(); c.globalAlpha = b; glow(c, p.x, y, 60 + Math.sin(T * 4 + o.i) * 8, '255,226,122', .7); drawObj(c, 'etoile', p.x, y + Math.sin(T * 3 + o.i) * 3, .95); c.restore(); } }
}
export function drawMen(c) {   // l'invasion : ils sortent de la neige, tournent la tête et sautillent
  const e = G.ev; if (!isEv('bonshommes')) return; for (const [i, o] of e.l.entries()) { const u = manUp(o, e); if (u <= 0) continue; const s = G.map.snow[o.s], y = s.y1 + (s.y2 - s.y1) * (o.x - s.x1) / (s.x2 - s.x1), hop = Math.abs(Math.sin(T * 4.2 + i)) * 5; c.save(); c.beginPath(); c.rect(o.x - 60, y - 130, 120, 130); c.clip(); c.translate(o.x, y + 92 * (1 - u) - hop * u); c.rotate(Math.sin(T * 4.2 + i) * .06); c.scale(i % 2 ? -.72 : .72, .72); snowman(c, [1, i % 3 !== 1 ? 1 : 0, i % 2, 1, 1], T + i); c.restore(); }
}
export function drawFox(c) { const e = G.ev; if (!isEv('renard')) return; c.save(); c.globalAlpha = Math.min(1, e.t * 3); for (const [j, f] of e.l.entries()) { if (f.gone) continue; const y = G.map.FLOOR - 2; if (f.h > 4) { c.fillStyle = 'rgba(58,42,92,.25)'; c.beginPath(); c.ellipse(f.x, y - 2, 20, 4, 0, 0, TAU); c.fill(); } c.save(); c.translate(f.x, y - f.h); if (f.d) c.rotate(-f.f * f.v / 520); fox(c, 0, 0, f.f, f.w > 0 ? 0 : T + j * .13, !!e.got && j === e.j); c.restore(); } c.restore(); }
// la neige du toit : des paquets qui glissent le long de la pente puis tombent
export function drawSlide(c) { const e = G.ev; if (!isEv('toit') || e.t < 2) return; const et = e.t - 2; c.fillStyle = '#fff'; for (const [n, s] of G.map.slopes.entries()) for (let i = 0; i < 34; i++) { const u0 = (i + .5) / 34, sp = .5 + (i % 5) * .06, k = u0 + et * sp * (.6 + et * .5), r = (8 + (i * 7) % 11) * (1 + (e.v || 0) / 40); let x, y; if (k < 1) { x = n ? s.x1 + (s.x2 - s.x1) * k : s.x2 - (s.x2 - s.x1) * k; y = slopeY(s, x) - r * .7; } else { const q = (k - 1) * 1.6; x = n ? s.x2 + q * 26 : s.x1 - q * 26; y = (n ? s.y2 : s.y1) + q * q * 330; if (y > G.map.FLOOR - 6) continue; } c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } }
// tempête : voile et traits de neige, par-dessus tout, sans cacher le jeu
export function drawStorm(c) {
  if (!isEv('tempete')) return; const e = G.ev, a = Math.min(1, e.t / 2, (e.d - e.t) / 2); if (a <= 0) return; c.save(); c.fillStyle = `rgba(226,220,246,${.3 * a})`; c.fillRect(0, 0, VW, VH); c.strokeStyle = '#fff'; c.lineCap = 'round';
  for (let i = 0; i < 240; i++) { const v = 760 + (i * 53) % 420, x = VW + 60 - ((i * 197.3 + T * v) % (VW + 120)), y = ((i * 91.7 + T * v * .34) % (VH + 40)) - 20, l = 10 + i % 14; c.globalAlpha = (.3 + (i % 5) * .13) * a; c.lineWidth = 1.4 + (i % 3) * .9; c.beginPath(); c.moveTo(x, y); c.lineTo(x + l, y - l * .34); c.stroke(); } c.restore();
}
// coupure : la nuit, percée par la lanterne de chaque joueur et par le fusible à trouver (calque au quart de la taille)
let dark = null;
export function drawDark(c) {
  const M = G.mis && G.mis.k === 'coupure' ? G.mis : null, w0 = G.win && G.win.k === 'coupure' ? G.win : null; if (!M && !w0) return; const t = M ? M.t : 0, a = w0 ? Math.max(0, 1 - w0.t / 1.2) : t < .1 ? 0 : t < .25 ? .7 : t < .45 ? .1 : t < .7 ? .75 : t < .9 ? .2 : M.run > 0 ? (Math.sin(M.run * 23) + Math.sin(M.run * 37) > .5 - M.run * .6 ? .35 : 1) : 1; if (a <= 0) return;
  const w = Math.ceil(VW / 4), h = Math.ceil(VH / 4); if (!dark || dark.width !== w || dark.height !== h) { dark = document.createElement('canvas'); dark.width = w; dark.height = h; } const g = dark.getContext('2d'); g.globalCompositeOperation = 'source-over'; g.clearRect(0, 0, w, h); g.fillStyle = `rgba(9,6,30,${(.84 - .06 * (M ? M.n : 0)) * a})`; g.fillRect(0, 0, w, h); g.globalCompositeOperation = 'destination-out';
  const hole = (x, y, r, k) => { const X = ((x - cam.x) * cam.z + VW / 2) / 4, Y = ((y - cam.y) * cam.z + VH / 2) / 4, R = r * cam.z / 4; if (X < -R || X > w + R) return; const q = g.createRadialGradient(X, Y, 0, X, Y, R); q.addColorStop(0, `rgba(0,0,0,${k})`); q.addColorStop(.5, `rgba(0,0,0,${k * .72})`); q.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = q; g.fillRect(X - R, Y - R, 2 * R, 2 * R); };
  for (const p of G.players) if (!p.out) hole(p.x + PW / 2, p.y, 210 + 6 * Math.sin(T * 9 + p.id), 1); if (M && (M.run || carrying())) hole(GEN[0] * U, G.map.FLOOR - 74, 110, .85); if (M && M.q > 40) for (const q of G.hid) if (q.m) { const s = spot(q); hole(s.x, s.y - s.h, 60, .7); } for (const f of G.fly) hole(f.x + (f.tx - f.x) * Math.min(1, f.t), f.y + (f.ty - f.y) * Math.min(1, f.t), 90, .8);
  c.save(); c.imageSmoothingEnabled = true; c.drawImage(dark, 0, 0, w, h, 0, 0, w * 4, h * 4);
  c.globalCompositeOperation = 'lighter'; for (const p of G.players) if (!p.out) glow(c, (p.x + PW / 2 - cam.x) * cam.z + VW / 2, (p.y - cam.y) * cam.z + VH / 2, 150 * cam.z, '255,180,90', .2 * a); c.restore();
}
// la fête de fin de nuit : des feux d'artifice derrière les toits
export function drawFete(c) {
  if (!G.fete) return; const t = G.fete.t, COL = ['#ffd97a', '#ff8fa0', '#8fe3ff', '#a8ffb8', '#e3b3ff']; c.save(); c.lineCap = 'round';
  for (let i = 0; i < 13; i++) { const t0 = .3 + i * .55, u = t - t0; if (u < 0 || u > 2.1) continue; const x = (1.2 + (i * 5.3) % 13.6) * U, y = G.map.L(4.5 + (i * 7 % 5) * .22); c.strokeStyle = c.fillStyle = COL[i % 5];
    if (u < .55) { const k = u / .55; c.globalAlpha = .9; c.lineWidth = 3; const Y = G.map.L(2) + (y - G.map.L(2)) * (1 - (1 - k) ** 2); c.beginPath(); c.moveTo(x, Y); c.lineTo(x, Y + 26 * (1 - k) + 6); c.stroke(); continue; }
    const v = (u - .55) / 1.55, R = 96 * (1 - Math.pow(1 - v, 3)); c.globalAlpha = 1 - v * v; for (let j = 0; j < 22; j++) { const a = j * TAU / 22, r = R * (j % 2 ? 1 : .64), X = x + Math.cos(a) * r, Z = y + Math.sin(a) * r + v * v * 44; c.beginPath(); c.arc(X, Z, 3.4 * (1 - v) + .8, 0, TAU); c.fill(); } if (v < .2) glow(c, x, y, 130, '255,240,200', .5 * (1 - v * 5)); }
  c.restore();
}
