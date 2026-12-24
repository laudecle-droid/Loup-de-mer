import { $, esc, mulberry32, rr } from '../core/util.js';
import { ACC } from '../account/account.js';
import { SEA, act } from '../account/season.js';
import { drawChest } from '../cosmetics/extras.js';
import { hold } from '../core/music.js';
import { modalOpen } from './modal.js';
import { reveal } from './season.js';
import { sfx } from '../core/sfx.js';
import { toast } from './toast.js';
// Le matin du 25 décembre (ce jour-là seulement, une fois par compte) : le salon au réveil, on s'approche du sapin,
// on appuie longtemps sur le cadeau, et un coffre bathypélagique en sort. Le serveur décide de la date et donne le coffre
// (claim_noel, supabase/4-defis.sql). « ?noel » dans l'adresse : la scène seule, pour la regarder avant l'heure, sans rien donner.
const H0 = 1000, H1 = 1320, GX = 560, GY = 868, HOLD = 1.7;
let busy = false, later = false;
export const noelTry = () => {
  if (busy || later || document.hidden) return; const demo = /[?&]noel\b/.test(location.search);
  if (!(demo || (SEA.week && SEA.week.noel)) || !document.querySelector('#scrOnline.on') || modalOpen() || !$('reveal').hidden || $('load') || $('film')) return;
  play(demo);
};
export function initNoel() { setInterval(noelTry, 1200); }

/* ---------- le décor, dessiné une fois ---------- */
// le sapin décoré, pied en (500, 896), 750 de haut (aussi dans le salon de la cheminée, feu.js)
export function sapin(c, r) {
  // le sapin : tronc, puis des étages de branches, chacun plus clair au bout
  c.fillStyle = '#5a3420'; c.fillRect(474, 800, 52, 75); c.fillStyle = '#b5482f'; c.beginPath(); c.moveTo(436, 838); c.lineTo(564, 838); c.lineTo(550, 896); c.lineTo(450, 896); c.fill(); c.fillStyle = '#d9694a'; rr(c, 428, 828, 144, 18, 6); c.fill();
  for (let k = 0; k < 8; k++) {
    const y = 820 - k * 84, w = 262 - k * 29, h = 150 - k * 5; c.save(); c.translate(500, y);
    for (let L = 0; L < 3; L++) { const u = 1 - L * .09; c.fillStyle = ['#123f33', '#1c5a44', '#287556'][L]; c.beginPath(); c.moveTo(0, -h * u); const n = 9; for (let i = 0; i <= n; i++) { const a = i / n, x = w * u * (1 - 2 * a), yy = Math.sin(a * Math.PI) * 26 - L * 13; if (!i) c.quadraticCurveTo(w * .28 * u, -h * .36, x, yy); else { const px = w * u * (1 - 2 * (i - .5) / n); c.quadraticCurveTo(px, yy + 26, x, yy); } } c.quadraticCurveTo(-w * .28 * u, -h * .36, 0, -h * u); c.fill(); }
    c.strokeStyle = 'rgba(120,205,150,.35)'; c.lineWidth = 2; for (let i = 0; i < 46 - k * 3; i++) { const a = r() * 2 - 1, d = r(), x = a * w * .86 * d, yy = -h * (1 - d) + 6 + r() * 12; c.beginPath(); c.moveTo(x, yy); c.lineTo(x + a * 11, yy + 11); c.stroke(); }
    c.restore();
  }
  // guirlande dorée et boules
  c.lineCap = 'round'; for (let k = 0; k < 7; k++) { const y = 760 - k * 84, w = 205 - k * 27; c.strokeStyle = '#a6791c'; c.lineWidth = 8; const p = () => { c.beginPath(); c.moveTo(500 - w, y - 12); c.quadraticCurveTo(500, y + 62, 500 + w, y - 26); }; p(); c.stroke(); c.strokeStyle = '#ffdf7e'; c.lineWidth = 4; c.setLineDash([2, 9]); p(); c.stroke(); c.setLineDash([]); }
  const col = ['#e8384f', '#ffc93c', '#4aa8ff', '#ff7ac0', '#f4f8ff']; for (let k = 0; k < 8; k++) for (let i = 0; i < 6 - Math.floor(k * .62); i++) { const n = 6 - Math.floor(k * .62), w = 215 - k * 25, x = 500 + (n > 1 ? (i / (n - 1) * 2 - 1) : 0) * w + (r() - .5) * 20, y = 800 - k * 84 + (r() - .5) * 34, s = 14 + r() * 7, q = col[(k * 2 + i) % 5]; c.fillStyle = '#e9c25e'; c.fillRect(x - 3, y - s - 5, 6, 7); const b = c.createRadialGradient(x - s * .35, y - s * .4, 0, x, y, s); b.addColorStop(0, '#fff'); b.addColorStop(.25, q); b.addColorStop(1, q); c.fillStyle = b; c.beginPath(); c.arc(x, y, s, 0, 7); c.fill(); c.strokeStyle = 'rgba(30,5,20,.35)'; c.lineWidth = 2; c.stroke(); }
}
function room() {
  const cv = document.createElement('canvas'), K = 1.6; cv.width = 2200 * K; cv.height = H1 * K; const c = cv.getContext('2d'), r = mulberry32(25); c.scale(K, K); c.translate(600, 0);   // de -600 à 1600
  let g = c.createLinearGradient(0, 0, 0, 800); g.addColorStop(0, '#3b2036'); g.addColorStop(1, '#8a4646'); c.fillStyle = g; c.fillRect(-600, 0, 2200, 800);
  c.fillStyle = 'rgba(255,205,150,.05)'; for (let x = -600; x < 1600; x += 90) c.fillRect(x, 0, 45, 690);
  c.fillStyle = '#6b3436'; c.fillRect(-600, 690, 2200, 110); c.fillStyle = '#93504a'; c.fillRect(-600, 684, 2200, 12); c.fillStyle = '#4d2529'; c.fillRect(-600, 782, 2200, 18);   // lambris et plinthe
  g = c.createLinearGradient(0, 800, 0, H1); g.addColorStop(0, '#6e4028'); g.addColorStop(1, '#a3643a'); c.fillStyle = g; c.fillRect(-600, 800, 2200, H1 - 800);
  c.strokeStyle = 'rgba(50,22,12,.4)'; c.lineWidth = 2; for (let i = -14; i <= 14; i++) { c.beginPath(); c.moveTo(500 + i * 85, 800); c.lineTo(500 + i * 254, H1); c.stroke(); }
  // fenêtre : l'aube, la neige
  for (const wx of [-70, 1080]) {
    c.save(); rr(c, wx - 130, 130, 260, 380, 18); c.fillStyle = '#d9a878'; c.fill(); rr(c, wx - 112, 148, 224, 344, 8); c.clip(); g = c.createLinearGradient(0, 148, 0, 492); g.addColorStop(0, '#27408f'); g.addColorStop(.55, '#c98fc2'); g.addColorStop(1, '#ffd3a0'); c.fillStyle = g; c.fillRect(wx - 120, 140, 240, 360);
    c.fillStyle = '#e9f1ff'; c.beginPath(); c.moveTo(wx - 120, 440); c.quadraticCurveTo(wx - 40, 395, wx + 30, 436); c.quadraticCurveTo(wx + 80, 462, wx + 120, 430); c.lineTo(wx + 120, 500); c.lineTo(wx - 120, 500); c.fill();
    c.fillStyle = '#2f5f6b'; for (const [q, h] of [[-70, 90], [60, 70], [88, 104]]) for (let k = 0; k < 3; k++) { const w = h * (.3 - k * .06), y = 450 - k * h * .26; c.beginPath(); c.moveTo(wx + q - w, y); c.lineTo(wx + q, y - h * .42); c.lineTo(wx + q + w, y); c.fill(); }
    c.fillStyle = '#fff'; for (let i = 0; i < 40; i++) { c.globalAlpha = .4 + r() * .6; c.beginPath(); c.arc(wx - 112 + r() * 224, 148 + r() * 300, 1 + r() * 2, 0, 7); c.fill(); } c.globalAlpha = 1; c.restore();
    c.fillStyle = '#d9a878'; c.fillRect(wx - 5, 148, 10, 344); c.fillRect(wx - 112, 310, 224, 10); rr(c, wx - 150, 506, 300, 20, 8); c.fill(); c.fillStyle = '#fff'; rr(c, wx - 112, 480, 224, 14, 7); c.fill();
    for (const s of [-1, 1]) { g = c.createLinearGradient(wx + s * 175, 0, wx + s * 95, 0); g.addColorStop(0, '#8c1f2f'); g.addColorStop(1, '#c23a45'); c.fillStyle = g; c.beginPath(); c.moveTo(wx + s * 180, 100); c.lineTo(wx + s * 30, 100); c.quadraticCurveTo(wx + s * 60, 330, wx + s * 128, 420); c.lineTo(wx + s * 120, 600); c.lineTo(wx + s * 180, 600); c.fill(); }
    c.fillStyle = '#e8c27e'; rr(c, wx - 200, 88, 400, 16, 8); c.fill();
  }
  // tapis
  c.fillStyle = '#7d1f2e'; c.beginPath(); c.ellipse(500, 905, 430, 66, 0, 0, 7); c.fill(); c.strokeStyle = '#f0d9a8'; c.lineWidth = 6; c.beginPath(); c.ellipse(500, 905, 400, 56, 0, 0, 7); c.stroke();
  sapin(c, r);
  // les autres paquets
  for (const [x, y, w, h, a, b] of [[330, 880, 120, 92, '#2f6fd0', '#fff'], [402, 902, 84, 62, '#ffcb45', '#d8344c'], [716, 884, 130, 74, '#2e9c62', '#ffe08a'], [664, 850, 74, 110, '#8a4fd6', '#ffd3ef'], [262, 908, 72, 52, '#f07fb4', '#fff']]) pack(c, x, y, w, h, a, b, 0);
  return cv;
}
// un paquet : base au point (x, y) ; lid : couvercle soulevé (0 à 1)
export function pack(c, x, y, w, h, a, b, lid, gap = 0) {   // gap : fente de lumière sous le couvercle
  c.save(); c.translate(x, y); c.fillStyle = 'rgba(20,4,12,.35)'; c.beginPath(); c.ellipse(0, 2, w * .62, h * .09, 0, 0, 7); c.fill();
  c.lineJoin = 'round'; c.fillStyle = a; rr(c, -w / 2, -h * .8, w, h * .8, 6); c.fill(); let g = c.createLinearGradient(-w / 2, 0, w / 2, 0); g.addColorStop(0, 'rgba(255,255,255,.22)'); g.addColorStop(.5, 'rgba(255,255,255,0)'); g.addColorStop(1, 'rgba(20,0,30,.28)'); c.fillStyle = g; c.fill();
  c.fillStyle = b; c.fillRect(-w * .09, -h * .8, w * .18, h * .8); c.fillStyle = 'rgba(20,0,20,.18)'; c.fillRect(-w / 2, -h * .8, w, h * .05);
  if (gap) { c.save(); c.shadowColor = '#ffe9a0'; c.shadowBlur = 24; c.fillStyle = '#fffbe2'; c.fillRect(-w * .5, -h * .8 - gap, w, gap + 3); c.restore(); c.translate(0, -gap); }
  if (lid < 1) { c.globalAlpha = 1 - lid ** 3; c.translate(lid * w * .9, -lid * h * 1.7 + lid * lid * h * .5); c.rotate(lid * 1.3); c.fillStyle = a; rr(c, -w * .55, -h, w * 1.1, h * .24, 6); c.fill(); c.fillStyle = 'rgba(255,255,255,.18)'; c.fill(); c.fillStyle = b; c.fillRect(-w * .09, -h, w * .18, h * .24);
    c.strokeStyle = 'rgba(30,5,20,.25)'; c.lineWidth = Math.max(1, w * .012); for (const s of [-1, 1]) { c.fillStyle = b; c.beginPath(); c.moveTo(0, -h); c.bezierCurveTo(s * w * .12, -h * 1.42, s * w * .44, -h * 1.4, s * w * .33, -h * 1.12); c.quadraticCurveTo(s * w * .2, -h * .98, 0, -h); c.fill(); c.stroke(); } c.beginPath(); c.arc(0, -h * 1.03, w * .07, 0, 7); c.fillStyle = b; c.fill(); c.stroke(); }
  c.restore();
}
const ease = x => { x = Math.max(0, Math.min(1, x)); return x * x * (3 - 2 * x); };

function play(demo) {
  busy = true; hold(true); const box = document.createElement('div'); box.id = 'noelJ'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'Le matin de Noël');
  box.innerHTML = `<canvas></canvas><button class="njGift" aria-label="Appuie longtemps pour ouvrir le cadeau" hidden></button><p class="njTip" hidden><span>Appuie longtemps sur le cadeau</span></p><div class="njEnd" hidden><h1>Joyeux Noël${ACC.prof ? ` ${esc(ACC.prof.pseudo)}` : ''} !</h1><p>Un coffre bathypélagique t’attendait au pied du sapin.</p><button class="big">Ouvrir le coffre</button></div><button class="ghost njNo">Plus tard</button>`;
  document.body.append(box); const cv = box.querySelector('canvas'), btn = box.querySelector('.njGift'), tip = box.querySelector('.njTip'), end = box.querySelector('.njEnd'), no = box.querySelector('.njNo'), bg = room(), rnd = mulberry32(12), calm = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const t0 = performance.now() / 1000 - (calm ? 3 : 0); let raf = 0, last = t0, press = false, h = 0, open = 0, asked = false, gift = null, shk = 0, bits = [];
  const lamp = Array.from({ length: 74 }, () => { const k = rnd() * 7.6, w = (228 - k * 27) * (rnd() * 2 - 1); return [500 + w, 806 - k * 84 + rnd() * 20, ['#ffd34d', '#ff6b6b', '#6fd0ff', '#8dffa8', '#ff9be0'][Math.floor(rnd() * 5)], rnd() * 6]; });
  const close = () => { cancelAnimationFrame(raf); box.classList.add('out'); hold(false); setTimeout(() => { box.remove(); busy = false; }, 420); };
  no.onclick = () => { later = true; close(); if (!demo) toast('Le cadeau t’attend jusqu’à ce soir minuit.', [['L’ouvrir', () => { later = false; noelTry(); }]], 7000); };
  const down = e => { if (e.type === 'keydown' && !['Space', 'Enter'].includes(e.code)) return; e.preventDefault(); if (e.pointerId !== undefined) try { btn.setPointerCapture(e.pointerId); } catch (x) { /* rien */ } press = true; }, up = () => { press = false; };
  btn.addEventListener('pointerdown', down); btn.addEventListener('keydown', down); for (const v of ['pointerup', 'pointercancel', 'keyup', 'blur']) btn.addEventListener(v, up); btn.oncontextmenu = e => e.preventDefault();
  async function take() {   // le serveur donne le coffre ; sans réseau, on peut réessayer
    asked = true; btn.hidden = tip.hidden = true;
    try { gift = demo ? [{ b: 3 }] : (await act('claim_noel')).gift; } catch (e) { sfx.no(); toast(esc(e.message), [], 6000); if (/déjà|décembre/.test(e.message)) { later = true; close(); return; } asked = false; h = 0; btn.hidden = tip.hidden = false; return; }
    open = performance.now() / 1000; no.hidden = true; sfx.poum(1); sfx.rare(5); setTimeout(() => sfx.play('rires-1', .6), 500);
    bits = Array.from({ length: 170 }, () => { const a = -Math.PI / 2 + (rnd() - .5) * 2.5, v = 240 + rnd() * 760; return { x: 0, y: 0, vx: Math.cos(a) * v, vy: Math.sin(a) * v, s: 3 + rnd() * 7, c: ['#ffe27a', '#ffffff', '#ff7a8c', '#8fd8ff', '#ffc2ec', '#9df5b4'][Math.floor(rnd() * 6)], p: rnd() * 6, k: rnd() }; });
    setTimeout(() => { end.hidden = false; const b = end.querySelector('button'); b.focus({ preventScroll: true }); b.onclick = () => { later = true; close(); reveal(gift, demo ? { look: true } : {}); }; }, 1500);
  }
  function frame(now) {
    raf = requestAnimationFrame(frame); now /= 1000; const dt = Math.min(.05, now - last), t = now - t0; last = now;
    const W = box.clientWidth, H = box.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    const c = cv.getContext('2d'), tall = H > W, z0 = Math.max(H / H0, W / 2200, tall ? W / 620 * .8 : 0), z1 = Math.min(W / (tall ? 300 : 430), H / 300), e = ease((t - 1.3) / 2.6), o = open ? now - open : 0;
    const z = z0 * (z1 / z0) ** e * (1 + Math.sin(t * .7) * .004), fx = 500 + (GX - 500) * e, fy = H0 / 2 + (GY - 62 - H0 / 2) * e, sx = W / 2, sy = H * (.5 + e * (tall ? .06 : .1));
    c.setTransform(d, 0, 0, d, 0, 0); c.fillStyle = '#2a1526'; c.fillRect(0, 0, W, H); c.save(); c.translate(sx, sy); c.scale(z, z); c.translate(-fx, -fy);
    c.drawImage(bg, -600, 0, 2200, H1); c.globalCompositeOperation = 'lighter';
    for (const [x, y, q, p] of lamp) { const on = .35 + .65 * (.5 + .5 * Math.sin(t * 2.1 + p)), g = c.createRadialGradient(x, y, 0, x, y, 17); g.addColorStop(0, '#fff'); g.addColorStop(.22, q); g.addColorStop(1, q + '00'); c.globalAlpha = on; c.fillStyle = g; c.fillRect(x - 17, y - 17, 34, 34); }
    c.globalAlpha = 1; let g = c.createRadialGradient(500, 100, 0, 500, 100, 150); g.addColorStop(0, `rgba(255,236,160,${.75 + Math.sin(t * 2) * .15})`); g.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = g; c.fillRect(350, -50, 300, 300);
    g = c.createRadialGradient(500, 520, 40, 500, 520, 620); g.addColorStop(0, 'rgba(255,190,110,.2)'); g.addColorStop(1, 'rgba(255,170,90,0)'); c.fillStyle = g; c.fillRect(-600, 0, 2200, H0); c.globalCompositeOperation = 'source-over';
    c.save(); c.translate(500, 104); c.rotate(Math.sin(t * 1.2) * .05); c.fillStyle = '#ffdb5c'; c.strokeStyle = '#b87a10'; c.lineWidth = 4; c.lineJoin = 'round'; c.beginPath(); for (let i = 0; i < 10; i++) { const a = -Math.PI / 2 + i * Math.PI / 5, q = i % 2 ? 19 : 43; c.lineTo(Math.cos(a) * q, Math.sin(a) * q); } c.closePath(); c.fill(); c.stroke(); c.restore();
    // le cadeau : il respire, tremble quand on appuie, puis s'ouvre
    if (press && !asked && !btn.hidden) h = Math.min(1, h + dt / HOLD); else if (!asked) h = Math.max(0, h - dt * 1.6); if (h > 0 && !asked && Math.floor(h * 6) !== shk) { shk = Math.floor(h * 6); if (press) sfx.shake(Math.min(2, shk >> 1)); } if (h >= 1 && !asked) take();
    const tr = open ? 0 : h * 7, bump = 1 + Math.sin(t * 2.4) * .014 + h * .1, lid = open ? Math.min(1, o / .75) : 0;
    g = c.createRadialGradient(GX, GY - 50, 0, GX, GY - 50, 130 + h * 90); g.addColorStop(0, `rgba(255,228,140,${.3 + h * .6})`); g.addColorStop(1, 'rgba(255,214,120,0)'); c.fillStyle = g; c.fillRect(GX - 230, GY - 280, 460, 460);
    c.save(); c.translate(GX + Math.sin(t * 71) * tr, GY + Math.cos(t * 83) * tr * .35); c.rotate(Math.sin(t * 57) * h * .06 * (open ? 0 : 1)); c.scale(bump, 2 - bump);
    if (h > .02 && !open) {   // la lumière cherche à sortir : des rais derrière le paquet, puis la fente du couvercle qui s'éclaire
      c.save(); c.translate(0, -88); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * .36 + Math.sin(t * 1.3 + i) * .05, L = (90 + 70 * Math.sin(t * 5 + i * 2) ** 2) * h + 40; c.save(); c.rotate(a + Math.PI / 2); const q = c.createLinearGradient(0, 0, 0, -L - 40); q.addColorStop(0, `rgba(255,240,180,${h * .85})`); q.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = q; c.beginPath(); c.moveTo(-9, 0); c.lineTo(-22, -L - 40); c.lineTo(22, -L - 40); c.lineTo(9, 0); c.fill(); c.restore(); } c.restore();
    }
    pack(c, 0, 0, 128, 112, '#d62f49', '#ffe08a', lid, open ? 0 : h * 9);
    c.restore();
    if (open) {
      const up = 1 - (1 - Math.min(1, o / 1)) ** 3; c.save(); c.translate(GX, GY - 80); c.globalCompositeOperation = 'lighter'; c.rotate(t * .1); for (let i = 0; i < 14; i++) { c.rotate(Math.PI / 7); c.globalAlpha = .17 * Math.min(1, o * 1.5); g = c.createLinearGradient(0, 0, 0, -420); g.addColorStop(0, '#fff2bd'); g.addColorStop(1, 'rgba(255,220,120,0)'); c.fillStyle = g; c.beginPath(); c.moveTo(-6, 0); c.lineTo(-46, -420); c.lineTo(46, -420); c.lineTo(6, 0); c.fill(); } c.restore();
      c.save(); c.translate(GX, GY - 34 - up * 62 + Math.sin(t * 2) * 3 * up); const q = .25 + up * (tall ? .95 : 1.05) + Math.sin(Math.min(1, o / .9) * Math.PI) * .16; c.scale(q, q); drawChest(c, 3, 0, t); c.restore();
      c.save(); c.translate(GX, GY - 70); for (const b of bits) { b.vy += 520 * dt; b.vx *= 1 - dt * 1.5; b.vy *= 1 - dt * 1.3; b.x += b.vx * dt; b.y += b.vy * dt; const a = Math.max(0, 1 - o / (2.6 + b.k * 2.2)); if (!a) continue; c.globalAlpha = a * (.55 + .45 * Math.sin(t * 13 + b.p)); c.fillStyle = b.c; const s = b.s * .62; c.save(); c.translate(b.x * .55, b.y * .55); c.rotate(t * 3 + b.p); c.beginPath(); for (let i = 0; i < 8; i++) { const an = i * Math.PI / 4, u = i % 2 ? s * .32 : s; c.lineTo(Math.cos(an) * u, Math.sin(an) * u); } c.fill(); c.restore(); } c.restore();
    }
    c.restore();
    // paillettes qui flottent, bord sombre, anneau de l'appui
    for (let i = 0; i < 34; i++) { const a = (i * .618) % 1, y = ((i * .377 + t * (.02 + (i % 5) * .006)) % 1) * H, x = (a + Math.sin(t * .4 + i) * .012) * W; c.globalAlpha = .25 + .4 * (.5 + .5 * Math.sin(t * 3 + i * 2)); c.fillStyle = i % 3 ? '#ffe9ac' : '#fff'; c.beginPath(); c.arc(x, H - y, 1 + (i % 4) * .7, 0, 7); c.fill(); } c.globalAlpha = 1;
    g = c.createRadialGradient(W / 2, H * .5, Math.min(W, H) * .35, W / 2, H * .5, Math.max(W, H) * .75); g.addColorStop(0, 'rgba(20,4,20,0)'); g.addColorStop(1, 'rgba(20,4,20,.72)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    const X = sx + (GX - fx) * z, Y = sy + (GY - 58 - fy) * z, R = 98 * z; tip.style.setProperty('--h', h);
    if (btn.hidden && !asked && t > 3.7) { btn.hidden = tip.hidden = false; btn.focus({ preventScroll: true }); } btn.style.cssText = `left:${X - R}px;top:${Y - R}px;width:${R * 2}px;height:${R * 2}px`;
    if (t < .9) { c.fillStyle = `rgba(10,2,12,${1 - t / .9})`; c.fillRect(0, 0, W, H); } if (open && o < .5) { c.fillStyle = `rgba(255,250,225,${1 - o / .5})`; c.fillRect(0, 0, W, H); }
  }
  raf = requestAnimationFrame(frame);
}
