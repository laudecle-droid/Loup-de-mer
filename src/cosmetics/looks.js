import { ACC, rpc } from '../account/account.js';
import { BASE_DANCE, ITEMS } from './catalog.js';
import { G } from '../core/state.js';
import { NET, devicePlayers } from '../net/session.js';
import { PLAYER_DEFS } from '../core/config.js';
import { SEA, myLook } from '../account/season.js';
import { SEATS } from '../account/seats.js';
import { drawFit } from './draw.js';
import { drawLook } from './extras.js';
import { drawSkin } from '../render/skins.js';
import { hexRgb } from '../core/util.js';
import { setFlagRGB } from '../maps/kit.js';
// Qui porte quoi, au salon et en partie. Une tenue arrive du serveur par une étiquette (« tag ») : personne ne peut en inventer une.
const W = {};   // étiquette → tenue
export async function fetchWorn(tags, fresh) {
  const need = tags.filter(t => t && (fresh || !(t in W))); if (!need.length || !ACC.on || !SEA.live) return false;
  try { const r = await rpc('worn_by', { p_tags: need }); for (const t of need) W[t] = (r && r[t]) || null; return true; } catch (e) { return false; }
}
export const wornOf = tag => W[tag] || null;
const clean = w => { if (!w || typeof w !== 'object') return null; const o = {}; for (const [k, v] of Object.entries(w)) if (k === 'own' ? Array.isArray(v) : ITEMS[v] && ITEMS[v].slot === k) o[k] = v; return o; };

// tenue sur une carte : les personnages de carte se portent tout seuls si rien d'autre n'est choisi à leur place
export function fitOn(worn, mapId) {
  const w = worn || {}, f = {}; for (const k of ['body', 'head', 'face', 'neck', 'feet']) if (w[k]) f[k] = w[k];
  for (const id of w.own || []) { const i = ITEMS[id]; if (i && i.map && i.map.includes(mapId) && !f[i.slot]) f[i.slot] = id; }
  return f;
}
const rgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16)), far = (a, b) => { const p = rgb(a), q = rgb(b); return Math.hypot((p[0] - q[0]) * .9, (p[1] - q[1]) * 1.2, (p[2] - q[2]) * .8); };
// couleurs des joueurs : celle du casier si elle est libre ; sinon la plus éloignée de celles déjà prises (bots servis en dernier)
export function colorsFor(list) {   // list : [{ worn, bot }] dans l'ordre des places
  const out = Array(list.length).fill(null), taken = () => out.filter(Boolean), free = c => taken().every(o => far(o.color, c) > 95);
  const pal = [...PLAYER_DEFS.map(d => ({ color: d.color, dark: d.dark })), ...Object.values(ITEMS).filter(i => i.slot === 'color').map(i => ({ color: i.hex, dark: i.dk }))];
  list.forEach((e, i) => { const k = e.worn && ITEMS[e.worn.color]; if (k && free(k.hex)) out[i] = { color: k.hex, dark: k.dk }; });
  for (const bot of [false, true]) list.forEach((e, i) => { if (out[i] || !!e.bot !== bot) return; const d = PLAYER_DEFS[i]; if (free(d.color)) { out[i] = { color: d.color, dark: d.dark }; return; }
    out[i] = pal.map(p => ({ p, d: Math.min(...taken().map(o => far(o.color, p.color))) })).sort((a, b) => b.d - a.d)[0].p; });
  return out;
}
const look = (worn, col, mapId) => { const w = worn || {}; return { worn: w, fit: fitOn(w, mapId), color: col.color, dark: col.dark, pet: w.pet, trail: w.trail, frame: w.frame, badge: w.badge, dance: w.dance || BASE_DANCE.id }; };
// tenues des humains, dans l'ordre des places : ma tenue, les places de cet écran, ou celles annoncées dans le salon
export function wornList() {
  if (!NET.role) return [myLook(), ...[1, 2, 3, 4, 5].map(k => SEATS[k] ? wornOf(SEATS[k].token) : null)];
  return NET.lobby.filter(l => !l.away).flatMap((l, i) => devicePlayers(l).map((_, j) => j ? null : NET.role === 'host' && l === NET.lobby[0] ? myLook() : clean(l.worn)));
}

/* ---------- en partie : posé une fois au départ (l'hôte envoie la liste aux invités) ---------- */
export function dressGame(list) {   // list : tenues par place (null : tenue de base)
  if (!G || !G.players) return; const pl = G.players, worn = pl.map((p, i) => p.bot ? null : clean((list || [])[i]));
  const cols = SEA.live ? colorsFor(pl.map((p, i) => ({ worn: worn[i], bot: !!p.bot }))) : PLAYER_DEFS;
  pl.forEach((p, i) => { if (SEA.live) { p.color = cols[i].color; p.dark = cols[i].dark; } });
  if (G.wolf) { G.wolfColor = G.wolf.color; setFlagRGB(hexRgb(G.wolfColor)); }
  LOOKS.length = 0; pl.forEach((p, i) => LOOKS.push(look(worn[i], { color: p.color, dark: p.dark }, G.map.id)));
}
export const LOOKS = [];
export const gameLook = p => LOOKS[G.players.indexOf(p)] || null;

/* ---------- dessin commun (salon, podium, miniatures) : e = { skin, look, color, dark } ---------- */
// skin : ancien personnage de la carte ; il ne sert plus que pour le chat et la souris, ou tant que la saison n'est pas ouverte
export const roleSkin = s => s === 'cat' || s === 'mouse';
export function drawWho(c, e, s, face, t, o = {}) {
  if (!SEA.live || roleSkin(e.skin)) { const d = o.dance && SEA.live ? null : o; drawSkin(c, e.skin, e.color, e.dark, face, { sx: s * ((d && d.sx) || o.sx || 1), sy: s * (o.sy || 1), wag: o.wag, wolf: o.wolf }); return; }
  drawLook(c, { ...(e.look || {}), color: e.color, dark: e.dark }, face, s, t, o);
}
export const lookFor = (worn, col, mapId) => look(worn, col, mapId);
export function drawBase(c, color, dark, face, o) { drawFit(c, {}, color, dark, face, o); }
