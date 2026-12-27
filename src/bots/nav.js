import { G } from '../core/state.js';
import { NAV } from './nav-data.js';
import { clamp } from '../core/util.js';
export const navCache = {};

export function navGraph(name) {
  if (navCache[name]) return navCache[name];
  const g = NAV[name]; if (!g) return null;
  const out = g.S.map(() => []), inn = g.S.map(() => []);
  for (const e of g.E) { out[e[0]].push(e); inn[e[3]].push(e); }
  const open = out.map(l => new Set(l.map(e => e[3])).size);   // nombre de sorties : on évite les culs-de-sac
  // surfaces sous l'eau (carte Neige) : on y avance lentement, on n'y va pas pour se cacher
  const wet = g.S.map(s => !!(G && G.map && G.map.water && G.map.water.some(w => surfY(s, (s[1] + s[3]) / 2) > w.y1 && s[1] < w.x2 && s[3] > w.x1)));
  return navCache[name] = { name, S: g.S, E: g.E, out, inn, open, wet, ice: wet.some(Boolean) };
}

export function navNameFor(p) {
  const id = G.map.id;
  if (id === 'nuages') return p.hawk ? 'nuages' : 'nuages_runner';
  if (id === 'epervier') return p.hawk ? 'epervier' : p.gone ? 'epervier_runner' : G.ep && G.ep.dir < 0 ? 'epervier_runnerR' : 'epervier_runnerL';
  if (id === 'neige' && G.mode && G.mode.noSlide) return 'neige_dry';   // Drapeau : la glace ne glisse pas
  if (id === 'parcours') { const cat = p === G.cat; return cat ? (G.trapOpen ? 'parcours_cattrap' : 'parcours_cat') : (G.trapOpen ? 'parcours_trap' : 'parcours'); }
  return id;
}

export function surfY(s, x) { return s[0] === 1 ? s[2] + (clamp(x, s[1], s[3]) - s[1]) * (s[4] - s[2]) / (s[3] - s[1]) : s[2]; }

export function surfAt(g, x, y, below) {   // surface sous un point (ou la plus proche en dessous)
  let on = -1, os = 1e9, best = -1, bd = 1e9;
  for (let i = 0; i < g.S.length; i++) {
    const s = g.S[i], xo = Math.max(0, s[1] - x, x - s[3]); if (xo > 14) continue;
    const d = surfY(s, x) - y;
    if (Math.abs(d) < 8) { const sc = Math.abs(d) + xo * 3; if (sc < os) { os = sc; on = i; } }
    else if (below && d > 0) { const sc = d + xo * 20; if (sc < bd) { bd = sc; best = i; } }
  }
  return on >= 0 ? on : best;
}

// Tas binaire commun aux deux recherches (appelées des dizaines de fois par seconde : aucun tableau jetable, sauf le résultat)
let hk = new Float64Array(4096), hv = new Int32Array(4096), hn = 0;
function push(k, v) { if (hn >= 4095) return; let i = hn++; while (i > 0) { const u = (i - 1) >> 1; if (hk[u] < k || (hk[u] === k && hv[u] <= v)) break; hk[i] = hk[u]; hv[i] = hv[u]; i = u; } hk[i] = k; hv[i] = v; }
function pop() { const v = hv[0], k = hk[--hn], w = hv[hn]; let i = 0; for (;;) { let c = 2 * i + 1; if (c >= hn) break; if (c + 1 < hn && (hk[c + 1] < hk[c] || (hk[c + 1] === hk[c] && hv[c + 1] < hv[c]))) c++; if (k < hk[c] || (k === hk[c] && w <= hv[c])) break; hk[i] = hk[c]; hv[i] = hv[c]; i = c; } hk[i] = k; hv[i] = w; return v; }
// passages rangés en colonnes : départ, x d'appel, arrivée, x d'arrivée, coût, élan
function cols(g) {
  if (g.col) return g.col; const E = [], at = new Int32Array(g.S.length + 1); g.out.forEach((l, i) => { at[i] = E.length; E.push(...l); }); at[g.S.length] = E.length;
  return g.col = { E, at, x0: Float64Array.from(E, e => e[1]), to: Int32Array.from(E, e => e[3]), x1: Float64Array.from(E, e => e[4]), run: Uint8Array.from(E, e => e[6] ? 1 : 0), c: Float64Array.from(E, e => e[5] + (e[2] < 0 ? 0 : e[6] ? 0.08 : 0.3) + (g.wet[e[3]] ? 0.8 : 0)) };
}
// Dijkstra sur les surfaces. o : noRun (pas de sauts en course), ban (sauts ratés), extra (perles), pen (danger par surface)
export function navPlan(g, from, x, goal, gx, o = {}) {
  const n = g.S.length, dist = new Array(n).fill(1e9), px = new Array(n).fill(0), first = new Array(n).fill(null), done = new Uint8Array(n), K = cols(g);
  dist[from] = 0; px[from] = x; hn = 0; if (from >= 0) push(0, from);
  const ban = o.ban && o.ban.size ? o.ban : null, pen = o.pen, noRun = !!o.noRun;
  while (hn) {
    const u = pop(); if (done[u]) continue; done[u] = 1; const du = dist[u], pu = px[u], sp = g.wet[u] ? 120 : 220;
    for (let i = K.at[u]; i < K.at[u + 1]; i++) {
      const v = K.to[i]; if (done[v] || noRun && K.run[i]) continue; const c = du + Math.abs(pu - K.x0[i]) / sp + K.c[i] + (pen ? pen[v] : 0);
      if (c >= dist[v] || ban && ban.has(K.E[i]) && ban.get(K.E[i]) > G.elapsed || g.ice && iceBlocks(g, K.E[i])) continue;
      dist[v] = c; px[v] = K.x1[i]; first[v] = u === from ? K.E[i] : first[u]; push(c, v);
    }
    if (o.extra) for (const e of o.extra) if (e[0] === u && !done[e[3]]) { const c = du + Math.abs(pu - e[1]) / sp + e[5] + (pen ? pen[e[3]] : 0) + (g.wet[e[3]] ? .8 : 0); if (c < dist[e[3]]) { dist[e[3]] = c; px[e[3]] = e[4]; first[e[3]] = u === from ? e : first[u]; push(c, e[3]); } }
  }
  return goal === undefined ? { dist, px } : { edge: first[goal], cost: dist[goal] + (goal >= 0 ? Math.abs(px[goal] - gx) / 220 : 0) };
}

// temps pour rejoindre « to » depuis chaque surface (graphe inversé) : le graphe ne change pas, on le garde
export function navDistTo(g, to) {
  const C = g.toC || (g.toC = []); if (C[to]) return C[to];
  const n = g.S.length, dist = new Array(n).fill(1e9), done = new Array(n).fill(false); dist[to] = 0;
  for (;;) {
    let u = -1, bd = 1e9; for (let i = 0; i < n; i++) if (!done[i] && dist[i] < bd) { bd = dist[i]; u = i; }
    if (u < 0) break; done[u] = true;
    for (const e of g.inn[u]) { const c = dist[u] + e[5] + 0.25; if (c < dist[e[0]]) dist[e[0]] = c; }
  }
  return C[to] = dist;
}

// glace du lac (carte Neige) : sous une plaque encore intacte, pas de sortie de l'eau ; une plaque cassée n'est plus un sol
export function iceBlocks(g, e) {
  const S = g.S[e[3]];
  for (const s of G.solids) {
    if (!s.once) continue;
    if (e[7] === 1 && !s.off && e[8] > s.x && e[8] < s.x + s.w) return true;   // passage prévu « plaque cassée » : elle est encore là
    if (!s.off && g.wet[e[0]] && e[1] + 13 > s.x && e[1] - 13 < s.x + s.w) return true;
    if (s.off && S[0] === 0 && Math.abs(s.y - S[2]) < 2 && S[1] < s.x + s.w - 4 && S[3] > s.x + 4) return true;
  }
  return false;
}
