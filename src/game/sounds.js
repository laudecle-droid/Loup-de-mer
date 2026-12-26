import { G } from '../core/state.js';
import { NET, devicePlayers } from '../net/session.js';
import { audioCtx, sample, sfx, sfxVol } from '../core/sfx.js';
import { dip } from '../core/music.js';
import { storm } from '../modes/deneige-events.js';
// Les bruits de la partie, déduits de ce qu'on voit (le même code sert à l'hôte, aux invités et aux spectateurs) :
// les pas dans la neige et la glisse sur la glace pour ses propres personnages.
const loops = {};
async function loop(name) {   // un bruit continu, dont on ne règle que le volume
  if (loops[name] !== undefined) return; loops[name] = null; const a = audioCtx(), b = await sample(name); if (!a || !b) return;
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(a.destination); s.start(); loops[name] = g;
}
// le vent, fabriqué sur place : un souffle filtré dont la hauteur monte et descend lentement, comme des rafales
function windLoop() {
  if (loops.vent !== undefined) return; const a = audioCtx(); if (!a) return; const n = a.sampleRate * 5, b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); let y = 0; for (let i = 0; i < n; i++) { y = y * .985 + (Math.random() * 2 - 1) * .12; d[i] = y; } const z = a.sampleRate / 4; for (let i = 0; i < z; i++) d[i] = d[i] * i / z + d[n - z + i | 0] * (1 - i / z);
  const s = a.createBufferSource(), f = a.createBiquadFilter(), g = a.createGain(), m = a.createGain(); s.buffer = b; s.loop = true; s.loopEnd = 4.75; f.type = 'bandpass'; f.Q.value = 1.1; f.frequency.value = 430; m.gain.value = .75; g.gain.value = 0;
  for (const [hz, to, k] of [[.11, f.frequency, 170], [.27, f.frequency, 90], [.19, m.gain, .25]]) { const o = a.createOscillator(), q = a.createGain(); o.frequency.value = hz; q.gain.value = k; o.connect(q).connect(to); o.start(); }
  s.connect(f).connect(m).connect(g).connect(a.destination); s.start(); loops.vent = g;
}
const level = (name, v) => { const g = loops[name]; if (g) g.gain.setTargetAtTime(v * sfxVol(), audioCtx().currentTime, v ? .05 : .09); };
export const mine = i => !NET.role || (NET.role === 'client' ? (NET.mine || []).includes(i) : i < (NET.lobby[0] ? devicePlayers(NET.lobby[0]).length : 1));
// canon à neige : « poum » au tir, et un impact quand une boule éclate, bien plus net si c'est sur quelqu'un (surtout sur soi)
let balls = [], fire = 0;
function cannon() {
  const S = G.snow, B = S.balls; if (S.fire > .8 && fire < .5) sfx.poum(.5); fire = S.fire;
  if (B.length < balls.length) { const b = balls[0], i = G.players.findIndex(p => !p.out && Math.hypot(p.x + 13 - b.x, p.y + 14 - b.y) < 52); sfx.play('boule-de-neige', i < 0 ? .3 : mine(i) && !G.players[i].bot ? 1.5 : .7); }
  balls = B.map(b => ({ x: b.x, y: b.y }));
}
// Déneigeuse : missions, chat, oiseaux (d'après l'état, donc aussi chez les invités)
let yard = null, meow = 0;
function snowYard(on) {
  if (!on || !G.w) { yard = null; return; } const W = G.w, now = { g: G, k: G.mis ? G.mis.k : '', q: G.mis ? Math.round(G.mis.n * (G.mis.of > 1 ? 1 : 0)) : 0, st: G.mis ? G.mis.st : 0, d: W.done, car: W.car > 0, sw: G.players.reduce((a, p, i) => a + (mine(i) ? p.found || 0 : 0), 0), bg: G.players.reduce((a, p) => a + (p.bag ? p.bag.length : 0), 0), fly: G.fly.length, pal: G.stp ? G.stp.k : -1, lk: G.luck || 1, tg: G.tg ? G.tg.t : 0, out: !!(G.ev && G.ev.out), ev: G.ev ? G.ev.k : '', fx: G.players.some(p => p.fox > 0) };
  if (yard && yard.g === G) {
    if (now.d > yard.d) { dip(3.4); sfx.carol(); if (yard.k === 'voiture') sfx.engine(); if (yard.k === 'oiseaux') sfx.chirp(); } else if (now.k && now.k !== yard.k) sfx.jingle(); else if (now.q > yard.q || now.st > yard.st) sfx.found(2);
    if (now.bg > yard.bg) { if (now.k === 'chat') sfx.meow(); else sfx.found(1); } if (now.pal > yard.pal) { dip(3.4); sfx.jewel(); sfx.play('foule', .3, .1, 3); } if (now.lk > yard.lk) sfx.carol(); else if (now.tg > yard.tg + .5) sfx.poum(.35); if (now.out && yard.fx) sfx.found(3);
    if (now.sw > yard.sw) sfx.found(3);
    if (now.ev !== yard.ev) ({ toit: sfx.slide, chasse: sfx.engine, renard: sfx.yip, aurore: sfx.jewel, noel: sfx.sleigh, boule: sfx.wind, etoiles: sfx.jewel, yeti: sfx.roar, bonshommes: sfx.jingle }[now.ev] || (() => {}))(); if (now.k === 'coupure' && yard.k !== 'coupure') sfx.powerOff(); if (yard.k === 'coupure' && now.k !== 'coupure') sfx.powerOn(); if (now.fx && !yard.fx) sfx.yip();
  }
  yard = now; const t = performance.now();
  if (t > meow) { meow = t + 4200 + Math.random() * 3000; if (W.cat === 1) sfx.meow(); else if (W.birds && Math.random() < .4) sfx.chirp(); }
}
let qk = 0; const thud = () => { const q = G && G.quake || 0; if (q > .6 && q > qk + .3) sfx.poum(q); qk = q; };   // un pas du yéti, un paquet de neige qui s'écrase
// boules de neige de la Déneigeuse : un souffle au lancer, un « ploc » à l'arrivée, plus net sur soi
let nb = null;
function throws(on) {
  if (!on || !G.nb) { nb = null; return; } const now = { g: G, n: G.nbN, h: G.nbHit, me: G.players.some((p, i) => mine(i) && !p.bot && p.snowy > 1.5) };
  if (nb && nb.g === G) { if (now.n > nb.n) sfx.play('boule-de-neige', .16); if (now.h > nb.h) sfx.play('boule-de-neige', now.me && !nb.me ? 1.4 : .8); } nb = now;
}
export function gameSounds() {
  const on = G && (G.state === 'play');
  if (on && G.snow && G.snow.balls) cannon(); else balls = [];
  snowYard(on); throws(on); if (on) thud();
  const snow = on && (G.map.id === 'neige' || G.sn); let step = 0, slide = 0;
  if (snow) { loop('pas-neige'); loop('luge-neige'); for (const [i, p] of G.players.entries()) { if (p.bot || p.out || p.travel || !p.onGround || !mine(i)) continue; const v = Math.min(1, Math.abs(p.mvx ?? p.vx ?? 0) / 260), ice = p.ground && ((p.ground.s && p.ground.s.ice) || (p.ground.sl && p.ground.sl.ice)); if (ice) slide = Math.max(slide, v); else step = Math.max(step, v > .25 ? v : 0); } }
  if (on && G.sn) for (const [i, p] of G.players.entries()) if (mine(i)) slide = Math.max(slide, p.dig * .9);   // la pelle racle
  if (on && G.sn) windLoop(); const st = on && G.sn ? storm() : 0; level('vent', on && G.sn ? .16 + st * (G.players.some((p, i) => mine(i) && !p.onGround) ? 1.5 : 1.1) : 0);   // à peine un souffle d'ordinaire, de vraies rafales pendant la tempête
  level('pas-neige', step * .75); level('luge-neige', slide * .7);
}
