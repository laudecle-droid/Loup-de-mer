import { FONT, PLAYER_DEFS, VH, VW } from '../core/config.js';
import { G } from '../core/state.js';
import { NIGHT } from './deneige-missions.js';
import { STEPS, nuit } from '../maps/cour-poids.js';
import { T } from '../game/loop.js';
import { drawWho, gameLook } from '../cosmetics/looks.js';
import { kgTxt } from './deneige.js';
import { mine } from '../game/sounds.js';
import { zoom } from './deneige-vie.js';
/* DÉNEIGEUSE — les paliers : tant de kilos, c'est le poids de… Une grande carte félicite le joueur, avec le dessin (demandé par Clément).
   G.pal : le prochain palier ; G.stp : celui que l'on fête { k, t } */
const LIFE = 4.6;
export const stepTxt = kg => kgTxt(kg).replace(/,?0* t$/, ' t');   // 8 t, et non 8,00 t
export const nextStep = () => STEPS[G.pal];
export function skipSteps(kg) { while (G.pal < STEPS.length && kg >= STEPS[G.pal][0]) G.pal++; }
export function stepSteps(dt, kg) { if (G.stp && (G.stp.t += dt) > LIFE) G.stp = null; while (!(G.stp && G.stp.k === STEPS.length) && G.pal < STEPS.length && kg >= STEPS[G.pal][0]) G.stp = { k: G.pal++, t: 0 }; }
const out = k => 1 + 2.2 * Math.pow(k - 1, 3) + 1.2 * Math.pow(k - 1, 2);   // arrive, dépasse un peu, se cale
export function drawStep(c) {
  const s = G.stp; if (!s || G.state === 'over') return; const night = s.k >= STEPS.length, [kg, name, art] = night ? [0, '', nuit] : STEPS[s.k], me = G.players.find((p, i) => !p.bot && mine(i)), many = G.players.filter(p => !p.bot).length > 1, t = s.t, a = Math.max(0, Math.min(1, t * 5, (LIFE - t) * 3)), W = 430, H = 164, z = Math.min(zoom() * 1.05, (VW - 24) / W), e = out(Math.min(1, t / .45));
  c.save(); c.globalAlpha = a; c.translate(VW / 2, VH * .4); c.scale(z * (.6 + .4 * e), z * (.6 + .4 * e));
  { c.save(); c.rotate(T * .12); const q = c.createRadialGradient(0, 0, 40, 0, 0, 300); q.addColorStop(0, 'rgba(255,226,122,.34)'); q.addColorStop(1, 'rgba(255,226,122,0)'); c.fillStyle = q; for (let i = 0; i < 12; i++) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 300, i * Math.PI / 6, i * Math.PI / 6 + .24); c.fill(); } c.restore(); }
  const bg = c.createLinearGradient(0, -H / 2, 0, H / 2); bg.addColorStop(0, '#2a4a86'); bg.addColorStop(1, '#142449'); c.fillStyle = 'rgba(10,6,30,.4)'; c.beginPath(); c.roundRect(-W / 2, -H / 2 + 7, W, H, 28); c.fill(); c.fillStyle = bg; c.beginPath(); c.roundRect(-W / 2, -H / 2, W, H, 28); c.fill(); c.strokeStyle = '#ffd97a'; c.lineWidth = 3; c.stroke();
  // à gauche : l'équivalent tombe sur la neige, et le joueur saute de joie à côté
  c.save(); c.beginPath(); c.roundRect(-W / 2 + 3, -H / 2 - 60, 206, H + 57, [0, 0, 0, 26]); c.clip(); const y0 = H / 2 - 24; c.fillStyle = '#fff'; c.beginPath(); c.moveTo(-W / 2, H / 2); c.lineTo(-W / 2, y0 + 4); c.quadraticCurveTo(-W / 2 + 60, y0 - 12, -W / 2 + 120, y0 - 2); c.quadraticCurveTo(-W / 2 + 170, y0 + 6, -W / 2 + 206, y0 + 18); c.lineTo(-W / 2 + 206, H / 2); c.fill();
  const u = Math.min(1, Math.max(0, (t - .2) / .4)), hit = t - .6, sq = hit > 0 ? Math.exp(-hit * 7) * Math.cos(hit * 22) * .16 : 0; c.translate(-W / 2 + 88, y0 + 1 - (1 - u * u) * 210); c.scale(1 + sq, 1 - sq); art(c); c.restore();
  if (me) { const hop = Math.abs(Math.sin(t * 6.2)) * 15 * (t > .6 ? 1 : 0); c.save(); c.translate(-W / 2 + 181, y0 + 12 - hop); drawWho(c, { skin: 'epave', look: gameLook(me), color: me.color, dark: me.dark }, 1.5, -1, T, { sy: 1 + (hop > 8 ? .05 : -.03), sx: 1 }); c.restore(); }
  c.textAlign = 'left'; c.textBaseline = 'middle'; const x = 4, w = W / 2 - 20 - x, fit = (txt, px, f, y, col) => { c.font = `${f} ${px}px ${FONT}`; const m = c.measureText(txt).width; if (m > w) c.font = `${f} ${px * w / m}px ${FONT}`; c.fillStyle = col; c.fillText(txt, x, y); };
  fit(many ? 'Bravo à tous !' : !me || PLAYER_DEFS.some(d => d.name === me.name) ? 'Bravo !' : `Bravo ${me.name} !`, 21, 900, -46, '#ffd97a'); fit(night ? 'Nuit réussie' : stepTxt(kg), night ? 33 : 46, 900, -7, '#fff'); fit(night ? `Les neuf missions : +${NIGHT} kg` : `Le poids d’${name}`, 17, 800, 32, '#cfe3ff'); fit(night ? 'Une nouvelle nuit commence' : STEPS[s.k + 1] ? `Ensuite : ${STEPS[s.k + 1][1]}` : 'Le tout dernier palier !', 13, 700, 57, 'rgba(207,227,255,.7)');
  c.restore();
}
