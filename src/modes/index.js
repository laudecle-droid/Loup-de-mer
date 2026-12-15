import { ModeDrapeau } from './drapeau.js';
import { ModeDropper } from './dropper.js';
import { ModeEpervier } from './epervier.js';
import { ModeLoup } from './loup.js';
import { ModeParcours } from './parcours.js';
import { ModeZone } from './zone.js';
export const MODE_INFO = {
  loup: { name: 'Loup', desc: "Le loup chasse les autres : un contact et c'est l'autre qui devient loup. À la fin du temps, celui qui a été loup le moins longtemps gagne. Les perles téléportent ; les plantes cachent.", timed: true },
  epervier: { name: 'Épervier', desc: "Un épervier au centre, les oiseaux dans la niche de gauche. Au signal, traversez jusqu'au trou d'en face sans vous faire toucher : chaque oiseau touché devient épervier à son tour. Le dernier oiseau libre gagne.", timed: false },
  drapeau: { name: 'Drapeau', desc: "Chacun a sa zone (teintée de sa couleur). Attrapez le drapeau, volez-le en touchant celui qui le porte, et ramenez-le chez vous : 1 point par seconde tant que vous le gardez dans votre zone.", timed: true },
  zone: { name: 'Zone', desc: "Chacun pour soi sur une carte trois fois plus grande : 5 vies chacun. Sauter sur la tête de quelqu'un lui retire une vie. Assez vite, la zone se referme lentement sur une croix tirée au hasard : 2 s dehors = une vie en moins. Les geysers soufflent par moments. Le dernier debout gagne.", timed: true },
  dropper: { name: 'Dropper', desc: "Une course en chute libre dans la fosse : évite coraux, murènes, méduses et ancres. Si tu touches un obstacle, tu repars du dernier palier. Le premier arrivé au fond gagne. On peut pousser les autres.", timed: false },
  parcours: { name: 'Parcours', desc: "Le chat et la souris, à 2. La souris doit atteindre la perle en haut à droite (levier, trappe, pics, boules) puis rentrer : si le chat la touche avant, il gagne.", timed: false },
};

export const MODES = { get loup() { return ModeLoup; }, get epervier() { return ModeEpervier; }, get drapeau() { return ModeDrapeau; }, get parcours() { return ModeParcours; }, get zone() { return ModeZone; }, get dropper() { return ModeDropper; } };
