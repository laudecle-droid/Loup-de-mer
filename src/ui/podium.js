import { SEA } from '../account/season.js';
import { dance } from '../cosmetics/extras.js';
import { drawWho } from '../cosmetics/looks.js';
import { sfx } from '../core/sfx.js';
// Podium du tournoi, animé (entre les manches et à la fin) : la caméra s'approche, les marches montent de la 3e à la 1re,
// les persos tombent dessus, les points s'ajoutent. À la fin du tournoi : couronne et confettis.

const clamp01 = v => Math.max(0, Math.min(1, v)), out = k => 1 - (1 - k) ** 3;
const back = k => 1 + 2.2 * (k - 1) ** 3 + 1.2 * (k - 1) ** 2;   // dépasse un peu puis revient
const SLOT = [0, -1, 1, -1.92, 1.92, 2.7], TALL = [60, 42, 28, 0, 0, 0], AT = [1.15, .8, .45, 1.6, 1.7, 1.8];
let cv = null, list = [], final = false, t0 = 0, raf = 0, conf = [];

// l : [{ name, color, dark, skin, pts, last, wins }], déjà classés ; fin : tournoi terminé
export function playPodium(canvas, l, fin) {
  cv = canvas; list = l; final = fin; t0 = performance.now();
  conf = fin ? Array.from({ length: 90 }, (_, i) => ({ x: Math.random(), y: -Math.random() * 1.1, v: .16 + Math.random() * .2, a: Math.random() * 6, c: l[i % l.length].color, s: 3 + Math.random() * 4 })) : [];
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) t0 -= 6000;
  sfx.play('foule', fin ? .4 : .22, 1, 3);   // bref et discret
  cancelAnimationFrame(raf); raf = requestAnimationFrame(frame);
}
function frame(now) {
  raf = 0; if (!cv || !cv.isConnected || !cv.offsetParent) { sfx.fade('foule'); return; }   // on passe à la suite : les applaudissements s'éteignent
  draw((now - t0) / 1000); raf = requestAnimationFrame(frame);
}

function label(c, txt, x, y, fs, col, w = 800) { c.font = `${w} ${fs}px system-ui, sans-serif`; c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineWidth = fs * .28; c.lineJoin = 'round'; c.strokeStyle = 'rgba(3,14,22,.85)'; c.strokeText(txt, x, y); c.fillStyle = col; c.fillText(txt, x, y); }
const lighten = (hex, k) => { const n = parseInt(hex.slice(1), 16), f = v => Math.round(k > 0 ? v + (255 - v) * k : v * (1 + k)); return `rgb(${f(n >> 16)},${f(n >> 8 & 255)},${f(n & 255)})`; };

function block(c, e, i, h, x) {
  const w = 56, g = c.createLinearGradient(0, -h, 0, 0); g.addColorStop(0, lighten(e.color, .12)); g.addColorStop(1, lighten(e.color, -.55));
  c.fillStyle = g; c.beginPath(); c.roundRect(x - w / 2, -h, w, h, [5, 5, 0, 0]); c.fill();
  c.fillStyle = lighten(e.color, .45); c.beginPath(); c.roundRect(x - w / 2 - 2, -h - 3, w + 4, 6, 3); c.fill();
  c.fillStyle = 'rgba(255,255,255,.12)'; c.fillRect(x - w / 2 + 4, -h + 5, 5, Math.max(0, h - 8));
  if (h > 20) label(c, String(i + 1), x, -h + Math.min(17, h / 2), 19, '#fff', 900);
}

function draw(t) {
  const dpr = Math.min(2, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  const n = list.length, wide = n > 5 ? 380 : n > 3 ? 300 : 210, z = out(clamp01(t / 1.9)), k = Math.min(W / wide, H / 172) * (.62 + .38 * z);
  // projecteurs et sol
  const fy = H * .8, cx = W / 2 - (n === 4 ? -.46 : n === 6 ? .39 : 0) * 62 * k;
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const [s, ph] of [[-1, 0], [1, 1.7], [0, .8]]) { const a = s * .26 + Math.sin(t * .6 + ph) * .05, g = c.createLinearGradient(0, 0, 0, fy); g.addColorStop(0, 'rgba(150,225,245,.2)'); g.addColorStop(1, 'rgba(150,225,245,0)'); c.fillStyle = g; c.beginPath(); const x0 = W / 2 + s * W * .32; c.moveTo(x0 - 8, 0); c.lineTo(x0 + 8, 0); c.lineTo(x0 - a * fy * 1.6 + W * .13, fy); c.lineTo(x0 - a * fy * 1.6 - W * .13, fy); c.fill(); }
  c.restore();
  c.save(); c.translate(W / 2, fy); c.scale(1, .17); let g = c.createRadialGradient(0, 0, 4, 0, 0, W * .52); g.addColorStop(0, 'rgba(120,215,240,.42)'); g.addColorStop(1, 'rgba(120,215,240,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, W * .52, 0, 7); c.fill(); c.restore();
  c.save(); c.translate(cx, fy); c.scale(k, k);
  const pos = list.map((e, i) => { const a = t - AT[i], up = back(clamp01(a / .55)), h = TALL[i] * Math.max(0, up); return { e, i, a, h, x: SLOT[i] * 62 }; });
  // reflet des marches
  for (const p of pos) if (p.h > 1) { c.save(); c.scale(1, -.45); c.globalAlpha = .16; block(c, p.e, p.i, p.h, p.x); c.restore(); }
  for (const p of [...pos].reverse()) {
    if (p.a < 0) continue;
    if (p.h > 1) block(c, p.e, p.i, p.h, p.x);
    // le perso tombe sur sa marche, s'écrase un peu, puis respire (le premier saute de joie)
    const fa = p.a - .38; if (fa < 0) continue;
    const f = clamp01(fa / .34), y = -(1 - f * f) * 150, since = fa - .34, sq = since > 0 ? Math.exp(-since * 7) * Math.cos(since * 22) * .28 : -.1;
    const joy = p.i === 0 && since > 1 && !SEA.live ? Math.max(0, Math.sin((since - 1) * 5)) ** 2 * (final ? 13 : 7) : 0, s = p.i < 3 ? 1.32 : 1.1, foot = -p.h - (p.h > 1 ? 3 : 0);
    c.fillStyle = 'rgba(0,8,14,.4)'; c.beginPath(); c.ellipse(p.x, foot + .5, 15 * f, 2.6 * f, 0, 0, 7); c.fill();
    c.save(); c.translate(p.x, foot + y - joy); c.globalAlpha = clamp01(fa * 6);
    // le premier fait sa danse, en boucle ; les autres applaudissent en silence
    const dn = p.i === 0 && since > 1 && SEA.live ? p.e.look && p.e.look.dance || 'd-saut' : null;
    drawWho(c, p.e, s, p.x > 0 ? -1 : 1, t, { sx: 1 + sq, sy: 1 - sq, wag: Math.sin(t * 5 + p.i) * 2, dance: dn, dt: since - 1, pet: true }); c.restore();
    if (since > 0 && since < .4) { c.globalAlpha = 1 - since / .4; c.fillStyle = '#dff6ff'; for (const d of [-1, 1]) for (let j = 0; j < 3; j++) { c.beginPath(); c.arc(p.x + d * (12 + since * (50 + j * 22)), foot - since * j * 14, 2.6 - since * 4, 0, 7); c.fill(); } c.globalAlpha = 1; }
    if (since <= 0) continue;
    const hop = foot - joy, q = clamp01((since - .25) / .9), shown = Math.round(p.e.pts - p.e.last * (1 - out(q))), top = hop - 30 * s - 6 - (final && p.i === 0 ? 11 * clamp01((since - .4) / .2) : 0);
    c.globalAlpha = clamp01(since * 4);
    label(c, p.e.name.length > 10 ? p.e.name.slice(0, 9) + '…' : p.e.name, p.x, top - 11, 8.6, p.e.color === '#f2f2f2' ? '#fff' : lighten(p.e.color, .3));
    if (p.e.pts !== null) label(c, `${shown} pt${shown > 1 ? 's' : ''}`, p.x, top, 9.4, '#ffe08a', 900);
    if (p.e.last > 0 && since > .15 && since < 2.2) { const r = (since - .15) / 2.05; c.globalAlpha = 1 - r ** 3; label(c, `+${p.e.last}`, p.x + 21, top - 5 - r * 16, 9.5, '#8ff0a4', 900); }
    c.globalAlpha = 1;
    if (final && p.i === 0 && since > .5) { const cr = back(clamp01((since - .5) / .4)); const dp = dn ? dance(dn, since - 1) : null; c.save(); c.translate(p.x + (dp ? (dp.x || 0) * s : 0), hop + (dp ? (dp.y || 0) * s : 0) - 30 * s + 3); c.scale(cr, cr);   // la couronne suit la danse
      c.fillStyle = '#ffd34d'; c.strokeStyle = '#a5741a'; c.lineWidth = .9; c.beginPath(); [[-9, 1], [-10, -8], [-5, -3.5], [0, -11], [5, -3.5], [10, -8], [9, 1]].forEach(([a, b], j) => j ? c.lineTo(a, b) : c.moveTo(a, b)); c.closePath(); c.fill(); c.stroke(); c.restore(); }
  }
  c.restore();
  if (final && t > 1.9) for (const f of conf) { const y = (f.y + (t - 1.9) * f.v * 2) % 1.15; if (y < 0) continue; c.save(); c.translate(f.x * W + Math.sin(t * 2 + f.a) * 14, y * H); c.rotate(t * 3 + f.a); c.fillStyle = f.c; c.fillRect(-f.s / 2, -f.s / 4, f.s, f.s / 2); c.restore(); }
}
