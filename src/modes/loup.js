import { G, settings } from '../core/state.js';
import { PH, PLAYER_DEFS, PW } from '../core/config.js';
import { burst } from '../engine/fx.js';
import { chipsBasic, respawnAt } from './common.js';
import { endGame } from '../game/game.js';
import { fmtCeil, fmtFloor, rand, shuffle } from '../core/util.js';
import { newPlayer } from '../engine/player.js';
import { orbsInit, orbsUpdate } from '../engine/orbs.js';
import { overlapP } from '../engine/geometry.js';
/* =========================================================
   MODES DE JEU
   Chaque mode fournit : init, onStart, update, canMove, speed,
   canUseOrb, onCrush, chips (HUD), center (HUD), cdText, results
   ========================================================= */
export const FREEZE_TAG = 1.0, IMMUNE_TAG = 1.8, WOLF_START = 1.5;

/* ---------------- LOUP ---------------- */
export const ModeLoup = {
  // —— fiche du mode (menu, préparation) ——
  id: 'loup', name: 'Loup',
  desc: "Le loup chasse les autres : un contact et c'est l'autre qui devient loup. À la fin du temps, celui qui a été loup le moins longtemps gagne. Les perles téléportent ; les plantes cachent.",
  timed: true, maps: ['epave', 'favelas'], players: { min: 2, max: 4 }, time: 'duration',
  rules: () => `Le <b>loup</b> porte une flèche rouge : touche un autre joueur pour lui passer le rôle. Le joueur touché est figé une seconde. Les <b>perles</b> vont par paire et te téléportent ; ${settings.map === 'epave' ? 'le <b>coffre</b> te propulse en haut de l’épave' : 'la <b>rivière</b> te propulse sur les toits'}. Le moins longtemps loup gagne.`,
  // —— déroulement ——
  init() {
    const m = G.map, sp = shuffle(m.spawns);
    for (let i = 0; i < settings.players; i++) G.players.push(Object.assign(newPlayer(PLAYER_DEFS[i], sp[i]), { wolfTime: 0, tags: 0 }));
    G.wolf = G.players[Math.floor(Math.random() * G.players.length)];
    G.wolfColor = G.wolf.color;
    G.time = settings.duration;
    orbsInit(rand(14, 20));
  },
  onStart() { G.wolf.frozenT = WOLF_START; G.wolf.frozenMax = WOLF_START; G.banner = { text: "C'est parti !", t: 1 }; },
  canMove: () => true,
  speed: () => 1,   // le loup court à la même vitesse que les autres
  canUseOrb: () => true,
  onCrush(p) { respawnAt(p, G.map.spawns[Math.floor(Math.random() * G.map.spawns.length)]); },
  update(dt) {
    G.time -= dt; G.wolf.wolfTime += dt;
    const w = G.wolf;
    if (w.frozenT <= 0 && !w.travel) for (const p of G.players) {
      if (p !== w && !p.travel && p.immuneT <= 0 && overlapP(w, p)) {
        G.wolf = p; G.wolfColor = p.color; p.frozenT = FREEZE_TAG; p.frozenMax = FREEZE_TAG; w.immuneT = IMMUNE_TAG; w.tags++;
        burst((w.x + p.x) / 2 + PW / 2, (w.y + p.y) / 2 + PH / 2, [w.color, p.color]);
        break;
      }
    }
    orbsUpdate();
    if (G.time <= 0) { G.time = 0; endGame('Temps écoulé !'); }
  },
  isWolf: p => p === G.wolf,
  cdText: () => [`Le loup : ${G.wolf.name}`, G.wolf.color],
  center: () => ({ text: fmtCeil(G.time), low: G.time <= 10 }),
  chips: () => chipsBasic(p => ({ hot: p === G.wolf, val: fmtFloor(p.wolfTime) })),
  results() {
    const arr = [...G.players].sort((a, b) => (a.wolfTime - b.wolfTime) || ((a === G.wolf) - (b === G.wolf)));
    return { winners: [arr[0]], title: `${arr[0].name} gagne !`, color: arr[0].color, sub: 'Le moins longtemps loup l’emporte',
      rows: arr.map(p => ({ p, tag: p === G.wolf ? 'LOUP À LA FIN' : '', txt: `${fmtFloor(p.wolfTime)} en loup · ${p.tags} touche${p.tags > 1 ? 's' : ''}` })) };
  },
};
