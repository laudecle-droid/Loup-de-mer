import { G } from '../core/state.js';
import { PH, PW, U } from '../core/config.js';
import { dynSim, startLocal } from './local.js';
import { navGraph, navNameFor, navPlan, surfAt } from './nav.js';
// Poursuite « à vue » : plusieurs fois par seconde, au sol comme en plein saut, le poursuivant essaie en pensée ses trajectoires avec la vraie
// physique, face à la trajectoire prévue de sa proie. Il garde celle qui la touche le plus tôt ou, à défaut, qui retombe au plus près d'elle.
// Même vitesse et même saut que tout le monde : seul l'air est mieux employé (avant, un saut lancé n'était plus jamais corrigé).
const DT = 1 / 120;
// une proie qui n'a pas bougé depuis un moment ne va pas forcément s'enfuir : on la croyait toujours prête à courir dans le vide, et le loup
// sautait sous sa plateforme pour la cueillir, sans fin, au lieu de monter
const still = new WeakMap();
function idle(q) { let s = still.get(q); if (!s || Math.abs(q.x - s.x) > 10 || !q.onGround || s.t > G.elapsed) still.set(q, s = { x: q.x, t: G.elapsed }); return G.elapsed - s.t > .4; }
// trajectoire prévue de la proie : elle finit son saut, ou s'éloigne au sol
export function foresee(q, p, T) {
  const stay = idle(q), d = stay ? 0 : q.onGround ? (Math.abs(q.mvx) > 60 ? Math.sign(q.mvx) : Math.sign(q.x - p.x) || 1) : Math.abs(q.mvx) > 30 ? Math.sign(q.mvx) : 0, path = [];
  if (q.frozenT > .25) return () => [q.x, q.y, true];
  dynSim(q, { xs: q.x + PW / 2, dA: 0, pl: [d, 0, -1, 0] }, T, (o, t) => { path.push([o.x, o.y, o.onGround]); return null; });
  if (!path.length) path.push([q.x, q.y, q.onGround]);
  const last = path[path.length - 1];
  return t => path[Math.floor(t / DT)] || last;
}
const GROUND = d => [[d, 0, -1, 0], [d, 1, -1, 0], [d, 1, .15, 0], [d, 1, .3, 0], [0, 1, -1, 0], [d, 1, .3, -d], [0, 1, .12, d], [-d, 1, -1, 0]];
const AIR = d => [[d, 0, -1, 0], [0, 0, -1, 0], [-d, 0, -1, 0], [d, 0, .12, 0], [d, 0, .25, 0], [d, 0, .2, -d], [-d, 0, .15, d]];
// Rend vrai si la poursuite à vue prend la main
// stomp : à la Zone, il ne suffit pas de toucher, il faut retomber sur la tête
export function chaseMove(p, q, dt, stay, stomp) {
  const b = p.bot, w = b.lvl.w, g = navGraph(navNameFor(p)); if (!g) return false;
  if (Math.abs(q.x - p.x) > w.hX * U || Math.abs(q.y - p.y) > w.hY * U) return false;
  G.lookT = G.elapsed; b.hN = G.elapsed + w.hT * (.9 + Math.random() * .2);
  const air = !p.onGround, x = p.x + PW / 2, d = Math.sign(q.x - p.x) || p.face || 1, at = foresee(q, p, w.hH), reach = PW - 2, high = PH - 2;
  // le temps qu'il reste, une fois retombé en (rx, ry) : par le graphe
  const left = (r, t) => {
    const [qx, qy] = at(t), s = r.ground ? surfAt(g, r.x, r.y, false) : -1; if (s < 0) return 3 + Math.hypot(qx - r.x, qy - r.y) / 200;
    const gs = surfAt(g, qx + PW / 2, qy + PH, true); if (gs < 0) return 2; if (gs === s) return Math.abs(qx + PW / 2 - r.x) / 240;
    const n = navPlan(g, s, r.x, gs, qx + PW / 2, { ban: b.ban }); return n.edge ? n.cost : 6;
  };
  // au-delà de ce temps, une trajectoire ne peut plus être la meilleure (ni battre le chemin déjà prévu) : on cesse de la calculer. Même choix, bien moins de travail
  let bc = stay !== undefined ? stay - w.hM + 1e-6 : 1e9;
  const one = pl => {
    const r = dynSim(p, { xs: x, dA: 0, pl }, pl[1] || air ? w.hH : .3, (h, t) => { const [qx, qy] = at(t); if (t + Math.max(0, Math.abs(h.x - qx) - reach) / 620 > bc + w.hW) return -1; if (stomp) return h.vy > 120 && Math.abs(h.x - qx) < PW - 3 && h.y < qy && qy - h.y < PH && qy - h.y > PH * .45 ? t : null; return Math.abs(h.x - qx) < reach && Math.abs(h.y - qy) < high ? t : null; });
    if (r.hit === -1) return 1e9; if (r.hit !== undefined) return r.hit - w.hW; if (r.y > G.map.fallY) return 9; return r.t + left(r, r.t);
  };
  let best = null; for (const pl of (air ? AIR : GROUND)(d)) { const c = one(pl); if (c < bc) { bc = c; best = pl; } }
  if (!best) return false;
  startLocal(p, { sc: { xs: x, dA: 0, pl: best } }); if (air) { b.sc.phase = 1; b.sc.air = true; } b.why = 'vue'; return true;
}
// Fuite « à vue » : serré de près, au sol comme en l'air, il essaie ses trajectoires contre un poursuivant qui court sur lui, et garde celle qui
// le laisse le plus loin en temps (le chemin que l'autre devra faire). worth(surface, x) : ce que la table de fuite pense de l'endroit, si elle existe.
export function escapeMove(p, foes, ok, worth) {
  const b = p.bot, w = b.lvl.w, g = navGraph(navNameFor(p)); if (!g) return false;
  foes = foes.filter(f => f.frozenT < .4 && Math.abs(f.x - p.x) < w.vX * U && Math.abs(f.y - p.y) < w.vY * U); if (!foes.length) return false;
  G.lookT = G.elapsed; b.hN = G.elapsed + w.hT * (.9 + Math.random() * .2);
  const air = !p.onGround, x = p.x + PW / 2, d = Math.sign(p.x - foes[0].x) || p.face || 1;
  const F = foes.map(f => { const path = []; if (!f.onGround) dynSim(f, { xs: 0, dA: 0, pl: [Math.abs(f.mvx) > 30 ? Math.sign(f.mvx) : 0, 0, -1, 0] }, w.vH, (o, t) => { path.push([o.x, o.y]); return o.onGround ? t : null; }); return { f, path }; });
  const spot = ({ f, path }, t, hx) => { const i = Math.floor(t / DT); if (path.length && i < path.length) return path[i]; const l = path.length ? path[path.length - 1] : [f.x, f.y], r = Math.max(0, t - path.length * DT - Math.max(0, f.frozenT)); return [l[0] + Math.sign(hx - l[0]) * Math.min(Math.abs(hx - l[0]), 250 * r), l[1]]; };
  const one = pl => {
    const r = dynSim(p, { xs: x, dA: 0, pl }, pl[1] || air ? w.vH : .35, (h, t) => { for (const o of F) { const [fx, fy] = spot(o, t, h.x); if (Math.abs(h.x - fx) < PW + 4 && Math.abs(h.y - fy) < PH + 4) return t; } return null; });
    if (r.hit !== undefined) return -10 + r.hit * 4; if (r.y > G.map.fallY) return -4;
    const s = r.ground ? surfAt(g, r.x, r.y, false) : -1, wheel = r.ground && G.rot && r.sup === G.rot; if (s < 0 && !wheel) return -.5; if (ok && !ok(r.x, r.y)) return -3;
    // le carré du Château, l'étoile de la Neige : hors du graphe, mais on y tient très bien. L'autre doit venir au bord puis sauter dessus
    if (wheel) { let m = 9; for (const o of F) { const [fx, fy] = spot(o, r.t, r.x); m = Math.min(m, Math.hypot(fx + PW / 2 - r.x, (fy + PH - r.y) * 1.6) / 240 + (o.f.ground && o.f.ground.rot ? 0 : w.vW)); } return Math.min(m, w.vC) + 4 * w.vO; }
    let m = 9; for (const o of F) { const [fx, fy] = spot(o, r.t, r.x), a = surfAt(g, fx + PW / 2, fy + PH, true); m = Math.min(m, a < 0 ? 1 : a === s ? Math.abs(fx + PW / 2 - r.x) / 240 : navPlan(g, a, fx + PW / 2, s, r.x, {}).cost); }
    return Math.min(m, w.vC) + Math.min(g.open[s], 6) * w.vO - (g.wet[s] ? .5 : 0) + (worth ? worth(s, r.x) : 0);
  };
  let best = null, bc = -1e9; for (const pl of (air ? AIR : GROUND)(d)) { const c = one(pl); if (c > bc) { bc = c; best = pl; } }
  // le geste en cours : s'il est aussi sûr, on n'en change pas (hésiter fait perdre plus que l'imprévu)
  if (b.state === 'exec' && b.plan) { const pl = b.plan, k = pl[2] >= 0 && b.tau < pl[2] ? [pl[0], 0, pl[2] - b.tau, pl[3]] : [pl[2] >= 0 ? pl[3] : pl[0], 0, -1, 0]; if (air && one(k) > bc - w.vM) return false; }
  else if (b.state === 'lexec' && air) { const pl = b.sc.pl, k = pl[2] >= 0 && b.sc.tau < pl[2] ? [pl[0], 0, pl[2] - b.sc.tau, pl[3]] : [pl[2] >= 0 ? pl[3] : pl[0], 0, -1, 0]; if (one(k) > bc - w.vM) return false; }
  if (!best) return false;
  // acculé contre un mur ou un bord, « courir » ne le ferait pas bouger : il rend la main plutôt que de rester planté
  if (!air && !best[1]) { const r = dynSim(p, { xs: x, dA: 0, pl: best }, .35, null); if (Math.abs(r.x - x) < U * .5) return false; }
  startLocal(p, { sc: { xs: x, dA: 0, pl: best } }); if (air) { b.sc.phase = 1; b.sc.air = true; } b.why = 'esquive'; return true;
}
