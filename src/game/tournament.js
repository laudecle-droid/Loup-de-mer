import { MODES } from '../modes/index.js';
import { TOUR, settings } from '../core/state.js';
// TOURNOI OUVERT (choix de Clément) : rien à programmer. À la fin d'une manche, on choisit le mode suivant ; les points s'additionnent d'un
// mode à l'autre, et on termine quand on veut (podium, puis bonus de ligue à partir de TOUR_BONUS manches).
export const TOUR_BONUS = 3;
export const isTour = s => s.format === 'tournament';
// un tournoi est en cours pour ces joueurs (changer de mode, de carte ou de durée ne l'arrête pas ; changer le nombre de joueurs, si)
export const tourOpen = (s = settings, n = settings.players) => !!TOUR && !TOUR.over && isTour(s) && TOUR.n === n;
// la Déneigeuse s'y joue en course : la balade n'a pas de fin
export function fitTour(s) { if (isTour(s) && s.mode === 'deneige' && !s.snowT) s.snowT = 120; }
// ce mode accepte-t-il les n joueurs du tournoi ? (le Parcours se joue à deux)
export const tourTakes = (id, n) => n >= MODES[id].players.min && n <= MODES[id].players.max;
