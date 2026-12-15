import { decorDrapeau, mapDrapeau } from './drapeau.js';
import { decorEpave, mapEpave } from './epave.js';
import { decorEpervier, mapEpervier } from './epervier.js';
import { decorFavelas, mapFavelas } from './favelas.js';
import { decorFosse, mapFosse } from './fosse.js';
import { decorParcours, mapParcours } from './parcours.js';
import { decorZone, mapZone } from './zone.js';
export const MAP_BUILDERS = { epave: () => decorEpave(mapEpave()), favelas: () => decorFavelas(mapFavelas()), epervier: () => decorEpervier(mapEpervier()), drapeau: () => decorDrapeau(mapDrapeau()), parcours: () => decorParcours(mapParcours()), zone: () => decorZone(mapZone()), dropper: () => decorFosse(mapFosse()) };
