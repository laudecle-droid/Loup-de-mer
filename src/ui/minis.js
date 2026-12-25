import { MAPS } from '../maps/index.js';
import { PLAYER_DEFS } from '../core/config.js';
import { drawFit } from '../cosmetics/draw.js';
import { drawSkin, drawSmallFlag } from '../render/skins.js';
import { paintScene } from './scenes.js';
import { shovel } from '../modes/deneige.js';
// Miniatures : le décor de la carte et une scène du mode (qui fait quoi, d'un coup d'œil). Redessinées seulement si la carte ou la taille change.
const HZ = .64;
const who = (c, skin, i, x, y, k, face, o = {}) => {
  const d = PLAYER_DEFS[i]; c.save(); c.translate(x, y);
  if (!o.air) { c.fillStyle = 'rgba(0,10,18,.42)'; c.beginPath(); c.ellipse(0, 0, 12 * k, 3 * k, 0, 0, Math.PI * 2); c.fill(); }
  if (o.rot) c.rotate(o.rot); if (skin === 'cat' || skin === 'mouse') drawSkin(c, skin, d.color, d.dark, face, { sx: k, sy: k, wag: o.wag || 0 }); else { c.scale(k, k); drawFit(c, {}, d.color, d.dark, face, { wolf: o.wolf && skin === 'bird' ? 'hawk' : o.wolf, wag: o.wag || 0 }); } c.restore();
  if (o.wolf) { c.fillStyle = '#ff3d3d'; c.strokeStyle = '#fff'; c.lineWidth = k * .8; c.beginPath(); c.moveTo(x - 4.5 * k, y - 43 * k); c.lineTo(x + 4.5 * k, y - 43 * k); c.lineTo(x, y - 36 * k); c.closePath(); c.stroke(); c.fill(); }
};
const speed = (c, x, y, k, d) => { c.strokeStyle = 'rgba(255,255,255,.75)'; c.lineWidth = 1.5 * k; c.lineCap = 'round'; for (const [a, l] of [[-6, 9], [-13, 14], [-20, 8]]) { c.beginPath(); c.moveTo(x - d * 15 * k, y + a * k); c.lineTo(x - d * (15 + l) * k, y + a * k); c.stroke(); } };
const ACT = {
  deneige: (c, W, f, k, sk) => { c.fillStyle = '#fff'; c.beginPath(); c.moveTo(W * .5, f + 3 * k); c.quadraticCurveTo(W * .56, f - 17 * k, W * .74, f - 15 * k); c.quadraticCurveTo(W * .9, f - 20 * k, W, f - 12 * k); c.lineTo(W, f + 9 * k); c.lineTo(0, f + 9 * k); c.lineTo(0, f + 2 * k); c.fill(); who(c, sk, 1, W * .36, f, k * 1.15, 1); c.save(); c.translate(W * .36, f); c.scale(k * 1.15, k * 1.15); shovel(c, { rx: -13, ry: -28, x: 0, y: 0, mvx: 0, face: 1, onGround: true, dig: 1 }); c.restore(); c.fillStyle = '#fff'; for (const [x, y, r] of [[.47, 26, 2.4], [.4, 36, 1.8], [.52, 38, 2], [.44, 46, 1.5]]) { c.beginPath(); c.arc(W * x, f - y * k, r * k, 0, 7); c.fill(); } },   // f : ligne des pieds ; k : taille des persos
  loup: (c, W, f, k, sk) => { speed(c, W * .33, f, k, 1); who(c, sk, 0, W * .33, f, k, 1, { wolf: true }); who(c, sk, 1, W * .56, f - 7 * k, k * .94, 1, { rot: .1, air: true }); who(c, sk, 2, W * .77, f - 2 * k, k * .88, 1, { wag: 3 }); },
  epervier: (c, W, f, k, sk) => { who(c, sk, 1, W * .22, f - 9 * k, k * .92, 1, { rot: -.15, air: true }); who(c, sk, 0, W * .5, f, k * 1.12, -1, { wolf: true }); who(c, sk, 2, W * .79, f - 5 * k, k * .92, 1, { air: true, rot: .1 }); },
  drapeau: (c, W, f, k, sk) => { const x = W * .62; c.save(); c.translate(x - 7 * k, f - 13 * k); c.scale(k * 1.35, k * 1.35); c.rotate(-.18); drawSmallFlag(c, 0, 0, PLAYER_DEFS[1].color); c.restore(); who(c, sk, 1, x, f, k, 1, { rot: .06 }); speed(c, W * .3, f, k, 1); who(c, sk, 0, W * .3, f, k, 1, { rot: .1 }); },
  parcours: (c, W, f, k) => { speed(c, W * .33, f, k, 1); who(c, 'cat', 0, W * .33, f, k * 1.15, 1, { rot: .05 }); who(c, 'mouse', 1, W * .68, f, k * .92, 1, { wag: 3 }); },
  zone: (c, W, f, k, sk) => { who(c, sk, 2, W * .5, f, k, 1); who(c, sk, 0, W * .5, f - 27 * k, k, 1, { air: true, rot: -.06 }); who(c, sk, 1, W * .2, f, k * .88, 1); who(c, sk, 4, W * .8, f, k * .88, -1); c.fillStyle = '#ff4d6a'; c.strokeStyle = '#fff'; c.lineWidth = k; const h = (x, y, s) => { c.beginPath(); c.moveTo(x, y + s); c.bezierCurveTo(x - s * 1.7, y - s * .3, x - s * .75, y - s * 1.3, x, y - s * .4); c.bezierCurveTo(x + s * .75, y - s * 1.3, x + s * 1.7, y - s * .3, x, y + s); c.stroke(); c.fill(); }; h(W * .66, f - 31 * k, 5 * k); },
  dropper: (c, W, f, k, sk) => { for (const [i, x, y, r, s] of [[0, .37, -22, .9, 1], [1, .62, -6, 2.2, .95], [2, .8, -38, .4, .8]]) { c.strokeStyle = 'rgba(255,255,255,.6)'; c.lineWidth = 1.5 * k; for (const d of [-7, 0, 7]) { c.beginPath(); c.moveTo(W * x + d * k, f + (y - 25) * k); c.lineTo(W * x + d * k, f + (y - 38 + Math.abs(d)) * k); c.stroke(); } c.save(); c.translate(W * x, f + (y - 9) * k); c.rotate(r); who(c, sk, i, 0, 11 * k * s, k * s, 1, { air: true }); c.restore(); } },
};
export function drawMini(cv, mode, map) {
  const dpr = Math.min(2.5, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight, key = `${mode}|${map}|${W}x${H}`; if (!W || !H || cv.dataset.k === key) return;
  cv.dataset.k = key; cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr);
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); paintScene(c, map, W, H, H * HZ);
  ACT[mode](c, W, H * .77, H / 74, MAPS[map].skin);
}
