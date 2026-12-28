import { BOT_PLANS } from './plans.js';
import { BRAIN } from './brain.js';
import { G, settings } from '../core/state.js';
import { ModeDeneige } from '../modes/deneige.js';
import { ModeDrapeau, scoresAt } from '../modes/drapeau.js';
import { ModeDropper } from '../modes/dropper.js';
import { ModeEpervier } from '../modes/epervier.js';
import { ModeLoup } from '../modes/loup.js';
import { ModeParcours } from '../modes/parcours.js';
import { ModeZone, ZONE_MAX, zoneRadius } from '../modes/zone.js';
import { PEARL_TRAVEL, PH, PW, RUN, U, handlingFor } from '../core/config.js';
import { TAB, cellOf, choices, wantTable } from './pursuit.js';
import { WHEEL } from './wheel-data.js';
import { botDropper } from './dropper.js';
import { canSearch, checkJump, dodgeSearch, dynSim, localSearch, pounceSearch, scriptStep, startLocal, tired } from './local.js';
import { chaseMove, escapeMove } from './chase.js';
import { clamp } from '../core/util.js';
import { idleFor, makeController } from '../input/index.js';
import { navDistTo, navGraph, navNameFor, navPlan, surfAt, surfY } from './nav.js';
import { snowH } from '../maps/cour.js';
   // graphes de navigation précalculés (surfaces S, sauts E)
// À l'Épervier : hunt, temps entre deux décisions du chasseur ; pounce, part de bonds calculés quand un oiseau est à portée ; esq, part d'esquives réussies par l'oiseau.
export const BOT_LVL = {
  debutant:      { hunt: 1.4, pounce: 0, esq: 0.4, replan: 0.4, aim: 30, hesit: 0.06, look: 1.0, stomp: 0.5, ant: 0, lead: 0, run: false, ls: 0.9, dodge: 0, wait: false, catRun: true, catHes: .12, label: 'Débutant' },
  intermediaire: { hunt: 0.7, pounce: 0.3, esq: 0.75, replan: 0.18, aim: 10, hesit: 0.015, look: 1.6, stomp: 0.8, ant: 0.55, lead: 0.1, run: true, ls: 0.4, dodge: 0.5, wait: true, catRun: true, label: 'Intermédiaire' },
  avance:        { hunt: 0.4, pounce: 0.6, esq: 1, replan: 0.07, aim: 0, hesit: 0, look: 2.4, stomp: 1, ant: 1, lead: 0.16, run: true, ls: 0.16, dodge: 1, wait: true, smart: true, catHes: .1, label: 'Avancé' },
  impossible:    { hunt: 0.2, pounce: 0.85, esq: 1, replan: 0.035, aim: 0, hesit: 0, look: 3.0, stomp: 1, ant: 1.2, lead: 0.22, run: true, ls: 0.09, dodge: 1, wait: true, smart: true, pad: 4, label: 'Impossible' },
};

for (const k in BOT_LVL) BOT_LVL[k].w = BRAIN[k];   // réglages appris par entraînement (brain.js)

export function setupBots() {
  const n = settings.bots || 0; G.bots = n > 0;
  const lvl = BOT_LVL[settings.botLevel] || BOT_LVL.intermediaire;
  for (let i = G.players.length - n; i < G.players.length; i++) if (i >= 0) G.players[i].bot = newBot(lvl);
}
const newBot = lvl => ({ dir: 0, lvl, state: 'walk', t: 0, plan: null, goal: null, aimDx: 0, lastX: 0, stuckT: 0, hesT: 0, lsT: 0 });
// un joueur devient un bot en pleine partie (joueur en ligne parti)
export function makeBot(p) { p.bot = newBot(BOT_LVL[settings.botLevel] || BOT_LVL.intermediaire); p.ctrl = makeController('bot', p); G.bots = true; }

export function nearestOther(p, filter) {
  let best = null, bd = 1e9;
  for (const q of G.players) if (q !== p && !q.out && !q.travel && (!filter || filter(q))) { const d = Math.hypot(q.x - p.x, q.y - p.y); if (d < bd) { bd = d; best = q; } }
  return best;
}

export const pt = q => ({ x: q.x + PW / 2, y: !q.onGround && q.navY !== undefined && q.vy < 0 && q.airT < 1 ? q.navY : q.y + PH, q });

   // en plein saut : on vise d'où il est parti
export const feetSurf = (g, q) => surfAt(g, q.x + PW / 2, q.onGround || q.navY === undefined ? q.y + PH : q.navY, true);

export function supportOf(q) { const gr = q.onGround && q.ground; return gr ? (gr.s || gr.rot || gr.sl || null) : null; }

export const isDyn = o => !!o && (!!o.update || o.half !== undefined || o.rOut !== undefined);

export const isRide = o => !!o && ((!!o.update && o.state === undefined) || o.half !== undefined || o.rOut !== undefined);   // carré ou étoile qui tourne

   // plateforme mobile ou carré tournant (pas les blocs qui tombent)

/* ---------- objectifs par mode ---------- */
// postes des éperviers : de vraies branches, du côté de l'arrivée. L'arbre n'est pas symétrique : un poste en miroir tombait dans le
// vide, et l'épervier restait planté tout en bas du tronc. Il patrouille d'un bout à l'autre de sa branche (jamais immobile).
const EP_POSTS_N = { 1: [[8.2, 4], [9.2, 2], [9, 3], [7, 6], [8.2, 5]], '-1': [[2.5, 4], [2.4, 1], [1.8, 3], [2, 6], [5, 5]] };   // « Les Nuages »
const dest0 = m => G.ep.dir > 0 ? m.pocketSpotsR[1] : m.pocketSpots[1];
const EP_POSTS = { 1: [[8.5, 4], [9.6, 2], [9.75, 3], [7, 6], [9.4, 5]], '-1': [[5, 4], [4.5, 2], [2.9, 4], [7, 6], [5.6, 5]] };
function epPost(m, k, dir) {
  const nu = m.id === 'nuages', [px, lv] = (nu ? EP_POSTS_N : EP_POSTS)[dir > 0 ? 1 : -1][k % 5], g = navGraph(nu ? 'nuages' : 'epervier'), i = surfAt(g, px * U, m.L(lv), true), s = g.S[i];
  const x = clamp(px * U + Math.sin(G.elapsed * .8 + k * 1.7) * 1.1 * U, s[1] + 14, s[3] - 14); return { x, y: surfY(s, x) };
}

// Épervier : la garde devant le nid d'arrivée, là où les derniers oiseaux doivent passer
function epGate(m, dir) { const nu = m.id === 'nuages', g = navGraph(nu ? 'nuages' : 'epervier'), x = dir > 0 ? m.W - (nu ? 2.1 : 3.1) * U : (nu ? 2.1 : 3.1) * U, i = surfAt(g, x, m.L(3), true); if (i < 0) return epPost(m, 0, dir); const s = g.S[i], X = clamp(x + Math.sin(G.elapsed * 1.1) * .8 * U, s[1] + 10, s[3] - 10); return { x: X, y: surfY(s, X) }; }
// un épervier qui campe : il n'a guère quitté son coin depuis deux secondes et demie (contre un chasseur, s'élancer tous à la fois ne vaut rien)
const CAMP = new WeakMap();
function camping(h) { const c = CAMP.get(h), now = G.elapsed; if (!c || now < c.t || Math.hypot(h.x - c.x, h.y - c.y) > 1.7 * U) { CAMP.set(h, { x: h.x, y: h.y, t: now }); return false; } return now - c.t > 2.5; }
// Épervier, oiseau : en secondes, le temps qu'il lui faut encore pour rejoindre le nid d'en face
function epNeed(p, s) {
  const g = navGraph(navNameFor(p)); if (!g) return 6; const c = surfAt(g, p.x + PW / 2, p.y + PH, true), t = surfAt(g, s.x, s.y, true); if (c < 0 || t < 0) return Math.abs(s.x - p.x) / 160;
  const d = navPlan(g, c, p.x + PW / 2, t, s.x, {}).cost; return d < 1e6 ? d : Math.abs(s.x - p.x) / 160;
}
// Déneigeuse : il choisit la bande de neige qui rapporte le plus de kilos par seconde (trajet compris), va à un bout et la remonte jusqu'à l'autre.
// Les niveaux ne changent que ce choix (flair) : la pelle et la vitesse sont celles de tout le monde. Objets et missions restent aux joueurs.
// Chaque endroit où il n'est pas allé depuis un moment l'attire de plus en plus : il fait toute la cour (toits, cabane, abri), pas seulement le sol.
const PLACES = [0, 0, 1, 1, 2, 3, 3, 4, 5, 5];   // surface de neige → endroit : sol, voiture et muret, cabane, façade, abri à bois, toit
const PULL = [.05, 2];
const BAND = 1.7 * U, PASS = 18;   // une passe n'enlève guère plus de 18 px de neige
function snowGoal(p) {
  const b = p.bot, x = p.x + PW / 2, S = G.map.snow, g = navGraph(navNameFor(p)), cur = g ? surfAt(g, x, p.y + PH, true) : -1; if (cur < 0) return null;
  let w = b.sw; if (w && (G.elapsed > w.end || w.k !== undefined && w.go && Math.abs(x - w.b) < 16)) w = null;
  if (!w) {
    const seen = b.seen || (b.seen = {}), d = navPlan(g, cur, x).dist, blur = 1.7 - Math.min(1.6, b.lvl.look * .53); let bs = -1;
    S.forEach((s, k) => {
      const len = s.x2 - s.x1, cw = len / s.n, L = Math.min(BAND, len - 8); for (let a = s.x1 + 4; a + L <= s.x2 - 3; a += BAND / 2) {
        const mid = a + L / 2, y = s.y1 + (s.y2 - s.y1) * (mid - s.x1) / len, gs = surfAt(g, mid, y, true); if (gs < 0 || d[gs] > 20) continue;
        let kg = 0; for (let i = Math.floor((a - s.x1) / cw); i < Math.min(s.n, (a + L - s.x1) / cw); i++) kg += Math.min(PASS, snowH(s, G.sn[k][i])) * cw;
        if (G.players.some(q => q !== p && (q.bot && q.bot.sw ? q.bot.sw.k === k && Math.abs(q.bot.sw.mid - mid) < BAND * .8 : Math.abs(q.x - mid) < L / 2 && Math.abs(q.y + PH - y) < 20))) kg *= .35;   // quelqu'un s'en occupe
        const left = Math.abs(x - a) < Math.abs(x - a - L), near = left ? a : a + L, far = left ? a + L : a, t = (gs === cur ? Math.abs(near - x) / 240 : d[gs] + .3) + L / 240, v = kg / (t + .25) * Math.min(PULL[1], 1 + PULL[0] * (G.elapsed - (seen[PLACES[k]] ?? -8))) * (1 + (Math.random() - .5) * blur);
        if (v > bs) { bs = v; w = { k, mid, a: near, b: far, y, go: 0, end: G.elapsed + t + 2.5 }; }
      }
    });
    b.sw = w; if (!w) return null; seen[PLACES[w.k]] = w.end;
  }
  if (!w.go && Math.abs(x - w.a) < 26 && Math.abs(p.y + PH - w.y) < 40) w.go = 1;
  const s = S[w.k], tx = w.go ? w.b : w.a; return { x: tx, y: s.y1 + (s.y2 - s.y1) * (tx - s.x1) / (s.x2 - s.x1) };
}
// Loup : celui qui n'a pas été loup depuis longtemps (perché tout en haut, par exemple) paraît de plus en plus proche, en secondes de trajet
const spared = o => clamp((G.elapsed - (o.wolfAt || 0) - 15) * .15, 0, 6);
export function botGoal(p) {
  const md = G.mode, m = G.map, L = p.bot.lvl;
  if (md === ModeDeneige) return snowGoal(p);
  if (md === ModeLoup) {
    if (p === G.wolf) {
      let q = nearestOther(p, q => q.immuneT <= 0);
      if (L.smart) {   // la proie la plus vite atteignable, pas la plus proche à vol d'oiseau
        const g = navGraph(navNameFor(p)), cur = g ? surfAt(g, p.x + PW / 2, p.y + PH, true) : -1;
        if (cur >= 0) { const d = navPlan(g, cur, p.x + PW / 2).dist; let bd = 1e9; for (const o of G.players) if (o !== p && !o.out && !o.travel && o.immuneT <= 0) { const s = feetSurf(g, o); const v = s >= 0 ? d[s] + Math.abs(o.x - p.x) / 900 - (o === p.bot.prey ? L.w.pS : 0) + (o.onGround ? 0 : L.w.pA) - spared(o) : 1e8; if (v < bd) { bd = v; q = o; } } }
        p.bot.prey = q;
      }
      return q ? pt(q) : null;
    }
    return { flee: G.wolf, avoid: G.wolf };
  }
  if (md === ModeEpervier) {
    // ne jamais rester planté : depuis combien de temps tourne-t-on autour du même endroit ?
    const B = p.bot, now = G.elapsed; if (!B.epA || B.epA.r !== G.ep.round || now < B.epA.t || p.travel || p.frozenT > 0 || Math.hypot(p.x - B.epA.x, p.y - B.epA.y) > 2.2 * U) B.epA = { x: p.x, y: p.y, t: now, r: G.ep.round };
    const still = now - B.epA.t;
    // attente réelle : contrairement à epA, un petit élan sur place ne la remet pas à zéro (sinon le départ groupé n'arrivait jamais face à un épervier qui garde le passage)
    if (!B.epS || B.epS.r !== G.ep.round || now < B.epS.t || p.travel || p.frozenT > 0 || Math.hypot(p.x - B.epS.x, p.y - B.epS.y) > 2.2 * U) B.epS = { x: p.x, y: p.y, t: now, r: G.ep.round };
    const wait = now - B.epS.t;
    const hawks = G.players.filter(q => q.hawk && !q.travel), rank = G.players.filter(q => q.hawk).indexOf(p);
    if (p.hawk) {
      // plusieurs éperviers : chacun prend un oiseau différent (le plus proche qui n'est pas déjà chassé par
      // un épervier plus proche que lui) ; sans oiseau à lui, il garde une zone différente du terrain
      const prey = G.players.filter(q => !q.hawk && !q.safe && q.leftPocket && !q.travel);
      const dist = (h, q) => Math.hypot(h.x - q.x, h.y - q.y);
      let q = null, best = 1e9;
      for (const r of prey) { const mine = dist(p, r); if (hawks.some(h => h !== p && h.frozenT <= 0 && idleFor(h) < 2 && dist(h, r) < mine - 30)) continue; if (mine < best) { best = mine; q = r; } }
      if (!q && prey.length && rank === 0) q = nearestOther(p, r => prey.includes(r));
      if (L.guard && !(q && best < 1.7 * U)) return epGate(m, G.ep.dir);   // (bancs d'essai : un gardien qui campe devant l'arrivée, comme un joueur)
      // les dernières secondes : tous doivent passer par l'arrivée. S'il n'a personne à portée, le mieux placé va l'y attendre
      if (L.smart && G.ep.time < 9 && prey.length && best > 2.2 * U && dist(p, dest0(m)) <= Math.min(...hawks.map(h => dist(h, dest0(m)))) + 1) return epGate(m, G.ep.dir);
      const dest = G.ep.dir > 0 ? m.pocketSpotsR[1] : m.pocketSpots[1];
      if (q && hawks.length > 1 && best > U) { const lim = 1 + Math.floor(hawks.length / 3), nearer = hawks.filter(h => h !== p && idleFor(h) < 2 && Math.min(...prey.map(r => dist(h, r))) < best).length; if (nearer >= lim) q = null; }   // les mieux placés chassent, les autres gardent leur zone
      // sa proie est hors d'atteinte et l'attend : il fait un tour ailleurs au lieu de la fixer, ce qui la pousse aussi à sortir
      if (q && still > 2.4 && best > .9 * U) { B.epTour = now + 1.8; B.epA.t = now; }
      if (q && now < B.epTour && best > .9 * U) return epPost(m, rank + 2, G.ep.dir);
      if (!q) {   // personne pour lui : on garde le milieu ou l’arrivée, selon son rang (pas la sortie du nid : les oiseaux n’osaient plus partir)
        if (rank < 2 && G.players.some(r => !r.hawk && r.travel)) return epPost(m, rank ? 1 : 0, G.ep.dir);   // un oiseau est tombé : il va ressortir sur le tronc
        return epPost(m, Math.max(0, rank), G.ep.dir);
      }
      return Object.assign(pt(q), { dest });
    }
    if (p.safe) return null;
    const s = (G.ep.dir > 0 ? m.pocketSpotsR : m.pocketSpots)[p.id % 3];
    const hawk = nearestOther(p, q => q.hawk);
    if (!p.leftPocket) {
      // chacun a son tour et son humeur, tirés au sort à chaque manche : on sort l'un après l'autre, jamais tous ensemble
      const runners = G.players.filter(q => !q.hawk), since = settings.epRound - G.ep.time, b = p.bot;
      if (b.epR !== G.ep.round) { const n = runners.length, k = (runners.indexOf(p) + G.ep.round * 2) % n; b.epGo = 0.2 + k * (0.75 + Math.random() * 0.5) + Math.random() * 0.8; b.epPat = L.smart ? 0.8 + Math.random() * 2.2 : 0.6 + Math.random() * (L.wait ? 2.4 : 0.8); b.epR = G.ep.round; }
      const late = since > 7.4, justOut = runners.some(q => q !== p && q.leftPocket && q.outT < 90 && q.outT - G.ep.time < 0.6);
      if (!late && (since < b.epGo || justOut)) return { wait: true };
      if (hawk && !late && since < b.epGo + b.epPat) {   // l'épervier guette la sortie : on patiente un peu, puis on tente sa chance
        const exitX = G.ep.dir > 0 ? 2.4 * U : m.W - 2.4 * U;
        if (Math.abs(hawk.x + PW / 2 - exitX) < 2.2 * U && Math.abs(hawk.y - p.y) < 2.5 * U) return { wait: true };
      }
    }
    // le temps : il sait combien il lui en faut. Passé ce moment, plus de peur : il fonce, en esquivant seulement ce qui le touche
    const need = p.leftPocket ? epNeed(p, s) : 0, C = L.w.eC, left = G.ep.time;
    // (et si un camarade a déjà foncé, on part avec lui : le gardien n'a qu'une paire d'ailes)
    B.rush = p.leftPocket && (left < need * C + L.w.eS || (L.smart && left < need * C + L.w.eS + 3 && G.players.some(q => q !== p && q.bot && !q.hawk && !q.safe && q.bot.rush))) ? left < need * 1.1 + 2.6 ? 2 : 1 : 0;   // 2 : tout ou rien
    if (B.rush) return { x: s.x, y: s.y, avoid: hawk, race: hawks, bold: true, rush: true };
    // on tourne en rond depuis un moment et un camarade aussi : ils s'élancent ensemble, sans plus regarder derrière eux
    if (L.smart && p.leftPocket) {
      if (G.epGo && G.epGo.r === G.ep.round && now < G.epGo.t) { B.rush = 2; return { x: s.x, y: s.y, avoid: hawk, race: hawks, bold: true, rush: true }; }
      B.epStill = wait; const camp = hawks.length && (wait > 5 || hawks.map(camping).some(v => v)), pals = camp && wait > L.w.eW && !(G.epGo && G.epGo.r === G.ep.round && now < G.epGo.t + 1.5) ? G.players.filter(q => q !== p && q.bot && !q.hawk && !q.safe && q.leftPocket && q.bot.epStill > L.w.eW * .7 && Math.hypot(q.x - p.x, q.y - p.y) < 5 * U) : [];
      if (pals.length || (camp && wait > 4 && !G.players.some(q => q !== p && !q.hawk && !q.safe))) { G.epGo = { r: G.ep.round, t: now + 2.4 }; B.epA.t = B.epS.t = now; }
    }
    if (L.smart && p.leftPocket) {   // en bande : l'épervier ne peut en suivre qu'un
      const out = G.players.filter(q => !q.hawk && !q.safe && q.leftPocket && !q.travel), free = hawks.filter(h => h.frozenT < .3), dOf = q => Math.min(99 * U, ...free.map(h => Math.hypot(h.x - q.x, h.y - q.y)));
      const mine = dOf(p), chased = free.map(h => out.reduce((a, q) => !a || Math.hypot(h.x - q.x, h.y - q.y) < Math.hypot(h.x - a.x, h.y - a.y) ? q : a, null));
      if (!free.length || (!chased.includes(p) && mine > L.w.eP * U)) return { x: s.x, y: s.y, avoid: hawk, race: hawks, bold: true, lane: 1 };   // il est occupé ailleurs : c'est le moment
      // c'est moi qu'il suit, et les autres ne sont pas passés : je l'emmène, tant qu'il me reste largement le temps
      if (L.w.eL2 && free.length === 1 && out.length > 1 && mine < 3 * U && left > need + 7 && (B.lureR !== G.ep.round || G.elapsed < B.lureT)) { if (B.lureR !== G.ep.round) { B.lureR = G.ep.round; B.lureT = G.elapsed + 4.5; } return { flee: hawk, avoid: hawk }; }
    }
    // coincé dans un coin par la peur (souvent au pied du tronc) : il prend son courage à deux ailes et tente le passage
    if (p.leftPocket && still > L.w.eB) { B.epBold = now + L.w.eT; B.epA.t = now; }
    if (now < B.epBold) return { x: s.x, y: s.y, avoid: hawk, race: hawks, bold: true };
    // personne ne fonce dans l'épervier : tout près, on fait demi-tour (attendre un chemin sûr figeait les plus forts jusqu'à la fin du temps)
    if (hawk && p.leftPocket && G.ep.time > 6 && Math.hypot(hawk.x - p.x, hawk.y - p.y) < L.w.eF * U && (hawk.x - p.x) * G.ep.dir > -20) return { flee: hawk, avoid: hawk };
    return { x: s.x, y: s.y, avoid: hawk, race: hawks };
  }
  if (md === ModeDrapeau) {
    const f = G.flag;
    if (f.carrier === p) return { keepAway: true, avoid: nearestOther(p) };
    if (f.carrier) return pt(f.carrier);
    return { x: f.x, y: f.y };
  }
  if (md === ModeParcours) {
    const obj = G.trapOpen ? m.goal : m.lever;
    if (p === G.cat) {   // le chat coupe la route : s'il arrive avant la souris à son objectif, il l'y attend
      const t = pt(G.mouse);
      if (L.ant) {
        const g = navGraph(navNameFor(p)), cur = g && surfAt(g, p.x + PW / 2, p.y + PH, true), ms = g && feetSurf(g, G.mouse), os = g && surfAt(g, obj.x, obj.y, true);
        if (g && cur >= 0 && ms >= 0 && os >= 0) {
          const dc = navPlan(g, cur, p.x + PW / 2).dist[os], dm = navPlan(g, ms, G.mouse.x + PW / 2).dist[os];
          if (dc + L.w.kM < dm && Math.hypot(G.mouse.x - p.x, G.mouse.y - p.y) > L.w.kD * U) return { x: obj.x + (G.mouse.x < obj.x ? -0.6 : 0.6) * U, y: obj.y };
        }
      }
      return t;
    }
    return { x: obj.x, y: obj.y, avoid: G.cat };
  }
  if (md === ModeZone) {
    // jeu de survie : temporiser, garder ses distances, rester dans la zone de dans quelques secondes, ramasser
    // les cœurs, et ne se battre qu'avec un avantage net (plus de vies que la cible, ou cible à une vie),
    // ou sur une occasion franche (adversaire juste en dessous). En fin de partie, celui qui est en retard de vies attaque.
    // zone presque fermée : plus d'abri, on reste autour de la croix (sur 2,5 cases) et on se bat au lieu de s'empiler
    const z = G.zone, safeR = Math.max(Math.min(z.r, zoneRadius(z, G.elapsed + 7)), z.on ? 2.5 * U / 0.72 : 0), endgame = z.on && z.r < 3 * U;
    const inR = (x, y, k) => Math.hypot(x - z.cx, y - z.cy) < safeR * k;
    if (!inR(p.x + PW / 2, p.y + PH / 2, 0.72)) return { x: z.cx, y: z.cy + 40 };
    if (G.hearts && G.hearts.length && p.hp < ZONE_MAX) {
      const h = G.hearts[0]; if (inR(h.x, h.y, 0.9) && Math.hypot(h.x - p.x, h.y - p.y) < (p.hp <= 2 ? 16 : 9) * U) return { x: h.x, y: h.y + 24 };
    }
    const foes = G.players.filter(q => q !== p && !q.out && !q.travel);
    if (!foes.length) return null;
    const d = q => Math.hypot(q.x - p.x, q.y - p.y);
    const threat = foes.reduce((a, q) => d(q) < d(a) ? q : a), top = Math.max(...foes.map(q => q.hp));
    const late = G.time < 30 || (z.on && G.elapsed >= z.t4), behind = p.hp < top || (endgame && p.hp === top);
    // occasion franche : un adversaire juste en dessous, pas plus fort que nous
    const opp = foes.find(q => q.hp <= p.hp && q.immuneT <= 0 && Math.abs(q.x - p.x) < L.w.zO * U && q.y - p.y > 20 && q.y - p.y < 170);
    if (opp) return Object.assign(pt(opp), { stomp: true });
    let prey = null, ps = 1e9; const w = L.w;
    for (const q of foes) {
      const ok = p.hp > q.hp + w.zA || (q.hp === 1 && p.hp >= 2) || (late && behind && q.hp >= top) || endgame;
      if (!ok || d(q) > (late ? 30 : w.zR) * U) continue;   // tôt dans la partie, on ne traverse pas la carte pour un combat
      const sc = d(q) / U + q.hp * w.zH; if (sc < ps) { ps = sc; prey = q; }
    }
    if (prey && p.immuneT <= 0.2) return Object.assign(pt(prey), { stomp: true });
    // sinon on temporise : à distance de l'adversaire le plus proche (plus loin quand on est affaibli)
    // (seulement de près quand on est en forme : on reste attrapable, on ne fuit pas tout le monde à l'avance)
    if (d(threat) < (p.hp <= 2 ? w.zW : w.zF) * U) return { flee: threat, avoid: threat, zoneR: safeR };
    return null;   // on attend à l'abri, dans la zone
  }
  return null;
}

export function pickGoalSurface(p, g, cur, goal, extra) {   // fuite / garder le drapeau : la surface que l'adversaire mettra le plus de temps à atteindre
  const L = p.bot.lvl, w = L.w, mine = navPlan(g, cur, p.x + PW / 2, undefined, 0, { noRun: !L.run, extra }).dist;
  const foe = goal.flee || goal.avoid;
  let foeD = null;
  if (foe) { const fs = feetSurf(g, foe); if (fs >= 0) foeD = navPlan(g, fs, foe.x + PW / 2, undefined, 0, { extra }).dist; }
  // drapeau pris hors de sa zone : on rentre chez soi par le plus court (avant, si la zone était loin, le bot restait planté)
  const home = goal.keepAway && !scoresAt(p.zone, p.x + PW / 2, p.y + PH / 2);
  let best = -1, bs = -1e9;
  for (let i = 0; i < g.S.length; i++) {
    if (mine[i] > (home ? 60 : 5)) continue;
    const s = g.S[i], cx = (s[1] + s[3]) / 2, cy = surfY(s, cx);
    if (goal.keepAway && !scoresAt(p.zone, cx, cy - 14) || shut(p, cx)) continue;
    if (goal.zoneR && Math.hypot(cx - G.zone.cx, cy - 14 - G.zone.cy) > goal.zoneR * 0.75) continue;   // fuir, mais pas hors de la zone
    const fd = foeD ? Math.min(foeD[i], 6) : 3, eu = foe ? Math.hypot(cx - foe.x, cy - foe.y) : 0;
    let sc = home ? -mine[i] * 1.5 + clamp(fd - mine[i], -2, 2) * 0.7 + Math.min(g.open[i], 6) * 0.05
      : (fd - mine[i]) * w.fA + Math.min(fd, 4) * w.fB + Math.min(eu, 700) / 700 * w.fC + Math.min(g.open[i], 6) * w.fD;
    if (i === cur && foe && Math.hypot(p.x - foe.x, p.y - foe.y) < 160) sc -= w.fN;   // trop près : on bouge
    if (g.wet[i]) sc -= 3;   // l'eau ralentit : ce n'est pas une cachette
    sc += (Math.random() - 0.5) * 0.15;
    if (sc > bs) { bs = sc; best = i; }
  }
  return best;
}

export function orbEdges(p, g) {   // perles de téléportation : un raccourci de plus dans le graphe
  const o = G.orb;
  if (!o || o.used || !G.mode.canUseOrb || !G.mode.canUseOrb(p)) return null;
  const sa = surfAt(g, o.a.x, o.a.y, true), sb = surfAt(g, o.b.x, o.b.y, true);
  if (sa < 0 || sb < 0 || sa === sb) return null;
  return [[sa, o.a.x, -3, sb, o.b.x, PEARL_TRAVEL], [sb, o.b.x, -3, sa, o.a.x, PEARL_TRAVEL]];
}

// surfaces où un épervier arrive avant nous : on passe ailleurs
function racePen(g, p, cur, hawks) {
  const mine = navPlan(g, cur, p.x + PW / 2).dist, pen = new Array(g.S.length).fill(0);
  for (const h of hawks) {
    const hs = feetSurf(g, h); if (hs < 0) continue;
    const d = navPlan(g, hs, h.x + PW / 2).dist, late = Math.max(0, h.frozenT);
    for (let i = 0; i < pen.length; i++) pen[i] = Math.max(pen[i], clamp(mine[i] + p.bot.lvl.w.rM - d[i] - late, 0, 1.5) * p.bot.lvl.w.rK);
  }
  return pen;
}

export function dangerPen(g, foe, extra, w) {   // surfaces que l'adversaire atteint vite : on les évite
  const fs = feetSurf(g, foe); if (fs < 0) return null;
  const d = navPlan(g, fs, foe.x + PW / 2, undefined, 0, { extra }).dist;
  return d.map(v => Math.max(0, w.dT - v) * w.dK);
}

export function updateBots(dt) {
  for (const p of G.players) { if (p.onGround) { p.navY = p.y + PH; p.airT = 0; } else p.airT = (p.airT || 0) + dt; }
  if (G.state !== 'play') { for (const p of G.players) if (p.bot) p.bot.dir = 0; return; }
  for (const p of G.players) if (p.bot && !p.out && !p.finished) (G.mode === ModeDropper ? botDropper : botWalker)(p, dt);
}

// Épervier : une fois sorti, le nid de départ est refermé. Les oiseaux qui voulaient s'y réfugier sautillaient contre sa porte
const shut = (p, cx) => G.mode === ModeEpervier && !p.hawk && p.leftPocket && (G.ep.dir > 0 ? cx < G.map.ep.out : cx > G.map.W - G.map.ep.out);
// Garde-fou : plus de 2 s au même endroit (à sautiller, à attendre sous sa cible, à fuir dans un coin) ? Il fait un tour ailleurs,
// pas trop loin, là où l'adversaire n'arrive pas avant lui : on repart souvent d'un meilleur endroit
function boredom(p, g, x, y, goal) {
  const b = p.bot, now = G.elapsed, foe = goal && (goal.flee || goal.avoid), near = goal && goal.q && Math.hypot(goal.q.x - p.x, goal.q.y - p.y) < 70;
  if (!b.wd || now < b.wd.t || Math.abs(x - b.wd.x) > 75 || Math.abs(y - b.wd.y) > 190 || near || !goal || goal.wait || p.frozenT > 0) b.wd = { x, y, t: now };
  if (b.det && (now > b.det.t || (Math.abs(b.det.x - x) < 14 && Math.abs(b.det.y - y) < 12) || near)) { b.det = null; b.t = 0; b.gs = undefined; }
  if (b.det || now - b.wd.t < b.lvl.ls + 1.7) return;
  const cur = surfAt(g, x, y, false); b.wd = { x, y, t: now }; if (cur < 0) return; b.ban = null; b.runup = false;
  const mine = navPlan(g, cur, x, undefined, 0, { noRun: !b.lvl.run }).dist, fs = foe ? feetSurf(g, foe) : -1, fd = fs >= 0 ? navPlan(g, fs, foe.x + PW / 2).dist : null; let best = -1, bs = -1e9;
  for (let i = 0; i < g.S.length; i++) {
    const s = g.S[i], cx = (s[1] + s[3]) / 2, cy = surfY(s, cx); if (i === cur && s[3] - s[1] < 170 || mine[i] > 3.2 || shut(p, cx) || g.wet[i] || s[3] - s[1] < 30) continue;
    if (goal.keepAway && !scoresAt(p.zone, cx, cy - 14) || goal.zoneR && Math.hypot(cx - G.zone.cx, cy - G.zone.cy) > goal.zoneR * .75) continue;
    let sc = Math.random() * 1.6 - Math.abs(mine[i] - 1.1) * .5; if (fd) sc += clamp(fd[i] - mine[i], -2, 1.5) * 1.6; if (goal.x !== undefined) sc -= Math.hypot(goal.x - cx, goal.y - cy) / 700;
    if (sc > bs) { bs = sc; best = i; }
  }
  if (best < 0) return; const s = g.S[best], dx = best === cur ? (x - s[1] > s[3] - x ? s[1] + 14 : s[3] - 14) : (s[1] + s[3]) / 2; b.det = { x: dx, y: surfY(s, dx), t: now + 2.6 };
}

// sortir d'un trampoline : vers le but s'il est à côté, sinon (but au-dessus, ou déjà trois rebonds) par le bord le plus proche
function offBounce(p, b) {
  const s = b.bS, x = p.x + PW / 2, l = s.x, r = s.x + s.w, goal = b.goal, foe = goal && goal.flee;
  let tx = goal && goal.x !== undefined ? goal.x : foe ? (foe.x + PW / 2 < x ? 1e6 : -1e6) : x;
  if (b.bounces >= 3 || (tx > l - 30 && tx < r + 30)) tx = x - l < r - x ? l - 60 : r + 60;
  b.dir = Math.sign(tx - x) || 1; b.why = 'offbounce';
}

// plaque de glace intacte (qui casse quand on reste dessus) atteignable et la plus proche, en largeur, du point visé
function floeToward(g, dist, gx) {
  let best = -1, bd = 1e9;
  for (const so of G.solids) {
    if (!so.once || so.off) continue;
    for (let i = 0; i < g.S.length; i++) {
      const S = g.S[i]; if (dist[i] > 50 || S[0] !== 0 || Math.abs(so.y - S[2]) > 2 || S[1] > so.x + so.w - 4 || S[3] < so.x + 4) continue;
      const d = Math.abs(clamp(gx, so.x, so.x + so.w) - gx) + dist[i] * 60;
      if (d < bd) { bd = d; best = i; }
    }
  }
  return best;
}

export function botBan(b, e, secs) { if (!b.ban) b.ban = new Map(); b.ban.set(e, G.elapsed + secs); b.runup = false; b.ruN = 0; b.t = 0; }

export function botJump(p, e, pl) { const b = p.bot; b.why = 'jump'; b.edge = e; b.ruN = 0; b.state = 'exec'; b.plan = pl; b.tau = 0; b.air = false; b.dir = pl[0]; if (pl[1]) p.bot.jump = true; }

// qui poursuit qui, tout de suite ? { hunt: proie } ou { flee: [poursuivants] }
function duel(p) {
  const md = G.mode, w = p.bot.lvl.w, near = (q, x, y) => q && !q.travel && !q.out && Math.abs(q.x - p.x) < x * U && Math.abs(q.y - p.y) < y * U;
  const hunt = q => near(q, w.cX, w.cY) && q.immuneT <= .25 ? { hunt: q } : null, flee = l => { l = l.filter(q => q.frozenT < .35 && near(q, w.eX, w.eY)); return l.length ? { flee: l } : null; };
  if (md === ModeLoup) return p === G.wolf ? hunt(nearestOther(p, q => q.immuneT <= .25)) : p.immuneT < .3 ? flee([G.wolf]) : null;
  if (md === ModeDrapeau) { const c = G.flag.carrier; return !c ? null : c === p ? flee(G.players.filter(q => q !== p)) : hunt(c); }
  if (md === ModeParcours) return p === G.cat ? hunt(G.mouse) : flee([G.cat]);
  return null;
}
// Réflexe : la proie est à portée, il cherche le bond qui la touche ; serré de près, il cherche l'esquive. En plein saut, il corrige sa course.
function reflex(p, b, L) {
  const w = L.w; if (!w.duel || p.frozenT > 0 || p.travel) return false;
  if (!p.onGround && !w.air) return false;
  if (b.state === 'lexec' && p.onGround) return false;
  if (b.dN > G.elapsed) return false;
  const u = duel(p); if (!u) return false;
  if (!canSearch(p)) return false; b.dN = G.elapsed + w.gap; if (Math.random() > w.duel) return false;
  const air = !p.onGround, best = u.hunt ? pounceSearch(p, u.hunt, air, w) : dodgeSearch(p, u.flee, 0, air, w, landValue(p, u.flee[0], w));
  if (!best) return false;
  startLocal(p, best); b.why = u.hunt ? 'pounce' : 'dodge'; b.sc.phase = air ? 1 : 0; const r = scriptStep(b.sc, p, 0); b.dir = r.dir || 0; if (r.jump) b.jump = true; return true;
}
// où retomber ? l'avance (en secondes) que garde la surface d'arrivée sur le poursuivant
function landValue(p, foe, w) {
  const g = navGraph(navNameFor(p)); if (!g || !w.eG) return null; const fs = feetSurf(g, foe); if (fs < 0) return null;
  const d = navPlan(g, fs, foe.x + PW / 2).dist, home = G.mode === ModeDrapeau, goal = G.mode === ModeParcours ? navDistTo(g, Math.max(0, surfAt(g, (G.trapOpen ? G.map.goal : G.map.lever).x, (G.trapOpen ? G.map.goal : G.map.lever).y, true))) : null;
  return (x, y) => { const i = surfAt(g, x, y, false); if (i < 0) return -w.eO; let v = Math.min(d[i], 3) * w.eG + Math.min(g.open[i], 6) * w.eD - (g.wet[i] ? 60 : 0); if (home && !scoresAt(p.zone, x, y - 14)) v -= w.eO; if (goal) v -= Math.min(goal[i], 12) * w.eK; return v; };
}

// fuite à vue (chase.js) : la proie du Loup, le porteur du Drapeau, la souris, l'oiseau de l'Épervier
function lookEscape(p, b) {
  if (b.hN > G.elapsed || G.lookT === G.elapsed) return false;   // un seul bot réfléchit par image : pas d'à-coup sur téléphone
  if (p.frozenT > 0 || p.travel || p.immuneT > .5) return false; const md = G.mode, w = b.lvl.w, gn = navNameFor(p), T = TAB[gn]; let foes, ok = null, worth = null, to = null;
  if (md === ModeLoup) { if (p === G.wolf) return false; foes = [G.wolf]; }
  else if (md === ModeDrapeau) { if (G.flag.carrier !== p) return false; foes = G.players.filter(q => q !== p && !q.travel); ok = (x, y) => scoresAt(p.zone, x, y - 14); }
  else if (md === ModeEpervier) { if (p.hawk || p.safe || !p.leftPocket || b.rush > 1) return false; foes = G.players.filter(q => q.hawk && !q.travel); to = (G.ep.dir > 0 ? G.map.pocketSpotsR : G.map.pocketSpots)[p.id % 3]; }
  else return false;
  const g = navGraph(gn);
  if (to) { const gs = surfAt(g, to.x, to.y, true); if (gs >= 0) worth = (s, x) => -Math.min(s === gs ? Math.abs(to.x - x) / 240 : navPlan(g, s, x, gs, to.x, {}).cost, 30) * w.vG * (b.rush ? 3 : 1); }   // il a un but : fuir, oui, mais dans le bon sens
  else if (T && md === ModeLoup) { const c = cellOf(T, g, foes[0], landOf); if (c >= 0) worth = (s, x) => { const S = g.S[s], [a, n] = T.at[s]; return T.W[c * T.T + a + clamp(Math.floor((x - S[1]) / (S[3] - S[1]) * n), 0, n - 1)] / 63 * w.vT; }; }
  // Drapeau : déjà au contact, aucune esquive ne vaut mieux qu'une autre : on file chez soi (avant, tout le monde s'entassait dans un coin)
  if (md === ModeDrapeau && foes.some(q => q.frozenT < .4 && Math.abs(q.x - p.x) < PW * 1.6 && Math.abs(q.y - p.y) < PH * 1.3)) return false;
  if (!escapeMove(p, foes, ok, worth)) return false;
  const r = scriptStep(b.sc, p, 0); b.dir = r.dir || 0; if (r.jump) b.jump = true; return true;
}
// poursuite à vue (chase.js) : qui poursuit-il ? Combien coûterait la suite de ce qu'il fait déjà ?
function lookChase(p, b, dt) {
  if (b.hN > G.elapsed || G.lookT === G.elapsed) return false;
  if (p.frozenT > 0 || p.travel) return false;
  const w0 = b.lvl.w, q = G.mode === ModeLoup ? p === G.wolf && (b.goal && b.goal.q && b.goal.q.immuneT <= .3 ? b.goal.q : nearestOther(p, r => r.immuneT <= .3)) : G.mode === ModeDrapeau ? G.flag.carrier !== p && G.flag.carrier : G.mode === ModeParcours ? w0.hC && p === G.cat && G.mouse : G.mode === ModeEpervier ? p.hawk && b.goal && b.goal.q && !b.goal.q.safe && b.goal.q : G.mode === ModeZone ? b.goal && b.goal.stomp && b.goal.q.immuneT <= .5 && b.goal.q : null;
  if (!q || q.travel || q.out) return false;
  if (G.mode !== ModeZone && !(p.onGround && supportOf(p) === supportOf(q))) {
    if (b.state === 'lexec' && b.toW || G.rot && (supportOf(p) === G.rot || supportOf(q) === G.rot)) return false;   // en route vers le carré ou l'étoile
    // la proie est au-dessus et le vrai chemin est long : à vue, il sauterait sur place juste sous elle. Il suit le chemin
    const g = navGraph(navNameFor(p)), s = feetSurf(g, q), c = b.state === 'exec' && b.edge ? b.edge[3] : surfAt(g, p.x + PW / 2, p.y + PH, true); if (c >= 0 && s >= 0 && c !== s) { const d = navDistTo(g, s)[c]; if (d > 1e8 || d > 1.8 && p.y - q.y > 1.2 * U) return false; }
  }
  if (!chaseMove(p, q, dt, G.mode === ModeZone ? (p.onGround ? 1 : undefined) : planCost(p, b, q), G.mode === ModeZone)) return false;
  const r = scriptStep(b.sc, p, 0); b.dir = r.dir || 0; if (r.jump) b.jump = true; return true;
}
// temps estimé si l'on garde le plan en cours (saut du graphe déjà lancé, ou chemin au sol)
function planCost(p, b, q) {
  const g = navGraph(navNameFor(p)), s = feetSurf(g, q); if (s < 0) return undefined;
  if (p.onGround) { const c = surfAt(g, p.x + PW / 2, p.y + PH, false); if (c < 0) return undefined; return c === s ? Math.abs(q.x - p.x) / 240 : navPlan(g, c, p.x + PW / 2, s, q.x + PW / 2, { ban: b.ban }).cost; }
  if (b.state === 'exec' && b.edge) { const e = b.edge; return Math.max(0, e[5] - b.tau) + (e[3] === s ? Math.abs(q.x + PW / 2 - e[4]) / 240 : navPlan(g, e[3], e[4], s, q.x + PW / 2, { ban: b.ban }).cost); }
  return undefined;
}

// Culs-de-sac (map.nooks) : un coin fermé sous un toit en pente, avec une seule sortie. Un bot s'y croyait à l'abri et restait au fond.
// Il n'y passe plus qu'un instant, ressort par la bonne porte, et n'y revient pas tout de suite.
function leaveNook(p, b, dt) {
  const x = p.x + PW / 2, foot = p.y + PH, k = G.map.nooks.find(n => x > n.x1 && x < n.x2 && foot < n.y2 + 6 && foot > n.y1 + (n.y2 - n.y1) * (x - n.x1) / (n.x2 - n.x1) + 20);
  if (!k) {
    b.nkT = Math.max(0, (b.nkT || 0) - dt * .15); const q = b.nkGo; if (!q) return false;
    // il a passé le seuil : il continue jusqu'à ce qu'il soit vraiment dehors, sinon il rentrait aussitôt
    if (G.elapsed > b.nkEnd || foot > q.y2 + 30 || (x - (q.out < 0 ? q.x1 : q.x2)) * q.out > 45 || foot < q.y2 - 60) { b.nkGo = null; b.t = 0; return false; }
    b.dir = q.out; b.why = 'sortie'; return true;
  }
  b.nkT = (b.nkT || 0) + dt; const g = b.goal, tq = g && g.q, foe = g && (g.flee || g.avoid);
  if (tq && tq.x > k.x1 && tq.x < k.x2 && Math.abs(tq.y - p.y) < 60) return false;   // sa proie y est aussi : il va la chercher
  if (!b.nkGo) {
    if (b.nkT < 1.1 || foe && b.nkT < 2.6 && Math.abs(foe.y - p.y) < 1.2 * U && (foe.x - p.x) * k.out > 0 && Math.abs(foe.x - p.x) < 1.6 * U) return false;   // le poursuivant est à la porte : il a le droit d'attendre un peu
    b.nkGo = k; b.nkEnd = G.elapsed + 3; const gr = navGraph(navNameFor(p)), s = gr ? surfAt(gr, x, k.y2, true) : -1; if (s >= 0) for (const e of gr.E) if (e[3] === s) botBan(b, e, 9);
    Object.assign(b, { state: 'walk', edge: null, vo: null, gs: undefined, runup: false, stuckT: 0 });
  }
  b.dir = k.out; b.jump = false; b.why = 'sortie'; return true;
}
export function botWalker(p, dt) {
  const b = p.bot, L = b.lvl;
  b.t -= dt;
  if (b.hesT > 0) { b.hesT -= dt; b.dir = 0; b.why = 'hes'; return; }
  // Épervier : même occupé à esquiver, l'oiseau garde un œil sur l'heure et sur les autres (sinon il esquivait jusqu'au bout du temps)
  if (G.mode === ModeEpervier && !p.hawk && !p.safe && p.leftPocket && !(b.epN > G.elapsed && b.epNr === G.ep.round)) { b.epN = G.elapsed + (L.smart ? .2 : .45); b.epNr = G.ep.round; const r0 = b.rush || 0, q = botGoal(p); if ((b.rush || 0) !== r0) { b.goal = q; b.gs = undefined; b.t = 0; } }
  // Drapeau : il vient de le prendre. Le plan de poursuite ne vaut plus rien : tout de suite, il repense sa route vers chez lui
  if (G.mode === ModeDrapeau) { const h = G.flag.carrier === p; if (h && !b.flag) Object.assign(b, { state: 'walk', edge: null, goal: null, gs: undefined, runup: false, t: 0, hN: 0 }); b.flag = h; }
  if (G.map.nooks && leaveNook(p, b, dt)) return;
  const wall = G.elapsed < b.wallT;
  if (!wall && reflex(p, b, L)) return;
  if (!wall && !tired() && (L.w.hu && lookChase(p, b, dt) || L.w.ev && lookEscape(p, b))) return;
  // saut calculé par simulation (plateformes mobiles, saut sur la tête)
  if (b.state === 'lexec') {
    const r = scriptStep(b.sc, p, dt); b.why = 'local';
    // il pousse un mur sans avancer (compté d'un plan à l'autre) : il laisse ces calculs un moment et reprend un vrai chemin
    if (r.dir && p.onGround && Math.abs(p.x - b.scX) < 3) b.scT += dt; else if (p.onGround || Math.abs(p.x - b.scX) > 12) { b.scX = p.x; b.scT = 0; }
    if (b.scT > .4) { r.done = true; b.scT = 0; b.lsT = b.wallT = G.elapsed + 1.2; }
    if (r.done) { b.state = 'walk'; b.t = Math.min(b.t, 0.04); b.dir = 0; b.toW = false; }
    else { b.dir = r.dir; if (r.jump) p.bot.jump = true; return; }
  }
  // trampoline : il relance le bot à chaque contact, qui ne « touche » donc jamais le sol (ni fin de saut, ni nouveau plan)
  if (p.bounceN !== b.bN) {
    const x0 = p.x + PW / 2;
    b.bN = p.bounceN; b.bounces = G.elapsed - (b.bT ?? -9) < 2.5 ? (b.bounces || 0) + 1 : 1; b.bT = G.elapsed;
    b.bS = G.solids.find(s => s.kind === 'bounce' && x0 > s.x - PW && x0 < s.x + s.w + PW && Math.abs(s.y - p.y - PH) < 40) || b.bS;
    if (b.state === 'exec' && (b.bounces >= 2 || !b.edge)) { b.state = 'walk'; b.edge = null; b.t = 0; }   // un saut prévu peut passer par un rebond, pas par deux
  }
  // exécution d'un saut du graphe
  if (b.state === 'exec') {
    b.why = 'exec'; b.tau += dt; const pl = b.plan;
    b.dir = (pl[2] >= 0 && b.tau >= pl[2]) ? pl[3] : pl[0];
    if (!p.onGround) b.air = true;
    if ((b.air && p.onGround) || b.tau > 2.5) {
      b.state = 'walk'; b.t = Math.min(b.t, 0.04);
      if (b.edge) {   // atterri ailleurs que prévu ? au bout de deux ratés on évite ce saut un moment
        const g2 = navGraph(navNameFor(p)), c2 = g2 ? surfAt(g2, p.x + PW / 2, p.y + PH, false) : -1;
        if (c2 !== b.edge[3]) { b.fail = (b.failE === b.edge ? b.fail : 0) + 1; b.failE = b.edge; if (b.fail >= 2) { botBan(b, b.edge, 8); b.fail = 0; } }
        b.edge = null;
      }
    }
    if (b.state === 'exec') return;
  }
  const gn = navNameFor(p), g = navGraph(gn), x = p.x + PW / 2, y = p.y + PH;
  if (b.gn !== gn) { if (L.w.vi) wantTable(gn); b.gn = gn; Object.assign(b, { goal: null, edge: null, gs: undefined, pen: undefined, wx: undefined, vo: null, ban: null, runup: false, t: 0 }); }   // autre graphe (attrapé, manche suivante) : les numéros de surfaces ne veulent plus rien dire
  if (!g) { b.dir = 0; b.why = 'nog'; return; }
  // bloqué ? un petit saut pour se décoincer
  if (Math.abs(x - b.lastX) < 0.5 && b.dir !== 0) b.stuckT += dt; else b.stuckT = Math.max(0, b.stuckT - dt * 0.5);
  b.lastX = x;
  if (b.stuckT > 0.6) { b.stuckT = 0; botJump(p, null, [b.dir || 1, 1, -1, 0]); b.why = 'unstuck'; return; }
  // mode Zone : on s'écarte de celui qui va nous retomber sur la tête
  if (G.mode === ModeZone && L.dodge && Math.random() < L.dodge) {
    for (const q of G.players) if (q !== p && !q.out && q.vy > 60 && q.y + PH < p.y + 6 && q.y > p.y - 130 && Math.abs(q.x - p.x) < 46) { b.dir = Math.sign(p.x - q.x) || 1; b.why = 'dodge'; return; }
  }
  if (!p.onGround && !(p.airT > 0.4 && Math.abs(p.vy) < 1)) {   // en l'air hors d'un plan : on garde la direction (sauf si on est coincé en suspens)
    if (b.bS && G.elapsed - b.bT < 2) offBounce(p, b);   // relancé par un trampoline : on en sort
    return;
  }
  // épervier : un oiseau à portée, il cherche le bond qui le rattrape
  if (G.mode === ModeEpervier && p.hawk && L.pounce && canSearch(p)) {
    const hawkN = G.players.filter(r => r.hawk).length;   // en meute, chacun bondit moins : sinon tout est fini à la deuxième manche
    const q = nearestOther(p, r => !r.hawk && !r.safe && r.leftPocket && r.immuneT <= 0.3);
    if (q && !wall && Math.abs(q.x - p.x) < 2.6 * U && Math.abs(q.y - p.y) < 1.9 * U && Math.random() < L.pounce / hawkN) { const best = pounceSearch(p, q, false, L.w); if (best) { startLocal(p, best); b.why = 'pounce'; return; } }
  }
  // oiseau serré de près : il esquive
  if (G.mode === ModeEpervier && !p.hawk && !p.safe && p.leftPocket && canSearch(p)) {
    const near = G.players.filter(h => h.hawk && !h.travel && Math.abs(h.x - p.x) < 1.6 * U && Math.abs(h.y - p.y) < 1.8 * U);
    if (near.length && !(b.rush > 1) && Math.random() < L.esq) { const best = dodgeSearch(p, near, G.ep.dir, false, L.w); if (best) { startLocal(p, best); b.why = 'dodge'; return; } }
  }
  if (b.t <= 0 || !b.goal) {
    b.t = (G.mode === ModeEpervier && p.hawk ? L.hunt : L.replan) * (0.8 + Math.random() * 0.4); b.aimDx = (Math.random() * 2 - 1) * L.aim;
    if (Math.random() < (G.mode === ModeParcours && p === G.cat && L.catHes || L.hesit)) { b.hesT = 0.2 + Math.random() * 0.25; b.dir = 0; return; }
    b.goal = botGoal(p); b.t0 = G.elapsed; b.gs = undefined; b.pen = undefined;
    b.extra = orbEdges(p, g);
    if (b.goal && b.goal.avoid && (L.ant || b.goal.race)) { const c0 = b.goal.race ? surfAt(g, x, y, false) : -1; b.pen = c0 >= 0 ? racePen(g, p, c0, b.goal.race) : dangerPen(g, b.goal.avoid, b.extra, L.w); if (b.goal.bold && b.pen) { const k = b.goal.rush ? .12 : .4; b.pen = b.rush > 1 ? undefined : b.pen.map(v => v * k); } }
  }
  boredom(p, g, x, y, b.goal);
  const goal = b.det ? { x: b.det.x, y: b.det.y } : b.goal;
  if (!goal) {   // rien à faire (à l'abri, en attente) : on fait les cent pas plutôt que rester figé
    const c = surfAt(g, x, y, false); if (c < 0) { b.dir = 0; b.why = 'nogoal'; return; }
    const s = g.S[c]; if (b.wx === undefined || b.wxS !== c || Math.abs(b.wx - x) < 8 || G.elapsed > b.wxT) { b.wx = s[1] + 8 + Math.random() * Math.max(0, s[3] - s[1] - 16); b.wxS = c; b.wxT = G.elapsed + 1 + Math.random() * 2; }
    b.dir = Math.abs(b.wx - x) > 8 ? Math.sign(b.wx - x) : 0; b.why = 'idle'; return;
  }
  if (goal.wait) { b.dir = 0; b.why = 'wait'; return; }
  // au Parcours, les sauts en course coincent le chat dans les couloirs : un chat fort s'en passe
  const opt = { noRun: p === G.cat && G.mode === ModeParcours ? !L.catRun : !L.run && G.mode !== ModeEpervier, ban: b.ban, extra: b.extra, pen: b.pen };
  const mySup = supportOf(p), tq = goal.q, tSup = tq ? supportOf(tq) : null;
  let cur = surfAt(g, x, y, false);
  if (isDyn(mySup)) cur = -1;

  // cible juste à portée en mode Zone : on cherche un saut qui retombe sur sa tête
  if (goal.stomp && tq && Math.abs(tq.x - p.x) < 190 && tq.y - p.y < 60 && tq.y - p.y > -170 && Math.random() < L.stomp && canSearch(p)) {
    const best = localSearch(p, 'stomp', { q: tq, tx: tq.x + PW / 2, g });
    if (best) { startLocal(p, best); b.why = 'stomp'; return; }
  }
  // cible posée sur une plateforme mobile ou le carré tournant
  if (tq && isRide(tSup)) {
    if (mySup === tSup) { const dx = tq.x - p.x; b.dir = Math.abs(dx) > 6 ? Math.sign(dx) : 0; b.why = 'ride'; return; }
    if (Math.hypot(tq.x - p.x, tq.y - p.y) < 6 * U && canSearch(p)) {
      const best = localSearch(p, 'onto', { sup: tSup, tx: tq.x + PW / 2, ty: tq.y + PH, g });
      if (best && (tSup !== G.rot || best.score > 500)) { startLocal(p, best); b.toW = tSup === G.rot; return; }
    }
  }
  // le bot lui-même est sur un support mobile (ou hors graphe)
  if (cur < 0) {
    if (isDyn(mySup) && !isRide(mySup)) {   // sur un bloc qui tombe : on en descend tout de suite
      b.dir = (p.x + PW / 2 < mySup.x + mySup.w / 2) ? -1 : 1; b.why = 'offblock'; if (Math.random() < 0.05) botJump(p, null, [b.dir, 1, -1, 0]); return;
    }
    if (goal.keepAway && L.w.vW && wheelHome(p, mySup)) {   // porteur du drapeau sur le carré, chez lui : il y tient l'équilibre (s'il est serré, lookEscape décide)
      const hx = wheelHome(p, mySup); b.dir = Math.abs(hx - x) > 5 ? Math.sign(hx - x) : 0; b.why = 'roue'; return;
    }
    if (isDyn(mySup)) {
      if (canSearch(p)) {
        const gs0 = goal.x !== undefined ? surfAt(g, goal.x, goal.y, true) : -1;
        const dist = gs0 >= 0 ? navDistTo(g, gs0) : g.S.map(() => 0);
        const best = localSearch(p, 'exit', { dist, g, tx: goal.x });
        if (best) { startLocal(p, best); b.exitN = 0; b.toW = true; return; }
        b.exitN = (b.exitN || 0) + 1;
      }
      b.rideT = b.rideR === mySup && G.elapsed - b.rideL < .3 ? b.rideT + G.elapsed - b.rideL : 0; b.rideR = mySup; b.rideL = G.elapsed;
      if (mySup === G.rot && WHEEL[gn] && b.rideT < 6 && !b.rush) { const dx = G.rot.cx - x; b.dir = Math.abs(dx) > 14 ? Math.sign(dx) : 0; b.why = 'roue'; return; }   // la bonne face arrive : il garde l'équilibre et attend
      if ((b.exitN || 0) >= 3 || (b.rush && b.rideT > .7)) {   // aucun saut trouvé : on se laisse tomber par le bord
        const o = mySup, cx = o.cx !== undefined ? o.cx : o.x + o.w / 2, tx = goal.x !== undefined ? goal.x : G.map.W / 2;
        b.dir = Math.sign(tx - cx) || 1; b.why = 'dropoff'; return;
      }
      b.dir = 0; b.why = 'ride'; return;
    }
    const tx = goal.x !== undefined ? goal.x : G.map.W / 2; b.dir = Math.abs(tx - x) > 10 ? Math.sign(tx - x) : (b.dir || 1); b.why = 'nocur'; return;
  }

  // porteur chez lui, près du carré, sans personne à portée immédiate : il monte dessus, c'est l'endroit le plus dur à atteindre
  if (goal.keepAway && L.w.vW && G.rot && !(b.whT > G.elapsed) && Math.abs(G.rot.cx - x) < 3 * U && y > G.rot.cy - 2 * U && y < G.rot.cy + 1.6 * U && wheelHome(p, G.rot)) {
    b.whT = G.elapsed + .35; const best = localSearch(p, 'onto', { sup: G.rot, tx: wheelHome(p, G.rot), ty: G.rot.cy - (G.rot.half || G.rot.rOut), g }); if (best && best.score > 500) { startLocal(p, best); return; }
  }
  // la proie est sur le carré ou l'étoile : on va d'où l'on saute dessus
  if (tq && tSup === G.rot && G.rot && takeWheel(p, g, cur, x, wheelRoute(g, gn, cur, x, -1, opt), opt, dt)) return;
  if (L.w.vi && !b.det && goal.flee && fleeMove(p, g, gn, cur, x, dt)) return;
  let gs, gx;
  if (goal.flee || goal.keepAway) {
    if (b.gs === undefined) b.gs = pickGoalSurface(p, g, cur, goal, b.extra);
    gs = b.gs; if (gs < 0) { b.dir = 0; b.why = 'nogs'; return; }
    const s = g.S[gs]; gx = (s[1] + s[3]) / 2;
    const foe = goal.flee || goal.avoid;
    if (gs === cur && foe) {
      if (Math.hypot(foe.x - p.x, foe.y - p.y) < 320) gx = (foe.x + PW / 2 < gx) ? s[3] - 6 : s[1] + 6;   // au bout opposé à l'adversaire
      else {   // adversaire loin : on ne reste pas planté, on fait les cent pas
        if (b.wx === undefined || b.wxS !== gs || Math.abs(b.wx - x) < 10 || G.elapsed > b.wxT) { b.wx = s[1] + 8 + Math.random() * Math.max(0, s[3] - s[1] - 16); b.wxS = gs; b.wxT = G.elapsed + 1 + Math.random() * 1.5; }
        gx = b.wx;
      }
    }
  } else {
    if (tq && L.smart && !tq.onGround && !tq.travel) {   // cible en plein saut : on calcule où elle va retomber
      if (!b.pred || b.pred.q !== tq || G.elapsed > b.pred.t) {
        const d = Math.abs(tq.mvx) > 30 ? Math.sign(tq.mvx) : 0;
        const r = dynSim(tq, { xs: 0, dA: 0, pl: [d, 0, -1, 0] }, 1.0, null);
        b.pred = { q: tq, t: G.elapsed + 0.08, x: r.x, y: r.y, ok: r.ground };
      }
      if (b.pred.ok) { goal.x = b.pred.x; goal.y = b.pred.y; }
    }
    let tx = goal.x;
    gs = surfAt(g, goal.x, goal.y, true); if (gs < 0) gs = cur;
    if (tq && L.ant) {   // anticipation : là où la cible sera quand on arrivera
      const v = clamp((tq.mvx || 0) + (tq.kbVx || 0), -300, 300), T = Math.min(b.lastCost || 0.5, 1.4);
      tx += v * T * (G.mode === ModeEpervier ? L.pounce : L.ant) * L.w.aK;
      if (goal.dest && L.lead && G.mode !== ModeEpervier && (tq.x - p.x) * Math.sign(goal.dest.x - tq.x) > -20 && Math.abs(tq.x - p.x) > 90)   // l'oiseau file vers sa poche : on lui coupe la route
        tx += Math.sign(goal.dest.x - tq.x) * Math.min(260 * L.lead / 0.15, Math.abs(goal.dest.x - tq.x) * 0.6);
      if (gs >= 0) { const S = g.S[gs]; tx = clamp(tx, S[1] + 4, S[3] - 4); }
    }
    gx = tx + b.aimDx;
  }
  let r = null;
  if (gs !== cur) {
    r = navPlan(g, cur, x, gs, gx, opt);
    if (!r.edge && opt.noRun) r = navPlan(g, cur, x, gs, gx, Object.assign({}, opt, { noRun: false }));   // un débutant ose le saut en course quand c'est la seule issue (sortie du nid)
    if (!r.edge && b.ban && b.ban.size) { r = navPlan(g, cur, x, gs, gx, Object.assign({}, opt, { noRun: false, ban: null })); if (r.edge) b.ban = null; }   // tout est interdit : on oublie
    // le carré ou l'étoile, comme un vrai chemin : parfois le seul (haut à droite du Château), parfois le plus court
    const way = wheelRoute(g, gn, cur, x, gs, opt); if (way && (!r.edge || way.cost + 1 < r.cost) && takeWheel(p, g, cur, x, way, opt, dt)) return;
    if (r.edge) b.lastCost = r.cost;
    else {   // inatteignable par le graphe : on vise la surface accessible la plus proche du but
      const { dist } = navPlan(g, cur, x, undefined, 0, opt);
      // … ou seulement par ce qui bouge (carré du Château, étoile de la Neige) : on va sauter dessus, il nous y mènera
      const ride = rideFor(g, dist, goal, gs, gx, y);
      if (ride) {
        if (Math.abs(ride.x - x) < 210 && canSearch(p)) { const best = localSearch(p, 'onto', { sup: ride.o, tx: ride.x, ty: ride.y, g }); if (best) { startLocal(p, best); return; } }
        const S = g.S[ride.s], tx = clamp(ride.x, S[1] + 14, S[3] - 14);
        if (ride.s === cur) { b.dir = Math.abs(tx - x) > 8 ? Math.sign(tx - x) : 0; b.why = 'waitride'; return; }
        gs = ride.s; gx = tx; r = navPlan(g, cur, x, gs, gx, opt); if (r.edge) { followEdge(p, g, cur, gs, r.edge, x, dt); return; }
      }
      let bi = cur, bd = 1e9; const gy = goal.y !== undefined ? goal.y : surfY(g.S[gs], gx);
      for (let i = 0; i < g.S.length; i++) { if (dist[i] > 50) continue; const S = g.S[i], cx = clamp(gx, S[1], S[3]); const d = Math.hypot(cx - gx, surfY(S, cx) - gy) + dist[i] * 40; if (d < bd) { bd = d; bi = i; } }
      // la cible est dessous, sous la glace du lac : au lieu de rester planté au-dessus d'elle (comme s'il l'avait touchée),
      // le bot va piétiner la plaque de glace la plus proche d'elle pour la casser et plonger
      const fl = gy > y + 40 ? floeToward(g, dist, gx) : -1;
      if (fl >= 0) { bi = fl; gx = clamp(gx, g.S[fl][1] + 10, g.S[fl][3] - 10); b.why = 'breakice'; }
      gs = bi; r = gs !== cur ? navPlan(g, cur, x, gs, gx, opt) : null;
    }
  } else b.lastCost = Math.abs(gx - x) / 220;
  if (gs === cur || !r || !r.edge) {
    const s = g.S[cur]; const gxc = clamp(gx, s[1] + 4, s[3] - 4);
    const dx = gxc - x; b.dir = Math.abs(dx) > 8 ? Math.sign(dx) : 0; b.why = b.dir ? 'same' : 'arrived';
    // la cible est au-dessus de nous (sur quelque chose que le graphe ne connaît pas) : on cherche un saut pour la rejoindre
    const ty = goal.y !== undefined ? goal.y : y;
    if (!goal.flee && !goal.keepAway && ty < y - 18 && Math.abs(goal.x - x) < 6 * U && canSearch(p)) {
      const best = localSearch(p, 'onto', { sup: tSup, surf: surfAt(g, goal.x, ty, false), tx: goal.x, ty, g });
      if (best) { startLocal(p, best); return; }
      if (Math.abs(dx) <= 8 && Math.abs(goal.x - x) > 30) b.dir = Math.sign(goal.x - x);   // on se place mieux et on réessaie
    }
    if (tq && !goal.stomp && Math.abs(tq.x - p.x) < 60 && tq.y < p.y - 12 && tq.y > p.y - 70 && Math.random() < L.stomp * dt * 8) { botJump(p, null, [Math.sign(tq.x - p.x) || 1, 1, -1, 0]); return; }
    return;
  }
  followEdge(p, g, cur, gs, r.edge, x, dt);
}
// fuite apprise (pursuit.js) : le bot poursuivi, au Loup et avec le Drapeau. Rend vrai s'il a décidé
const landOf = q => { const d = Math.abs(q.mvx) > 30 ? Math.sign(q.mvx) : 0; return dynSim(q, { xs: 0, dA: 0, pl: [d, 0, -1, 0] }, 1.2, null); };
// assez d'élan possible d'ici pour ce saut en course ?
function canRun(p, x, e) {
  if (!e[6]) return true; const d = BOT_PLANS[e[2]][0], H = handlingFor(settings.sens), need = RUN * H.run * .92, vd = p.mvx * d, ahead = (e[1] - x) * d;
  return ahead > -8 && (vd >= 0 ? vd * vd : -2 * vd * vd) + 2 * H.aa * ahead >= need * need;
}
function fleeMove(p, g, gn, cur, x, dt) {
  const b = p.bot, w = b.lvl.w, T = TAB[gn]; if (!T) return false; if (G.mode !== ModeLoup || p === G.wolf) return false; let foes = [G.wolf];
  foes = foes.filter(q => !q.travel && !q.out && Math.hypot(q.x - p.x, q.y - p.y) < 9 * U); if (!foes.length) return false;   // personne en vue : il se promène comme d'habitude
  // un saut choisi se tient jusqu'au bout (élan compris) : hésiter au bord ferait perdre plus que l'imprévu
  if (!(b.vo && b.vo.e && b.vo.e[0] === cur && G.elapsed < b.vHold) && (b.vT !== b.t0 || !b.vo)) {
    b.vT = b.t0; const fc = foes.map(q => cellOf(T, g, q, landOf)).filter(c => c >= 0); if (!fc.length) return false;
    const l = choices(T, gn, cellOf(T, g, p, landOf), fc, b.ban, w.vz).filter(q => !q.e || w.vr || canRun(p, x, q.e)); if (!l.length) return false;
    let o = l[0]; const k = b.vo && l.find(q => q.k === b.vo.k && q.e === b.vo.e); if (k && k.v > o.v - w.vh) o = k; if (o !== k) b.vHold = G.elapsed + w.vo; b.vo = o;
  }
  const o = b.vo; if (o.e) { const n = b.ban && b.ban.size; followEdge(p, g, cur, o.e[3], o.e, x, dt); if (b.ban && b.ban.size !== n) b.vo = null; } else { b.dir = o.k; b.why = 'flee'; }
  return true;
}
// Passer par le carré du Château ou l'étoile de la Neige pour aller à « gs » (-1 : monter dessus suffit). Ses entrées et ses sorties, avec la part
// des angles où le saut réussit, viennent de wheel-data.js ; le coût compte l'attente de la bonne face.
function wheelRoute(g, gn, cur, x, gs, opt) {
  const W = WHEEL[gn], o = G.rot; if (!W || !o || cur < 0) return null; const turn = Math.min(6, (o.shape === 'star' ? 2 * Math.PI / o.n : Math.PI / 2) / Math.max(.1, Math.abs(o.w))), wait = k => (1 - k) * turn / 2;
  let out = 0; if (gs >= 0) { const to = navDistTo(g, gs); out = 1e9; for (const [s, k] of W.out) out = Math.min(out, wait(k) + .8 + to[s]); if (out > 50) return null; }
  const { dist, px } = navPlan(g, cur, x, undefined, 0, opt); let best = null;
  for (const [s, lx, k] of W.in) { const c = dist[s] + Math.abs((s === cur ? x : px[s]) - lx) / 220 + wait(k) + .8 + out; if (c < 60 && (!best || c < best.cost)) best = { s, x: lx, cost: c }; }
  return best;
}
function takeWheel(p, g, cur, x, way, opt, dt) {
  const b = p.bot; if (!way) return false; b.lastCost = way.cost;
  if (way.s === cur) {
    const dx = way.x - x;
    if (Math.abs(dx) < 60 && canSearch(p)) { const best = localSearch(p, 'onto', { sup: G.rot, tx: G.rot.cx, ty: G.rot.cy - (G.rot.half || G.rot.rOut), g }); if (best && best.score > 500) { startLocal(p, best); b.toW = true; return true; } }
    b.dir = Math.abs(dx) > 8 ? Math.sign(dx) : 0; b.why = 'attend'; return true;
  }
  const r = navPlan(g, cur, x, way.s, way.x, opt); if (!r.edge) return false; followEdge(p, g, cur, way.s, r.edge, x, dt); return true;
}
// où se tenir sur le carré (ou l'étoile) pour être chez soi avec le drapeau ? 0 : ce n'est pas chez lui
function wheelHome(p, o) {
  if (G.mode !== ModeDrapeau || o !== G.rot) return 0; const top = o.cy - (o.half || o.rOut);
  for (const k of [0, -.35, .35]) if (scoresAt(p.zone, o.cx + (k * U || 0) - (k ? 0 : 12), top) && scoresAt(p.zone, o.cx + (k * U || 0) + (k ? 0 : 12), top)) return o.cx + k * U;
  return 0;
}
function rideFor(g, dist, goal, gs, gx, y) {
  const list = (G.rot && !WHEEL[g.name] ? [G.rot] : []).concat((G.movers || []).filter(isRide)); if (!list.length || G.mode === ModeEpervier) return null;
  let best = null, bd = 1e9; const gy = goal.y !== undefined ? goal.y : y;
  for (const o of list) {
    const cx = o.cx !== undefined ? o.cx : o.x + o.w / 2, cy = o.cx !== undefined ? o.cy - (o.half || o.rOut) : o.y, far = Math.hypot(cx - gx, cy - gy);
    for (let i = 0; i < g.S.length; i++) { if (dist[i] > 50) continue; const S = g.S[i], px = clamp(cx, S[1], S[3]), py = surfY(S, px); if (py < cy - 60 || py > cy + 230) continue;
      const d = Math.hypot(px - cx, py - cy) * 2 + far + dist[i] * 40; if (d < bd) { bd = d; best = { o, s: i, x: cx, y: cy }; } }
  }
  return best && Math.hypot(best.x - gx, best.y - gy) < 4.5 * U ? best : null;
}
// suivre un passage du graphe : marcher, prendre de l'élan, sauter
function followEdge(p, g, cur, gs, e, x, dt) {
  const b = p.bot;
  if (e[2] === -3) { const dx = e[1] - x; b.dir = Math.abs(dx) > 3 ? Math.sign(dx) : 0; b.why = 'orb'; return; }   // vers la perle
  if (e[2] < 0) { b.dir = e[2] === -1 ? 1 : -1; b.why = 'step'; return; }   // passage à pied vers la surface voisine
  const pl = BOT_PLANS[e[2]], d = pl[0];
  if (e[6]) {   // saut en pleine course
    const H = handlingFor(settings.sens), RX = RUN * H.run, need = RX * 0.9;
    const ahead = (e[1] - x) * d, room = b.runup && b.stuckT > .05 ? 0 : (x - g.S[cur][d > 0 ? 1 : 3]) * d, vd = p.mvx * d;
    const vt2 = vd >= 0 ? vd * vd + 2 * H.aa * ahead : 2 * H.aa * ahead - 2 * vd * vd;   // vitesse prévue au point d'appel
    const goRunup = () => { if (b.ruE !== e) { b.ruE = e; b.ruN = 0; } if (++b.ruN > 2) { botBan(b, e, 6); b.dir = 0; return; } b.runup = true; b.ruT = 0; b.dir = -d; b.why = 'runup'; };
    if (b.runup) { b.ruT = (b.ruT || 0) + dt; if (b.ruT > 0.9) { botBan(b, e, 6); b.dir = 0; return; } if (ahead >= 50 || room < 6) b.runup = false; else { b.dir = -d; b.why = 'runup'; return; } }
    if (ahead > 2) {
      if (vt2 < need * need && room > 12 && Math.abs(p.mvx) < 60) { goRunup(); return; }
      b.dir = d; b.why = 'run'; return;
    }
    if (ahead > -10 && (vd >= need || room < 12)) { tryJump(p, g, e, pl, gs); return; }
    if (room > 12) { goRunup(); return; }
  }
  const dx = e[1] - x;
  if (Math.abs(dx) > 5 && !(b.stuckT > .1 && Math.abs(dx) < 20)) { b.dir = Math.sign(dx); b.why = 'toedge'; return; }   // contre un mur ou le bord de la carte : on saute d'ici
  if (Math.abs(p.mvx) > 40) { b.dir = 0; b.why = 'brake'; return; }   // on s'arrête net avant de sauter (plans testés à l'arrêt)
  tryJump(p, g, e, pl, gs);
}
// saut du graphe, vérifié juste avant : les graphes sont faits avec la sensibilité 5 et des plateformes au repos
function tryJump(p, g, e, pl, gs) {
  const b = p.bot, q = e[7] === 1 ? pl : checkJump(p, g, e[3], pl, navDistTo(g, gs));
  if (q) botJump(p, e, q); else { botBan(b, e, 3); b.dir = 0; b.why = 'nojump'; }
}

