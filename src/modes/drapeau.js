import { G, settings } from '../core/state.js';
import { PH, PLAYER_DEFS, PW, U } from '../core/config.js';
import { burst } from '../engine/fx.js';
import { chipsBasic, respawnAt } from './common.js';
import { endGame } from '../game/game.js';
import { fmtCeil, lerp, shuffle } from '../core/util.js';
import { free, overlapP, rectTouch } from '../engine/geometry.js';
import { newPlayer } from '../engine/player.js';
/* ---------------- DRAPEAU ---------------- */
// zones : à 2, une verticale ; à 4, 5 et 6, une horizontale puis des verticales dans chaque moitié
// (top : coupures de la moitié haute, bot : de la moitié basse ; numérotées en haut d'abord, de gauche à droite) ;
// à 3, deux diagonales qui partent d'un point proche du drapeau vers les coins du bas.
// Les limites ne sont pas au milieu exact : elles ont été réglées par des centaines de parties entre bots
// de même niveau pour que chaque zone ait autant de chances (la carte n'est pas symétrique, le drapeau est bas).
// x : fraction de la largeur ; y : fraction de la hauteur jusqu'au sol
export const ZONES = {
  2: { x: 0.5 },                              // 48 à 64 parties : environ 45 % / 55 % (le milieu reste le plus juste)
  3: { ax: 0.62, ay: 0.6 },                   // avant (milieu, 1/3) : 22 / 30 / 47 % ; après : 29 / 37 / 35 %
  4: { y: 0.65, top: [0.65], bot: [0.47] },   // avant (milieux) : 18 / 12 / 30 / 40 % ; après : 21 / 21 / 29 / 29 %
  5: { y: 0.58, top: [0.55], bot: [0.4, 0.72] },          // 16 / 23 / 22 / 18 / 21 %
  6: { y: 0.58, top: [0.3, 0.72], bot: [0.33, 0.72] },    // 13 / 10 / 17 / 20 / 21 / 18 % (le haut reste un peu plus dur à tenir)
};
// cercle neutre autour du socle du drapeau : on n'y marque pour personne (sinon la zone qui contient le socle
// marque dès qu'elle ramasse le drapeau, et c'est elle qui gagnait le plus souvent)
export const FLAG_NEUTRAL = { r: 1.3 * U, dy: -0.4 * U };
export function neutralAt(x, y) { const fb = G.map.flagBase; return Math.hypot(x - fb.x, y - (fb.y + FLAG_NEUTRAL.dy)) < FLAG_NEUTRAL.r; }
export function scoresAt(z, x, y) { return zoneOf(x, y) === z && !neutralAt(x, y); }
export function zoneOf(x, y) {
  const n = settings.players, W = G.map.W, F = G.map.FLOOR, Z = ZONES[n] || ZONES[2];
  if (Z.top) {
    const up = y < Z.y * F, cuts = up ? Z.top : Z.bot, k = cuts.filter(c => x >= c * W).length;
    return up ? k : Z.top.length + 1 + k;
  }
  if (n !== 3) return x < Z.x * W ? 0 : 1;
  const ax = Z.ax * W, ay = Z.ay * F;
  const ly = x < ax ? lerp(F, ay, x / ax) : lerp(ay, F, (x - ax) / (W - ax));
  if (y > ly) return 2;
  return x < ax ? 0 : 1;
}

export function zonePolys() {
  const n = settings.players, W = G.map.W, H = G.map.H, F = G.map.FLOOR, Z = ZONES[n] || ZONES[2];
  if (Z.top) {
    const y = Z.y * F, out = [];
    const row = (cuts, y0, y1) => { const xs = [0, ...cuts.map(c => c * W), W]; for (let i = 0; i + 1 < xs.length; i++) out.push([[xs[i], y0], [xs[i + 1], y0], [xs[i + 1], y1], [xs[i], y1]]); };
    row(Z.top, 0, y); row(Z.bot, y, H); return out;
  }
  if (n !== 3) { const x = Z.x * W; return [[[0, 0], [x, 0], [x, H], [0, H]], [[x, 0], [W, 0], [W, H], [x, H]]]; }
  const ax = Z.ax * W, ay = Z.ay * F;
  return [[[0, 0], [ax, 0], [ax, ay], [0, F]], [[ax, 0], [W, 0], [W, F], [ax, ay]], [[0, F], [ax, ay], [W, F], [W, H], [0, H]]];
}

export const ModeDrapeau = {
  // —— fiche du mode (menu, préparation) ——
  id: 'drapeau', name: 'Drapeau',
  desc: "Chacun a sa zone (teintée de sa couleur). Attrapez le drapeau, volez-le en touchant celui qui le porte, et ramenez-le chez vous : 1 point par seconde tant que vous le gardez dans votre zone.",
  timed: true, maps: ['drapeau'], players: { min: 2, max: 6 }, time: 'duration',
  rules: () => `Chaque joueur a sa <b>zone</b>, teintée de sa couleur. Prends le <b>drapeau</b> au centre (son cercle ne compte pour personne), touche celui qui le porte pour le lui voler, et garde-le chez toi : <b>1 point par seconde</b>. Attention au mur qui tombe et au carré qui tourne.`,
  // —— déroulement ——
  init() {
    const m = G.map;
    const order = shuffle([...Array(settings.players).keys()]);
    G.zonePolys = zonePolys();
    for (let i = 0; i < settings.players; i++) {
      const z = order[i], sp = this.spawnFor(z);
      G.players.push(Object.assign(newPlayer(PLAYER_DEFS[i], sp), { zone: z, spawn: sp, hold: 0 }));
    }
    G.flag = { carrier: null, x: m.flagBase.x, y: m.flagBase.y };
    G.time = settings.duration;
  },
  spawnFor(z) {
    const fb = G.map.flagBase, dummy = {};
    let best = null, bd = -1;
    for (const s of G.map.solids) {
      if (s.dyn || s.kind !== 'plat') continue;
      for (let x = s.x + 16; x <= s.x + s.w - 16; x += 16) {
        if (zoneOf(x, s.y - 14) !== z || zoneOf(x, s.y - 70) !== z || zoneOf(x - 50, s.y - 14) !== z || zoneOf(x + 50, s.y - 14) !== z || !free(dummy, x - PW / 2, s.y - PH)
          || G.map.solids.some(w => w !== s && w.kind === 'wall' && Math.abs(w.y - s.y) < 3 && w.x < x + PW / 2 + 4 && w.x + w.w > x - PW / 2 - 4)) continue;   // pas posé à cheval sur le haut d'un mur
        const d = Math.hypot(x - fb.x, s.y - fb.y);
        if (d > bd) { bd = d; best = { x, y: s.y }; }
      }
    }
    return best || { x: 100, y: G.map.FLOOR };
  },
  onStart() { G.banner = { text: 'Au drapeau !', t: 1 }; },
  canMove: () => true,
  canUseOrb: () => false,
  onCrush(p) { if (G.flag.carrier === p) this.drop(); respawnAt(p, p.spawn, 1); },
  drop() { const f = G.flag; f.carrier = null; f.x = G.map.flagBase.x; f.y = G.map.flagBase.y; G.banner = { text: 'Drapeau remis au centre', t: 1 }; },
  update(dt) {
    G.time -= dt;
    const f = G.flag;
    if (!f.carrier) {
      for (const p of G.players) if (!p.travel && p.frozenT <= 0 && rectTouch(p, { x: f.x - 12, y: f.y - 56, w: 30, h: 56 })) { f.carrier = p; p.immuneT = 0.8; burst(f.x, f.y - 30, [p.color, '#fff']); break; }
    } else {
      const c = f.carrier;
      if (c.immuneT <= 0) for (const p of G.players) {
        if (p === c || p.frozenT > 0 || !overlapP(p, c)) continue;
        f.carrier = p; p.immuneT = 1.0; c.frozenT = 0.6; c.frozenMax = 0.6;
        burst(p.x + PW / 2, p.y, [p.color, c.color]); break;
      }
      const h = f.carrier;
      if (scoresAt(h.zone, h.x + PW / 2, h.y + PH / 2)) { h.hold += dt; h.score = Math.floor(h.hold); }
    }
    if (G.time <= 0) { G.time = 0; endGame('Temps écoulé !'); }
  },
  isWolf: () => false,
  cdText: () => ['Ramenez le drapeau dans votre zone', '#fff'],
  center: () => ({ text: fmtCeil(G.time), low: G.time <= 10 }),
  chips: () => chipsBasic(p => ({ hot: G.flag.carrier === p, flag: true, val: `${p.score} pt${p.score > 1 ? 's' : ''}` })),
  results() {
    const arr = [...G.players].sort((a, b) => b.hold - a.hold);
    const tie = arr.length > 1 && arr[0].score === arr[1].score;
    return { winners: tie ? [] : [arr[0]], title: tie ? 'Égalité !' : `${arr[0].name} gagne !`, color: tie ? '#fff' : arr[0].color, sub: '1 point par seconde de drapeau gardé chez soi',
      rows: arr.map(p => ({ p, tag: G.flag.carrier === p ? 'DRAPEAU' : '', txt: `${p.score} point${p.score > 1 ? 's' : ''}` })) };
  },
};
