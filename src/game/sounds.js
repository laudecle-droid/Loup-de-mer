import { G } from '../core/state.js';
import { NET, devicePlayers } from '../net/session.js';
import { OBJ } from '../maps/cour-objets.js';
import { audioCtx, sample, sfx, sfxVol } from '../core/sfx.js';
import { dip } from '../core/music.js';
// Les bruits de la partie, déduits de ce qu'on voit (le même code sert à l'hôte, aux invités et aux spectateurs) :
// les pas dans la neige et la glisse sur la glace pour ses propres personnages.
const loops = {};
async function loop(name) {   // un bruit continu, dont on ne règle que le volume
  if (loops[name] !== undefined) return; loops[name] = null; const a = audioCtx(), b = await sample(name); if (!a || !b) return;
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(a.destination); s.start(); loops[name] = g;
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
// Déneigeuse : trouvailles, missions, chat, oiseaux (d'après l'état, donc aussi chez les invités)
let yard = null, meow = 0;
function snowYard(on) {
  if (!on || !G.w) { yard = null; return; } const W = G.w, n = G.players.map(p => p.got.length), now = { g: G, n, k: G.mis ? G.mis.k : '', q: G.mis ? Math.round(G.mis.n * (G.mis.of > 1 ? 1 : 0)) : 0, st: G.mis ? G.mis.st : 0, d: W.done, car: W.car > 0, ev: G.ev ? G.ev.k : '', bk: !!(G.ev && G.ev.back), fx: G.players.some(p => p.fox > 0), fu: G.ev ? G.ev.n || 0 : 0 };
  if (yard && yard.g === G) {
    n.forEach((v, i) => { if (v > yard.n[i] && mine(i)) sfx.found((OBJ[G.players[i].got[v - 1]] || {}).r || 1); });
    if (now.d > yard.d) { dip(3.4); sfx.carol(); if (yard.k === 'voiture') sfx.engine(); if (yard.k === 'oiseaux') sfx.chirp(); } else if (now.k && now.k !== yard.k) sfx.jingle(); else if (now.q > yard.q || now.st > yard.st) sfx.found(2);
    if (now.ev !== yard.ev) ({ toit: sfx.slide, chasse: sfx.engine, renard: sfx.yip, tempete: sfx.wind, coupure: sfx.powerOff, aurore: sfx.jewel, noel: sfx.sleigh, oiseau: sfx.chirp }[now.ev] || (() => {}))(); if (now.bk && !yard.bk) sfx.powerOn(); if (now.fx && !yard.fx) sfx.yip(); if (now.fu > yard.fu) sfx.found(2);
  }
  yard = now; const t = performance.now();
  if (t > meow) { meow = t + 4200 + Math.random() * 3000; if (W.cat === 1) sfx.meow(); else if (W.birds && Math.random() < .4) sfx.chirp(); }
}
export function gameSounds() {
  const on = G && (G.state === 'play');
  if (on && G.snow && G.snow.balls) cannon(); else balls = [];
  snowYard(on);
  const snow = on && (G.map.id === 'neige' || G.sn); let step = 0, slide = 0;
  if (snow) { loop('pas-neige'); loop('luge-neige'); for (const [i, p] of G.players.entries()) { if (p.bot || p.out || p.travel || !p.onGround || !mine(i)) continue; const v = Math.min(1, Math.abs(p.mvx ?? p.vx ?? 0) / 260), ice = p.ground && ((p.ground.s && p.ground.s.ice) || (p.ground.sl && p.ground.sl.ice)); if (ice) slide = Math.max(slide, v); else step = Math.max(step, v > .25 ? v : 0); } }
  if (on && G.sn) for (const [i, p] of G.players.entries()) if (mine(i)) slide = Math.max(slide, p.dig * .9);   // la pelle racle
  level('pas-neige', step * .75); level('luge-neige', slide * .7);
}
