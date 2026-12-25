import { ModeDeneige } from './deneige.js';
import { ModeDrapeau } from './drapeau.js';
import { ModeDropper } from './dropper.js';
import { ModeEpervier } from './epervier.js';
import { ModeLoup } from './loup.js';
import { ModeParcours } from './parcours.js';
import { ModeZone } from './zone.js';
// Registre des modes. Ordre = ordre du menu. Ajouter un mode : créer son fichier, l'ajouter ici.
export const MODE_LIST = [];
export const MODES = {};
export const MODE_INFO = MODES;   // ancien nom, gardé pour les modules qui l'utilisent
export function registerModes() {
  // la Déneigeuse se prépare : visible dans l'aperçu et les essais, pas encore chez les joueurs
  const list = /github\.io$/.test(location.hostname) ? [] : [ModeDeneige];
  for (const m of [...list, ModeLoup, ModeEpervier, ModeDrapeau, ModeParcours, ModeZone, ModeDropper]) { MODE_LIST.push(m); MODES[m.id] = m; }
}
