import { G } from '../core/state.js';
import { OBJ } from '../maps/cour-objets.js';
import { PH, PW, RUN, U } from '../core/config.js';
import { bury, colX, heap, say } from './deneige-missions.js';
import { gint, grand } from '../core/rng.js';
import { snowH } from '../maps/cour.js';
import { snowPuff } from '../engine/fx.js';
/* =========================================================
   DÉNEIGEUSE : ce qui arrive tout seul. Une petite surprise par minute environ, un grand moment toutes les six ou sept minutes.
   G.ev : ce qui se passe { k, t (écoulé), d (durée), … } ; G.evT, G.bigT : temps avant la prochaine surprise, le prochain grand moment ;
   G.evLast : les dernières, pour ne jamais voir deux fois la même de suite. Rien ne pousse ni n'accélère un joueur.
   ========================================================= */
export const EV = {
  toit: { d: 2.6, say: 'Le toit se décharge !' }, oiseau: { d: 16, say: 'Un oiseau a laissé des traces…' }, chasse: { d: 7.5, say: 'Le chasse-neige passe derrière la maison' }, renard: { d: 9, say: 'Un renard ! Garde bien ta pelle' },
  tempete: { d: 15, big: 1, say: 'La tempête se lève !' }, coupure: { d: 70, big: 1, say: 'Coupure de courant ! Retrouve les trois fusibles' }, aurore: { d: 34, big: 1, say: 'Une aurore : les trouvailles sont plus rares' }, noel: { d: 9, big: 1, say: 'Lève la tête…' },
};
const pick = l => { const c = l.filter(k => !G.evLast.includes(k)); const k = c[gint(c.length)]; G.evLast = [...G.evLast.slice(-2), k]; return k; };
// grands moments : les quatre passent avant qu'un seul revienne
const big = () => { if (!G.bag.length) G.bag = ['tempete', 'coupure', 'aurore', 'noel'].filter(k => k !== G.bigLast); return G.bigLast = G.bag.splice(gint(G.bag.length), 1)[0]; };
export function initEvents() { Object.assign(G, { ev: null, evT: grand(38, 55), bigT: grand(170, 220), evLast: [], bag: [], tracks: [] }); }
export const isEv = k => !!(G && G.ev && G.ev.k === k);
export const powerOff = () => isEv('coupure') && !G.ev.back;
export function startEvent(k) {
  const e = G.ev = { k, t: 0, d: EV[k].d, n: 0 }, m = G.map; say(EV[k].say, 3.6);
  if (k === 'toit') { let v = 0; for (const s of [8, 9]) for (let i = 0; i < m.snow[s].n; i++) v += snowH(m.snow[s], G.sn[s][i]); e.v = Math.round(v / (m.snow[8].n + m.snow[9].n)); }
  if (k === 'oiseau') {   // des pattes dans la neige, jusqu'à une trouvaille peu courante ou mieux
    const good = Object.keys(OBJ).filter(o => OBJ[o].r > 1 && OBJ[o].r < 4), h = bury(good[gint(good.length)], 0, [0, 1, 1, 1]); if (h) { const s = m.snow[h.s], x = colX(s, h.i), d = x - s.x1 > s.x2 - x ? -1 : 1; G.tracks = [{ s: h.s, a: Math.max(s.x1 + 14, Math.min(s.x2 - 14, x + d * grand(230, 330))), b: x, t: 0 }]; }
  }
  if (k === 'renard') { e.f = grand() < .5 ? 1 : -1; e.x = e.f > 0 ? 5.05 * U : m.W + 40; e.got = 0; }
  if (k === 'coupure') for (let i = 0; i < 3; i++) bury('fusible', 3);
}
export function fuse() { const e = G.ev; if (!isEv('coupure') || e.back) return; e.n++; if (e.n >= 3) { e.back = 1; e.d = e.t + 2.2; say('La lumière est revenue !', 3.4); G.hid = G.hid.filter(h => h.m !== 3); G.w.done++; if (G.hid.filter(h => h.m === 2).length < 3) bury('cadeau', 2, [0, 1]); } }
export const fallRate = () => isEv('tempete') ? 1 + 6 * Math.min(1, G.ev.t / 2, (G.ev.d - G.ev.t) / 2) : 1;
export function stepEvents(dt) {
  for (const t of G.tracks) t.t += dt; if (G.tracks.length && G.tracks[0].t > 45) G.tracks = [];
  for (const p of G.players) if (p.fox > 0) p.fox = Math.max(0, p.fox - dt);
  const e = G.ev, m = G.map;
  if (!e) {
    G.bigT -= dt; G.evT -= dt;
    if (G.bigT <= 0 && !G.fly.length) { startEvent(big()); G.bigT = grand(340, 430); G.misT = Math.max(G.misT, EV[G.ev.k].d * .5 + 8); G.evT = Math.max(G.evT, 30); }
    else if (G.evT <= 0) { startEvent(pick(['toit', 'oiseau', 'chasse', 'renard'])); G.evT = grand(50, 75); }
    return;
  }
  const t0 = e.t; e.t += dt; const at = v => t0 < v && e.t >= v;
  if (e.k === 'toit') {   // la neige glisse le long des deux pentes, puis tombe au pied des murs
    const q = Math.min(1, e.t / 1.5); for (const s of [8, 9]) { const S = m.snow[s]; for (let i = 0; i < S.n; i++) { const top = s === 8 ? 1 - i / S.n : i / S.n; if (q * 1.15 > 1 - top && snowH(S, G.sn[s][i]) > 0) G.sn[s][i] = Math.round(-G.fall * 100) / 100; } }
    if (at(1.5)) for (const c of [8.3, 13.1]) { const S = m.snow[1]; for (let i = 0; i < S.n; i++) { const r = Math.abs(colX(S, i) - c * U); if (r < 70) heap(1, i, snowH(S, G.sn[1][i]) + (12 + e.v) * (1 - r / 90)); } snowPuff(c * U, m.L(.3), 16); snowPuff(c * U, m.L(.1), 12); }
  }
  if (e.k === 'chasse') { const x = plowX(e.t) - 90, x0 = plowX(t0) - 90, S = m.snow; for (const s of [0, 1]) for (let i = 0; i < S[s].n; i++) { const q = colX(S[s], i); if (q <= x && q > x0) heap(s, i, snowH(S[s], G.sn[s][i]) + 13); } }
  if (e.k === 'renard') {
    e.x += e.f * RUN * .92 * dt; const y = m.FLOOR;
    if (!e.got) { const p = G.players.find(p => !p.out && !p.fox && Math.abs(p.x + PW / 2 - e.x) < 26 && y - (p.y + PH) < 26); if (p) { e.got = p.id; p.fox = 2.4; say('Le renard a pris une pelle ! Il la rapporte…', 2.4); } }
    if (e.x > m.W + 60 || (e.f < 0 && e.x < 5.05 * U)) e.t = e.d;
  }
  if (e.k === 'coupure' && !e.back && e.t > e.d - 2.2) { e.back = 1; say('Le courant est revenu tout seul', 3); G.hid = G.hid.filter(h => h.m !== 3); }
  if (e.k === 'noel') { if (at(3.4)) say('Le Père Noël !', 3.4); for (const v of [3.6, 4.5, 5.4]) if (at(v)) { const x = sleighX(e), S = m.snow[x < 3.7 * U ? 0 : 1], h = bury('cadeau', 2, [x < 3.7 * U ? 0 : 1]); if (h) { G.fly.push({ o: 'cadeau', x, y: sleighY(e) + 20, tx: colX(S, h.i), ty: m.FLOOR - 24, t: 0, drop: 1 }); } } }
  if (e.t >= e.d) G.ev = null;
}
export const plowX = t => -240 + t * 260, sleighX = e => G.map.W + 260 - (G.map.W + 700) * Math.max(0, (e.t - 2) / 7), sleighY = e => G.map.L(3.95) - Math.sin(Math.max(0, (e.t - 2) / 7) * Math.PI) * 34 + Math.sin(e.t * 2.4) * 8;
export function evText() { return isEv('coupure') && !G.ev.back ? `Fusibles : ${G.ev.n}/3` : ''; }
