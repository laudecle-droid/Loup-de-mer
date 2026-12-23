import { FREEZE_TAG } from './loup.js';
import { G, settings } from '../core/state.js';
import { PH, PLAYER_DEFS, PW, U, WT } from '../core/config.js';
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
const PUSH_T = 10;   // au bout de 10 s de manche, la niche de départ se vide : marches rentrées, puis le bloc pousse

export const ModeEpervier = {
  // —— fiche du mode (menu, préparation) ——
  id: 'epervier', name: 'Épervier', PUSH_T,
  desc: "Un épervier au centre, les oiseaux dans une niche (à gauche ou à droite, tiré au sort). Au signal, traversez jusqu'à la niche d'en face sans vous faire toucher : chaque oiseau touché devient épervier à son tour. Pas question de camper : au bout de 10 s, un bloc vide la niche. Le dernier oiseau libre gagne.",
  timed: false, maps: ['epervier'], players: { min: 2, max: 6 }, time: 'round',
  rules: () => `L’<b>épervier</b> part du nid au centre. Les oiseaux partent d’une <b>niche</b> (gauche ou droite, tirée au sort), qui a deux sorties : en bas et en haut. Il faut atteindre la <b>niche d’en face</b> : là, on est à l’abri. Un oiseau touché devient épervier. Au bout de <b>10 s</b>, les marches de la niche de départ rentrent dans le mur et un <b>bloc</b> pousse dehors ceux qui y sont restés. De chaque côté, une plateforme <b>descend</b> peu à peu vers la sortie du haut. Une paire de <b>perles</b> relie le haut de la niche de départ au bas de l’arrivée. Chaque manche dure 30 s : qui n’est pas arrivé est pris. On repart de l’autre côté à la manche suivante.`,
  // —— déroulement ——
  init() {
    const m = G.map;
    for (let i = 0; i < settings.players; i++) G.players.push(Object.assign(newPlayer(PLAYER_DEFS[i], m.pocketSpots[0]), { hawk: false, origin: false, safe: false, leftPocket: false, caughtRound: Infinity, catches: 0 }));
    const h = G.players[gint(G.players.length)];
    h.hawk = true; h.origin = true; h.caughtRound = 0;
    G.ep = { round: 1, dir: grand() < 0.5 ? 1 : -1, time: settings.epRound, warned: false };   // côté de départ tiré au sort
    this.setupRound();
  },
  setupRound() {
    const m = G.map; let k = 0, r = 0;
    const spots = G.ep.dir > 0 ? m.pocketSpots : m.pocketSpotsR;
    for (const p of G.players) {
      p.safe = false; p.leftPocket = false; p.frozenT = 0; p.immuneT = 0;
      if (p.hawk) { placeAt(p, m.hawkSpawn.x + (k % 2 ? 1 : -1) * Math.ceil(k / 2) * 40, m.hawkSpawn.y); p.face = -G.ep.dir; k++; }
      else { const sp = spots[r++ % spots.length]; placeAt(p, sp.x, sp.y); p.face = G.ep.dir; }
    }
    G.ep.time = settings.epRound; G.ep.warned = false;
    // niches remises en état : marches sorties, blocs au repos, plateforme qui descend remise en haut
    for (const side of ['L', 'R']) { for (const st of m.steps[side]) { st.off = false; st.shake = 0; } const b = m.pushers[side]; b.x = b.rest; }
    for (const l of m.lifts || []) l.y = l.topY;
    if (m.orbSets) m.orbPairs = [m.orbSets[G.ep.dir > 0 ? 'L' : 'R']];   // la paire de perles du côté de départ
    orbsInit(grand(10, 14));
  },
  // portes : le côté de départ est fermé pendant le compte à rebours, puis se
  // referme derrière chaque oiseau sorti ; les éperviers n'entrent jamais.
  // Les manches alternent : gauche → droite, puis droite → gauche.
  gate(side, p) {
    if (p.hawk || !G.ep) return true;
    if (side === (G.ep.dir > 0 ? 'L' : 'R')) return G.state !== 'play' || p.leftPocket;
    return false;
  },
  onStart() { G.banner = { text: G.ep.dir > 0 ? 'Volez jusqu’à la niche de droite →' : '← Volez jusqu’à la niche de gauche', t: 1.6 }; },
  canMove: () => true,
  canUseOrb: p => !p.hawk,
  onCrush(p) {
    // coincé par le bloc contre le mur de la niche : il est mis dehors, devant la sortie du bas
    if (!p.hawk && !p.leftPocket) { const m = G.map, L = G.ep.dir > 0; placeAt(p, L ? U + PW : m.W - U - PW, m.L(3)); p.leftPocket = true; return; }
    respawnAt(p, p.hawk ? G.map.hawkSpawn : (G.ep.dir > 0 ? G.map.pocketSpots : G.map.pocketSpotsR)[1]);
  },
  update(dt) {
    const ep = G.ep, m = G.map, W = m.W;
    ep.time -= dt;
    for (const p of G.players) {
      if (p.hawk || p.safe) continue;
      const cx = p.x + PW / 2;
      if (!p.travel && (ep.dir > 0 ? cx > U + 4 : cx < W - U - 4)) p.leftPocket = true;
      if (p.leftPocket && !p.travel && (ep.dir > 0 ? p.x >= W - U + WT : p.x + PW <= U - WT)) { p.safe = true; burst(p.x + PW / 2, p.y + PH / 2, [p.color, '#fff']); G.banner = { text: `${p.name} est à l'abri !`, t: 1 }; }
    }
    this.niche(dt);
    for (const h of G.players) {
      if (!h.hawk || h.frozenT > 0 || h.travel) continue;
      for (const p of G.players) {
        if (p.hawk || p.safe || p.travel || !p.leftPocket || p.immuneT > 0 || !overlapP(h, p)) continue;
        p.hawk = true; p.caughtRound = ep.round; h.catches++; p.frozenT = FREEZE_TAG; p.frozenMax = FREEZE_TAG;
        burst(p.x + PW / 2, p.y + PH / 2, [h.color, p.color]);
      }
    }
    orbsUpdate();
    const runners = G.players.filter(p => !p.hawk);
    if (!runners.length) { endGame('Tous attrapés !'); return; }
    if (ep.time <= 0) {
      for (const p of runners) if (!p.safe) { p.hawk = true; p.caughtRound = ep.round; }
      G.banner = { text: 'Trop tard !', t: 1 };
      if (!G.players.some(p => !p.hawk)) { endGame('Tous attrapés !'); return; }
    }
    if (G.players.every(p => p.hawk || p.safe)) {
      if (ep.round >= EP_MAX_ROUNDS) { endGame('Ils ont tenu !'); return; }
      ep.round++; ep.dir = -ep.dir; G.orb = null;
      this.setupRound();
      G.state = 'countdown'; G.cd = 2.6;
    }
  },
  // Anti-camping : à 7 s, les marches de la niche de départ tremblent (« Sortez ! ») ; à 10 s, elles rentrent
  // dans le mur et tout le monde tombe au sol de la niche ; à 10,5 s, le bloc avance et pousse dehors par la sortie du bas.
  niche(dt) {
    const ep = G.ep, m = G.map, side = ep.dir > 0 ? 'L' : 'R', since = settings.epRound - ep.time;
    const inside = G.players.filter(p => !p.hawk && !p.safe && !p.leftPocket && !p.travel);
    const steps = m.steps[side];
    if (since >= PUSH_T - 3 && since < PUSH_T) {
      for (const st of steps) st.shake = Math.sin(since * 50) * 1.5;
      if (!ep.warned && inside.length) { ep.warned = true; G.banner = { text: 'Sortez ! La niche se vide dans 3 s', t: 1.6 }; }
    }
    if (since >= PUSH_T && !steps[0].off) {
      for (const st of steps) { st.off = true; st.shake = 0; }
      for (const p of G.players) if (p.ground && steps.includes(p.ground.s)) { p.onGround = false; p.ground = null; }
    }
    // le bloc arrivé contre les portes : un dernier coup pour sortir ceux qui sont encore dans l'embrasure
    const b = m.pushers[side], shut = side === 'L' ? b.x >= b.out - 2 : b.x <= b.out + 2;
    if (shut) for (const p of inside) p.kbVx = (side === 'L' ? 1 : -1) * 420;
  },
  isWolf: p => p.hawk,
  cdText: () => G.ep.round === 1 ? [`L'épervier : ${G.players.find(p => p.origin).name} · départ ${G.ep.dir > 0 ? 'à gauche' : 'à droite'}`, G.players.find(p => p.origin).color] : [`Manche ${G.ep.round} : départ ${G.ep.dir > 0 ? 'à gauche' : 'à droite'}`, '#fff'],
  center: () => ({ text: G.state === 'countdown' ? `Manche ${G.ep.round}` : fmtCeil(G.ep.time), low: G.state === 'play' && G.ep.time <= 8 }),
  chips: () => chipsBasic(p => ({ hot: p.hawk, val: p.hawk ? (p.origin ? `${p.catches} prise${p.catches > 1 ? 's' : ''}` : 'épervier') : (p.safe ? 'à l’abri' : 'en vol') })),
  results() {
    const free = G.players.filter(p => !p.hawk);
    const arr = [...G.players].sort((a, b) => (b.caughtRound - a.caughtRound) || (b.catches - a.catches));
    const top = arr[0];
    const title = free.length ? (free.length === 1 ? `${free[0].name} gagne !` : 'Les oiseaux ont tenu !') : (top.origin ? `${top.name} (épervier) gagne !` : `${top.name} gagne !`);
    return { winners: free.length ? free : [top], title, color: free.length > 1 ? '#fff' : top.color, sub: free.length ? `${G.ep.round} manches` : 'Dernier oiseau attrapé en premier dans le classement',
      rows: arr.map(p => ({ p, tag: p.origin ? 'ÉPERVIER' : '', txt: p.origin ? `${p.catches} prise${p.catches > 1 ? 's' : ''}` : (p.caughtRound === Infinity ? 'jamais attrapé' : `attrapé à la manche ${p.caughtRound}`) })) };
  },
};
