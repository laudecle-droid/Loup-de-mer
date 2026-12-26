import { $, clamp } from '../core/util.js';
import { VH, VW, Z_MAX, setViewWidth } from '../core/config.js';
export let RES = 0, FS = 1;
export let VIEW_BOOST = 1;   // zoom de lisibilité sur les petits écrans (téléphones)
/* ---------- état global ---------- */
export const cv = $('cv'), ctx = cv.getContext('2d', { alpha: false }), stage = $('stage');

// la vraie place disponible : celle de #wrap (fixé aux quatre bords). Sur iPhone, innerWidth et innerHeight gardent un moment
// les valeurs d'avant quand on tourne l'appareil : le jeu restait calculé pour l'écran vertical, tout petit au milieu
const wrap = $('wrap'), room = () => [wrap.clientWidth || innerWidth, wrap.clientHeight || innerHeight];
let seenW = 0, seenH = 0;
export const sizeStale = () => { const [w, h] = room(); return w !== seenW || h !== seenH; };
export function resize() {
  const [innerWidth, innerHeight] = [seenW, seenH] = room();
  // petit écran : on prend tout l'écran (pas de marge) ; la largeur de la vue suit la forme de l'écran
  const small = innerHeight < 620 || matchMedia('(pointer: coarse)').matches, pad = small ? 0 : 24;
  const aw = Math.max(200, innerWidth - pad), ah = Math.max(200, innerHeight - pad);
  const w = Math.round(clamp(VH * aw / ah, 1000, 1320));
  const changed = w !== VW; setViewWidth(w);
  const s = Math.max(0.3, Math.min(aw / VW, ah / VH));
  // (pas de transform: scale : sur certains téléphones, la réduction était appliquée deux fois et l'écran coupé)
  stage.style.width = Math.round(w * s) + 'px'; stage.style.height = Math.round(VH * s) + 'px'; stage.classList.toggle('full', !pad);
  // taille du texte de l'interface : elle suit l'écran, sans jamais devenir illisible sur un téléphone
  document.documentElement.style.fontSize = clamp(innerHeight > innerWidth ? innerWidth / (innerWidth > 600 ? 44 : 27) : Math.min(innerWidth / 62, innerHeight / 34), 13, 23).toFixed(2) + 'px';
  // sur un téléphone le monde paraît minuscule : la caméra peut zoomer davantage quand les joueurs sont proches
  VIEW_BOOST = clamp(0.9 / s, 1, 1.45);
  const full = clamp(s * (devicePixelRatio || 1), 1, 1.5), r = full * QUAL;
  if (Math.abs(r - RES) > 0.02 || changed) {
    RES = r; FS = Math.min(1.6, full * Z_MAX * VIEW_BOOST * 1.1);
    cv.width = Math.round(VW * RES); cv.height = Math.round(VH * RES);
  }
}

// Qualité automatique : si l'appareil n'arrive pas à suivre, l'image est calculée un peu moins fine et reste fluide.
// On mesure par tranches d'une seconde et demie. Si baisser n'aide pas (écran bridé à 30 images par seconde, par exemple), on remet comme avant et on n'y touche plus.
const STEPS_Q = [1, .82, .68, .56]; let QUAL = 1, qi = 0, sum = 0, cnt = 0, before = 0, locked = false, rest = 0;
export const quality = () => QUAL;
export function qualityTick(ms) {
  if (locked || document.hidden || ms > 180 || ms <= 0) return; if (rest > 0) { rest -= ms; return; } sum += ms; cnt++; if (sum < 1500) return; const avg = sum / cnt; sum = cnt = 0;
  const set = i => { qi = i; QUAL = STEPS_Q[i]; resize(); rest = 400; };
  if (before) { const won = avg < before * .9; if (!won) { set(qi - 1); locked = true; before = 0; return; } before = 0; }
  if (avg > 21.5 && qi < STEPS_Q.length - 1) { before = avg; set(qi + 1); }
}

// Garde-fou : un rayon à peine négatif (animation qui dépasse sa fin après un gel de la page) lève une erreur et fait perdre l'image entière. On le ramène à zéro.
if (typeof CanvasRenderingContext2D === 'function') { const P = CanvasRenderingContext2D.prototype; for (const [f, ix] of [['arc', [2]], ['ellipse', [2, 3]], ['arcTo', [4]], ['createRadialGradient', [2, 5]]]) { const own = P[f]; if (own) P[f] = function (...z) { for (const i of ix) if (!(z[i] >= 0)) z[i] = 0; return own.apply(this, z); }; } }
