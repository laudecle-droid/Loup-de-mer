import { ACC, provisional } from '../account/account.js';
// Accueil : avec un compte, on arrive directement dans son salon en ligne (persos sur leurs flaques, réglages
// du chef, Prêt), avec à droite « Jouer sur cet écran » pour le menu habituel (seul ou à plusieurs sur un ordi).
// Sans compte (invité), l'accueil reste le menu habituel.

export const HOME = { local: false };   // true : le joueur a choisi « Jouer sur cet écran »
export const lobbyHome = () => !HOME.local && !!(ACC.on && ACC.prof && !provisional(ACC.prof.pseudo) && !(ACC.status && ACC.status.banned));
