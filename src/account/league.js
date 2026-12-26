import { $, esc } from '../core/util.js';
import { ACC, rpc } from './account.js';
import { ITEMS } from '../cosmetics/catalog.js';
import { MODE_LIST } from '../modes/index.js';
import { PLAYER_DEFS } from '../core/config.js';
import { SEA, myLook } from './season.js';
import { drawHistory } from '../ui/replay.js';
import { drawLook } from '../cosmetics/extras.js';
import { fitOn } from '../cosmetics/looks.js';
import { fpts, openAccount } from './ui.js';
import { seasonSoFar } from '../ui/recap.js';
import { show, showHooks } from '../ui/screens.js';
// Ligues : classement de la semaine (lundi → dimanche) et du mois, tous modes ou un seul, à l'heure de Paris.
// Podium, puis la suite ; en bas, le gagnant de la période précédente.

let period = 'week', mode = null, data = null, looks = {}, rulesOpen = false;
export function openLeague() { show('scrLeague'); }
export function initLeague() {
  showHooks.scrLeague = load;
  $('lgBox').addEventListener('toggle', e => { if (e.target.matches('.lgRules')) rulesOpen = e.target.open; }, true);   // reste ouvert ou fermé quand le classement se recharge
  $('lgBox').addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b) return;
    if (b.dataset.p) { period = b.dataset.p; load(); }
    if (b.dataset.m !== undefined) { mode = b.dataset.m || null; load(); }
    if ('recap' in b.dataset) seasonSoFar(b);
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
  // les tenues arrivent après (supabase/4-defis.sql ; sans lui, chacun garde le personnage de base)
  if (data && !data.err && SEA.live) try { const d = data, r = await rpc('league_looks', { p_period: period, p_offset: 0, p_mode: mode }); if (d === data && r) { looks = r; dress(); } } catch (e) { /* pas encore installé */ }
}
// le personnage de chaque joueur du classement, dans sa tenue ; sans couleur choisie, une couleur tirée de son pseudo (toujours la même)
const av = x => `<canvas class="lgAv" width="132" height="132" data-p="${esc(x.pseudo || '')}"${x.me ? ' data-me' : ''}></canvas>`;
function dress() {
  $('lgBox').querySelectorAll('canvas.lgAv').forEach(cv => {
    const c = cv.getContext('2d'), p = cv.dataset.p, w = 'me' in cv.dataset ? myLook() || {} : looks[p] || {}, k = ITEMS[w.color]; let h = 7; for (const ch of p) h = (h * 31 + ch.charCodeAt(0)) >>> 0;
    const d = p ? PLAYER_DEFS[h % PLAYER_DEFS.length] : { color: '#8899aa', dark: '#445566' };
    c.setTransform(1, 0, 0, 1, 0, 0); c.clearRect(0, 0, 132, 132); c.translate(64, 124); drawLook(c, { fit: fitOn({ ...w, own: null }), color: k ? k.hex : d.color, dark: k ? k.dk : d.dark }, 1, 2.95, 1);
  });
}
// « Comment sont comptés les points ? » : le barème réel (réglé par l'administrateur), avec un exemple
const n1 = v => String(Math.round(v * 100) / 100).replace('.', ',');
const RULES = b => [
  ['loup', '🐺', 'Loup', [`<b>+${n1(b.loup_touch)}</b> par joueur touché`, `<b>+${n1(b.loup_free)}</b> si tu n’es pas loup à la fin`, `<b>jusqu’à +${n1(b.loup_place === undefined ? b.loup_time : b.loup_place)}</b> selon la place`, ...(b.loup_long ? ['Malus si tu restes loup plus longtemps que ta part (durée ÷ joueurs) : il grossit toutes les 5 s'] : [])]],
  ['epervier', '🦅', 'Épervier', [`Éperviers : <b>+${n1(b.ep_catch)}</b> par prise, même si tu as été attrapé en route`, `Épervier du début : <b>+${n1(b.ep_all)}</b> s’il prend tout le monde en une manche, puis 1 de moins par manche`, `Oiseaux : <b>+${n1(b.ep_nest)}</b> au premier nid rejoint, puis ${n1(b.ep_inc ?? .5)} de plus à chaque nid`, ...(b.ep_place ? [`Oiseaux : <b>jusqu’à +${n1(b.ep_place)}</b> selon la place : tiens plus longtemps que les autres`] : [])]],
  ['drapeau', '🚩', 'Drapeau', [`Ton score <b>÷ ${n1(b.dr_div)}</b>`, `<b>+${n1(b.dr_flag)}</b> si tu as le drapeau à la fin`, `<b>+${n1(b.dr_best)}</b> pour le meilleur score`]],
  ['zone', '❤️', 'Zone', [`<b>+${n1(b.zo_hit)}</b> par saut sur la tête`, `<b>jusqu’à +${n1(b.zo_place)}</b> selon la place`, `<b>+${n1(b.zo_last)}</b> au vainqueur`]],
  ['dropper', '🪂', 'Dropper', b.dp_top === undefined ? [`<b>jusqu’à +${n1(b.dp_place)}</b> selon la place`] : [`<b>+${n1(b.dp_top)}</b> au premier au fond, puis de moins en moins (à 4 : ${[1, 2, 3].map(k => n1(b.dp_top * ((4 - k) / 3) ** 2)).join(', ')}, 0)`, `<b>+${n1(b.dp_end)}</b> si tu arrives au fond`]],
  ['parcours', '🧀', 'Parcours', b.pa_step === undefined ? [`<b>+${n1(b.pa_win)}</b> au vainqueur`]
    : [`Chat : <b>+${n1(b.pa_win)}</b>, puis 1 point de moins toutes les ${n1(b.pa_step)} s${b.pa_min ? `, jamais moins de ${n1(b.pa_min)}` : ''} : attrape-la vite`, `Souris : <b>+${n1(b.pa_win)}</b> si elle rapporte la perle, sinon 1 point toutes les ${n1(b.pa_step)} s${b.pa_lose ? `, ${n1(b.pa_lose)} au plus` : ''}`, ...(b.pa_lose ? [`Chat battu : 1 point toutes les ${n1(2 * b.pa_step)} s, ${n1(b.pa_lose)} au plus`] : [])]],
  ...(b.dn_t ? [['deneige', '⛄', 'Déneigeuse', [`Chronométrée : <b>+${n1(b.dn_play)}</b> pour une partie finie, <b>+${n1(b.dn_t)}</b> par tonne de neige, et <b>jusqu’à +${n1(b.dn_place)}</b> selon la place à plusieurs`, 'En balade : 1 point tous les 100 kg, 3 par mission, de 1 à 5 par objet trouvé, 120 par jour au plus']]] : []),
  ['', '🏆', 'Tournoi', [`À chaque manche, tes points s’additionnent : le meilleur total gagne`, `<b>+${n1(b.to_play)}</b> à tous ceux qui l’ont joué`, `<b>+${n1(b.to_win)}</b> au vainqueur, × ${n1(b.to_mult5)} en 5 manches, × ${n1(b.to_mult7)} en 7`]],
];
function rulesHTML(R) {
  if (!R || !R.bar) return '';
  const bw = R.bot_w || {}, mm = R.mode_mult || {};
  return `<details class="pn lgRules"${rulesOpen ? ' open' : ''}><summary><h2>Comment gagner des points</h2></summary>
    <div class="lgModes">${RULES(R.bar).filter(x => !x[0] || mm[x[0]] !== 0).map(([, ic, t, l]) => `<div><h3><i>${ic}</i>${t}</h3><ul>${l.map(x => `<li>${x}</li>`).join('')}</ul></div>`).join('')}</div>
    <h3>Puis on multiplie</h3>
    <p>par la <b>force moyenne</b> de tes adversaires, et par le <b>nombre de joueurs</b> (+ ${n1(R.bar.nb * 100)} % par joueur au-delà de 2). Le bonus de tournoi s’ajoute après.</p>
    <div class="lgForce">${[['Joueur avec compte', R.human_w], ['Joueur sans compte', R.guest_w], ['Bot Impossible', bw.impossible ?? 1], ['Bot Avancé', bw.avance ?? 0.8], ['Bot Intermédiaire', bw.intermediaire ?? 0.5], ['Bot Débutant', bw.debutant ?? 0.25]].map(([t, v]) => `<span>${t} <b>× ${n1(v)}</b></span>`).join('')}</div>
    <p class="hint">Le détail de tes points s’affiche à la fin de chaque partie. Une partie trafiquée est annulée.</p></details>`;
}
// où j'en suis : ma place, mes points de la période, et ma journée
function meHTML(c, S, R) {
  if (!ACC.user) return `<section class="pn lgMe"><h2>Entre dans le classement</h2><p>Crée un compte : chaque partie terminée rapporte des points.</p><div class="row wrap"><button class="big sm" data-a="acc" data-t="signup">Créer un compte</button><button class="ghost sm" data-a="acc" data-t="login">Se connecter</button></div></section>`;
  const m = (c.rows || []).find(x => x.me);
  return `<section class="pn lgMe"><h2>Toi</h2>${ACC.prof && !ACC.prof.in_league ? '<p class="note">Tu ne participes pas aux ligues : change-le dans ta fiche (👤).</p>'
    : m ? `<div class="lgBig"><b>${m.rank}<sup>${m.rank === 1 ? 'er' : 'e'}</sup></b><span>${fpts(m.pts)} points<small>${m.games} partie${m.games > 1 ? 's' : ''}</small></span></div>` : '<p>Pas encore de points sur cette période : joue une partie !</p>'}
    ${S && R ? `<div class="lgBar"><span>Aujourd’hui</span><b>+${fpts(S.today)}</b></div>` : ''}</section>`;
}
const dLab = d => new Date(d + 'T12:00:00').toLocaleDateString('fr-FR', { day: 'numeric', month: 'long' });
const nm = x => x.pseudo ? esc(x.pseudo) + (x.private ? ' 🔒' : '') : '<i>Joueur privé</i>';   // compte privé : son pseudo n'arrive même pas jusqu'ici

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
      ${rows.length ? `<div class="lgPod">${[1, 0, 2].filter(i => top[i]).map(i => `<div class="pl p${i + 1}${top[i].me ? ' me' : ''}">${av(top[i])}<b>${nm(top[i])}</b><small>${fpts(top[i].pts)} pts</small><div class="bk">${['🥇', '🥈', '🥉'][i]}</div></div>`).join('')}</div>` : '<p class="frEmpty">Personne n’a encore de points sur cette période. Sois le premier !</p>'}
      <div class="lgList">${rows.slice(3).map(x => `<div class="lr${x.me ? ' me' : ''}"><span class="n">${x.rank}</span>${av(x)}<span class="pn2">${nm(x)}${x.me ? ' (toi)' : ''}</span><span class="g">${x.games} partie${x.games > 1 ? 's' : ''}</span><b>${fpts(x.pts)} pts</b></div>`).join('')}</div>
      <p class="lgCrown">👑 ${period === 'week' ? 'Gagnant de la semaine dernière' : 'Grand gagnant du mois dernier'} : ${w ? `<b>${nm(w)}</b>, ${fpts(w.pts)} points` : 'personne pour l’instant'}</p></section>
    <div class="lgSide">${meHTML(c, data.sum, data.rules)}<section class="pn rcCard"><div><b>🎬 La saison jusqu’ici</b><small>Le podium animé de toute la saison${ACC.user ? ', et tes chiffres' : ''}</small></div><button class="ghost" data-recap>Voir</button></section><section class="pn hist" id="histBox"></section>${rulesHTML(data.rules)}</div></div>`;
  dress(); drawHistory($('histBox'));
}
