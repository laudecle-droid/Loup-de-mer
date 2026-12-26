import { G } from '../core/state.js';
import { PH, PW, RUN, U } from '../core/config.js';
import { colX, heap } from './deneige-missions.js';
import { gint, grand } from '../core/rng.js';
import { snowH } from '../maps/cour.js';
import { snowPuff } from '../engine/fx.js';
/* =========================================================
   DÉNEIGEUSE : ce qui arrive tout seul, pendant les pauses. Jamais pendant une mission : une seule chose à la fois.
   G.ev : ce qui se passe { k, t (écoulé), d (durée), … }. Rien ne pousse ni n'accélère un joueur.
   (la coupure de courant et les cadeaux du Père Noël sont des missions : voir deneige-missions.js)
   ========================================================= */
export const EV = {
  toit: { d: 2.8, ic: 'toit', t: 'Le toit se décharge', how: 'Toute sa neige est au pied des murs' },
  chasse: { d: 7.5, ic: 'plow', t: 'Le chasse-neige passe', how: 'Il repousse la neige dans la cour' },
  renard: { d: 9, ic: 'renard', t: 'Un renard !', how: 'Saute par-dessus, ou il t’emprunte ta pelle' },
  tempete: { d: 16, ic: 'vent', t: 'La tempête se lève', how: 'La neige monte à toute vitesse' },
  aurore: { d: 32, ic: 'aurore', t: 'Une aurore', how: 'Tant qu’elle brille, chaque kilo compte double' },
  noel: { d: 8, ic: 'cadeau', t: 'Lève la tête…', how: 'Quelqu’un passe dans le ciel' },
};
export const isEv = k => !!(G && G.ev && G.ev.k === k);
export function startEvent(k) {
  const e = G.ev = { k, t: 0, d: EV[k].d }, m = G.map;
  if (k === 'toit') { let v = 0; for (const s of [8, 9]) for (let i = 0; i < m.snow[s].n; i++) v += snowH(m.snow[s], G.sn[s][i]); e.v = Math.round(v / (m.snow[8].n + m.snow[9].n)); }
  if (k === 'renard') { e.f = grand() < .5 ? 1 : -1; e.x = e.f > 0 ? 5.05 * U : m.W + 40; e.got = 0; }
}
// surprise ou grand moment : on épuise la liste avant de recommencer
const LISTS = [['toit', 'chasse', 'renard'], ['tempete', 'coupure', 'aurore', 'noel']];
export function nextEvent(big) { const b = G.bags[big] = G.bags[big].length ? G.bags[big] : LISTS[big].filter(k => k !== G.evLast[big]); return G.evLast[big] = b.splice(gint(b.length), 1)[0]; }
export const fallRate = () => isEv('tempete') ? 1 + 4 * Math.min(1, G.ev.t / 2, (G.ev.d - G.ev.t) / 2) : 1;
export const kgRate = () => isEv('aurore') ? 2 : 1;
export function stepEvents(dt) {
  for (const p of G.players) if (p.fox > 0) p.fox = Math.max(0, p.fox - dt);
  const e = G.ev, m = G.map; if (!e) return; const t0 = e.t; e.t += dt; const at = v => t0 < v && e.t >= v;
  if (e.k === 'toit') {   // la neige glisse le long des deux pentes, puis tombe au pied des murs
    const q = Math.min(1, e.t / 1.5); for (const s of [8, 9]) { const S = m.snow[s]; for (let i = 0; i < S.n; i++) { const top = s === 8 ? 1 - i / S.n : i / S.n; if (q * 1.15 > 1 - top && snowH(S, G.sn[s][i]) > 0) G.sn[s][i] = Math.round(-G.fall * 100) / 100; } }
    if (at(1.5)) for (const c of [8.3, 13.1]) { const S = m.snow[1]; for (let i = 0; i < S.n; i++) { const r = Math.abs(colX(S, i) - c * U); if (r < 70) heap(1, i, snowH(S, G.sn[1][i]) + (12 + e.v) * (1 - r / 90)); } snowPuff(c * U, m.L(.3), 16); snowPuff(c * U, m.L(.1), 12); }
  }
  if (e.k === 'chasse') { const x = plowX(e.t) - 90, x0 = plowX(t0) - 90, S = m.snow; for (const s of [0, 1]) for (let i = 0; i < S[s].n; i++) { const q = colX(S[s], i); if (q <= x && q > x0) heap(s, i, snowH(S[s], G.sn[s][i]) + 13); } }
  if (e.k === 'renard') {
    e.x += e.f * RUN * .92 * dt; const y = m.FLOOR;
    if (!e.got) { const p = G.players.find(p => !p.out && !p.fox && Math.abs(p.x + PW / 2 - e.x) < 26 && y - (p.y + PH) < 26); if (p) { e.got = p.id; p.fox = 2.4; } }
    if (e.x > m.W + 60 || (e.f < 0 && e.x < 5.05 * U)) e.t = e.d;
  }
  if (e.t >= e.d) G.ev = null;
}
export const plowX = t => -240 + t * 270, sleighX = e => G.map.W + 260 - (G.map.W + 700) * Math.max(0, (e.t - 1) / 7), sleighY = e => G.map.L(3.35) - Math.sin(Math.max(0, (e.t - 1) / 7) * Math.PI) * 16 + Math.sin(e.t * 2.4) * 8;
