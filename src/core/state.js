export let G = null;
export function setG(v) { G = v; }

export const settings = { mode: 'loup', players: 2, duration: 120, map: 'epave', format: 'single', bestOf: 3, sens: 5, epRound: 30, bots: 0, botLevel: 'intermediaire' };

export const held = {};

export const cam = { x: 0, y: 0, z: 1 };



export let last = performance.now(), acc = 0, fpsAvg = 60;

/* =========================================================
   TOURNOI : N manches sur la même carte ; il faut gagner la majorité
   (2 sur 3, 3 sur 5, 4 sur 7). On peut arrêter après chaque manche.
   ========================================================= */
export let TOUR = null;
export function setTOUR(v) { TOUR = v; }
