import { $, esc } from '../core/util.js';
import { ACC } from '../account/account.js';
import { G, settings } from '../core/state.js';
import { ITEMS } from '../cosmetics/catalog.js';
import { MIS_PTS } from '../modes/deneige-missions.js';
import { NET } from '../net/session.js';
import { OBJ, VALUE, drawObj } from '../maps/cour-objets.js';
import { SNOW } from '../account/snow.js';
import { closeModal, openModal } from './modal.js';
import { complete, openStory } from './histoire.js';
import { drawItem } from '../cosmetics/extras.js';
import { has } from '../account/season.js';
import { kgTxt } from '../modes/deneige.js';
import { mine } from '../game/sounds.js';
import { sfx } from '../core/sfx.js';
import { snowBook, snowFind } from '../core/storage.js';
// Le carnet de la Déneigeuse : la collection d'objets perdus, retrouvés sous la neige. Il s'ouvre depuis les réglages du mode, la pause
// et la fin d'une balade, jamais par-dessus le jeu (Clément n'en voulait pas à l'écran). Gardé sur l'appareil.
const ALL = Object.keys(OBJ).filter(k => OBJ[k].r < 5), pts = n => `${n} point${n > 1 ? 's' : ''}`;
const nb = () => { const f = snowBook().finds || {}; return ALL.filter(k => f[k]).length; };
let game = null, seen = 0, fresh = new Set();   // la partie suivie ; les trouvailles déjà notées ; celles qui n'étaient pas encore dans le carnet
const me = () => G.players.filter((p, i) => mine(i) && !p.bot);
export function trackFinds() {   // à chaque image : note ce que les joueurs de cet appareil viennent de trouver (en ligne aussi)
  if (!G || !G.sn) { game = null; return; } if (game !== G) { game = G; seen = 0; fresh = new Set(); }
  if (NET.watch || settings.demo) return; const l = me().flatMap(p => p.finds || []); if (l.length <= seen) return;
  for (const o of l.slice(seen)) if (OBJ[o] && snowFind(o) === 1) fresh.add(o); seen = l.length;
}
const paint = box => { box.querySelectorAll('canvas[data-it]').forEach(cv => { cv.width = cv.height = 120; drawItem(cv.getContext('2d'), cv.dataset.it, 120, 120, 1.2); }); box.querySelectorAll('canvas[data-o]').forEach(cv => { const k = 2, c = cv.getContext('2d'); cv.width = cv.height = 60 * k; c.scale(k, k); drawObj(c, cv.dataset.o, 30, 30, 1.45); if ('no' in cv.dataset) { c.globalCompositeOperation = 'source-in'; c.fillStyle = '#1c4152'; c.fillRect(0, 0, 60, 60); } }); };
// fin de balade : ce qui a été fait pendant cette session
export function bagHTML(b) {
  const row = (t, d, v) => `<div class="bgR"><span>${t}</span><small>${d}</small>${v ? `<b>+${String(Math.round(v * 10) / 10).replace('.', ',')} <u>point${v >= 2 ? 's' : ''}</u></b>` : ''}</div>`, count = {}; for (const o of b.finds) count[o] = (count[o] || 0) + 1;
  const objs = Object.keys(count).sort((x, y) => OBJ[y].r - OBJ[x].r), sum = b.finds.reduce((a, o) => a + VALUE[OBJ[o].r], 0);
  return `<div class="bag">${row('Neige', `${kgTxt(b.kg)} pendant cette balade`, b.kg / 100)}${b.done ? row('Missions', `${b.done} réussie${b.done > 1 ? 's' : ''}`, b.done * MIS_PTS) : ''}${row('Objets trouvés', objs.length ? `${b.finds.length} sous la neige` : 'aucun cette fois', sum)}
    <button class="ghost sm" data-carnet>📖 Mon carnet · ${nb()} / ${ALL.length}${fresh.size ? ` · ${fresh.size} nouveau${fresh.size > 1 ? 'x' : ''}` : ''}</button>
    ${objs.length ? `<ul class="bgO">${objs.map(o => `<li class="q${OBJ[o].r}${fresh.has(o) ? ' neuf' : ''}"><canvas data-o="${o}"></canvas><span>${esc(OBJ[o].n)}${count[o] > 1 ? ` × ${count[o]}` : ''}<small>${pts(VALUE[OBJ[o].r])}</small></span>${fresh.has(o) ? '<em>Nouveau !</em>' : ''}</li>`).join('')}</ul>` : ''}</div>`;
}
export function drawBag(b) { const box = $('endBag'); box.hidden = !b; if (!b) { box.innerHTML = ''; return; } trackFinds(); box.innerHTML = bagHTML(b); paint(box); box.querySelector('[data-carnet]').onclick = openCarnet; }
const LOT = ['', 'Faciles à trouver', 'Plus rares', 'Rares', 'Presque introuvables'];
// les objets exclusifs, chacun avec sa condition et où on en est
const GOAL = { kg: v => [`Pelleter ${kgTxt(v)} en balade`, kgTxt], mis: v => [`Réussir ${v} missions`, n => n], cut: v => [`Rétablir le courant ${v} fois`, n => n], obj: v => [`Trouver ${v} objets différents`, n => n], feve: () => ['Du 6 au 10 janvier, une fève sera cachée dans la neige', () => ''] };
function prizes() {
  const b = snowBook(), s = SNOW.book, d = b.did || {}, f = s ? s.finds : Object.keys(b.finds || {}), now = { kg: s ? s.kg : 0, mis: s ? s.mis : d.mis || 0, cut: s ? s.cut : d.cut || 0, obj: f.filter(k => k !== 'feve').length, feve: f.includes('feve') ? 1 : 0 };
  return Object.values(ITEMS).filter(i => i.src === 'snow').sort((x, y) => x.rar - y.rar).map(i => { const [q, v] = i.need, [t, u] = GOAL[q](v), own = has(i.id), n = own ? v : Math.min(v, now[q]);
    return `<li class="r${i.rar}${own ? ' own' : ''}"><canvas data-it="${i.id}"></canvas><div><b>${esc(i.name)}</b><span>${t}</span>${own ? '<em>✓ Dans ton casier</em>' : q === 'feve' ? '' : `<i><u style="width:${n / v * 100}%"></u></i><small>${u(n)} / ${u(v)}</small>`}</div></li>`; }).join('');
}
export function openCarnet() {
  sfx.tap(); const b = snowBook(), f = b.finds || {}, n = nb();
  openModal(`<h2>📖 Mon carnet</h2><p class="hint">${n} objet${n > 1 ? 's' : ''} sur ${ALL.length} · ${kgTxt(b.total || 0)} de neige en tout</p><div class="cnBar"><i style="width:${n / ALL.length * 100}%"></i></div>
    ${[1, 2, 3, 4].map(r => { const l = ALL.filter(k => OBJ[k].r === r); return `<h3>${LOT[r]} <small>${pts(VALUE[r])} pièce</small></h3><ul class="cn">${l.map(k => `<li class="q${r}${f[k] ? '' : ' no'}"><canvas data-o="${k}"${f[k] ? '' : ' data-no'}></canvas><b>${f[k] ? esc(OBJ[k].n) : '?'}</b>${f[k] > 1 ? `<small>× ${f[k]}</small>` : ''}</li>`).join('')}</ul>`; }).join('')}
    <p class="cnEnd">${complete() ? '<button class="ghost sm" data-fin>🌅 Revoir la fin</button>' : '🌅 Quand tout sera retrouvé, il se passera quelque chose dans la cour…'}</p>
    <h3>À gagner <small>objets exclusifs, pour ton casier</small></h3><ul class="cnP">${prizes()}</ul>
    <p class="hint">${ACC.user ? 'Tout se trouve en balade, sous la neige.' : 'Tout se trouve en balade, sous la neige. Avec un compte, tu gagnes aussi les objets exclusifs.'}</p>`, box => { paint(box); const f = box.querySelector('[data-fin]'); if (f) f.onclick = () => { closeModal(); openStory(); }; });
}
export function initCarnet() { $('btnCarnet').onclick = $('btnPzCarnet').onclick = openCarnet; }
export const pauseCarnet = () => { $('btnPzCarnet').hidden = !(G && G.sn) || !!NET.watch; };
export function carnetBtn(on) { $('lblCarnet').hidden = $('cnRow').hidden = !on; if (on) $('btnCarnet').textContent = `📖 Mon carnet · ${nb()} / ${ALL.length}`; }
