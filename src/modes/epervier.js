import { FREEZE_TAG } from './loup.js';
import { G, settings } from '../core/state.js';
import { PH, PLAYER_DEFS, PW } from '../core/config.js';
import { burst } from '../engine/fx.js';
import { chipsBasic, respawnAt } from './common.js';
import { endGame } from '../game/game.js';
import { fmtCeil } from '../core/util.js';
import { gint, grand } from '../core/rng.js';
import { newPlayer, placeAt } from '../engine/player.js';
import { orbsInit, orbsUpdate } from '../engine/orbs.js';
import { overlapP } from '../engine/geometry.js';
/* ---------------- ÉPERVIER ---------------- */
export const EP_ROUND = 30, EP_MAX_ROUNDS = 10;
const PUSH_T = 10;   // au bout de 10 s de manche, une branche pousse dehors ceux qui sont restés dans le nid de départ
const FALL_T = 0.9;    // durée du retour au centre quand on tombe
const NEVER = 999;    // « jamais attrapé » (pas Infinity : il ne passe pas dans les messages du jeu en ligne)

export const ModeEpervier = {
  // —— fiche du mode (menu, préparation) ——
  id: 'epervier', name: 'Épervier', PUSH_T,
  desc: "Un épervier au milieu, les oiseaux dans un nid (à gauche ou à droite, tiré au sort). Au signal, traversez jusqu'au nid d'en face sans vous faire toucher : chaque oiseau touché devient épervier à son tour. Le dernier oiseau libre gagne.",
  timed: false, maps: ['epervier', 'nuages'], players: { min: 2, max: 6 }, time: 'round',
  rules: () => `L’<b>épervier</b> part du centre. Les oiseaux partent d’un <b>nid</b> (gauche ou droite, tiré au sort) et doivent atteindre le <b>nid d’en face</b> : là, on est à l’abri. Un oiseau touché devient épervier. ${settings.map === 'nuages' ? 'Dans les nuages, on ne peut pas tomber' : 'Dans l’arbre, il n’y a pas de sol : <b>qui tombe est ramené au centre</b>, sur le tronc'}. Au bout de <b>10 s</b>, une <b>branche</b> (ou un <b>nuage</b>) pousse hors du nid ceux qui y sont restés. Les <b>perles</b> mènent d’en bas à en haut. Chaque manche dure 30 s : qui n’est pas arrivé est pris. On repart de l’autre côté à la manche suivante.`,
  // —— déroulement ——
  init() {
    const m = G.map;
    for (let i = 0; i < settings.players; i++) G.players.push(Object.assign(newPlayer(PLAYER_DEFS[i], m.pocketSpots[0]), { hawk: false, origin: false, safe: false, leftPocket: false, caughtRound: NEVER, catches: 0 }));
    const h = G.players[gint(G.players.length)];
    h.hawk = true; h.origin = true; h.caughtRound = 0;
    G.ep = { round: 1, dir: grand() < 0.5 ? 1 : -1, time: settings.epRound, warned: false };   // côté de départ tiré au sort
    this.setupRound();
  },
  setupRound() {
    const m = G.map; let k = 0, r = 0;
    const spots = G.ep.dir > 0 ? m.pocketSpots : m.pocketSpotsR;
    for (const p of G.players) {
      p.safe = false; p.leftPocket = false; p.outT = 99; p.gone = false; p.frozenT = 0; p.immuneT = 0;
      if (p.hawk) { const sp = m.hawkSpots[k++ % m.hawkSpots.length]; placeAt(p, sp.x, sp.y); p.face = -G.ep.dir; }
      else { const sp = spots[r++ % spots.length]; placeAt(p, sp.x, sp.y); p.face = G.ep.dir; }
    }
    G.ep.time = settings.epRound; G.ep.warned = false;
    // branches des nids au repos, branche mouvante en bas de sa course
    for (const side of ['L', 'R']) { const b = m.pushers[side]; b.x = b.rest; }
    if (m.lift) m.lift.t = 0;
    m.orbPairs = G.ep.dir > 0 ? [m.orbSets.L, m.orbSets.R] : [m.orbSets.R, m.orbSets.L];   // la première perle est du côté du départ
    orbsInit(grand(10, 14));
  },
  // entrées des nids : jamais pour les éperviers ; le nid de départ est fermé pendant le compte à rebours, puis se
  // referme derrière chaque oiseau sorti ; le nid d'arrivée se referme derrière chaque oiseau à l'abri.
  gate(side, p) {
    if (p.hawk || !G.ep) return true;
    if (side === (G.ep.dir > 0 ? 'L' : 'R')) return G.state !== 'play' || p.leftPocket;
    return !!p.safe;
  },
  // la planche devant le nid de départ porte les oiseaux, pas les éperviers. Elle reste en place toute la manche (demande de Clément).
  plank: (side, p) => !!G.ep && !p.hawk && side === (G.ep.dir > 0 ? 'L' : 'R'),
  // pendant le compte à rebours, les éperviers sortent du creux du tronc (affichage seulement)
  sink: p => p.hawk && G.map.ep.tree && G.state === 'countdown' ? Math.max(0, Math.min(1, (G.cd - 0.5) / 1.2)) * 34 : 0,
  onStart() { G.banner = { text: G.ep.dir > 0 ? 'Volez jusqu’au nid de droite →' : '← Volez jusqu’au nid de gauche', t: 1.6 }; },
  canMove: () => true,
  canUseOrb: p => !p.hawk,
  onCrush(p) {
    // coincé par la branche : il est mis dehors, juste devant le nid
    if (!p.hawk && !p.leftPocket) { const m = G.map, L = G.ep.dir > 0; placeAt(p, L ? m.ep.out + PW : m.W - m.ep.out - PW, m.L(3)); p.leftPocket = true; return; }
    respawnAt(p, p.hawk || p.leftPocket ? G.map.hawkSpawn : (G.ep.dir > 0 ? G.map.pocketSpots : G.map.pocketSpotsR)[1]);
  },
  // tombé de l'arbre : ramené au centre, sur le tronc (épervier ou oiseau). L'oiseau est protégé un court instant,
  // le temps de repartir ; l'épervier reste figé un peu plus longtemps que lui.
  fell(p) {
    const to = G.map.hawkSpawn, x = p.x + PW / 2, y = p.y + PH;
    p.travel = { t: 0, dur: FALL_T, from: { x, y }, to: { x: to.x, y: to.y }, sx: x, sy: y };
    p.frozenT = p.hawk ? 0.9 : 0.5; p.frozenMax = p.frozenT; p.immuneT = p.hawk ? 0 : 1.3;
  },
  update(dt) {
    const ep = G.ep, m = G.map, W = m.W, { out, inn, gone, push } = m.ep;
    ep.time -= dt;
    for (const p of G.players) if (!p.travel && p.y + PH > m.fallY) this.fell(p);
    for (const p of G.players) {
      if (p.hawk || p.safe || p.travel) continue;
      if (ep.dir > 0 ? p.x >= out - 0.5 : p.x + PW <= W - out + 0.5) { if (!p.leftPocket) p.outT = ep.time; p.leftPocket = true; }
      // passé la planche : les bots ne la comptent plus dans leurs chemins (ils s'y réfugiaient, hors d'atteinte, et la manche se figeait)
      if (p.leftPocket && p.onGround) p.gone = ep.dir > 0 ? p.x > gone : p.x + PW < W - gone;
      if (p.leftPocket && (ep.dir > 0 ? p.x >= W - inn : p.x + PW <= inn)) { p.safe = true; p.nests = (p.nests || 0) + 1; burst(p.x + PW / 2, p.y + PH / 2, [p.color, '#fff']); G.banner = { text: `${p.name} est à l'abri !`, t: 1 }; }
    }
    if (!ep.warned && settings.epRound - ep.time >= PUSH_T - 3 && G.players.some(p => !p.hawk && !p.leftPocket)) { ep.warned = true; G.banner = { text: `Sortez ! ${push} arrive dans 3 s`, t: 1.6 }; }
    for (const h of G.players) {
      if (!h.hawk || h.frozenT > 0 || h.travel) continue;
      for (const p of G.players) {
        if (p.hawk || p.safe || p.travel || !p.leftPocket || p.immuneT > 0 || !overlapP(h, p)) continue;
        p.hawk = true; p.caughtRound = ep.round; h.catches++; p.frozenT = FREEZE_TAG; p.frozenMax = FREEZE_TAG;
        burst(p.x + PW / 2, p.y + PH / 2, [h.color, p.color]);
      }
    }
    orbsUpdate();
    if (ep.time <= 0) {
      for (const p of G.players) if (!p.hawk && !p.safe) { p.hawk = true; p.caughtRound = ep.round; }
      G.banner = { text: 'Trop tard !', t: 1 };
    }
    if (this.checkEnd()) return;
    if (G.players.every(p => p.hawk || p.safe)) {
      if (ep.round >= EP_MAX_ROUNDS) { endGame('Ils ont tenu !'); return; }
      ep.round++; ep.dir = -ep.dir; G.orb = null;
      this.setupRound();
      G.state = 'countdown'; G.cd = 2.6;
    }
  },
  // plus aucun oiseau libre : la partie est finie, quel que soit le moment où le dernier a été pris
  checkEnd() { if (G.players.some(p => !p.hawk)) return false; endGame('Tous attrapés !'); return true; },
  isWolf: p => p.hawk,
  cdText: () => G.ep.round === 1 ? [`L'épervier : ${G.players.find(p => p.origin).name} · départ ${G.ep.dir > 0 ? 'à gauche' : 'à droite'}`, G.players.find(p => p.origin).color] : [`Manche ${G.ep.round} : départ ${G.ep.dir > 0 ? 'à gauche' : 'à droite'}`, '#fff'],
  center: () => ({ text: G.state === 'countdown' ? `Manche ${G.ep.round}` : fmtCeil(G.ep.time), low: G.state === 'play' && G.ep.time <= 8 }),
  chips: () => chipsBasic(p => ({ hot: p.hawk, val: p.hawk ? (p.origin ? `${p.catches} prise${p.catches > 1 ? 's' : ''}` : 'épervier') : (p.safe ? 'à l’abri' : 'en vol') })),
  // points de ligue : prises (tous) ; manche où tout le monde est pris (épervier du début) ou nids rejoints (les autres)
  stats: p => p.origin ? [p.catches, 1, G.players.every(q => q.hawk) ? G.ep.round : 0] : [p.catches, 0, p.nests || 0],
  results() {
    const free = G.players.filter(p => !p.hawk);
    // tout le monde pris dès la première manche : c'est l'épervier qui gagne (sinon le « vainqueur » était un oiseau attrapé en dix secondes)
    const eclair = !free.length && G.ep.round === 1;
    const arr = [...G.players].sort((a, b) => (eclair ? b.origin - a.origin : 0) || (b.caughtRound - a.caughtRound) || (b.catches - a.catches));
    const top = arr[0];
    const title = free.length ? (free.length === 1 ? `${free[0].name} gagne !` : 'Les oiseaux ont tenu !') : (top.origin ? `${top.name} (épervier) gagne !` : `${top.name} gagne !`);
    return { winners: free.length ? free : [top], title, color: free.length > 1 ? '#fff' : top.color, sub: free.length ? `${G.ep.round} manches` : eclair ? 'Tout le monde attrapé dès la première manche' : 'Dernier oiseau attrapé en premier dans le classement',
      rows: arr.map(p => ({ p, tag: p.origin ? 'ÉPERVIER' : '', txt: p.origin ? `${p.catches} prise${p.catches > 1 ? 's' : ''}` : (p.caughtRound === NEVER ? 'jamais attrapé' : `attrapé à la manche ${p.caughtRound}`) })) };
  },
};
