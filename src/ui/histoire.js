import { $, esc, mulberry32 } from '../core/util.js';
import { ACC } from '../account/account.js';
import { BULBS, fir, house } from '../maps/cour.js';
import { FONT, PLAYER_DEFS } from '../core/config.js';
import { G, settings } from '../core/state.js';
import { NET } from '../net/session.js';
import { OBJ, bird, cat, drawObj, fox, sleigh, snowman, yeti } from '../maps/cour-objets.js';
import { SEA } from '../account/season.js';
import { drawWho, gameLook, lookFor } from '../cosmetics/looks.js';
import { kgTxt } from '../modes/deneige.js';
import { mine } from '../game/sounds.js';
import { modalOpen } from './modal.js';
import { resetClock } from '../game/loop.js';
import { sfx } from '../core/sfx.js';
import { snowBook, snowEnd } from '../core/storage.js';
/* =========================================================
   La fin de l'histoire (Déneigeuse) : le jour où les vingt objets du carnet sont retrouvés, tout le monde se rejoint autour du sapin, la neige s'arrête et le jour se lève.
   Une seule fois ; ensuite la balade continue, et la scène se revoit depuis le carnet. Rien à gagner : elle ne touche ni aux points ni à la cour.
   ========================================================= */
export const LIST = Object.keys(OBJ).filter(k => OBJ[k].r < 5);
export const complete = () => { const f = snowBook().finds || {}; return LIST.every(k => f[k]); };
const W0 = 1000, H0 = 520, F = 442, TAU = Math.PI * 2; let busy = false, wait = 0;
// appelé à chaque image pendant une balade : la dernière trouvaille reste lisible un moment, puis la scène commence
export function storyTry() {
  if (busy || !G || !G.sn || G.state !== 'play' || settings.demo || NET.watch || snowBook().fin || !complete()) { wait = 0; return; }
  if (!wait) wait = performance.now() + 5200; if (performance.now() < wait || modalOpen()) return; wait = 0; snowEnd(); openStory();
}
const cl = x => Math.max(0, Math.min(1, x)), ease = x => { x = cl(x); return x * x * (3 - 2 * x); }, back = x => { x = cl(x); return 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2); };
const mix = (a, b, k) => `rgb(${a.map((v, i) => Math.round(v + (b[i] - v) * k)).join(',')})`;
const NIGHT = [[28, 18, 68], [84, 54, 134], [176, 102, 143]], DAWN = [[92, 142, 214], [250, 186, 160], [255, 226, 170]];
const flat = Array.from({ length: 26 }, (_, i) => i), rnd = mulberry32(9), stars = Array.from({ length: 90 }, () => [rnd() * W0, rnd() * 260, .6 + rnd() * 1.3, rnd() * 6]), flakes = Array.from({ length: 130 }, () => [rnd() * W0, rnd() * H0, 1.2 + rnd() * 2, 34 + rnd() * 40]);
const GUESTS = [   // qui arrive, d'où, où il s'arrête, quand
  { x: 250, y: F + 6, from: -80, at: 5.2, d: (c, w) => { c.scale(.8, .8); fox(c, 0, 0, 1, w ? wT : 0); } }, { x: 205, y: F + 14, from: -120, at: 5.5, d: (c, w) => { c.scale(.8, .8); fox(c, 0, 0, 1, w ? wT + .3 : 0); } }, { x: 155, y: F + 8, from: -160, at: 5.8, d: (c, w) => { c.scale(.8, .8); fox(c, 0, 0, 1, w ? wT + .6 : 0); } },
  { x: 640, y: F + 10, from: 1080, at: 6.1, d: (c, w) => { cat(c, 0, 0, -1, w ? 0 : 1, wT); } }];
let wT = 0;
export function openStory() {
  if (busy) return; busy = true; const g = G, live = !!(g && !g.net && g.state === 'play'); if (live) { g.prev = g.state; g.state = 'pause'; }   // seul : la partie attend
  const p = g && g.players.find((q, i) => !q.bot && mine(i)), me = p ? { skin: 'epave', look: gameLook(p), color: p.color, dark: p.dark } : { skin: 'epave', look: lookFor(SEA.ready ? SEA.worn : {}, PLAYER_DEFS[0], 'cour'), color: PLAYER_DEFS[0].color, dark: PLAYER_DEFS[0].dark };
  const pals = g ? g.players.filter(q => q !== p && !q.bot && !q.out).map(q => ({ skin: 'epave', look: gameLook(q), color: q.color, dark: q.dark })) : [], b = snowBook(), n = Object.values(b.finds || {}).reduce((a, v) => a + v, 0), mis = (b.did && b.did.mis) || 0, name = ACC.prof ? ACC.prof.pseudo : p && !PLAYER_DEFS.some(d => d.name === p.name) ? p.name : '';
  const box = document.createElement('div'); box.id = 'story'; box.setAttribute('role', 'dialog'); box.setAttribute('aria-label', 'La fin de l’histoire');
  box.innerHTML = `<canvas></canvas><p class="stT"></p><div class="stE" hidden><h1>Merci${name ? ` ${esc(name)}` : ''} !</h1><p>${kgTxt(b.total || 0)} de neige · ${mis ? `${mis} mission${mis > 1 ? 's' : ''} · ` : ''}${n} objets retrouvés</p><button class="big">Continuer la balade</button></div><button class="ghost sm stS">Passer</button>`;
  document.body.append(box); const cv = box.querySelector('canvas'), txt = box.querySelector('.stT'), end = box.querySelector('.stE'), skip = box.querySelector('.stS'), t0 = performance.now(); let raf = 0, jump = 0, said = '', rang = -1, done = false;
  const close = () => { cancelAnimationFrame(raf); box.classList.add('out'); setTimeout(() => box.remove(), 450); busy = false; if (live && G === g && g.state === 'pause') { g.state = g.prev; resetClock(); } };
  skip.onclick = () => { jump = 1; }; end.querySelector('button').onclick = close; if (!g) end.querySelector('button').textContent = 'Fermer';
  box.addEventListener('keydown', e => { e.stopPropagation(); if (e.code === 'Escape') { if (done) close(); else jump = 1; } }); skip.focus({ preventScroll: true }); sfx.carol();
  const LINES = [[.6, 'Tu as retrouvé tout ce que la neige cachait.'], [5.2, 'Alors, toute la cour est venue te voir.'], [9.6, 'Et pour la première fois… il ne neige plus.'], [13, '']];
  function frame() {
    raf = requestAnimationFrame(frame); let t = (performance.now() - t0) / 1000; if (jump && t < 13.2) t = 13.2 + (jump += .016) - 1; wT = t; const line = LINES.reduce((a, l) => t >= l[0] ? l[1] : a, ''); if (line !== said) { said = line; txt.classList.remove('on'); setTimeout(() => { txt.textContent = line; if (line) txt.classList.add('on'); }, 260); }
    if (t > 13.2 && !done) { done = true; end.hidden = false; skip.hidden = true; end.querySelector('button').focus({ preventScroll: true }); sfx.rare(3); sfx.play('foule', .4, .1, 2); }
    const w = box.clientWidth, h = box.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (cv.width !== Math.round(w * d) || cv.height !== Math.round(h * d)) { cv.width = Math.round(w * d); cv.height = Math.round(h * d); }
    const c = cv.getContext('2d'), z = Math.max(w / W0, h / H0), day = ease((t - 9.2) / 3.6); c.setTransform(d * z, 0, 0, d * z, d * (w - W0 * z) / 2, d * (h - H0 * z)); scene(c, t, day);
    const q = Math.floor((t - 1.2) / .19); if (q > rang && q < LIST.length && !jump) { rang = q; sfx.found(1); }
  }
  function scene(c, t, day) {
    const s = c.createLinearGradient(0, 0, 0, F); [0, .6, 1].forEach((k, i) => s.addColorStop(k, mix(NIGHT[i], DAWN[i], day))); c.fillStyle = s; c.fillRect(-200, -400, W0 + 400, H0 + 400);
    for (const [x, y, r, f] of stars) { c.globalAlpha = (1 - day) * (.5 + .4 * Math.sin(t * 2 + f)); c.fillStyle = '#fff'; c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); } c.globalAlpha = 1;
    { const y = 420 - 170 * day, q = c.createRadialGradient(236, y, 0, 236, y, 260); q.addColorStop(0, `rgba(255,240,190,${.9 * day})`); q.addColorStop(.16, `rgba(255,225,150,${.75 * day})`); q.addColorStop(1, 'rgba(255,210,140,0)'); c.fillStyle = q; c.fillRect(-24, y - 260, 520, 520); }   // le soleil se lève
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (let j = 0; j < 3; j++) for (const [lw, a] of [[70, .1], [34, .12]]) { c.strokeStyle = `rgba(${['110,255,200', '130,205,255', '230,150,255'][j]},${a * (1 - day)})`; c.lineWidth = lw; c.beginPath(); for (const i of flat) c.lineTo(i * 44 - 40, 90 + j * 46 + Math.sin(i * .5 + t * .5 + j * 1.7) * 26); c.stroke(); } c.restore();
    for (const [y, a, k, f, n1, n2] of [[190, 40, .006, 1, [138, 87, 144], [214, 170, 190]], [110, 28, .009, 3, [176, 140, 180], [240, 214, 220]]]) { c.fillStyle = mix(n1, n2, day); c.beginPath(); c.moveTo(-200, H0); for (let x = -200; x <= W0 + 200; x += 20) c.lineTo(x, F - y - Math.sin(x * k + f) * a); c.lineTo(W0 + 200, H0); c.fill(); }
    { const x = 1130 - (t - 6.6) * 210; if (x > -400 && t > 6) { c.save(); c.translate(x, 96 + Math.sin(t * 2.2) * 8); c.scale(.8, .8); sleigh(c, t); c.restore(); } }   // quelqu'un salue du ciel
    { const k = ease((t - 6.8) / 1.6); if (k > 0) { c.save(); c.translate(92, F + 4 + (1 - k) * 260); c.scale(-1, 1); c.scale(.92, .92); yeti(c, .4 + Math.sin(t * 1.4) * .12); c.restore(); } }   // le yéti se lève derrière la colline
    c.save(); c.translate(815, F + 2); c.scale(.8, .8); house(c); c.lineCap = c.lineJoin = 'round'; for (const [w, f, y] of [[34, '#5b3350', 0], [24, '#fff', -13], [7, 'rgba(190,170,225,.8)', -3]]) { c.strokeStyle = f; c.lineWidth = w; c.beginPath(); c.moveTo(-250, -296 + y); c.lineTo(0, -452 + y); c.lineTo(250, -296 + y); c.stroke(); } c.restore();
    // le sapin, au milieu, toutes ampoules allumées
    c.save(); c.translate(410, F + 6); c.save(); c.globalCompositeOperation = 'lighter'; const gl = c.createRadialGradient(0, -170, 10, 0, -170, 280); gl.addColorStop(0, 'rgba(255,214,130,.4)'); gl.addColorStop(1, 'rgba(255,190,110,0)'); c.fillStyle = gl; c.fillRect(-280, -450, 560, 560); c.restore(); fir(c, 300); const K = 300 / 262;
    BULBS.forEach(([x, y], i) => { const v = .6 + .4 * Math.sin(t * 3 + i * 1.7), X = x * K, Y = y * K, q = c.createRadialGradient(X, Y, 0, X, Y, 24); q.addColorStop(0, `rgba(255,235,170,${.7 * v})`); q.addColorStop(1, 'rgba(255,220,140,0)'); c.fillStyle = q; c.fillRect(X - 24, Y - 24, 48, 48); c.fillStyle = ['#ff5a5f', '#ffd04d', '#57d18c', '#5fb8ff', '#ff9ae0'][i % 5]; c.beginPath(); c.arc(X, Y, 5, 0, TAU); c.fill(); });
    c.fillStyle = '#ffe27a'; c.strokeStyle = '#b87a10'; c.lineWidth = 2; c.beginPath(); for (let i = 0; i < 10; i++) { const r = i % 2 ? 10 : 24, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, -334 + Math.sin(a) * r); } c.closePath(); c.fill(); c.stroke(); for (const [i, x] of [-70, -40, 48, 78].entries()) drawObj(c, 'cadeau', x, -10, 1.15 + (i % 2) * .2); c.restore();
    // les vingt trouvailles, en arc au-dessus du sapin
    LIST.forEach((o, i) => { const u = back((t - 1.2 - i * .19) / .5); if (t < 1.2 + i * .19) return; const a = Math.PI + (i + .5) / LIST.length * Math.PI, x = 410 + Math.cos(a) * 208, y = 312 + Math.sin(a) * 246 + Math.sin(t * 1.8 + i) * 4, q = c.createRadialGradient(x, y, 0, x, y, 30); q.addColorStop(0, `rgba(255,240,190,${.5 * cl(u)})`); q.addColorStop(1, 'rgba(255,230,160,0)'); c.fillStyle = q; c.fillRect(x - 30, y - 30, 60, 60); drawObj(c, o, 410 + (x - 410) * cl(u), 312 + (y - 312) * cl(u), 1.05 * u); });
    // le sol
    c.fillStyle = mix([255, 255, 255], [255, 250, 244], day); c.beginPath(); c.moveTo(-200, H0 + 40); c.lineTo(-200, F + 4); for (let x = -200; x <= W0 + 200; x += 20) c.lineTo(x, F + 2 + Math.sin(x * .011) * 5 + Math.sin(x * .027 + 2) * 2.5); c.lineTo(W0 + 200, H0 + 40); c.fill(); const sh = c.createLinearGradient(0, F, 0, H0); sh.addColorStop(0, 'rgba(170,140,205,0)'); sh.addColorStop(1, 'rgba(150,120,190,.55)'); c.fillStyle = sh; c.fillRect(-200, F, W0 + 400, H0 - F + 40);
    // tout le monde
    c.save(); c.translate(575, F + 22); c.scale(.82, .82); snowman(c, [1, 1, 1, 1, 1], t); c.restore();
    for (const q of GUESTS) { if (t < q.at) continue; const k = ease((t - q.at) / 2.2); c.save(); c.translate(q.from + (q.x - q.from) * k, q.y + 16); q.d(c, k < 1); c.restore(); }
    for (const [i, col] of ['#e2605a', '#5fb8ff', '#ffd04d'].entries()) { const k = ease((t - 6 - i * .4) / 1.8); if (k > 0) bird(c, 372 + i * 38 + (1 - k) * 320, F - [214, 262, 196][i] - (1 - k) * 200, i % 2 ? 1 : -1, k < 1 ? .5 + .5 * Math.sin(t * 26) : 0, col); }
    const hop = (i, a) => Math.abs(Math.sin(t * 4.6 + i)) * a * cl((t - 5.4) * 2); [me, ...pals].slice(0, 6).forEach((e, i) => { const x = 330 + (i ? (i % 2 ? -1 : 1) * Math.ceil(i / 2) * 52 : 0), y = hop(i, 20); c.save(); c.fillStyle = 'rgba(90,60,130,.25)'; c.beginPath(); c.ellipse(x, F + 40, 22 - y * .4, 5, 0, 0, TAU); c.fill(); c.translate(x, F + 40 - y); drawWho(c, e, i ? 1.7 : 2.1, i % 2 ? 1 : -1, t, { sy: y > 9 ? 1.05 : .98, sx: 1, pet: true }); c.restore(); });
    // la neige se raréfie, puis s'arrête ; à la place, des étincelles au lever du jour
    const less = 1 - ease((t - 8.4) / 2.2); c.fillStyle = '#fff'; flakes.forEach(([x, y, r, v], i) => { if (i / flakes.length > less) return; const Y = (y + t * v) % (H0 + 20) - 10, X = (x + Math.sin(t * .8 + i) * 16 + W0) % W0; c.globalAlpha = .85; c.beginPath(); c.arc(X, Y, r, 0, TAU); c.fill(); });
    for (let i = 0; i < 34; i++) { const k = Math.sin(t * 2.4 + i * 2.1); if (k < .3 || !day) continue; c.globalAlpha = day * (k - .3); const x = (i * 173.7) % W0, y = F + 12 + (i * 37) % 60; c.fillRect(x - .8, y - 5, 1.6, 10); c.fillRect(x - 5, y - .8, 10, 1.6); } c.globalAlpha = 1;
    if (t < 1) { c.fillStyle = `rgba(12,8,34,${1 - t})`; c.fillRect(-200, -400, W0 + 400, H0 + 400); } void FONT;
  }
  frame();
}
void $;
