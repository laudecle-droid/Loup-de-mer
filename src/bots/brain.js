// Réglages de décision des bots, appris par entraînement (voir docs/BOTS.md) : des milliers de parties simulées, une récompense par mode.
// vi : se sert de la table de fuite (pursuit.js) ; vz : erreurs d'appréciation. Aucun ne touche à la vitesse ni au saut : un bot fort décide mieux et plus tôt, il ne court pas plus vite.
const BASE = { duel: 0, air: 0, gap: 0.1, fA: 1.2, fB: 0.35, fC: 0.78, fD: 0.12, fN: 1.5, dT: 1.1, dK: 2.5, rM: 0.4, rK: 2.5, pS: 0, pA: 0, aK: 1, cX: 2.6, cY: 1.9, cH: 0.8, cF: 0, eX: 2.2, eY: 2, eL: 0.1, eH: 0.95, eM: 150, eG: 30, eD: 4, eO: 60, eK: 20, eF: 3, eB: 1.5, eT: 2.8, eC: 1.15, eS: 3, eP: 3, eL2: 1, eW: 4, kM: 0.4, kD: 2.5, zR: 8, zH: 1.5, zF: 2.6, zW: 5, zA: 0, zO: 1.3, vi: 0, vz: 0, vh: 1, vo: .8, vr: 1, hu: 0, hX: 30, hY: 30, hT: .1, hH: 1.3, hW: .3, hM: .08, hC: 0, ev: 0, vX: 3, vY: 3, vH: 1, vC: 2.5, vO: .02, vT: 3, vG: .5, vM: .1, vW: 0 };
// eC, eS : Épervier, il fonce quand il reste moins que (temps nécessaire × eC + eS secondes)
// vW : se sert du carré du Château et de l'étoile de la Neige ; c'est le temps (s) qu'il faut à l'autre pour sauter dessus
// hu : poursuite à vue ; ev : fuite à vue (chase.js) ; hT : secondes entre deux coups d'œil, hH : jusqu'où il se projette
export const BRAIN = {
  debutant: { ...BASE, eF: 2.4, eB: 3, eC: 1, eS: .5 },
  intermediaire: { ...BASE, eC: 1.1, eS: 1.2, hu: 1, hT: .7, hH: .7, vW: .9 },
  avance: { ...BASE, vi: 1, vz: 6, hu: 1, ev: 1, hT: .28, hH: 1, vW: .9 },
  impossible: { ...BASE, vi: 1, hu: 1, ev: 1, hT: .08, vW: .9 },
};
