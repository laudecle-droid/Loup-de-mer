import { G } from '../core/state.js';
import { NET, devicePlayers } from '../net/session.js';
import { audioCtx, sample, sfx, sfxVol } from '../core/sfx.js';
// Les bruits de la partie, déduits de ce qu'on voit (le même code sert à l'hôte, aux invités et aux spectateurs) :
// un rire quand le loup change, les pas dans la neige et la glisse sur la glace pour ses propres personnages.
let wolf = null, game = null; const loops = {};
async function loop(name) {   // un bruit continu, dont on ne règle que le volume
  if (loops[name] !== undefined) return; loops[name] = null; const a = audioCtx(), b = await sample(name); if (!a || !b) return;
  const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; g.gain.value = 0; s.connect(g).connect(a.destination); s.start(); loops[name] = g;
}
const level = (name, v) => { const g = loops[name]; if (g) g.gain.setTargetAtTime(v * sfxVol(), audioCtx().currentTime, v ? .05 : .09); };
const mine = i => !NET.role || (NET.role === 'client' ? (NET.mine || []).includes(i) : i < (NET.lobby[0] ? devicePlayers(NET.lobby[0]).length : 1));
// canon à neige : « poum » au tir, et un impact quand une boule éclate, bien plus net si c'est sur quelqu'un (surtout sur soi)
let balls = [], fire = 0;
function cannon() {
  const S = G.snow, B = S.balls; if (S.fire > .8 && fire < .5) sfx.poum(.5); fire = S.fire;
  if (B.length < balls.length) { const b = balls[0], i = G.players.findIndex(p => !p.out && Math.hypot(p.x + 13 - b.x, p.y + 14 - b.y) < 52); sfx.play('boule-de-neige', i < 0 ? .3 : mine(i) && !G.players[i].bot ? 1.5 : .7); }
  balls = B.map(b => ({ x: b.x, y: b.y }));
}
export function gameSounds() {
  const on = G && (G.state === 'play'); if (G !== game) { game = G; wolf = G ? G.wolf : null; }
  if (on && G.wolf && wolf && G.wolf !== wolf && !G.wolf.travel) sfx.play(Math.random() < .5 ? 'rires-1' : 'rires-2', .55, 0, 2);
  if (on) wolf = G.wolf || null;
  if (on && G.snow && G.snow.balls) cannon(); else balls = [];
  const snow = on && G.map.id === 'neige'; let step = 0, slide = 0;
  if (snow) { loop('pas-neige'); loop('luge-neige'); for (const [i, p] of G.players.entries()) { if (p.bot || p.out || p.travel || !p.onGround || !mine(i)) continue; const v = Math.min(1, Math.abs(p.mvx ?? p.vx ?? 0) / 260), ice = p.ground && ((p.ground.s && p.ground.s.ice) || (p.ground.sl && p.ground.sl.ice)); if (ice) slide = Math.max(slide, v); else step = Math.max(step, v > .25 ? v : 0); } }
  level('pas-neige', step * .75); level('luge-neige', slide * .7);
}
