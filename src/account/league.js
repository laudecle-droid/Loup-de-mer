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
    const [cur, prev, rules, sum] = await Promise.all([rpc('league_board', { p_period: period, p_offset: 0, p_mode: mode }), rpc('league_board', { p_period: period, p_offset: -1, p_mode: mode }),
      rpc('league_rules').catch(() => null), ACC.user ? rpc('my_summary').catch(() => null) : null]);
    data = { cur, prev, rules, sum };
  } catch (e) { data = { err: e.message }; }
  draw();
}
// « Comment sont comptés les points ? » : le barème réel (réglé par l'administrateur), avec un exemple
const n1 = v => String(Math.round(v * 100) / 100).replace('.', ',');
function rulesHTML(R, S) {
  if (!R) return '';
  const bw = R.bot_w || {}, ex = R.minute_pts * 3 + 3 * R.beat_pts * R.human_w + R.win_bonus * R.human_w;
  const today = S ? `<p class="lgToday">Aujourd’hui : <b>${fpts(S.today)} / ${R.daily_cap}</b> points, dont ${fpts(S.solo || 0)} / ${R.solo_cap} en parties sans autre joueur en ligne.</p>` : '';
  return today + `<details class="lgRules"><summary>Comment sont comptés les points ?</summary>
    <p>Chaque partie terminée (${R.min_seconds} s au moins) rapporte :</p>
    <ul><li><b>Présence</b> : ${n1(R.minute_pts)} point par minute jouée (${R.max_minutes} minutes au plus).</li>
      <li><b>Adversaires battus</b> : ${n1(R.beat_pts)} points par adversaire classé derrière toi, multipliés par sa force.</li>
      <li><b>Victoire</b> : bonus de ${n1(R.win_bonus)} points, multiplié par la force moyenne de tes adversaires.</li></ul>
    <p><b>Force d’un adversaire</b> : joueur avec un compte ${n1(R.human_w)} · joueur sans compte ${n1(R.guest_w)} · bot Débutant ${n1(bw.debutant ?? 0.25)}, Intermédiaire ${n1(bw.intermediaire ?? 0.5)}, Avancé ${n1(bw.avance ?? 0.8)}, Impossible ${n1(bw.impossible ?? 1)}.</p>
    <p class="ex">Exemple : une partie de 3 minutes gagnée contre 3 amis qui ont un compte = ${n1(R.minute_pts * 3)} + ${n1(3 * R.beat_pts * R.human_w)} + ${n1(R.win_bonus * R.human_w)} = <b>${n1(ex)} points</b>. Deuxième sur quatre : ${n1(R.minute_pts * 3 + 2 * R.beat_pts * R.human_w)} points.</p>
    <p><b>Plafonds</b> : ${R.game_cap} points par partie, ${R.daily_cap} par jour, dont ${R.solo_cap} au plus en parties sans autre joueur en ligne (contre des bots ou sur le même écran) ; ${R.hour_games} parties comptées par heure.</p>
    <p><b>Triche</b> : le serveur mesure lui-même la durée, n’accepte qu’une partie à la fois par compte et, en ligne, chaque appareil contrôle le classement : une partie aux résultats trafiqués est annulée et signalée.</p></details>`;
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
    h += rulesHTML(data.rules, data.sum);   // juste sous le bandeau : le barème se voit sans faire défiler
    if (!ACC.user) h += `<div class="lgJoin"><p>Crée un compte pour entrer dans le classement : chaque partie terminée rapporte des points.</p><div class="row wrap"><button class="big" data-a="acc" data-t="signup">Créer un compte</button><button class="ghost" data-a="acc" data-t="login">Se connecter</button></div></div>`;
    else if (ACC.prof && !ACC.prof.in_league) h += '<p class="note">Tu ne participes pas aux ligues : ton pseudo et tes points sont cachés. Change-le dans ta fiche (👤).</p>';
    const top = rows.filter(x => x.rank <= 3).slice(0, 3);
    h += rows.length ? `<div class="lgPod">${[1, 0, 2].filter(i => top[i]).map(i => `<div class="pl p${i + 1}${top[i].me ? ' me' : ''}"><span class="av">${ini(top[i].pseudo)}</span><b>${esc(top[i].pseudo)}</b><small>${fpts(top[i].pts)} pts</small><div class="bk">${['🥇', '🥈', '🥉'][i]}</div></div>`).join('')}</div>`
      : '<p class="sub">Personne n’a encore de points sur cette période. Sois le premier !</p>';
    h += `<div class="lgList">${rows.slice(top.length).map(x => `<div class="lr${x.me ? ' me' : ''}"><span class="n">${x.rank}</span><span class="av">${ini(x.pseudo)}</span><span class="pn">${esc(x.pseudo)}${x.me ? ' (toi)' : ''}</span><span class="g">${x.games} partie${x.games > 1 ? 's' : ''}</span><b>${fpts(x.pts)} pts</b></div>`).join('')}</div>`;
    const w = (data.prev.rows || [])[0];
    h += `<div class="lgCrown">👑 ${period === 'week' ? 'Gagnant de la semaine dernière' : 'Grand gagnant du mois dernier'} : ${w ? `<b>${esc(w.pseudo)}</b> · ${fpts(w.pts)} pts` : 'personne pour l’instant'}</div>`;
  }
  box.innerHTML = seg + h;
}
