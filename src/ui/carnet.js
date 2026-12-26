import { $, esc } from '../core/util.js';
import { G, settings } from '../core/state.js';
import { MIS_PTS } from '../modes/deneige-missions.js';
import { NET } from '../net/session.js';
import { OBJ, VALUE, drawObj } from '../maps/cour-objets.js';
import { kgTxt } from '../modes/deneige.js';
import { mine } from '../game/sounds.js';
import { openModal } from './modal.js';
import { sfx } from '../core/sfx.js';
import { snowBook, snowFind } from '../core/storage.js';
// Le carnet de la Déneigeuse : la collection d'objets perdus, retrouvés sous la neige. Il ne s'ouvre que depuis les réglages du mode
// et la fin d'une balade, jamais pendant qu'on joue (Clément n'en voulait pas à l'écran). Gardé sur l'appareil.
const ALL = Object.keys(OBJ), pts = n => `${n} point${n > 1 ? 's' : ''}`;
const nb = () => { const f = snowBook().finds || {}; return ALL.filter(k => f[k]).length; };
let game = null, seen = 0, fresh = new Set();   // la partie suivie ; les trouvailles déjà notées ; celles qui n'étaient pas encore dans le carnet
const me = () => G.players.filter((p, i) => mine(i) && !p.bot);
export function trackFinds() {   // à chaque image : note ce que les joueurs de cet appareil viennent de trouver (en ligne aussi)
  if (!G || !G.sn) { game = null; return; } if (game !== G) { game = G; seen = 0; fresh = new Set(); }
  if (NET.watch || settings.demo) return; const l = me().flatMap(p => p.finds || []); if (l.length <= seen) return;
  for (const o of l.slice(seen)) if (OBJ[o] && snowFind(o) === 1) fresh.add(o); seen = l.length;
}
const paint = box => box.querySelectorAll('canvas[data-o]').forEach(cv => { const k = 2, c = cv.getContext('2d'); cv.width = cv.height = 60 * k; c.scale(k, k); drawObj(c, cv.dataset.o, 30, 30, 1.45); if ('no' in cv.dataset) { c.globalCompositeOperation = 'source-in'; c.fillStyle = '#1c4152'; c.fillRect(0, 0, 60, 60); } });
// fin de balade : ce qui a été fait pendant cette session
export function bagHTML(b) {
  const row = (t, d, v) => `<div class="bgR"><span>${t}</span><small>${d}</small>${v ? `<b>+${String(Math.round(v * 10) / 10).replace('.', ',')}</b>` : ''}</div>`, count = {}; for (const o of b.finds) count[o] = (count[o] || 0) + 1;
  const objs = Object.keys(count).sort((x, y) => OBJ[y].r - OBJ[x].r), sum = b.finds.reduce((a, o) => a + VALUE[OBJ[o].r], 0);
  return `<div class="bag">${row('Neige', `${kgTxt(b.kg)} pendant cette balade`, b.kg / 100)}${b.done ? row('Missions', `${b.done} réussie${b.done > 1 ? 's' : ''}`, b.done * MIS_PTS) : ''}${row('Objets trouvés', objs.length ? `${b.finds.length} sous la neige` : 'aucun cette fois', sum)}
    ${objs.length ? `<ul class="bgO">${objs.map(o => `<li class="q${OBJ[o].r}${fresh.has(o) ? ' neuf' : ''}"><canvas data-o="${o}"></canvas><span>${esc(OBJ[o].n)}${count[o] > 1 ? ` × ${count[o]}` : ''}<small>${pts(VALUE[OBJ[o].r])}</small></span>${fresh.has(o) ? '<em>Nouveau !</em>' : ''}</li>`).join('')}</ul>` : ''}
    <button class="ghost sm" data-carnet>📖 Mon carnet · ${nb()} / ${ALL.length}${fresh.size ? ` · ${fresh.size} nouveau${fresh.size > 1 ? 'x' : ''}` : ''}</button></div>`;
}
export function drawBag(b) { const box = $('endBag'); box.hidden = !b; if (!b) { box.innerHTML = ''; return; } trackFinds(); box.innerHTML = bagHTML(b); paint(box); box.querySelector('[data-carnet]').onclick = openCarnet; }
const LOT = ['', 'Faciles à trouver', 'Plus rares', 'Rares', 'Presque introuvables'];
export function openCarnet() {
  sfx.tap(); const b = snowBook(), f = b.finds || {}, n = nb();
  openModal(`<h2>📖 Mon carnet</h2><p class="hint">${n} objet${n > 1 ? 's' : ''} sur ${ALL.length} · ${kgTxt(b.total || 0)} de neige en tout</p><div class="cnBar"><i style="width:${n / ALL.length * 100}%"></i></div>
    ${[1, 2, 3, 4].map(r => { const l = ALL.filter(k => OBJ[k].r === r); return `<h3>${LOT[r]} <small>${pts(VALUE[r])} pièce</small></h3><ul class="cn">${l.map(k => `<li class="q${r}${f[k] ? '' : ' no'}"><canvas data-o="${k}"${f[k] ? '' : ' data-no'}></canvas><b>${f[k] ? esc(OBJ[k].n) : '?'}</b>${f[k] > 1 ? `<small>× ${f[k]}</small>` : ''}</li>`).join('')}</ul>`; }).join('')}
    <p class="hint">Les objets se trouvent sous la neige, en balade. Ce carnet est gardé sur cet appareil.</p>`, paint);
}
export function initCarnet() { $('btnCarnet').onclick = openCarnet; }
export function carnetBtn(on) { $('lblCarnet').hidden = $('cnRow').hidden = !on; if (on) $('btnCarnet').textContent = `📖 Mon carnet · ${nb()} / ${ALL.length}`; }
