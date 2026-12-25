// État partagé de la partie. Les modules lisent G directement (liaison vivante) ;
// seul setG() le remplace (nouvelle partie, simulations des bots, outils).
export let G = null;
export function setG(v) { G = v; }

// réglages de la partie en préparation (persistés par core/storage.js)
export const settings = { mode: 'loup', players: 2, duration: 120, map: 'epave', format: 'single', bestOf: 3, sens: 5, epRound: 30, snowT: 0, bots: 0, botLevel: 'intermediaire', devices: ['kb', 'kb', 'kb', 'kb', 'kb', 'kb'] };

// caméra (position et zoom du monde à l'écran)
export const cam = { x: 0, y: 0, z: 1 };

/* TOURNOI : N manches sur la même carte ; il faut gagner la majorité
   (2 sur 3, 3 sur 5, 4 sur 7). On peut arrêter après chaque manche. */
export let TOUR = null;
export function setTOUR(v) { TOUR = v; }
