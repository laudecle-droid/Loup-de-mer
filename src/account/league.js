import { $, esc } from '../core/util.js';
import { ACC, rpc } from './account.js';
import { MODE_LIST } from '../modes/index.js';
import { fpts, openAccount } from './ui.js';
import { show } from '../ui/screens.js';
// Ligues : classement de la semaine (lundi → dimanche) et du mois, tous modes ou un seul, à l'heure de Paris.
// Podium, puis la suite ; en bas, le gagnant de la période précédente.

let period = 'week', mode = null, data = null, back = 'scrMenu';
export function openLeague(from) {
  back = from || (document.querySelector('.screen.on') || { id: 'scrMenu' }).id;
  if (back === 'scrLeague') back = 'scrMenu';
  show('scrLeague'); load();
}
export function initLeague() {
  $('btnLgBack').onclick = () => show(back);
  $('lgBox').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) { period = b.dataset.p; load(); }
    if (b.dataset.m !== undefined) { mode = b.dataset.m || null; load(); }
    if (b.dataset.a === 'acc') openAccount(b.dataset.t);
  });
}
async function load() {
  data = null; draw();
  if (!ACC.on) return;
  try {
    const [cur, prev] = await Promise.all([rpc('league_board', { p_period: period, p_offset: 0, p_mode: mode }), rpc('league_board', { p_period: period, p_offset: -1, p_mode: mode })]);
    data = { cur, prev };
  } catch (e) { data = { err: e.message }; }
  draw();
}
const dLab = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const ini = p => esc(String(p || '?').trim().charAt(0).toUpperCase());

function draw() {
  const box = $('lgBox');
  if (!ACC.on) { box.innerHTML = `<p class="sub">${esc(ACC.msg || 'Les ligues arrivent dès que les comptes sont activés.')}</p>`; return; }
  const seg = `<div class="seg"><button data-p="week" class="${period === 'week' ? 'on' : ''}">Semaine</button><button data-p="month" class="${period === 'month' ? 'on' : ''}">Mois</button></div>
    <div class="seg modes"><button data-m="" class="${!mode ? 'on' : ''}">Tous les modes</button>${MODE_LIST.map(m => `<button data-m="${m.id}" class="${mode === m.id ? 'on' : ''}">${esc(m.name)}</button>`).join('')}</div>`;
  let h = '';
  if (!data) h = '<p class="sub">Chargement…</p>';
  else if (data.err) h = `<p class="sub">Classement indisponible : ${esc(data.err)}</p>`;
  else {
    const c = data.cur, rows = c.rows || [], ms = Math.max(0, new Date(c.ends_at) - Date.now());
    const dd = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5);
    const title = period === 'week' ? `Du ${dLab(c.from)} au ${dLab(c.to)}` : new Date(c.from + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
    h += `<div class="lgBan"><small>${period === 'week' ? 'LIGUE DE LA SEMAINE' : 'LIGUE DU MOIS'} · ${esc(mode ? (MODE_LIST.find(m => m.id === mode) || {}).name : 'TOUS LES MODES').toUpperCase()}</small>
      <h3>${esc(title)}</h3><p>⏳ Fin dans ${dd} j ${hh} h · ${c.players} joueur${c.players > 1 ? 's' : ''} classé${c.players > 1 ? 's' : ''}</p></div>`;
    if (!ACC.user) h += `<div class="lgJoin"><p>Crée un compte pour entrer dans le classement : chaque partie terminée rapporte des points.</p><div class="row wrap"><button class="big" data-a="acc" data-t="signup">Créer un compte</button><button class="ghost" data-a="acc" data-t="login">Se connecter</button></div></div>`;
    else if (ACC.prof && !ACC.prof.in_league) h += '<p class="note">Tu ne participes pas aux ligues : ton pseudo et tes points sont cachés. Change-le dans ta fiche (👤).</p>';
    const top = rows.filter(x => x.rank <= 3).slice(0, 3);
    h += rows.length ? `<div class="lgPod">${[1, 0, 2].filter(i => top[i]).map(i => `<div class="pl p${i + 1}${top[i].me ? ' me' : ''}"><span class="av">${ini(top[i].pseudo)}</span><b>${esc(top[i].pseudo)}</b><small>${fpts(top[i].pts)} pts</small><div class="bk">${['🥇', '🥈', '🥉'][i]}</div></div>`).join('')}</div>`
      : '<p class="sub">Personne n’a encore de points sur cette période. Sois le premier !</p>';
    h += `<div class="lgList">${rows.slice(top.length).map(x => `<div class="lr${x.me ? ' me' : ''}"><span class="n">${x.rank}</span><span class="av">${ini(x.pseudo)}</span><span class="pn">${esc(x.pseudo)}${x.me ? ' (toi)' : ''}</span><span class="g">${x.games} partie${x.games > 1 ? 's' : ''}</span><b>${fpts(x.pts)} pts</b></div>`).join('')}</div>`;
    const w = (data.prev.rows || [])[0];
    h += `<div class="lgCrown">👑 ${period === 'week' ? 'Gagnant de la semaine dernière' : 'Grand gagnant du mois dernier'} : ${w ? `<b>${esc(w.pseudo)}</b> · ${fpts(w.pts)} pts` : 'personne pour l’instant'}</div>`;
    h += '<p class="hint">Points : ta place, la force de tes adversaires (humains, bots et leur niveau) et la durée. Plafond par jour.</p>';
  }
  box.innerHTML = seg + h;
}
