import { $, esc } from '../core/util.js';
import { ACC, rpc } from './account.js';
import { MODE_LIST } from '../modes/index.js';
import { fpts, openAccount } from './ui.js';
import { show, showHooks } from '../ui/screens.js';
// Ligues : classement de la semaine (lundi → dimanche) et du mois, tous modes ou un seul, à l'heure de Paris.
// Podium, puis la suite ; en bas, le gagnant de la période précédente.

let period = 'week', mode = null, data = null;
export function openLeague() { show('scrLeague'); }
export function initLeague() {
  showHooks.scrLeague = load;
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
    const [cur, prev, rules, sum] = await Promise.all([rpc('league_board', { p_period: period, p_offset: 0, p_mode: mode }), rpc('league_board', { p_period: period, p_offset: -1, p_mode: mode }),
      rpc('league_rules').catch(() => null), ACC.user ? rpc('my_summary').catch(() => null) : null]);
    data = { cur, prev, rules, sum };
  } catch (e) { data = { err: e.message }; }
  draw();
}
// « Comment sont comptés les points ? » : le barème réel (réglé par l'administrateur), avec un exemple
const n1 = v => String(Math.round(v * 100) / 100).replace('.', ',');
function rulesHTML(R) {
  if (!R) return '';
  const bw = R.bot_w || {}, ex = R.minute_pts * 3 + 3 * R.beat_pts * R.human_w + R.win_bonus * R.human_w;
  return `<section class="pn lgRules"><h2>Comment gagner des points</h2>
    <ul class="lgHow"><li><i>⏱️</i><span><b>${n1(R.minute_pts)} point par minute</b> jouée (${R.max_minutes} minutes au plus ; la partie doit durer ${R.min_seconds} s)</span></li>
      <li><i>🥊</i><span><b>${n1(R.beat_pts)} points par adversaire battu</b>, multipliés par sa force</span></li>
      <li><i>🏆</i><span><b>${n1(R.win_bonus)} points de bonus</b> si tu gagnes, multipliés par la force moyenne de tes adversaires</span></li></ul>
    <h3>Force d’un adversaire</h3>
    <div class="lgForce">${[['Joueur avec compte', R.human_w], ['Joueur sans compte', R.guest_w], ['Bot Impossible', bw.impossible ?? 1], ['Bot Avancé', bw.avance ?? 0.8], ['Bot Intermédiaire', bw.intermediaire ?? 0.5], ['Bot Débutant', bw.debutant ?? 0.25]].map(([t, v]) => `<span>${t}<b>× ${n1(v)}</b></span>`).join('')}</div>
    <p class="ex">Exemple : 3 minutes, victoire contre 3 amis qui ont un compte = ${n1(R.minute_pts * 3)} + ${n1(3 * R.beat_pts * R.human_w)} + ${n1(R.win_bonus * R.human_w)} = <b>${n1(ex)} points</b>.</p>
    <p class="hint">Plafonds : ${R.game_cap} points par partie, ${R.daily_cap} par jour, dont ${R.solo_cap} sans autre joueur en ligne ; ${R.hour_games} parties comptées par heure. Une partie trafiquée est annulée.</p></section>`;
}
// où j'en suis : ma place, mes points de la période, et ma journée
function meHTML(c, S, R) {
  if (!ACC.user) return `<section class="pn lgMe"><h2>Entre dans le classement</h2><p>Crée un compte : chaque partie terminée rapporte des points.</p><div class="row wrap"><button class="big sm" data-a="acc" data-t="signup">Créer un compte</button><button class="ghost sm" data-a="acc" data-t="login">Se connecter</button></div></section>`;
  const m = (c.rows || []).find(x => x.me), bar = (v, max, t) => `<div class="lgBar"><span>${t}</span><b>${fpts(v)} / ${max}</b><i style="--p:${Math.min(100, Math.round(100 * v / Math.max(1, max)))}%"></i></div>`;
  return `<section class="pn lgMe"><h2>Toi</h2>${ACC.prof && !ACC.prof.in_league ? '<p class="note">Tu ne participes pas aux ligues : change-le dans ta fiche (👤).</p>'
    : m ? `<div class="lgBig"><b>${m.rank}<sup>${m.rank === 1 ? 'er' : 'e'}</sup></b><span>${fpts(m.pts)} points<small>${m.games} partie${m.games > 1 ? 's' : ''}</small></span></div>` : '<p>Pas encore de points sur cette période : joue une partie !</p>'}
    ${S && R ? bar(S.today, R.daily_cap, 'Aujourd’hui') + bar(S.solo || 0, R.solo_cap, 'dont sans joueur en ligne') : ''}</section>`;
}
const dLab = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const ini = p => esc(String(p || '?').trim().charAt(0).toUpperCase());

function draw() {
  const box = $('lgBox');
  if (!ACC.on) { box.innerHTML = `<section class="pn"><h2>Ligues</h2><p>${esc(ACC.state === 'loading' ? 'Connexion au serveur…' : ACC.msg || 'Les ligues arrivent dès que les comptes sont activés.')}</p></section>`; return; }
  const seg = `<div class="lgTop"><div class="seg"><button data-p="week" class="${period === 'week' ? 'on' : ''}">Semaine</button><button data-p="month" class="${period === 'month' ? 'on' : ''}">Mois</button></div>
    <div class="seg modes"><button data-m="" class="${!mode ? 'on' : ''}">Tous les modes</button>${MODE_LIST.map(m => `<button data-m="${m.id}" class="${mode === m.id ? 'on' : ''}">${esc(m.name)}</button>`).join('')}</div></div>`;
  if (!data || data.err) { box.innerHTML = seg + `<section class="pn"><p>${data ? 'Classement indisponible : ' + esc(data.err) : 'Chargement…'}</p></section>`; return; }
  const c = data.cur, rows = c.rows || [], ms = Math.max(0, new Date(c.ends_at) - Date.now()), dd = Math.floor(ms / 864e5), hh = Math.floor(ms % 864e5 / 36e5);
  const title = period === 'week' ? `Du ${dLab(c.from)} au ${dLab(c.to)}` : new Date(c.from + 'T12:00:00').toLocaleDateString('fr-FR', { month: 'long', year: 'numeric' });
  const top = rows.slice(0, 3), w = (data.prev.rows || [])[0];
  box.innerHTML = seg + `<div class="lgCols"><section class="pn lgMain">
      <div class="lgBan"><small>${period === 'week' ? 'Ligue de la semaine' : 'Ligue du mois'} · ${esc(mode ? (MODE_LIST.find(m => m.id === mode) || {}).name : 'tous les modes')}</small><h2>${esc(title)}</h2><p>⏳ Fin dans ${dd} j ${hh} h · ${c.players} joueur${c.players > 1 ? 's' : ''} classé${c.players > 1 ? 's' : ''}</p></div>
      ${rows.length ? `<div class="lgPod">${[1, 0, 2].filter(i => top[i]).map(i => `<div class="pl p${i + 1}${top[i].me ? ' me' : ''}"><span class="av">${ini(top[i].pseudo)}</span><b>${esc(top[i].pseudo)}</b><small>${fpts(top[i].pts)} pts</small><div class="bk">${['🥇', '🥈', '🥉'][i]}</div></div>`).join('')}</div>` : '<p class="frEmpty">Personne n’a encore de points sur cette période. Sois le premier !</p>'}
      <div class="lgList">${rows.slice(3).map(x => `<div class="lr${x.me ? ' me' : ''}"><span class="n">${x.rank}</span><span class="av">${ini(x.pseudo)}</span><span class="pn2">${esc(x.pseudo)}${x.me ? ' (toi)' : ''}</span><span class="g">${x.games} partie${x.games > 1 ? 's' : ''}</span><b>${fpts(x.pts)} pts</b></div>`).join('')}</div>
      <p class="lgCrown">👑 ${period === 'week' ? 'Gagnant de la semaine dernière' : 'Grand gagnant du mois dernier'} : ${w ? `<b>${esc(w.pseudo)}</b>, ${fpts(w.pts)} points` : 'personne pour l’instant'}</p></section>
    <div class="lgSide">${meHTML(c, data.sum, data.rules)}${rulesHTML(data.rules)}</div></div>`;
}
