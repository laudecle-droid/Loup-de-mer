import { $, esc } from '../core/util.js';
import { PLAYER_DEFS } from '../core/config.js';
import { drawMini } from './minis.js';
import { drawWho } from '../cosmetics/looks.js';
import { openModal } from './modal.js';
import { sfx } from '../core/sfx.js';
// « À la une », au salon : une petite vignette, en haut à droite, montre la dernière nouveauté ; on la touche pour voir les autres.
// À chaque mise à jour qui change quelque chose pour les joueurs : une ligne de plus EN HAUT de cette liste (six au plus sont montrées).
// t : titre (24 lettres au plus) ; d : une ou deux phrases ; pic : [mode, carte] ou le nom d'un dessin plus bas
export const NEWS = [
  { v: '28.27', t: 'Des oiseaux plus malins', d: 'À l’Épervier, les bots regardent l’heure, s’élancent ensemble et n’ont plus peur de passer. Attrapé en route ? Tes prises rapportent aussi. Et la Déneigeuse se joue en 1, 2 ou 3 minutes.', pic: ['epervier', 'epervier'] },
  { v: '28.26', t: 'La nuit s’anime', d: 'Dans la Déneigeuse : tempête, coupure de courant à la lanterne, renard voleur de pelle, Père Noël… Ta cour reste comme tu l’as laissée. Pressé ? Essaie les trois minutes.', pic: ['deneige', 'cour'] },
  { v: '28.23', t: 'La Déneigeuse', d: 'Le mode exclusif de Noël : prends ta pelle, seul ou avec tes amis, et ramasse la neige qui n’arrête jamais de tomber.', pic: ['deneige', 'cour'] },
  { v: '28.22', t: 'Des bots redoutables', d: 'Ils corrigent maintenant leurs sauts en plein vol. En Impossible, un loup t’attrape presque deux fois plus vite : accroche-toi.', pic: ['loup', 'favelas'] },
  { v: '28.19', t: 'Rejoindre un ami', d: 'Touche « Envoyer le lien » : ton ami arrive droit dans ton salon, même en 4G. S’il frappe trop tôt, il attend à la porte et entre dès que tu reviens.', pic: 'amis' },
  { v: '28.16', t: 'Au coin du feu', d: 'Une grande cheminée où se réchauffer entre deux parties. De temps en temps, des points en sortent, et plus rarement un corail.', pic: 'feu' },
  { v: '28.8', t: 'Revoir ses parties', d: 'Dans l’onglet Ligues, retrouve tes dernières parties, tes points en détail, et revois-les en entier.', pic: ['dropper', 'dropper'] },
  { v: '28.5', t: 'L’Épervier dans les nuages', d: 'Une deuxième carte pour l’Épervier : le ciel, les nuages et les cerfs-volants.', pic: ['epervier', 'nuages'] },
];
const PIC = {
  // deux amis sur leurs téléphones, reliés
  amis(c, W, H) {
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#0f5c6e'); g.addColorStop(1, '#0a2f45'); c.fillStyle = g; c.fillRect(0, 0, W, H); const s = H / 74;
    c.strokeStyle = '#ffd66b'; c.lineWidth = 2.6 * s; c.lineCap = 'round'; c.setLineDash([1, 6 * s]); c.beginPath(); c.moveTo(W * .33, H * .36); c.quadraticCurveTo(W / 2, H * .02, W * .67, H * .36); c.stroke(); c.setLineDash([]);
    for (const [x, i, f] of [[.27, 0, 1], [.73, 1, -1]]) { const w = 30 * s, h = 46 * s, X = W * x - w / 2, Y = H * .3; c.fillStyle = '#04161f'; c.beginPath(); c.roundRect(X, Y, w, h, 6 * s); c.fill(); g = c.createLinearGradient(0, Y, 0, Y + h); g.addColorStop(0, '#6fd3dc'); g.addColorStop(1, '#d9c79a'); c.fillStyle = g; c.beginPath(); c.roundRect(X + 2.5 * s, Y + 2.5 * s, w - 5 * s, h - 5 * s, 4 * s); c.fill();
      c.save(); c.translate(W * x, Y + h - 6 * s); drawWho(c, { skin: 'epave', color: PLAYER_DEFS[i].color, dark: PLAYER_DEFS[i].dark }, .8 * s, f, 1); c.restore(); }
  },
  feu(c, W, H) {
    c.fillStyle = '#3a1a14'; c.fillRect(0, 0, W, H); const s = H / 74, x = W / 2, y = H * .84; let g = c.createRadialGradient(x, y - 16 * s, 2, x, y - 16 * s, 62 * s); g.addColorStop(0, 'rgba(255,170,60,.95)'); g.addColorStop(1, 'rgba(255,120,30,0)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.fillStyle = '#6b3a28'; c.fillRect(0, 0, W, H * .16); c.fillStyle = '#8d5036'; c.fillRect(0, H * .13, W, 3 * s);
    for (const [dx, h, w, col] of [[-13, 34, 11, '#ff7a1f'], [13, 30, 11, '#ff7a1f'], [0, 48, 14, '#ff9a2b'], [-6, 28, 8, '#ffd05a'], [7, 25, 7, '#ffd05a'], [0, 20, 6, '#fff3c4']]) { c.fillStyle = col; c.beginPath(); c.moveTo(x + dx * s, y - h * s); c.bezierCurveTo(x + (dx + w) * s, y - h * .45 * s, x + (dx + w) * s, y, x + dx * s, y); c.bezierCurveTo(x + (dx - w) * s, y, x + (dx - w * .7) * s, y - h * .5 * s, x + dx * s, y - h * s); c.fill(); }
    c.lineCap = 'round'; c.lineWidth = 8 * s; c.strokeStyle = '#5b2e1a'; c.beginPath(); c.moveTo(x - 27 * s, y + 3 * s); c.lineTo(x + 23 * s, y - 2 * s); c.moveTo(x + 27 * s, y + 4 * s); c.lineTo(x - 21 * s, y - 1 * s); c.stroke();
  },
};
function paint(cv, n) {
  if (Array.isArray(n.pic)) { drawMini(cv, n.pic[0], n.pic[1]); return; }
  const k = Math.min(2.5, devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H || cv.dataset.k === n.pic) return;
  cv.dataset.k = n.pic; cv.width = Math.round(W * k); cv.height = Math.round(H * k); const c = cv.getContext('2d'); c.setTransform(k, 0, 0, k, 0, 0); PIC[n.pic](c, W, H);
}
const KEY = 'loupdemer-une';
const seen = () => { try { return localStorage.getItem(KEY) === NEWS[0].v; } catch (e) { return true; } };
export function drawNews() { const b = $('btnNews'); if (b && b.offsetParent) paint(b.querySelector('canvas'), NEWS[0]); }
export function initNews() {
  const b = $('btnNews'), n = NEWS[0]; b.querySelector('b').textContent = n.t; b.classList.toggle('new', !seen()); new ResizeObserver(drawNews).observe(b);
  b.onclick = () => {
    sfx.tap(); try { localStorage.setItem(KEY, n.v); } catch (e) { /* navigation privée : la pastille reviendra */ } b.classList.remove('new');
    openModal(`<h2>À la une</h2><ul class="nws">${NEWS.slice(0, 6).map(q => `<li><canvas></canvas><div><b>${esc(q.t)}</b><p>${esc(q.d)}</p><small>Version ${esc(q.v)}</small></div></li>`).join('')}</ul>`, box => box.querySelectorAll('canvas').forEach((cv, i) => paint(cv, NEWS[i])));
  };
}
