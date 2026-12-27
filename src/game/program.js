import { MODES } from '../modes/index.js';
import { TOUR, settings } from '../core/state.js';
/* =========================================================
   PROGRAMME DU TOURNOI : une suite de modes, chacun avec sa carte, sa durée et son nombre de manches
   settings.prog : [{ mode, map, duration, epRound, snowT, n }] ; settings.progAt : la ligne montrée dans les réglages. Les réglages
   habituels (mode, carte, durée) sont ceux de cette ligne : les changer la change. Les points s'additionnent d'un mode à l'autre.
   ========================================================= */
export const TOUR_MIN = 3, TOUR_MAX = 9;
const KEYS = ['mode', 'map', 'duration', 'epRound', 'snowT'], grab = s => { const o = {}; for (const k of KEYS) o[k] = s[k]; return o; };
export const roundsOf = P => P.reduce((a, q) => a + q.n, 0);
export const isTour = s => s.format === 'tournament';
// le programme de ces réglages, toujours valable (une ligne par défaut : le mode choisi)
export function progOf(s) {
  const P = (Array.isArray(s.prog) ? s.prog : []).filter(q => q && MODES[q.mode] && q.n >= 1).slice(0, TOUR_MAX);
  return P.length ? P : [{ ...grab(s), n: Math.max(TOUR_MIN, Math.min(TOUR_MAX, +s.bestOf || TOUR_MIN)) }];
}
// ce qui fait un tournoi : les modes et leurs manches (changer une carte ou une durée en route ne le recommence pas)
export const progSig = s => progOf(s).map(q => q.mode + q.n).join('/');
export function stepAt(P, round) { let k = 0; while (k < P.length - 1 && round >= P[k].n) round -= P[k++].n; return k; }
export function loadStep(k) { const P = progOf(settings); settings.progAt = Math.max(0, Math.min(P.length - 1, k)); Object.assign(settings, grab(P[settings.progAt])); }
// les réglages montrés sont recopiés dans leur ligne ; la Déneigeuse se joue en course (la balade n'a pas de fin)
export function syncStep() {
  if (!isTour(settings)) return;
  if (settings.mode === 'deneige' && !settings.snowT) settings.snowT = 120;
  const P = progOf(settings), at = settings.progAt = Math.max(0, Math.min(P.length - 1, settings.progAt || 0));
  P[at] = { ...grab(settings), n: P[at].n }; settings.prog = P; settings.bestOf = roundsOf(P);
}
export const tourMax = s => Math.min(...progOf(s).map(q => MODES[q.mode].players.max));
export const tourMin = s => Math.max(2, ...progOf(s).map(q => MODES[q.mode].players.min));
export function tourOpen() { return !!TOUR && !TOUR.over && TOUR.round < TOUR.bestOf && TOUR.sig === progSig(settings) && TOUR.n === settings.players; }
// la manche à jouer : son mode, sa carte et sa durée deviennent les réglages (au départ, et au salon pour l'annoncer)
export function loadRound() { if (!isTour(settings)) return; syncStep(); loadStep(stepAt(settings.prog, tourOpen() ? TOUR.round : 0)); }
// modifier le programme
export function addStep(mode) { const P = settings.prog; if (roundsOf(P) >= TOUR_MAX) return; P.push({ ...grab(settings), mode, map: MODES[mode].maps[0], snowT: 120, n: 1 }); loadStep(P.length - 1); syncStep(); }
export function dropStep(k) { const P = settings.prog; if (P.length < 2) return; P.splice(k, 1); if (roundsOf(P) < TOUR_MIN) P[P.length - 1].n += TOUR_MIN - roundsOf(P); loadStep(Math.min(k, P.length - 1)); syncStep(); }
export function moreRounds(k, d) { const P = settings.prog, n = P[k].n + d, all = roundsOf(P) + d; if (n < 1 || all < TOUR_MIN || all > TOUR_MAX) return; P[k].n = n; settings.bestOf = all; }
