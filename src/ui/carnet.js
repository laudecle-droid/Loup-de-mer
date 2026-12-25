import { FONT } from '../core/config.js';
import { G } from '../core/state.js';
import { NET } from '../net/session.js';
import { OBJ, drawObj } from '../maps/cour-objets.js';
import { T } from '../game/loop.js';
import { mine } from '../game/sounds.js';
import { openModal } from './modal.js';
import { rr } from '../core/util.js';
import { snowBook, snowFound } from '../core/storage.js';
// Le carnet de la Déneigeuse : les vingt objets à retrouver sous la neige, gardés sur l'appareil.
const RAR = ['', 'courant', 'peu courant', 'rare', 'très rare'], COL = ['', '#d6e6ee', '#7fe0a8', '#7cc8ff', '#ffd97a'];
let game = null, seen = [], card = null;
// appelé à chaque image : ce que les joueurs de cet appareil viennent de trouver entre dans le carnet
export function trackFinds() {
  if (!G || !G.sn || NET.watch) { game = null; card = null; return; }
  if (game !== G) { game = G; seen = G.players.map(p => (p.got || []).length); card = null; }
  G.players.forEach((p, i) => { const l = p.got || []; while ((seen[i] || 0) < l.length) { const o = l[seen[i] = (seen[i] || 0)]; seen[i]++; if (mine(i) && !p.bot && OBJ[o] && snowFound(o)) card = { o, t: T }; } });
}
export function drawNewFind(c) {   // petite carte, en haut à gauche : un objet de plus dans le carnet
  if (!card) return; const k = T - card.t; if (k > 4) { card = null; return; }
  const a = Math.min(1, k * 4, (4 - k) * 2), y = 46 - (1 - a) * 12; c.save(); c.globalAlpha = a; c.font = `900 13px ${FONT}`; const w = Math.max(158, c.measureText(OBJ[card.o].n).width) + 58;
  rr(c, 10, y, w, 44, 14); c.fillStyle = 'rgba(8,22,30,.78)'; c.fill(); c.strokeStyle = COL[OBJ[card.o].r]; c.lineWidth = 2; c.stroke(); drawObj(c, card.o, 32, y + 22, .95); c.textAlign = 'left'; c.textBaseline = 'middle'; c.fillStyle = '#fff'; c.fillText(OBJ[card.o].n, 54, y + 15); c.font = `800 11px ${FONT}`; c.fillStyle = COL[OBJ[card.o].r]; c.fillText('Nouveau dans ton carnet', 54, y + 31); c.restore();
}
export const bookCount = () => Object.keys(OBJ).filter(o => snowBook().obj[o]).length;
export function openBook() {
  const b = snowBook().obj, ids = Object.keys(OBJ), n = bookCount();
  openModal(`<h2>Carnet de la neige</h2><p class="hint">${n} objet${n > 1 ? 's' : ''} sur ${ids.length}${n === ids.length ? ' : il est complet, bravo !' : '. Les cadeaux des missions cachent les plus rares.'}</p><ul class="bkGrid">${ids.map(o => `<li class="${b[o] ? '' : 'no'}" style="--c:${COL[OBJ[o].r]}"><canvas data-o="${o}" width="112" height="112"></canvas><b>${b[o] ? OBJ[o].n : '???'}</b><small>${b[o] ? `× ${+b[o]}` : RAR[OBJ[o].r]}</small></li>`).join('')}</ul>`, box => {
    for (const cv of box.querySelectorAll('canvas')) { const g = cv.getContext('2d'), o = cv.dataset.o; drawObj(g, o, 56, 58, 2.7); if (!b[o]) { g.globalCompositeOperation = 'source-in'; g.fillStyle = 'rgba(150,190,205,.28)'; g.fillRect(0, 0, 112, 112); } }
  });
}
// à la fin : ce mode ne compte pas dans les ligues, mais le carnet se remplit
export function endBook(box) { if (!box) return; box.innerHTML = `📒 Carnet : <b>${bookCount()} objets sur ${Object.keys(OBJ).length}</b> <button class="link inl">Ouvrir</button>`; box.querySelector('button').onclick = openBook; }
