import { $, esc } from '../core/util.js';
import { MODES } from '../modes/index.js';
import { NET } from '../net/session.js';
import { PLAYER_DEFS } from '../core/config.js';
import { closeModal, openModal } from './modal.js';
import { drawMini } from './minis.js';
import { drawWho } from '../cosmetics/looks.js';
import { menuHooks } from './menu.js';
import { saveSettings } from '../core/storage.js';
import { settings } from '../core/state.js';
import { sfx } from '../core/sfx.js';
import { show } from './screens.js';
import { toast } from './toast.js';
// « À la une », au salon : une fenêtre illustrée où les nouveautés défilent. On la touche pour en savoir plus ; « Jouer » choisit le mode (ou mène à l'écran concerné).
// À chaque mise à jour qui change quelque chose pour les joueurs : une ligne de plus EN HAUT de cette liste (six au plus sont montrées).
// t : titre (24 lettres au plus) ; d : une ou deux phrases ; pic : [mode, carte] ou le nom d'un dessin plus bas
// go : l'écran où mène le bouton (sans lui, le bouton choisit le mode et la carte de l'image) ; go: false : pas de bouton
export const NEWS = [
  { v: '28.56', t: 'Garde le passage, si tu peux', d: 'À l’Épervier, les oiseaux n’attendent plus la dernière seconde : ils s’élancent ensemble. Et en tournoi, tu choisis aussi la carte de la prochaine manche.', pic: ['epervier', 'nuages'] },
  { v: '28.54', t: 'Mieux voir, mieux sauter', d: 'Au doigt, deux petits repères en bas de l’écran montrent où toucher : gauche, droite, saut. Tu les connais par cœur ? Masque-les dans Paramètres. Et dans l’Épave, la lumière est plus douce : on voit enfin qui se cache en haut des mâts.', pic: ['loup', 'epave'] },
  { v: '28.52', t: 'Plus haut aux Favelas', d: 'De nouvelles billes de verre pour te téléporter, et assez de ciel pour sauter tout en haut. Mais ne t’y endors pas : les bots viennent maintenant te chercher. Et l’épervier qui attrape tout le monde d’un coup gagne enfin !', pic: ['loup', 'favelas'] },
  { v: '28.51', t: 'Le tournoi sans fin', d: 'Une manche de Loup, puis Drapeau, puis « allez, une Zone ! » : à la fin de chaque manche, touche le mode suivant. Les points s’additionnent, et tu termines quand tu veux. Choisis « Tournoi » dans les réglages de la partie.', pic: ['drapeau', 'neige'] },
  { v: '28.50', t: 'Plus d’abri au Château', d: 'Les bots savent enfin passer par le carré qui tourne : en haut à droite, tu n’es plus tranquille ! Les plateformes de gauche laissent de vrais passages. Et dans la Déneigeuse, choisis : la balade, ou la course.', pic: ['drapeau', 'drapeau'] },
  { v: '28.47', t: 'Ça glisse au Drapeau', d: 'Sur la Neige, la courbe de glace glisse de nouveau, et de nouvelles marches donnent leur chance aux zones du haut. Et les bots savent maintenant grimper sur le carré du Château : méfie-toi.', pic: ['drapeau', 'neige'] },
  { v: '28.38', t: 'La fin de l’histoire', d: 'Retrouve les vingt objets de ton carnet, et il se passera quelque chose dans la cour… Et quand les neuf missions sont faites, la nuit se termine en feu d’artifice.', pic: ['deneige', 'cour'] },
  { v: '28.37', t: 'Le vent se lève', d: 'Dans la Déneigeuse, la tempête souffle pour de bon et le cerf-volant se promène avant de se prendre dans l’arbre. Ton carnet s’ouvre aussi depuis la pause. Et au doigt, les listes défilent de nouveau après une partie.', pic: ['deneige', 'cour'] },
  { v: '28.36', t: 'Au voleur de pelle !', d: 'En balade dans la Déneigeuse, le renard s’enfuit avec ta pelle : rattrape-le ! Rapporte tes trouvailles au bon endroit, et garde le bouton appuyé pour lancer ta boule de neige plus loin. Vise la petite cible : en plein centre, ta chance augmente.', pic: ['deneige', 'cour'] },
  { v: '28.35', t: 'Pelle dorée et bonnet du yéti', d: 'Six objets exclusifs à gagner en balade dans la Déneigeuse. Ouvre ton carnet, dans les réglages du mode, pour voir comment. Et du 6 au 10 janvier, une fève se cachera dans la neige…', pic: ['deneige', 'cour'] },
  { v: '28.34', t: 'Le yéti est là', d: 'Quatre nouveaux événements en balade : le yéti, la boule géante, les étoiles filantes et l’invasion des bonshommes. La tempête et le toit font de vraies montagnes de neige. Et tes trouvailles remplissent un carnet.', pic: ['deneige', 'cour'] },
  { v: '28.32', t: 'Tes trouvailles en grand', d: 'Dans la Déneigeuse, ce que tu trouves sous la neige s’affiche maintenant en grand au milieu de l’écran, avec ses points.', pic: ['deneige', 'cour'] },
  { v: '28.30', t: 'Boules de neige !', d: 'Un nouveau bouton dans la Déneigeuse : une boule de neige part droit devant toi et fige un instant celui qu’elle touche. Et les bots grimpent maintenant sur les toits. Attention, ils se vengent !', pic: ['deneige', 'cour'] },
  { v: '28.29', t: 'Des bots à la pelle', d: 'Ajoute des bots à la Déneigeuse avec le + de l’accueil, et mesure-toi à eux en une, deux ou trois minutes. À l’Épervier et au Parcours, tous les rôles rapportent maintenant à peu près autant.', pic: ['deneige', 'cour'] },
  { v: '28.28', t: 'Un accueil tout neuf', d: 'Des boutons plus grands sur téléphone, et cette fenêtre où les nouveautés défilent : glisse pour changer, touche pour en savoir plus, ou joue directement.', pic: 'amis', go: false },
  { v: '28.27', t: 'Des oiseaux plus malins', d: 'À l’Épervier, les bots regardent l’heure, s’élancent ensemble et n’ont plus peur de passer. Attrapé en route ? Tes prises rapportent aussi. Et la Déneigeuse se joue en 1, 2 ou 3 minutes.', pic: ['epervier', 'epervier'] },
  { v: '28.26', t: 'La Déneigeuse', d: 'Le mode exclusif de Noël : pellette la neige, seul ou à plusieurs. Missions, tempête, coupure de courant à la lanterne, renard voleur de pelle, Père Noël… Ta cour reste comme tu l’as laissée. Pressé ? Une, deux ou trois minutes.', pic: ['deneige', 'cour'] },
  { v: '28.22', t: 'Des bots redoutables', d: 'Ils corrigent maintenant leurs sauts en plein vol. En Impossible, un loup t’attrape presque deux fois plus vite : accroche-toi.', pic: ['loup', 'favelas'] },
  { v: '28.19', t: 'Rejoindre un ami', d: 'Touche « Envoyer le lien » : ton ami arrive droit dans ton salon, même en 4G. S’il frappe trop tôt, il attend à la porte et entre dès que tu reviens.', pic: 'amis', go: 'scrFriends' },
  { v: '28.16', t: 'Au coin du feu', d: 'Une grande cheminée où se réchauffer entre deux parties. De temps en temps, des points en sortent, et plus rarement un corail.', pic: 'feu', go: 'scrFire' },
  { v: '28.8', t: 'Revoir ses parties', d: 'Dans l’onglet Ligues, retrouve tes dernières parties, tes points en détail, et revois-les en entier.', pic: ['dropper', 'dropper'], go: 'scrLeague' },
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
const SHOWN = 6, EVERY = 6000, L = () => NEWS.slice(0, SHOWN), verb = n => n.go ? 'Voir' : 'Jouer';
let at = 0, timer = 0;
export function drawNews() { const b = $('btnNews'); if (b && b.offsetParent) paint(b.querySelector('canvas'), L()[at]); }
function slide(i, by) {   // by : c'est le joueur qui fait défiler, on lui laisse le temps de lire
  at = (i + L().length) % L().length; const n = L()[at], b = $('btnNews'); b.querySelector('b').textContent = n.t; $('unePlay').textContent = verb(n); $('unePlay').hidden = n.go === false; [...$('uneDots').children].forEach((d, k) => d.classList.toggle('on', k === at));
  drawNews(); b.classList.remove('sw'); void b.offsetWidth; b.classList.add('sw'); clearInterval(timer); if (!matchMedia('(prefers-reduced-motion:reduce)').matches) timer = setInterval(() => { if (b.offsetParent && !document.hidden) slide(at + 1); }, by ? EVERY * 3 : EVERY);
}
// « Jouer » : le mode et la carte sont choisis dans le salon, il n'y a plus qu'à lancer ; « Voir » : l'écran concerné
function go(n) {
  sfx.tap(); closeModal(); if (n.go) { const b = document.querySelector(`#tabs [data-go="${n.go}"]`); if (b && b.hidden) { toast('Connecte-toi pour ouvrir cet écran.', [], 4000); return; } show(n.go); return; }
  if (NET.role === 'client') { toast('Chez un ami, c’est le chef du salon qui choisit le mode.', [], 4000); return; }
  const [mode, map] = n.pic; if (settings.mode !== mode) $('chMode').querySelector(`[data-v="${mode}"]`).click(); if (MODES[mode].maps.includes(map)) settings.map = map; saveSettings(); menuHooks.changed();
  toast(`<b>${esc(MODES[mode].name)}</b> est prêt : touche « ${esc($('btnReady').textContent)} ».`, [], 4500); const r = $('btnReady'); r.classList.remove('look'); void r.offsetWidth; r.classList.add('look');
}
function open(i) {
  sfx.tap(); try { localStorage.setItem(KEY, NEWS[0].v); } catch (e) { /* navigation privée : la pastille reviendra */ } $('une').classList.remove('new');
  openModal(`<h2>À la une</h2><ul class="nws">${L().map((q, k) => `<li><canvas></canvas><div><b>${esc(q.t)}</b><p>${esc(q.d)}</p><p class="nwsB">${q.go === false ? '' : `<button class="big sm" data-n="${k}">${verb(q)}</button>`}<small>Version ${esc(q.v)}</small></p></div></li>`).join('')}</ul>`, box => { box.querySelectorAll('canvas').forEach((cv, k) => paint(cv, L()[k])); box.querySelectorAll('[data-n]').forEach(b => { b.onclick = () => go(L()[+b.dataset.n]); }); const li = box.querySelectorAll('li')[i]; if (i && li) box.scrollTop = li.offsetTop - 60; });
}
export function initNews() {
  const b = $('btnNews'); $('une').classList.toggle('new', !seen()); $('uneDots').innerHTML = '<i></i>'.repeat(L().length); new ResizeObserver(drawNews).observe(b); slide(0);
  let x0 = null, swiped = false; b.addEventListener('pointerdown', e => { x0 = e.clientX; swiped = false; }); b.addEventListener('pointerup', e => { if (x0 !== null && Math.abs(e.clientX - x0) > 28) { swiped = true; slide(at + (e.clientX < x0 ? 1 : -1), true); } x0 = null; });
  b.onclick = () => { if (swiped) { swiped = false; return; } open(at); }; $('unePlay').onclick = () => go(L()[at]);
}
