import { G, settings } from '../core/state.js';
import { PH, PLAYER_DEFS, PW } from '../core/config.js';
import { burst } from '../engine/fx.js';
import { chipsBasic, respawnAt } from './common.js';
import { endGame } from '../game/game.js';
import { fmtCeil, lerp, shuffle } from '../core/util.js';
import { free, overlapP, rectTouch } from '../engine/geometry.js';
import { newPlayer } from '../engine/player.js';
/* ---------------- DRAPEAU ---------------- */
// zones : à 2, la verticale du milieu ; à 4, verticale + horizontale ;
// à 3, deux diagonales qui partent d'un point un peu au-dessus du centre
// vers les coins du bas (trois zones de même surface)
export function zoneOf(x, y) {
  const n = settings.players, W = G.map.W, F = G.map.FLOOR;
  if (n === 2) return x < W / 2 ? 0 : 1;
  if (n === 4) return (y < F / 2 ? 0 : 2) + (x < W / 2 ? 0 : 1);
  const py = F / 3;
  const ly = x < W / 2 ? lerp(F, py, x / (W / 2)) : lerp(py, F, (x - W / 2) / (W / 2));
  if (y > ly) return 2;
  return x < W / 2 ? 0 : 1;
}

export function zonePolys() {
  const n = settings.players, W = G.map.W, H = G.map.H, F = G.map.FLOOR;
  if (n === 2) return [[[0, 0], [W / 2, 0], [W / 2, H], [0, H]], [[W / 2, 0], [W, 0], [W, H], [W / 2, H]]];
  if (n === 4) return [[[0, 0], [W / 2, 0], [W / 2, F / 2], [0, F / 2]], [[W / 2, 0], [W, 0], [W, F / 2], [W / 2, F / 2]], [[0, F / 2], [W / 2, F / 2], [W / 2, H], [0, H]], [[W / 2, F / 2], [W, F / 2], [W, H], [W / 2, H]]];
  const py = F / 3;
  return [[[0, 0], [W / 2, 0], [W / 2, py], [0, F]], [[W / 2, 0], [W, 0], [W, F], [W / 2, py]], [[0, F], [W / 2, py], [W, F], [W, H], [0, H]]];
}

export const ModeDrapeau = {
  // —— fiche du mode (menu, préparation) ——
  id: 'drapeau', name: 'Drapeau',
  desc: "Chacun a sa zone (teintée de sa couleur). Attrapez le drapeau, volez-le en touchant celui qui le porte, et ramenez-le chez vous : 1 point par seconde tant que vous le gardez dans votre zone.",
  timed: true, maps: ['drapeau'], players: { min: 2, max: 4 }, time: 'duration',
  rules: () => `Chaque joueur a sa <b>zone</b>, teintée de sa couleur. Prends le <b>drapeau</b> au centre, touche celui qui le porte pour le lui voler, et garde-le chez toi : <b>1 point par seconde</b>. Attention au mur qui tombe et au carré qui tourne.`,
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
  speed: () => 1,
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
      if (zoneOf(h.x + PW / 2, h.y + PH / 2) === h.zone) { h.hold += dt; h.score = Math.floor(h.hold); }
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
