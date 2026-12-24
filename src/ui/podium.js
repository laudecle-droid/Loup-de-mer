import { SEA } from '../account/season.js';
import { drawCrown } from '../cosmetics/draw.js';
import { drawWho, roleSkin } from '../cosmetics/looks.js';
import { mapIdFor } from '../modes/common.js';
import { mulberry32 } from '../core/util.js';
import { paintScene } from './scenes.js';
import { settings } from '../core/state.js';
import { sfx } from '../core/sfx.js';
// Podium animé. À la fin d'une manche ou d'une partie : rapide. À la fin du tournoi : la cérémonie, chaque place l'une après
// l'autre, de la dernière à la première, sous les projecteurs ; un bouton la passe. Les noms sont sous les marches :
// rien ne traverse la couronne ni les chapeaux.

const cl01 = v => Math.max(0, Math.min(1, v)), out = k => 1 - (1 - k) ** 3, io = k => k * k * (3 - 2 * k), mixn = (a, b, k) => a + (b - a) * k;
const back = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;   // dépasse un peu puis revient
const SLOT = [0, -1, 1, -2, 2, 3], STEP = 64, TALL = [66, 46, 32, 15, 15, 15], QUICK = [1.15, .8, .45, 1.6, 1.7, 1.8];
const METAL = [['#ffe58a', '#f2b01e', '#a86a08'], ['#f3f7fc', '#b9c6d8', '#6d7d94'], ['#f5bf92', '#cf8347', '#7d441c'], ['#5b83a6', '#35587a', '#1b3450']];
// podium provisoire du tournoi : des marches de glace, pour ne pas le confondre avec celui d'une partie
const ICEM = [['#f4fdff', '#8fdcf2', '#2f86b4'], ['#dff5fc', '#6fbcd9', '#28698f'], ['#cbe9f4', '#5a9dbd', '#215a7c'], ['#8fb9cc', '#41728c', '#1b3f55']];
const f1 = v => String(Math.round(v * 10) / 10).replace('.', ',');
let cv = null, list = [], label = '', final = false, t0 = 0, raf = 0, conf = [], at = QUICK, end = 0, done = null, told = {}, bg = null;

// l : [{ name, color, dark, skin, look, pts, last, wins }], déjà classés ; fin : la cérémonie du tournoi ; whenDone : appelé quand elle est finie
// lab : podium provisoire d'un tournoi, avec son bandeau
export function playPodium(canvas, l, fin, whenDone, lab = '') {
  cv = canvas; label = lab; list = l.slice(0, 6); final = !!fin; t0 = performance.now(); told = {}; done = whenDone || null; at = QUICK.slice(); end = 0; bg = null;
  if (final) { let t = 1; for (let i = list.length - 1; i >= 0; i--) { if (i === 0) t += list.length > 1 ? 1.5 : 0; at[i] = t; t += i > 2 ? 1.5 : i > 0 ? 2 : 2.4; } end = t; }   // du dernier au premier, avec un silence avant le vainqueur
  const r = mulberry32(9); conf = final ? Array.from({ length: 110 }, (_, i) => ({ x: r(), y: -r() * 1.1, v: .16 + r() * .2, a: r() * 6, c: ['#ffd34d', '#ff6b6b', '#5fe3ee', '#8ff0a4', '#c99bff', '#ffffff'][i % 6], s: 4 + r() * 5 })) : [];
  if (!final) sfx.play('foule', .22, 1, 3);   // bref et discret
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) { t0 -= 60000; if (final) finish(); }
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function finish() { end = 0; if (done) { const f = done; done = null; f(); } }
// passer la cérémonie : tout le monde est à sa place, les applaudissements s'éteignent. Rend vrai s'il y avait quelque chose à passer.
export function skipPodium() { if (!final || !end || (performance.now() - t0) / 1000 >= end) return false; t0 = performance.now() - (end + 3) * 1000; for (let i = 0; i < 6; i++) told[i] = told['r' + i] = 1; sfx.fade('foule', .4); finish(); return true; }
function frame(now) {
  raf = 0; if (!cv || !cv.isConnected || !cv.offsetParent) { sfx.fade('foule'); return; }   // on passe à la suite : les applaudissements s'éteignent
  const t = Math.max(0, (now - t0) / 1000); if (final) sounds(t); draw(t); if (end && t >= end) finish(); raf = requestAnimationFrame(frame);
}
function sounds(t) {
  list.forEach((e, i) => {
    if (!told['r' + i] && i === 0 && t > at[0] - 1.35 && t < at[0]) { told.r0 = 1; for (let k = 0; k < 15; k++) setTimeout(() => { if (!told[0] && end) sfx.shake(k * .05); }, k * 88); }   // roulement
    if (!told[i] && t > at[i] + .7) { told[i] = 1; if (t - at[i] > 1.2) return; if (i) sfx.poum(.6); else { sfx.rare(4); sfx.play('foule', .4, .2, 3); } }
  });
}

function text(c, s, x, y, fs, col, w = 900, max = 0) { c.font = `${w} ${fs}px "Nunito",system-ui,sans-serif`; if (max) { const m = c.measureText(s).width; if (m > max) c.font = `${w} ${fs *= max / m}px "Nunito",system-ui,sans-serif`; } c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = fs * .26; c.lineJoin = 'round'; c.strokeStyle = 'rgba(3,14,22,.88)'; c.strokeText(s, x, y); c.fillStyle = col; c.fillText(s, x, y); }
const lite = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.round(v + (255 - v) * k); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };
// une marche : métal brossé, dessus clair, numéro gravé ; on : allumée (sinon une silhouette dans l'ombre)
function block(c, i, h, x, on) {
  const w = 60, [a, b, d] = (label ? ICEM : METAL)[Math.min(3, i)], g = c.createLinearGradient(x - w / 2, 0, x + w / 2, 0); g.addColorStop(0, d); g.addColorStop(.22, b); g.addColorStop(.5, a); g.addColorStop(.72, b); g.addColorStop(1, d);
  c.fillStyle = g; c.beginPath(); c.roundRect(x - w / 2, -h, w, h, [6, 6, 0, 0]); c.fill(); const v = c.createLinearGradient(0, -h, 0, 0); v.addColorStop(0, 'rgba(255,255,255,.12)'); v.addColorStop(1, 'rgba(10,20,50,.38)'); c.fillStyle = v; c.beginPath(); c.roundRect(x - w / 2, -h, w, h, [6, 6, 0, 0]); c.fill();
  c.fillStyle = a; c.beginPath(); c.roundRect(x - w / 2 - 2, -h - 4, w + 4, 7, 3.5); c.fill(); c.fillStyle = 'rgba(255,255,255,.65)'; c.beginPath(); c.roundRect(x - w / 2 + 3, -h - 3, w - 6, 1.6, .8); c.fill();
  if (on < 1) { c.fillStyle = `rgba(8,18,40,${.72 * (1 - on)})`; c.beginPath(); c.roundRect(x - w / 2 - 2, -h - 4, w + 4, h + 4, [6, 6, 0, 0]); c.fill(); }
  if (h > 12) { const fs = Math.min(24, h * .62), y = -h / 2 + 2; c.font = `900 ${fs}px "Nunito",system-ui,sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillStyle = 'rgba(255,255,255,.5)'; c.fillText(on > .4 ? i + 1 : '?', x, y + 1); c.fillStyle = i < 3 ? d : '#dcecff'; c.fillText(on > .4 ? i + 1 : '?', x, y); }
}

function draw(t) {
  const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); bg = null; }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const n = list.length, tall = H > W, rest = final ? io(cl01((t - at[0] - 2) / .9)) : 1, slots = SLOT.slice(0, n), mid = (Math.min(...slots) + Math.max(...slots)) / 2;
  // la place à l'honneur : la caméra glisse d'une marche à l'autre, puis montre tout le monde
  let foc = mid; if (final) { for (let i = n - 1; i >= 0; i--) foc = mixn(foc, SLOT[i] * .8 + mid * .2, io(cl01((t - at[i] + .55) / .6))); foc = mixn(foc, mid, rest); }
  // à la fin de la cérémonie, la scène se range à gauche (ou en haut sur un téléphone) pour laisser la place au classement
  const bx = final ? tall ? 1 : mixn(1, .62, rest) : 1, by = final ? tall ? mixn(.86, .52, rest) : .86 : 1, cx = W * bx / 2, fy = H * by * (final ? .8 : .78), wide = n * STEP + 34, near = Math.min(W / 210, H * by / 190), far = Math.min(W * bx / wide, H * by / (final ? 178 : label ? 188 : 168)), k = final ? mixn(Math.min(near, far * 1.5), far, rest) * mixn(.86, 1, io(cl01(t / 1.2))) : far * mixn(.62, 1, out(cl01(t / 1.9)));
  const X = i => cx + (SLOT[i] - foc) * STEP * k, win = final ? cl01((t - at[0] - .5) / .7) : 0;
  if (final) {   // le décor de la carte, dans la pénombre ; il s'éclaire à l'arrivée du vainqueur
    if (!bg) { bg = document.createElement('canvas'); bg.width = Math.round(W); bg.height = Math.round(H); try { paintScene(bg.getContext('2d'), mapIdFor(settings), W, H, H * .7); } catch (e) { console.warn(e); } }
    c.drawImage(bg, 0, 0, W, H); c.fillStyle = `rgba(5,12,34,${.8 - win * .26})`; c.fillRect(0, 0, W, H);
  }
  // projecteurs : ils cherchent, puis se posent sur celui qui arrive
  c.save(); c.globalCompositeOperation = 'lighter'; let cur = -1; if (final) for (let i = n - 1; i >= 0; i--) if (t > at[i] - .5) cur = i;
  for (const [s, ph] of [[-1, 0], [1, 1.7], [0, .8]]) {
    const x0 = cx + s * W * .3, seek = cx + Math.sin(t * 1.9 + ph * 2) * W * .26, lock = cur < 0 ? 0 : io(cl01((t - at[cur] + .5) / .5)) * (cur === 0 || t < (at[cur - 1] ?? 99) - .5 ? 1 : 0), x1 = final ? mixn(mixn(seek, X(Math.max(0, cur)), lock), cx + s * W * .2 + Math.sin(t * .6 + ph) * W * .04, rest * .8) : cx + s * W * .12 + Math.sin(t * .6 + ph) * W * .05, l = Math.max(26, k * 36);
    const g = c.createLinearGradient(0, 0, 0, fy), col = win > .5 && final ? '255,226,140' : '170,225,250', al = final ? .3 : .2; g.addColorStop(0, `rgba(${col},${al})`); g.addColorStop(1, `rgba(${col},${al * .12})`); c.fillStyle = g; c.beginPath(); c.moveTo(x0 - 7, 0); c.lineTo(x0 + 7, 0); c.lineTo(x1 + l, fy); c.lineTo(x1 - l, fy); c.fill();
    const e = c.createRadialGradient(x1, fy, 0, x1, fy, l * 1.5); e.addColorStop(0, `rgba(${col},.28)`); e.addColorStop(1, `rgba(${col},0)`); c.save(); c.translate(0, fy); c.scale(1, .22); c.translate(0, -fy); c.fillStyle = e; c.fillRect(x1 - l * 1.5, fy - l * 1.5, l * 3, l * 3); c.restore();
  }
  c.restore();
  c.save(); c.translate(cx, fy); c.scale(1, .17); let g = c.createRadialGradient(0, 0, 4, 0, 0, W * .52); g.addColorStop(0, 'rgba(120,215,240,.42)'); g.addColorStop(1, 'rgba(120,215,240,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, W * .52, 0, 7); c.fill(); c.restore();
  // rayons d'or derrière le vainqueur
  if (win > 0) { c.save(); c.globalCompositeOperation = 'lighter'; c.translate(X(0), fy - (TALL[0] + 26) * k); c.rotate(t * .16); for (let i = 0; i < 12; i++) { c.rotate(Math.PI / 6); const r = k * 105 * out(win), q = c.createLinearGradient(0, 0, 0, -r); q.addColorStop(0, 'rgba(255,214,90,.42)'); q.addColorStop(1, 'rgba(255,214,90,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(-3, 0); c.lineTo(-k * 11, -r); c.lineTo(k * 11, -r); c.lineTo(3, 0); c.fill(); } c.restore(); }
  if (final) {
    // l'annonce de chaque place, en haut, derrière celui qui tombe
    if (cur >= 0 && rest < 1) { const a = t - at[cur] - .35, next = cur ? at[cur - 1] - .5 : 1e9, al = cl01(a * 5) * cl01((next - t) * 4) * (1 - rest), z = .7 + .3 * back(cl01(a / .3)); if (a > 0 && al > 0) { c.save(); c.globalAlpha = al; c.translate(W / 2, H * (tall ? .13 : .12)); c.scale(z, z); const fs = Math.min(W * .1, H * .1); if (cur) text(c, `${cur + 1}e place`, 0, 0, fs, METAL[Math.min(3, cur)][0]); else { text(c, 'Vainqueur !', 0, 0, fs * 1.25, '#ffd34d', 900, W * .9); } c.restore(); } }
  }
  if (label) {   // le bandeau du tournoi, tendu au-dessus du podium
    const fs = Math.max(11, Math.min(W * .042, H * .062, 22)), a = out(cl01(t / .5)); c.save(); c.globalAlpha = a; c.font = `900 ${fs}px "Nunito",system-ui,sans-serif`; const w = Math.min(W - 16, c.measureText(label).width + fs * 2.4), y = fs * 1.25 - (1 - a) * 20;
    c.translate(W / 2, y); const q = c.createLinearGradient(-w / 2, 0, w / 2, 0); q.addColorStop(0, '#1f6f96'); q.addColorStop(.5, '#3fb3d6'); q.addColorStop(1, '#1f6f96'); c.fillStyle = '#134a68'; for (const d of [-1, 1]) { c.beginPath(); c.moveTo(d * w / 2, -fs * .45); c.lineTo(d * (w / 2 + fs), -fs * .45); c.lineTo(d * (w / 2 + fs * .6), fs * .4); c.lineTo(d * (w / 2 + fs), fs * 1.2); c.lineTo(d * w / 2, fs * 1.2); c.fill(); }
    c.fillStyle = q; c.beginPath(); c.roundRect(-w / 2, -fs * .85, w, fs * 1.75, fs * .3); c.fill(); text(c, label, 0, 0, fs, '#ffffff', 900, w - fs); c.restore();
  }
  c.save(); c.translate(cx, fy); c.scale(k, k); c.translate(-foc * STEP, 0);
  const pos = list.map((e, i) => { const a = t - at[i], up = final ? 1 : back(cl01(a / .55)); return { e, i, a, h: TALL[i] * Math.max(0, up), x: SLOT[i] * STEP, on: final ? cl01((a + .25) / .35) : 1 }; });
  for (const p of pos) if (p.h > 1) { c.save(); c.scale(1, -.42); c.globalAlpha = .16; block(c, p.i, p.h, p.x, p.on); c.restore(); }
  for (const p of [...pos].reverse()) {
    if (p.h > 1) block(c, p.i, p.h, p.x, p.on);
    // le nom et les points, au pied de la marche
    if (p.a > .5) { c.globalAlpha = cl01((p.a - .5) * 4); text(c, p.e.name, p.x, 12, 11, lite(p.e.color, .4), 900, STEP - 6); if (p.e.pts !== null) { const q = cl01((p.a - .8) / .9), v = final ? p.e.pts * out(q) : p.e.pts - p.e.last * (1 - out(q)); text(c, `${q < 1 ? Math.round(v) : f1(v)} pt${v >= 2 ? 's' : ''}`, p.x, 24, 9, '#ffe08a'); if (!final && p.e.last > 0 && p.a > .7 && p.a < 2.8) { const r = (p.a - .7) / 2.1; c.globalAlpha = 1 - r ** 3; text(c, `+${f1(p.e.last)}`, p.x + 22, 16 - r * 12, 9.5, '#8ff0a4'); } } c.globalAlpha = 1; }
    // il tombe du ciel sur sa marche, s'écrase un peu, puis respire ; le premier danse
    const fa = p.a - .38; if (fa < 0) continue;
    const f = cl01(fa / .34), y = -(1 - f * f) * 170, since = fa - .34, sq = since > 0 ? Math.exp(-since * 7) * Math.cos(since * 22) * .28 : -.1, s = p.i < 3 ? 1.4 : 1.15, foot = -p.h - 4;
    c.fillStyle = 'rgba(0,8,14,.4)'; c.beginPath(); c.ellipse(p.x, foot + .8, 15 * f, 2.6 * f, 0, 0, 7); c.fill();
    const role = roleSkin(p.e.skin), king = final && p.i === 0, crowned = king && since > 1, dn = p.i === 0 && since > (final ? 1.5 : 1) ? (SEA.live && p.e.look && p.e.look.dance) || 'd-saut' : null, dt = since - (final ? 1.5 : 1);
    // la couronne prend la place du chapeau : elle est posée sur la tête et suit la danse
    const L = p.e.look || {}, e = crowned && !role ? { ...p.e, look: { ...L, fit: { ...(L.fit || {}), head: 'w-couronne' } } } : p.e;
    c.save(); c.translate(p.x, foot + y); c.globalAlpha = cl01(fa * 6); drawWho(c, e, s, p.x > 0 ? -1 : 1, t, { sx: 1 + sq, sy: 1 - sq, wag: Math.sin(t * 5 + p.i) * 2, dance: dn, dt, pet: true }); c.restore();
    if (king && since > .45 && (!crowned || role)) { const q = cl01((since - .45) / .55); c.save(); c.translate(p.x + (p.x > 0 ? -1 : 1) * s, foot - 21 * s - (1 - q * q) * 90); c.rotate((1 - q) * .5); c.scale(s, s); drawCrown(c); c.restore(); }
    if (since > 0 && since < .4) { c.globalAlpha = 1 - since / .4; c.fillStyle = '#dff6ff'; for (const d of [-1, 1]) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(p.x + d * (12 + since * (50 + j * 22)), foot - since * j * 14, Math.max(0, 2.6 - since * 4), 0, 7); c.fill(); } c.globalAlpha = 1; }
  }
  c.restore();
  if (final) {
    if (t > at[0] + .7) for (const f of conf) { const y = (f.y + (t - at[0] - .7) * f.v * 2) % 1.15; if (y < 0) continue; c.save(); c.translate(f.x * W + Math.sin(t * 2 + f.a) * 14, y * H); c.rotate(t * 3 + f.a); c.fillStyle = f.c; c.fillRect(-f.s / 2, -f.s / 4, f.s, f.s / 2); c.restore(); }
  }
}
