import { G } from '../core/state.js';
import { NAV } from './nav-data.js';
import { PH, PW } from '../core/config.js';
import { iceBlocks, navGraph, surfAt } from './nav.js';
// Fuite apprise (voir docs/BOTS.md). Hors du jeu, tools/bots/ joue sur chaque carte toutes les poursuites possibles : le poursuivant est récompensé
// d'attraper vite, la proie de durer, et chacun apprend de l'autre. Il en reste une table W[poursuivant][choix de la proie] : le temps avant d'être pris
// si l'on fait ce choix et que le poursuivant répond au mieux. Ici, le bot compare ses choix : marcher, attendre, chaque saut.
export const TAB = {};
const ask = {};
// table d'une carte, chargée la première fois qu'un bot fort y joue ; en attendant (ou hors connexion), les bots réfléchissent comme avant
export function wantTable(name) {
  if (ask[name] || !['epave', 'favelas'].includes(name)) return; ask[name] = true;
fetch(new URL(`./tables/${name}.json`, import.meta.url)).then(r => { if (!r.ok) throw r; return r.json(); }).then(m => { const t = atob(m.W), W = new Uint8Array(t.length); for (let i = 0; i < W.length; i++) W[i] = t.charCodeAt(i); addTable(name, { ...m, W }); }).catch(() => { ask[name] = false; });
}
export function addTable(name, t) {
  const g = NAV[name], NG = t.at.reduce((a, q) => a + q[1], 0), T = TAB[name] = { ...t, NG, T: NG + t.E.length, opt: Array.from({ length: NG }, () => []), mid: [] };
  t.at.forEach(([a, n], s) => { const S = g.S[s]; for (let k = 0; k < n; k++) { const l = T.opt[a + k]; T.mid[a + k] = [s, S[1] + (k + .5) * (S[3] - S[1]) / n]; l.push({ to: a + k, k: 0 }); if (k > 0) l.push({ to: a + k - 1, k: -1 }); if (k < n - 1) l.push({ to: a + k + 1, k: 1 }); } });
  t.steps.forEach(([c, ei]) => { const e = g.E[ei]; T.opt[c].push({ to: cell(T, g, e[3], e[4]), k: 2, i: ei }); });
  t.E.forEach(([c, ei], i) => T.opt[c].push({ to: NG + i, k: 2, i: ei }));
}
const cell = (T, g, s, x) => { const S = g.S[s], [a, n] = T.at[s]; return a + Math.min(n - 1, Math.max(0, Math.floor((x - S[1]) / (S[3] - S[1]) * n))); };
// case d'un joueur ; en plein saut, celle où il va retomber
export function cellOf(T, g, q, land) {
  let x = q.x + PW / 2, y = q.y + PH;
  if (!q.onGround) { const b = q.bot; if (b && b.state === 'exec' && b.edge && b.edge[2] >= 0 && g.S[b.edge[3]]) return cell(T, g, b.edge[3], b.edge[4]); const r = land(q); if (r && r.ground) { x = r.x; y = r.y; } }
  const s = surfAt(g, x, y, true); return s < 0 ? -1 : cell(T, g, s, x);
}
// Choix de la proie en « at », du meilleur au moins bon. foes : cases des poursuivants. noise : erreurs d'appréciation
export function choices(T, gn, at, foes, ban, noise) {
  const g = navGraph(gn), out = [];
  for (const o of T.opt[at]) {
    const e = o.k === 2 ? g.E[o.i] : null; if (e && (ban && ban.has(e) && ban.get(e) > G.elapsed || g.ice && iceBlocks(g, e))) continue;
    let v = 99; for (const f of foes) v = Math.min(v, T.W[f * T.T + o.to]);
    if (noise) v += (Math.random() - .5) * noise; if (e && g.wet[e[3]]) v -= 3;
    out.push({ k: o.k, e, v });
  }
  return out.sort((a, b) => b.v - a.v);
}
