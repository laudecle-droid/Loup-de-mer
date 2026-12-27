import { G, settings } from '../core/state.js';
import { MIS, dig, initMissions, stepMissions } from './deneige-missions.js';
import { NET } from '../net/session.js';
import { PH, PLAYER_DEFS, PW, RUN, U } from '../core/config.js';
import { STEP_X, drawSnow, snowH } from '../maps/cour.js';
import { T } from '../game/loop.js';
import { addPart } from '../engine/fx.js';
import { chipsBasic, respawnAt } from './common.js';
import { drawBall, drawDark, drawFete, drawFly, drawFox, drawGot, drawHidden, drawLife, drawMen, drawMission, drawPlow, drawSleigh, drawSlide, drawStars, drawStorm, drawTracks, drawYeti } from './deneige-vie.js';
import { drawBalls, initBalls, stepBalls } from './deneige-boules.js';
import { drawCarry } from './deneige-porter.js';
import { drawLuck, initTarget, stepTarget } from './deneige-cible.js';
import { drawSpade } from '../cosmetics/extras.js';
import { drawStep, nextStep, skipSteps, stepSteps, stepTxt } from './deneige-paliers.js';
import { endGame } from '../game/game.js';
import { fallRate, kgRate, stepEvents, windDrag } from './deneige-events.js';
import { fmtCeil, fmtFloor } from '../core/util.js';
import { gameLook } from '../cosmetics/looks.js';
import { gint, grand } from '../core/rng.js';
import { mine } from '../game/sounds.js';
import { newPlayer } from '../engine/player.js';
import { saveYard, snowBest, snowBook, snowTotal } from '../core/storage.js';
/* =========================================================
   DÉNEIGEUSE — mode exclusif de Noël : la neige qui monte, la pelle, les kilos. Objets cachés et missions : deneige-missions.js.
   G.fall : neige tombée depuis le début ; G.sn[k][i] : retard de la colonne i de la surface k sur cette neige (seules les colonnes pelletées changent).
   ========================================================= */
const FALL = 1.5, DIG = 190, KG = 1 / 260;   // px de neige par seconde ; px enlevés par seconde sous la pelle ; px² -> kg
export const kgTxt = v => v >= 1000 ? `${(v / 1000).toFixed(v < 1e4 ? 2 : 1).replace('.', ',')} t` : `${Math.floor(v)} kg`;
const all = () => G.players.reduce((a, p) => a + p.kg, 0);
export const ModeDeneige = {
  act: true,   // un bouton pour lancer des boules de neige
  id: 'deneige', name: 'Déneigeuse', exclu: 'Mode exclusif de Noël',
  // deux façons de jouer, bien séparées. Balade : missions, surprises, paliers, à son rythme. Course (snowT, en secondes) : la neige et les boules
  // de neige, rien d'autre ; aucune annonce ne vient couvrir l'écran
  get desc() { return ModeDeneige.descOf(settings); },
  descOf: o => o.snowT ? 'La course : ramasse plus de neige que les autres avant la fin du temps. Pas de mission ni de surprise, juste ta pelle et tes boules de neige.' : 'La balade : la neige ne s’arrête jamais de tomber sur la cour. Pellette à ton rythme. De temps en temps, quelqu’un a besoin de toi.',
  timed: false, maps: ['cour'], players: { min: 1, max: 6 }, time: 'neige',
  calm: true,   // pas de tournoi ; on arrive toujours sans bot, à chacun d'en ajouter
  free: () => !settings.snowT,   // balade : sans fin, le joueur décide quand s'arrêter, et les points se comptent au fil de l'eau
  rules: () => 'Marche ou cours : ta <b>pelle</b> ramasse la neige devant toi, toute seule. Elle retombe sans arrêt, au sol, sur les toits, sur la voiture et dans la cabane. Chaque kilo compte. Le bouton rond (flèche du bas ou S au clavier, X à la manette) lance une <b>boule de neige</b> droit devant toi, et plus tu le gardes appuyé, plus elle va loin : elle fige un instant celui qu’elle touche.' + (settings.snowT ? ' <b>Celui qui a ramassé le plus de neige à la fin du temps gagne</b> : pas de mission, pas d’objet à trouver.' : ' De temps en temps, une <b>mission</b> : trouve ce qu’il faut sous la neige, et <b>rapporte-le au bon endroit</b>. En balade, une petite <b>cible</b> se cache sur un mur : en plein centre, ta chance de trouver des objets précieux augmente. De rares objets perdus valent de 1 à 5 points.'),
  init() {
    const m = G.map; for (let i = 0; i < settings.players; i++) G.players.push(Object.assign(newPlayer(PLAYER_DEFS[i], m.spawns[i]), { kg: 0, dig: 0, found: 0, val: 0 }));
    G.fall = 0; G.capK = 1; G.capT = 0; G.quake = 0; G.pal = 0; G.stp = null; G.note = ''; G.noteT = 0; G.sn = m.snow.map((s, k) => { const a = grand(0, 6), b = grand(0, 6); return Array.from({ length: s.n }, (_, i) => Math.round(s.cap * (.66 + .2 * Math.sin(i * .11 + a) + .08 * Math.sin(i * .27 + b)) + (k ? 0 : 1))); });
    G.left = settings.snowT || 0; G.base = 0; initMissions(); initBalls(); initTarget(); G.kept = 0; if (alone()) restoreYard(); if (G.left && G.players.length === 1) G.rec = snowBook().bests?.[settings.snowT] || 0;
  },
  onStart() { G.banner = { text: G.left ? G.players.length > 1 ? 'Le plus de neige !' : `${['', 'Une minute', 'Deux minutes', 'Trois minutes'][G.left / 60]} !` : 'À la pelle !', t: 1 }; },
  drag: windDrag,
  canMove: () => true, canUseOrb: () => false,
  onCrush(p) { respawnAt(p, G.map.spawns[gint(G.map.spawns.length)]); },
  update(dt) {
    G.fall += FALL * (settings.snowT ? 1.6 : fallRate()) * (1 + G.players.reduce((a, p, i) => a + (i ? p.bot ? .3 : .45 : 0), 0)) * dt; const S = G.map.snow;
    for (const p of G.players) {
      p.dig = Math.max(0, p.dig - dt * 5); if (!p.onGround || p.fox > 0 || Math.abs(p.mvx) < 30) continue;
      const d = Math.sign(p.mvx), x = p.x + PW / 2, a = Math.min(x + d * 4, x + d * 34), b = Math.max(x + d * 4, x + d * 34), foot = p.y + PH; let got = 0;
      S.forEach((s, k) => {
        if (b < s.x1 || a > s.x2) return; const w = (s.x2 - s.x1) / s.n; if (Math.abs(s.y1 + (s.y2 - s.y1) * (Math.max(s.x1, Math.min(s.x2, x)) - s.x1) / (s.x2 - s.x1) - foot) > 14) return;
        for (let i = Math.max(0, Math.floor((a - s.x1) / w)); i <= Math.min(s.n - 1, Math.floor((b - s.x1) / w)); i++) { const h = snowH(s, G.sn[k][i]); if (h < .8) continue; const c = Math.min(h, DIG * dt * (1 + Math.max(0, h - 40) / 45)); G.sn[k][i] = Math.round((h - c - G.fall) * 100) / 100; got += c * w; }
        dig(p, k, Math.max(0, Math.floor((a - s.x1) / w)), Math.min(s.n - 1, Math.floor((b - s.x1) / w)));
      });
      if (got > .5) { p.kg += got * KG * kgRate(); p.dig = Math.min(1, p.dig + got * .02); if (Math.random() < dt * 34) for (let i = 0; i < 2; i++) addPart({ kind: 'spark', x: x + d * 34, y: foot - 14 - Math.random() * 12, vx: -d * (10 + Math.random() * 120), vy: -120 - Math.random() * 130, life: 0, max: .35 + Math.random() * .35, r: 2 + Math.random() * 2.6, col: '#fff' }); }
    }
    stepBalls(dt);
    if (settings.snowT) { G.left = Math.max(0, G.left - dt); if (!G.left) { G.noteT = 0; endGame('Pelles levées !'); return; } } else { stepMissions(dt); stepEvents(dt); stepTarget(dt); if (alone() && (G.saveT = (G.saveT || 0) + dt) > 5) { G.saveT = 0; keepYard(); keepKilos(); } stepSteps(dt, all()); }
    G.noteT = Math.max(0, (G.noteT || 0) - dt);
  },
  isWolf: () => false,
  cdText: () => ['Déneigeuse', '#fff'],
  center: () => { if (settings.snowT) return { text: fmtCeil(G.left), low: G.left < 10, sub: G.players.length > 1 ? '' : `${kgTxt(all())}${G.rec ? ` · record ${kgTxt(G.rec)}` : ''}` }; const n = nextStep(); return { text: kgTxt(all()), sub: G.mis || G.win || (G.ev && G.ev.t < 5 && !G.ev.out) ? '' : G.noteT > 0 ? G.note : n ? `Prochain palier : ${n[1]} (${stepTxt(n[0])})` : '' }; },
  chips: () => G.players.length > 1 ? chipsBasic(p => ({ val: kgTxt(p.kg) })) : [],
  stats: p => [Math.round(p.kg), 0, G.w.done],
  results() {
    const tot = keepKilos(), arr = [...G.players].sort((a, b) => b.kg - a.kg), one = arr.length === 1, k = p => Math.round(p.kg), win = arr.filter(p => k(p) === k(arr[0])), now = arr[0].kg - (G.base || 0), miss = G.w.done ? `${G.w.done} mission${G.w.done > 1 ? 's' : ''} · ` : '';
    let sub = `${miss}${fmtFloor(G.elapsed)} de pelle. La neige, elle, continue de tomber…`; if (one && G.base) sub = `${miss}${fmtFloor(G.elapsed)} de pelle · ${kgTxt(tot)} en tout. Ta cour t’attend comme tu la laisses.`;
    if (settings.snowT) { sub = `En ${['', 'une minute', 'deux minutes', 'trois minutes'][settings.snowT / 60]}`; if (one) { if (G.recOld === undefined) G.recOld = snowBest(settings.snowT, k(arr[0])); sub = k(arr[0]) > G.recOld ? (G.recOld ? `Nouveau record ! L’ancien : ${kgTxt(G.recOld)}` : 'Ton premier record !') : `Ton record : ${kgTxt(G.recOld)}`; } }
    else if (alone()) keepYard();
    if (tot > 0 && !sub.includes('en tout')) sub = sub.replace(' La neige, elle, continue de tomber…', '').replace(/\.$/, '') + ` · ${kgTxt(tot)} en tout`;
    const group = !settings.snowT && !one;   // balade à plusieurs : on a pelleté ensemble, seul le total compte (choix de Clément)
    if (group) sub = `${kgTxt(all())} de neige à vous ${['', '', 'deux', 'trois', 'quatre', 'cinq', 'six'][arr.length]} · ${miss}${fmtFloor(G.elapsed)} de pelle`;
    const own = G.players.filter((p, i) => mine(i) && !p.bot), bag = settings.snowT || !own.length ? null : { kg: Math.max(0, own.reduce((a, p) => a + p.kg, 0) - (G.base || 0)), done: G.w.done, finds: own.flatMap(p => p.finds || []) };
    return { bag, group, flop: group, winners: group ? G.players.slice() : win, title: !settings.snowT ? 'Belle balade !' : one ? `${kgTxt(now)} de neige !` : `${arr[0].name} a le plus pelleté !`, color: group ? '#8fe3ff' : arr[0].color, sub, rows: arr.map(p => ({ p, k: k(p), txt: kgTxt(one ? now : p.kg), tag: p.found ? `${p.found} objet${p.found > 1 ? 's' : ''}` : '' })) };
  },
  drawBehind(c) { drawFete(c); drawYeti(c); drawPlow(c); drawSleigh(c); },
  drawWorld(c) { drawLife(c); drawSnow(c, false); drawTracks(c); drawHidden(c); drawMen(c); drawStars(c); },
  // par-dessus les joueurs : la pelle, puis un filet de neige où l'on s'enfonce
  drawFront(c) { for (const p of G.players) if (!p.out && !(p.fox > 0)) shovel(c, p); drawFox(c); drawBall(c); drawSnow(c, true); drawSlide(c); drawCarry(c); drawFly(c); drawBalls(c); },
  drawScreen(c) { if (settings.snowT) return; drawDark(c); drawStorm(c); drawMission(c); drawLuck(c); drawGot(c); drawStep(c); },
};
// Balade, seul sur cet écran : la cour reste comme on l'a laissée (neige, missions faites, kilos), gardée sur l'appareil
const alone = () => G.players.length === 1 && !G.net && !settings.snowT && !settings.demo && !NET.watch;
export function keepYard() { const W = G.w; saveYard({ v: 1, at: Date.now(), kg: Math.round(G.players[0].kg * 10) / 10, pal: G.pal, sn: G.sn.map((l, k) => l.map(v => Math.round(snowH(G.map.snow[k], v)))), w: { ...W, car: 0, door: 0, done: 0, cuts: 0, tree: 5 }, dry: G.dry, last: G.misLast, todo: G.kite ? [...G.todo, 'cerf'] : G.mis && !MIS[G.mis.k].big ? [...G.todo, G.mis.k] : G.todo }); }
// les kilos de cette partie, ajoutés à ceux d'avant (seulement ce qui ne l'a pas encore été) ; mine : les joueurs de cet appareil
function keepKilos() { if (settings.demo || NET.watch) return 0; const me = G.players.filter((p, i) => mine(i) && !p.bot), now = me.reduce((a, p) => a + p.kg, 0) - (G.base || 0), add = now - (G.kept || 0); G.kept = Math.max(G.kept || 0, now); return snowTotal(add); }
function restoreYard() {
  G.players[0].kg = G.base = snowTotal(0); skipSteps(G.base);
  const y = snowBook().cour, S = G.map.snow; if (!y || y.v !== 1 || !Array.isArray(y.sn) || y.sn.length !== S.length || y.sn.some((l, k) => !Array.isArray(l) || l.length !== S[k].n)) return;
  const more = Math.min(16, Math.max(0, Date.now() - y.at) / 6e5);   // il a un peu neigé pendant l'absence
  G.sn = y.sn.map((l, k) => l.map(v => Math.min(S[k].cap, Math.max(0, +v || 0) + more))); G.todo = (Array.isArray(y.todo) ? y.todo : []).filter(k => MIS[k] && !MIS[k].big); G.dry = Math.max(0, Math.min(200, y.dry | 0)); G.misLast = typeof y.last === 'string' ? y.last : ''; G.turn = gint(4);   // la partie ne commence jamais pareil : mission, surprise ou grand moment
  const w = y.w || {}; Object.assign(G.w, { snow: [0, 1, 2, 3, 4].map(i => w.snow && w.snow[i] ? 1 : 0), birds: w.birds ? 1 : 0, post: w.post ? 1 : 0, cat: w.cat === 3 ? 3 : 0, gifts: Math.max(0, Math.min(6, w.gifts | 0)) });
}
// la pelle, tenue à deux mains : lame au ras du sol en marchant, posée sur l'épaule en l'air
export function shovel(c, p) {
  const x = (p.rx ?? p.x) + PW / 2, y = (p.ry ?? p.y) + PH, f = p.face || 1, run = Math.min(1, Math.abs(p.mvx) / RUN), air = !p.onGround;
  c.save(); c.translate(x, y); c.scale(f, 1); c.translate(6, -13 + (air ? -4 : Math.sin(T * 16) * 1.2 * run)); c.rotate(air ? -.75 : .16 - .08 * p.dig);
  const L = G && G.players.includes(p) ? gameLook(p) : null; drawSpade(c, L && L.worn ? L.worn.pelle : '', T);
  if (p.dig > .05) { c.fillStyle = '#fff'; c.beginPath(); c.ellipse(29, -7, 10, 4 + 8 * p.dig, 0, Math.PI, 0); c.fill(); }
  c.restore(); void STEP_X; void U;
}
