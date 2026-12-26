import { G } from '../core/state.js';
// Instantanés de partie : l'hôte décrit l'état du jeu, les autres le recopient.
// Générique : tout ce qu'un mode range dans G ou sur les joueurs est transmis sans code spécifique,
// les références (joueur, plateforme, pente…) étant remplacées par des repères ($p, $s…).
// Seuls les champs qui ont changé depuis l'envoi précédent partent (le canal est fiable et ordonné).

// champs jamais transmis : décor fixe, objets propres à chaque machine, cache des bots
const SKIP_G = new Set(['map', 'solids', 'movers', 'rot', 'players', 'parts', 'mode', 'bots', 'dropAt', 'lsAt', 'zonePolys', 'prev', 'counted', 'net', 'simT']);
const SKIP_P = new Set(['keys', 'labels', 'name', 'color', 'dark', 'ctrl', 'cmd', 'bot', 'px', 'py', 'navY', 'airT', 'vox', 'voy', 'pred', 'actQ']);
const SKIP_M = new Set(['w', 'h', 'kind', 'mat', 'update', 'px', 'py']);
const SOLID_KEYS = ['state', 't', 'off', 'openK', 'shake'];   // plateformes qui s'effritent, ponts
const round = v => Math.round(v * 1000) / 1000;

export function enc(v, depth = 0) {
  if (v === null || typeof v === 'boolean' || typeof v === 'string') return v;
  if (typeof v === 'number') return Number.isFinite(v) ? round(v) : null;
  if (typeof v !== 'object' || depth > 5) return undefined;
  if (Array.isArray(v)) return v.map(x => { const e = enc(x, depth + 1); return e === undefined ? null : e; });
  if (G.players.includes(v)) return { $p: v.id };
  let i = G.solids.indexOf(v); if (i >= 0) return { $s: i };
  if (G.movers && (i = G.movers.indexOf(v)) >= 0) return { $m: i };
  if (G.map.slopes && (i = G.map.slopes.indexOf(v)) >= 0) return { $l: i };
  if (v === G.rot) return { $r: 1 };
  if (Object.getPrototypeOf(v) !== Object.prototype) return undefined;   // canvas, Map… : propre à chaque machine
  const o = {};
  for (const k in v) { if (typeof v[k] === 'function') continue; const e = enc(v[k], depth + 1); if (e !== undefined) o[k] = e; }
  return o;
}
export function dec(v) {
  if (v === null || typeof v !== 'object') return v;
  if (Array.isArray(v)) return v.map(dec);
  if ('$p' in v) return G.players.find(p => p.id === v.$p) || null;
  if ('$s' in v) return G.solids[v.$s] || null;
  if ('$m' in v) return (G.movers || [])[v.$m] || null;
  if ('$l' in v) return (G.map.slopes || [])[v.$l] || null;
  if ('$r' in v) return G.rot;
  const o = {}; for (const k in v) o[k] = dec(v[k]); return o;
}
function encObj(src, skip) {
  const o = {};
  for (const k in src) { if (skip.has(k) || typeof src[k] === 'function') continue; const e = enc(src[k]); if (e !== undefined) o[k] = e; }
  return o;
}

// état complet (forme encodée)
export function captureState(extra) {
  const s = { st: G.state, G: encObj(G, SKIP_G), P: G.players.map(p => encObj(p, SKIP_P)), M: (G.movers || []).map(m => encObj(m, SKIP_M)), S: {} };
  G.solids.forEach((so, i) => { if (so.crumble || so.bridge || so.sync) { const o = {}; for (const k of SOLID_KEYS) if (so[k] !== undefined) o[k] = enc(so[k]); s.S[i] = o; } });
  if (G.rot) s.R = round(G.rot.ang);
  return Object.assign(s, extra);
}
// différence entre deux états encodés : seuls les champs modifiés (null = supprimé)
const same = (a, b) => a === b || (typeof a === 'object' && JSON.stringify(a) === JSON.stringify(b));
// grandes listes (la neige de la Déneigeuse) : seulement les cases qui changent, { $a: [[case, valeur], …] }
const big = (a, b) => Array.isArray(a) && Array.isArray(b) && a.length === b.length && a.length > 8;
function diffVal(a, b) {
  if (!big(a, b)) return b; const l = []; for (let i = 0; i < b.length; i++) if (!same(a[i], b[i])) l.push([i, diffVal(a[i], b[i])]);
  return l.length * 2 < b.length ? { $a: l } : b;
}
function patchVal(a, d) { if (!d || !d.$a || !Array.isArray(a)) return d; const o = a.slice(); for (const [i, x] of d.$a) if (i >= 0 && i < o.length) o[i] = patchVal(o[i], x); return o; }
function diffObj(a, b) {
  const d = {}; let n = 0;
  for (const k in b) if (!a || !same(a[k], b[k])) { d[k] = a ? diffVal(a[k], b[k]) : b[k]; n++; }
  if (a) for (const k in a) if (!(k in b)) { d[k] = { $u: 1 }; n++; }
  return n ? d : null;
}
export function diffState(prev, cur) {
  if (!prev) return Object.assign({ full: 1 }, cur);
  const d = { st: cur.st };
  const g = diffObj(prev.G, cur.G); if (g) d.G = g;
  const P = cur.P.map((p, i) => diffObj(prev.P[i], p)); if (P.some(x => x)) d.P = P;
  const M = cur.M.map((m, i) => diffObj(prev.M[i], m)); if (M.some(x => x)) d.M = M;
  const S = {}; for (const i in cur.S) { const x = diffObj(prev.S[i], cur.S[i]); if (x) S[i] = x; } if (Object.keys(S).length) d.S = S;
  for (const k in cur) if (!['st', 'G', 'P', 'M', 'S'].includes(k)) d[k] = cur[k];
  return d;
}
// côté client : reconstitue l'état encodé complet à partir des différences reçues
function patchObj(a, d) { const o = Object.assign({}, a); for (const k in d) { if (d[k] && d[k].$u) delete o[k]; else o[k] = patchVal(o[k], d[k]); } return o; }
export function patchState(prev, d) {
  if (d.full || !prev) { const s = Object.assign({}, d); delete s.full; return s; }
  const s = Object.assign({}, prev, d);
  s.G = d.G ? patchObj(prev.G, d.G) : prev.G;
  s.P = d.P ? prev.P.map((p, i) => d.P[i] ? patchObj(p, d.P[i]) : p) : prev.P;
  s.M = d.M ? prev.M.map((m, i) => d.M[i] ? patchObj(m, d.M[i]) : m) : prev.M;
  s.S = prev.S; if (d.S) { s.S = Object.assign({}, prev.S); for (const i in d.S) s.S[i] = patchObj(prev.S[i], d.S[i]); }
  return s;
}
// applique un état encodé à la partie locale ; skipPlayer : joueur prédit localement (le sien)
export function applyState(s, skipPlayer) {
  G.state = s.st;
  for (const k in s.G) G[k] = dec(s.G[k]);
  s.P.forEach((o, i) => { const p = G.players[i]; if (!p || p === skipPlayer) return; for (const k in o) p[k] = dec(o[k]); });
  s.M.forEach((o, i) => { const m = G.movers[i]; if (m) for (const k in o) m[k] = dec(o[k]); });
  for (const i in s.S) Object.assign(G.solids[i], dec(s.S[i]));
  if (G.rot && s.R !== undefined) G.rot.ang = s.R;
}
export function applyPlayer(s, p) { const o = s.P[G.players.indexOf(p)]; if (o) for (const k in o) p[k] = dec(o[k]); }
