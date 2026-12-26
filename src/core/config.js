import { clamp } from './util.js';
// Version affichée dans le menu et dans les rapports d'erreur (voir CHANGELOG.md)
export const VERSION = '28.32';

                                
/* =========================================================
   CONSTANTES COMMUNES
   Toutes les cartes sont construites sur la même grille : 1 unité = 100 px.
   Les plateformes sont posées sur les lignes d'unité, et deux étages
   successifs sont toujours séparés d'une unité. Un saut monte de 1,35 unité.
   ========================================================= */
// Taille de la vue en pixels « de jeu » : la hauteur est fixe, la largeur suit la forme de l'écran
// (1000 sur un écran 16/9, jusqu'à 1320 sur un téléphone en paysage) pour ne pas laisser de bandes noires.
export const VH = 560;
export let VW = 1000;
export function setViewWidth(w) { VW = w; }

export const U = 100, LV = U;

export const GRAV_UP = 2300, GRAV_DOWN = 1550, JUMP_H = 115, JUMP_V = Math.sqrt(2 * GRAV_UP * JUMP_H), GRAV = GRAV_UP;

export const RUN = 250, MAX_FALL = 820;

/* ---------- glace et eau (carte Neige) : mêmes règles pour tous ----------
   glace : on accélère et on freine mollement ; sur une pente, la gravité donne de l'élan (vitesse plafonnée).
   eau : on avance et on tombe plus lentement ; une brasse par appui pour remonter. */
export const ICE_ACC = 650, ICE_TURN = 1000, ICE_DRAG = 260, ICE_KEEPV = 40, ICE_AIR = 90, ICE_UP = 0.18, ICE_MAX = 720, ICE_KEEP = 0.9, ICE_LIFT = 1.3;
export const WATER_RUN = 0.55, WATER_G = 0.32, WATER_FALL = 150, WATER_JUMP = 0.92;

// sensibilité (curseur 1 à 10 dans le menu) : 10 = réponse immédiate, 1 = beaucoup d'inertie
export function handlingFor(v) {
  const k = (clamp(+v || 5, 1, 10) - 1) / 9, ga = 800 * Math.pow(7, k);
  return { ga, gd: ga * 1.15, aa: ga * 0.62, ad: ga * 0.34, run: 0.95 };   // la sensibilité ne change que la réactivité, jamais la vitesse de pointe
}

export const STEP = 1 / 120, COYOTE = 0.09, BUFFER = 0.13;

export const STEP_UP = 16, SNAP_DOWN = 8, LEDGE = 14, CORNER = 11, EPS = 0.01;

export const PW = 26, PH = 28;

export const Z_MAX = 1.0;

export const FONT = '"Trebuchet MS","Segoe UI",system-ui,sans-serif';

export const PORTAL_R = 14, PEARL_TRAVEL = 0.8;

export const bounceV = h => Math.sqrt(2 * GRAV_UP * h);

export const PLAYER_DEFS = [
  { id: 1, name: 'Joueur 1', color: '#ff453a', dark: '#9e1a12', keys: { left: 'ArrowLeft', jump: 'ArrowUp', right: 'ArrowRight', act: 'ArrowDown' }, labels: ['←', '↑', '→'] },
  { id: 2, name: 'Joueur 2', color: '#ffd60a', dark: '#93760a', keys: { left: 'KeyA', jump: 'KeyW', right: 'KeyD', act: 'KeyS' }, labels: ['Q', 'Z', 'D'] },
  { id: 3, name: 'Joueur 3', color: '#a46bff', dark: '#552aa8', keys: { left: 'KeyJ', jump: 'KeyI', right: 'KeyL', act: 'KeyK' }, labels: ['J', 'I', 'L'] },
  { id: 4, name: 'Joueur 4', color: '#f4f4f4', dark: '#6f6f6f', keys: { left: 'KeyF', jump: 'KeyT', right: 'KeyH', act: 'KeyG' }, labels: ['F', 'T', 'H'] },
  { id: 5, name: 'Joueur 5', color: '#34c759', dark: '#17702c', keys: { left: 'Numpad4', jump: 'Numpad8', right: 'Numpad6', act: 'Numpad5' }, labels: ['4', '8', '6'] },
  { id: 6, name: 'Joueur 6', color: '#ff5fae', dark: '#a1286a', keys: { left: 'KeyV', jump: 'KeyB', right: 'KeyN', act: 'KeyM' }, labels: ['V', 'B', 'N'] },
];
export const MAX_PLAYERS = PLAYER_DEFS.length;   // 6 : au clavier (pavé numérique pour J5), aux manettes, au tactile ou en ligne

/* ---------- geysers (courants ascendants), plateformes qui s'effritent ---------- */
export const GEY_V = 470, GEY_ACC = 3600;

/* ---------- tyroliennes (câbles) et canons à vapeur ---------- */
export const ZIP_V = 720;

/* =========================================================
   CARTES — toutes construites sur la grille d'unités des croquis.
   L(k) = hauteur de l'étage k (k unités au-dessus du sol).
   Trait bleu = plateforme solide ; trait noir = décor d'arrière-plan
   (dessiné voilé, jamais solide). Hors des limites : bord noir.
   ========================================================= */
export const MARGIN = 0;

export const TH = 16;

              // épaisseur d'une plateforme
export const WT = 14;

export const SKIN_SCALE = PH / 25;   // le corps (25 de haut) remplit exactement la zone de contact, pas plus
