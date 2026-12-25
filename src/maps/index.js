import { MAP_COUR } from './cour.js';
import { MAP_DRAPEAU } from './drapeau.js';
import { MAP_EPAVE } from './epave.js';
import { MAP_EPERVIER } from './epervier.js';
import { MAP_FAVELAS } from './favelas.js';
import { MAP_FOSSE } from './fosse.js';
import { MAP_NEIGE } from './neige.js';
import { MAP_NUAGES } from './nuages.js';
import { MAP_PARCOURS } from './parcours.js';
import { MAP_ZONE } from './zone.js';
// Registre des cartes : la fiche de chaque carte (nom, personnage, constructeur).
// Ajouter une carte : créer son fichier dans maps/ (voir docs/ARCHITECTURE.md), l'ajouter ici.
export const MAPS = {};
export const MAP_BUILDERS = {};   // id -> () => carte construite (une nouvelle à chaque appel)
export function registerMaps() {
  for (const d of [MAP_EPAVE, MAP_FAVELAS, MAP_NEIGE, MAP_EPERVIER, MAP_NUAGES, MAP_DRAPEAU, MAP_PARCOURS, MAP_ZONE, MAP_FOSSE, MAP_COUR]) { MAPS[d.id] = d; MAP_BUILDERS[d.id] = d.build; }
}
