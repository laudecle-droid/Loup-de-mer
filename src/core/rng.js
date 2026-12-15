import { mulberry32 } from './util.js';
// Hasard de la partie, reproductible à partir d'une graine.
// Toute décision qui change le déroulement (qui est loup, où tombe la croix, quand apparaît une perle…)
// passe par grand()/gint() : à graine égale, même partie — indispensable pour le jeu en ligne
// et pratique pour rejouer un bug. Les effets purement visuels gardent Math.random (util.rand).

let rng = Math.random;
export let seed = 0;
export function seedGame(s = (Math.random() * 2 ** 32) >>> 0) { seed = s >>> 0; rng = mulberry32(seed); return seed; }
export const grand = (a = 0, b = 1) => a + rng() * (b - a);
export const gint = n => Math.floor(rng() * n);
