// Réglages de décision des bots, appris par entraînement (voir docs/BOTS.md) : des milliers de parties simulées, une récompense par mode.
// Aucun ne touche à la vitesse ni au saut : un bot fort décide mieux et plus tôt, il ne court pas plus vite.
const BASE = { duel: 0, air: 0, gap: 0.1, fA: 1.2, fB: 0.35, fC: 0.78, fD: 0.12, fN: 1.5, dT: 1.1, dK: 2.5, rM: 0.4, rK: 2.5, pS: 0, pA: 0, aK: 1, cX: 2.6, cY: 1.9, cH: 0.8, cF: 0, eX: 2.2, eY: 2, eL: 0.1, eH: 0.95, eM: 150, eG: 30, eD: 4, eO: 60, eK: 20, eF: 3, eB: 1.5, eT: 2.8, kM: 0.4, kD: 2.5, zR: 8, zH: 1.5, zF: 2.6, zW: 5, zA: 0, zO: 1.3 };
export const BRAIN = { debutant: { ...BASE, eF: 2.4, eB: 3 }, intermediaire: { ...BASE }, avance: { ...BASE }, impossible: { ...BASE } };
