import { G } from '../core/state.js';
import { PH, PLAYER_DEFS, PW } from '../core/config.js';
import { burst } from '../engine/fx.js';
import { chipsBasic, respawnAt } from './common.js';
import { circleRect, overlapP, rectTouch } from '../engine/geometry.js';
import { clamp } from '../core/util.js';
import { endGame } from '../game/game.js';
import { gint } from '../core/rng.js';
import { newPlayer } from '../engine/player.js';
import { parcoursNow } from '../account/points.js';
/* ---------------- PARCOURS ---------------- */
export let parcoursMouse = gint(2);

export const ModeParcours = {
  // —— fiche du mode (menu, préparation) ——
  id: 'parcours', name: 'Parcours',
  desc: "Le chat et la souris, à 2. La souris doit atteindre la perle en haut à droite (levier, trappe, pics, boules) puis rentrer : si le chat la touche avant, il gagne.",
  timed: false, maps: ['parcours'], players: { min: 2, max: 2 }, time: null,
  roleName: i => i === parcoursMouse ? 'la souris' : 'le chat',
  skinFor: i => i === parcoursMouse ? 'mouse' : 'cat',
  rules: () => `La <b>souris</b> part en haut à gauche, le <b>chat</b> en bas avec 2 s de retard. La souris doit tirer le <b>levier</b> au fond du couloir : le chat est figé 3 s, la trappe entre les pics s’ouvre, le passage tout en bas du grand mur s’ouvre, et la passerelle du milieu tombe. Passe sous les pics (ou par la trappe), monte par les <b>hachures</b> (le chat passe au travers) et touche la <b>perle</b>.`,
  // —— déroulement ——
  init() {
    const m = G.map;
    for (let i = 0; i < 2; i++) {
      const mouse = i === parcoursMouse;
      G.players.push(Object.assign(newPlayer(PLAYER_DEFS[i], mouse ? m.start : m.catSpawn), { role: mouse ? 'mouse' : 'cat' }));
    }
    G.mouse = G.players.find(p => p.role === 'mouse'); G.cat = G.players.find(p => p.role === 'cat');
    G.mouse.face = 1; G.cat.face = 1;
    G.won = null; G.goalTaken = false;
  },
  onStart() { G.cat.frozenT = 2; G.cat.frozenMax = 2; G.banner = { text: 'Cours, petite souris !', t: 1.2 }; },
  canMove: () => true,
  canUseOrb: () => false,
  onCrush(p) { respawnAt(p, G.map.respawn, 0.8); },
  update(dt) {
    const m = G.map;
    for (const b of m.balls) { b.x += b.v * dt; if (b.x < b.x0 + b.r || b.x > b.x1 - b.r) { b.v = -b.v; b.x = clamp(b.x, b.x0 + b.r, b.x1 - b.r); } }
    // les plateformes hachurées deviennent solides pour la souris une fois franchies (entièrement : à un demi-pixel près, elle était projetée sur le côté, dans les pics) ; le chat, lui, passe toujours au travers
    const mo0 = G.mouse;
    for (const s of G.solids) if (s.kind === 'oneway' && !s.solidFor.has(mo0) && !mo0.travel && mo0.y + PH <= s.y && mo0.x + PW > s.x && mo0.x < s.x + s.w) s.solidFor.add(mo0);
    for (const p of G.players) {
      if (p.travel) continue;
      let hurt = m.hazards.some(h => rectTouch(p, h)) || m.balls.some(b => circleRect(b.x, b.y, b.r, p));
      if (hurt) respawnAt(p, m.respawn, 0.8);
    }
    const mo = G.mouse, ca = G.cat;
    if (!G.trapOpen && !mo.travel && rectTouch(mo, { x: m.lever.x - 16, y: m.lever.y - 40, w: 32, h: 40 })) {
      G.trapOpen = true; m.lever.on = true; ca.frozenT = 3; ca.frozenMax = 3;
      G.banner = { text: 'Trappe ouverte ! La passerelle tombe : retour par le bas', t: 1.8 };
      for (const s of G.solids) if (s.kind === 'trap') s.anim = 1;
      for (const p of G.players) if (p.ground && p.ground.s && p.ground.s.kind === 'trap') { p.onGround = false; p.ground = null; }
    }
    if (!G.goalTaken && !mo.travel && circleRect(m.goal.x, m.goal.y - 26, 16, mo)) {
      G.goalTaken = true;
      mo.travel = { t: 0, dur: 1.1, from: { x: m.goal.x, y: m.goal.y }, to: { x: m.start.x, y: m.start.y }, sx: mo.x + PW / 2, sy: mo.y + PH, done: () => { G.won = 'mouse'; endGame('La souris est rentrée !'); } };
    }
    if (!mo.travel && !ca.travel && ca.frozenT <= 0 && mo.immuneT <= 0 && overlapP(mo, ca)) {
      G.won = 'cat'; burst(mo.x + PW / 2, mo.y + PH / 2, [ca.color, mo.color]); endGame('Attrapée !');
    }
  },
  isWolf: () => false,
  cdText: () => [`Souris : ${G.mouse.name}  ·  Chat : ${G.cat.name}`, '#fff'],
  center: () => ({ text: G.goalTaken ? 'Retour !' : (G.trapOpen ? 'Trappe ouverte' : 'Levier ?'), low: false, sub: G.state === 'play' ? (q => `Chat ${q.cat} pts · Souris ${q.mouse} pts`)(parcoursNow(G.elapsed)) : '' }),
  chips: () => chipsBasic(p => ({ hot: p.role === 'cat', val: p.role === 'cat' ? 'chat' : 'souris' })),
  stats: p => [0, p.role === 'mouse' ? 1 : 0, Math.floor(G.elapsed)],   // points de ligue : souris ou chat, secondes jouées
  results() {
    if (!G.swapped) { G.swapped = true; parcoursMouse = 1 - parcoursMouse; } // on échange les rôles pour la partie suivante
    const w = G.won === 'mouse' ? G.mouse : G.cat, l = w === G.mouse ? G.cat : G.mouse;
    return { winners: [w], title: `${w.role === 'mouse' ? 'La souris' : 'Le chat'} gagne !`, color: w.color, sub: `${w.name} gagne · on échange les rôles en rejouant`,
      rows: [{ p: w, tag: w.role === 'cat' ? 'CHAT' : 'SOURIS', txt: `vainqueur en ${Math.floor(G.elapsed)} s` }, { p: l, tag: '', txt: l.role === 'cat' ? 'chat' : 'souris' }] };
  },
};
