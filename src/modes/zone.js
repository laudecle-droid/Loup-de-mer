import { G, settings } from '../core/state.js';
import { PH, PLAYER_DEFS, PW, U } from '../core/config.js';
import { burst } from '../engine/fx.js';
import { chipsBasic, respawnAt } from './common.js';
import { circleRect, overlapP } from '../engine/geometry.js';
import { clamp, easeOut, fmtCeil, fmtFloor, rand, shuffle } from '../core/util.js';
import { endGame } from '../game/game.js';
import { newPlayer } from '../engine/player.js';
import { orbsInit, orbsUpdate } from '../engine/orbs.js';
/* ---------------- ZONE (bataille royale) ---------------- */
export const ZONE_HP = 5, ZONE_MAX = 6, ZONE_TICK = 2, ZONE_HOLD = 20, ZONE_HOLD2 = 10, ZONE_LAST = 10;

   // ralentit en fin de course, sans à-coup
export const ModeZone = {
  // —— fiche du mode (menu, préparation) ——
  id: 'zone', name: 'Zone',
  desc: "Chacun pour soi sur une carte trois fois plus grande : 5 vies chacun. Sauter sur la tête de quelqu'un lui retire une vie. Assez vite, la zone se referme lentement sur une croix tirée au hasard : 2 s dehors = une vie en moins. Les geysers soufflent par moments. Le dernier debout gagne.",
  timed: true, maps: ['zone'], players: { min: 2, max: 4 }, time: 'duration',
  rules: () => `<b>Chacun pour soi</b>, 5 vies (la barre au-dessus de chaque personnage). <b>Saute sur la tête</b> d’un adversaire : il perd une vie (se cogner de côté ne fait que repousser). Au bout de ${Math.round(Math.min(60, Math.max(15, settings.duration * 0.2)))} s, la <b>zone</b> se referme sur la <b>croix rouge</b> : elle s’arrête 20 s à 70 %, puis 10 s à 80 %, se ferme complètement, et il reste 10 s. <b>2 s dehors = une vie en moins</b>. Les <b>geysers</b> soufflent par moments et te portent vers le haut, la <b>roche ponce</b> s’effrite sous tes pieds, des <b>blocs de basalte</b> tombent sur le sommet. Un <b>cœur</b> rend une vie, ou en donne une sixième si tu es au maximum.`,
  // —— déroulement ——
  hpBars: true,
  init() {
    const m = G.map, sp = shuffle(m.spawns);
    for (let i = 0; i < settings.players; i++) G.players.push(Object.assign(newPlayer(PLAYER_DEFS[i], sp[i]), { hp: ZONE_HP, zoneT: 0, hits: 0, outAt: null, hurtT: 0 }));
    G.time = settings.duration;
    const surf = m.solids.filter(s => s.kind === 'plat' && !s.crumble && s.w >= 0.8 * U && s.y > 2 * U);
    const s = surf[Math.floor(Math.random() * surf.length)];
    const appear = clamp(settings.duration * 0.2, 15, 60);
    const cx = s.x + 20 + Math.random() * (s.w - 40), cy = s.y - 40, D = settings.duration;
    const rCover = Math.max(...[[0, 0], [m.W, 0], [0, m.H], [m.W, m.H]].map(([x, y]) => Math.hypot(x - cx, y - cy)));
    const closeEnd = D - ZONE_LAST, R = Math.max(6, closeEnd - appear - ZONE_HOLD - ZONE_HOLD2), t1 = appear + R * 0.5, t2 = t1 + ZONE_HOLD, t3 = t2 + R * 0.25, t4 = t3 + ZONE_HOLD2;
    G.zone = { cx, cy, r0: rCover, r: Infinity, appear, t1, t2, t3, t4, closeEnd, on: false, warned: false, phase: 0 };
    G.hearts = []; G.nextHeart = rand(18, 26);
    orbsInit(rand(8, 12));
  },
  hurt(p, by) {
    if (p.out) return;
    p.hp--; p.hurtT = 0.45;
    burst(p.x + PW / 2, p.y + PH / 2, by ? [by.color, p.color] : ['#ff7a35', p.color]);
    if (by) by.hits++;
    if (p.hp <= 0) { p.out = true; p.outAt = G.elapsed; p.travel = null; burst(p.x + PW / 2, p.y + PH / 2, [p.color, '#fff', '#ffcf80']); G.banner = { text: `${p.name} est éliminé !`, t: 1.2 }; }
  },
  onStart() { G.banner = { text: 'Chacun pour soi !', t: 1 }; },
  canMove: () => true,
  speed: () => 1,
  canUseOrb: () => true,
  onCrush(p) { this.hurt(p, null); if (!p.out) respawnAt(p, G.map.spawns[Math.floor(Math.random() * G.map.spawns.length)], 0.4); },
  update(dt) {
    const z = G.zone, alive = G.players.filter(p => !p.out);
    G.time -= dt;
    for (const p of alive) if (p.hurtT > 0) p.hurtT -= dt;
    // la zone
    if (!z.warned && G.elapsed >= z.appear - 5) { z.warned = true; G.banner = { text: 'La zone arrive dans 5 s', t: 1.4 }; }
    if (G.elapsed >= z.appear) {
      if (!z.on) { z.on = true; G.banner = { text: 'La zone se referme !', t: 1.4 }; }
      // rétrécit vite puis ralentit, s'arrête à 70 % pendant 20 s, se ferme, puis 10 s de zone fermée
      const e = G.elapsed;
      if (e < z.t1) z.r = z.r0 * (1 - 0.7 * easeOut((e - z.appear) / (z.t1 - z.appear)));
      else if (e < z.t2) { z.r = z.r0 * 0.3; if (z.phase < 1) { z.phase = 1; G.banner = { text: 'La zone se stabilise 20 s', t: 1.4 }; } }
      else if (e < z.t3) { z.r = z.r0 * (0.3 - 0.1 * easeOut((e - z.t2) / (z.t3 - z.t2))); if (z.phase < 2) { z.phase = 2; G.banner = { text: 'Elle se referme encore !', t: 1.2 }; } }
      else if (e < z.t4) { z.r = z.r0 * 0.2; if (z.phase < 3) { z.phase = 3; G.banner = { text: 'Dernière pause : 10 s', t: 1.4 }; } }
      else if (e < z.closeEnd) { z.r = z.r0 * 0.2 * (1 - easeOut((e - z.t4) / (z.closeEnd - z.t4))); if (z.phase < 4) { z.phase = 4; G.banner = { text: 'Elle se ferme !', t: 1.2 }; } }
      else { z.r = 0; if (z.phase < 5) { z.phase = 5; G.banner = { text: 'Zone fermée : 10 s !', t: 1.4 }; } }
      for (const p of alive) {
        if (p.travel) continue;
        if (Math.hypot(p.x + PW / 2 - z.cx, p.y + PH / 2 - z.cy) > z.r) { p.zoneT += dt; if (p.zoneT >= ZONE_TICK) { p.zoneT -= ZONE_TICK; this.hurt(p, null); } }
      }
    }
    // contacts : celui qui fonce (ou qui saute dessus) retire une vie à l'autre
    for (let i = 0; i < alive.length; i++) for (let j = i + 1; j < alive.length; j++) {
      const a = alive[i], b = alive[j];
      if (a.out || b.out || a.travel || b.travel || a.fly || b.fly || !overlapP(a, b)) continue;
      const sx = Math.sign((b.x - a.x) || 1);
      const stA = a.vy > 120 && a.y + PH - b.y < PH * 0.55, stB = b.vy > 120 && b.y + PH - a.y < PH * 0.55;
      let hit = null, vic = null;   // seul un saut sur la tête retire une vie
      if (stA && !stB) { hit = a; vic = b; } else if (stB && !stA) { hit = b; vic = a; }
      if (!hit) continue;   // simple contact : rien (ni poussée ni élan)
      const d = Math.sign((vic.x - hit.x) || sx);
      if (vic.immuneT <= 0) { this.hurt(vic, hit); vic.immuneT = 1.3; }
      // pas de projection ni de rebond : ni élan pour la victime, ni saut gratuit pour celui qui saute
    }
    // cœurs : +1 vie (rare)
    if (G.elapsed >= G.nextHeart && G.hearts.length < 1) {
      const surf = G.map.solids.filter(s => s.kind === 'plat' && !s.crumble && s.w >= 0.8 * U && s.y > 2 * U);
      const s = surf[Math.floor(Math.random() * surf.length)], h = { x: s.x + 20 + Math.random() * (s.w - 40), y: s.y - 24 };
      if (!z.on || Math.hypot(h.x - z.cx, h.y - z.cy) < z.r * 0.8) G.hearts.push(h);
      G.nextHeart = G.elapsed + rand(22, 32);
    }
    for (const p of alive) for (let k = G.hearts.length - 1; k >= 0; k--) { const h = G.hearts[k]; if (!p.travel && p.hp < ZONE_MAX && circleRect(h.x, h.y, 12, p)) { p.hp++; G.hearts.splice(k, 1); burst(h.x, h.y, ['#ff4d6d', '#fff']); } }
    orbsUpdate();
    const left = G.players.filter(p => !p.out);
    if (left.length <= 1 && G.players.length > 1) { endGame(left.length ? `${left[0].name} survit !` : 'Plus personne !'); return; }
    if (G.time <= 0) { G.time = 0; endGame('Temps écoulé !'); }
  },
  isWolf: () => false,
  cdText: () => ['Chacun pour soi : 5 vies', '#ffcf80'],
  center: () => { const z = G.zone; return { text: !z.on && G.state === 'play' && z.appear - G.elapsed <= 10 ? `Zone ${Math.ceil(z.appear - G.elapsed)}` : fmtCeil(G.time), low: G.time <= 10 }; },
  chips: () => chipsBasic(p => ({ hot: false, val: p.out ? 'éliminé' : '♥'.repeat(p.hp) })),
  results() {
    const arr = [...G.players].sort((a, b) => ((a.out ? 1 : 0) - (b.out ? 1 : 0)) || (b.hp - a.hp) || ((b.outAt || 0) - (a.outAt || 0)) || (b.hits - a.hits));
    const top = arr[0], winners = arr.filter(p => p.out === top.out && p.hp === top.hp && (p.outAt || 0) === (top.outAt || 0) && p.hits === top.hits);
    return { winners, title: winners.length > 1 ? 'Égalité !' : `${top.name} gagne !`, color: winners.length > 1 ? '#fff' : top.color, sub: 'Le dernier debout, sinon celui qui a le plus de vies',
      rows: arr.map(p => ({ p, tag: p.out ? '' : 'DEBOUT', txt: (p.out ? `éliminé à ${fmtFloor(p.outAt)}` : `${p.hp} vie${p.hp > 1 ? 's' : ''}`) + ` · ${p.hits} touche${p.hits > 1 ? 's' : ''}` })) };
  },
};
