import { $, esc } from '../core/util.js';
import { ACC, rpc } from './account.js';
import { BOT_LVL } from '../bots/bots.js';
import { MAPS } from '../maps/index.js';
import { MODE_LIST } from '../modes/index.js';
import { MOD_CODES, fpts, frDate, modLabel } from './ui.js';
import { show } from '../ui/screens.js';
// Administration (réservé au compte admin ; le serveur le vérifie aussi pour chaque action) :
// statistiques du site et de chaque mode, joueurs (avertir, suspendre, pseudo, points, ligues),
// réglages des ligues, pseudos interdits, demandes de réexamen.

const TABS = [['stats', '📊 Statistiques'], ['users', '👥 Joueurs'], ['sugg', '💡 Suggestions'], ['league', '🏆 Ligues'], ['words', '🚫 Pseudos interdits'], ['appeals', '⚖️ Réexamens']];
const SG_KIND = { idee: '💡 Idée', bug: '🐞 Bug', carte: '🗺️ Carte', autre: '✉️ Autre' };
let tab = 'stats', days = 30, users = null, q = '', sel = null, back = 'scrMenu';
const modeName = id => (MODE_LIST.find(m => m.id === id) || { name: id }).name;
const mapName = id => (MAPS[id] || { name: id }).name;
const lvlName = id => (BOT_LVL[id] || { label: id }).label;
const when = t => { if (!t) return '—'; const d = new Date(t), m = (Date.now() - d) / 6e4; return m < 2 ? 'à l’instant' : m < 60 ? `il y a ${Math.round(m)} min` : m < 1440 ? `il y a ${Math.round(m / 60)} h` : d.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: '2-digit' }); };
const EXTRA_LBL = { touches: 'touches par partie', score_gagnant: 'score du gagnant', manches: 'manches', oiseaux_libres: 'oiseaux jamais pris', vies_gagnant: 'vies du gagnant', chutes: 'chutes par partie', arrives: 'joueurs arrivés au fond', souris_gagne: 'victoires de la souris' };

export function openAdmin() {
  if (!ACC.admin) return;
  back = (document.querySelector('.screen.on') || { id: 'scrMenu' }).id; if (back === 'scrAdmin') back = 'scrMenu';
  show('scrAdmin'); load();
}
export function initAdmin() {
  $('btnAdBack').onclick = () => show(back);
  $('adTabs').addEventListener('click', e => { const b = e.target.closest('button[data-t]'); if (b) { tab = b.dataset.t; sel = null; load(); } });
  const box = $('adBox');
  box.addEventListener('click', onClick);
  box.addEventListener('input', e => { if (e.target.id === 'adQ') { q = e.target.value; drawUsers(); } });
  box.addEventListener('keydown', e => e.stopPropagation());   // taper dans un champ ne pilote pas le jeu
  box.addEventListener('change', e => { if (e.target.id === 'adDays') { days = +e.target.value; load(); } });
}

// onglets, avec une pastille sur « Suggestions » quand il y en a de nouvelles
function drawTabs() {
  const nNew = ACC.status && ACC.status.sugg_new;
  $('adTabs').innerHTML = TABS.map(([k, l]) => `<button data-t="${k}" class="${k === tab ? 'on' : ''}">${l}${k === 'sugg' && nNew ? ` <i class="adBadge">${nNew}</i>` : ''}</button>`).join('');
}
async function load() {
  drawTabs();
  const box = $('adBox'); box.innerHTML = '<p class="sub">Chargement…</p>';
  try {
    if (tab === 'stats') drawStats(await rpc('site_stats', { p_days: days }));
    if (tab === 'users') { if (sel) await drawUser(sel); else { users = await rpc('admin_users'); drawUsersFrame(); } }
    if (tab === 'league') drawLeague((await ACC.sb.from('league_settings').select('*').eq('id', 1).single()).data);
    if (tab === 'words') drawWords((await ACC.sb.from('banned_pseudos').select('*').order('word')).data || [], await rpc('admin_flagged'));
    if (tab === 'appeals') drawAppeals(await rpc('admin_appeals'));
    if (tab === 'sugg') { const d = await rpc('admin_suggestions'); if (ACC.status) ACC.status.sugg_new = d.new.length; drawSugg(d); drawTabs(); }
  } catch (e) { box.innerHTML = `<p class="note">${esc(e.message)}</p>`; }
}

/* ---------- statistiques ---------- */
function bars(obj, n, lbl) {   // petit histogramme des n derniers jours
  const out = [], d = new Date();
  for (let i = n - 1; i >= 0; i--) { const x = new Date(d - i * 864e5), k = x.toLocaleDateString('sv-SE', { timeZone: 'Europe/Paris' }); out.push([k, +(obj || {})[k] || 0]); }
  const mx = Math.max(1, ...out.map(o => o[1])), tot = out.reduce((a, o) => a + o[1], 0);
  return `<div class="adChart"><div class="adChT">${lbl} <b>${tot}</b></div><div class="adBars">${out.map(([k, v]) => `<i style="height:${Math.max(2, v / mx * 100)}%" title="${k} : ${v}"></i>`).join('')}</div></div>`;
}
const top = (o, f) => Object.entries(o || {}).sort((a, b) => b[1] - a[1]).map(([k, v]) => `${esc(f ? f(k) : k)} <b>${v}</b>`).join(' · ') || '—';
function drawStats(s) {
  const card = (v, l) => `<div class="adCard"><b>${v}</b><span>${l}</span></div>`;
  const hours = [...Array(24).keys()].map(h => +(s.hours || {})[h] || 0), hm = Math.max(1, ...hours);
  const modes = Object.entries(s.modes || {}).sort((a, b) => b[1].games - a[1].games);
  $('adBox').innerHTML = `
    <div class="adTool"><label>Période <select id="adDays">${[7, 30, 90, 365].map(d => `<option value="${d}" ${d === days ? 'selected' : ''}>${d} jours</option>`).join('')}</select></label></div>
    <div class="adCards">${card(s.accounts, 'comptes')}${card(s.active.d1, 'actifs 24 h')}${card(s.active.d7, 'actifs 7 j')}${card(s.active.d30, 'actifs 30 j')}${card(s.in_league, 'en ligue')}${card(s.week_players, 'classés cette semaine')}${card(s.games, 'parties')}${card(s.banned, 'suspendus')}</div>
    ${bars(s.games_by_day, Math.min(days, 60), 'Parties')}${bars(s.visits_by_day, Math.min(days, 60), 'Visites (une par appareil et par jour)')}${bars(s.new_by_day, Math.min(days, 60), 'Nouveaux comptes')}
    <div class="adChart"><div class="adChT">Heures de jeu (Paris)</div><div class="adBars h">${hours.map((v, h) => `<i style="height:${Math.max(2, v / hm * 100)}%" title="${h} h : ${v}"></i>`).join('')}</div><div class="adHx"><span>0 h</span><span>6 h</span><span>12 h</span><span>18 h</span><span>23 h</span></div></div>
    <h3>Par mode</h3>
    <div class="adModes">${modes.length ? modes.map(([m, v]) => `<div class="adMode"><h4>${esc(modeName(m))} <small>${v.games} partie${v.games > 1 ? 's' : ''}</small></h4>
      <div class="kv"><span>Durée moyenne</span><b>${Math.floor(v.seconds / 60)} min ${String(v.seconds % 60).padStart(2, '0')}</b></div>
      <div class="kv"><span>En ligne</span><b>${v.online} %</b></div>
      <div class="kv"><span>Humains / bots par partie</span><b>${String(v.humans).replace('.', ',')} / ${String(v.bots).replace('.', ',')}</b></div>
      <div class="kv"><span>Parties avec bots</span><b>${v.with_bots} %</b></div>
      <div class="kv"><span>Comptes différents</span><b>${v.accounts}</b></div>
      <div class="kv"><span>Points distribués</span><b>${fpts(v.points)}</b></div>
      ${Object.entries(v.extra || {}).map(([k, x]) => `<div class="kv"><span>${esc(EXTRA_LBL[k] || k)}${k === 'souris_gagne' ? ' (%)' : ''}</span><b>${k === 'souris_gagne' ? Math.round(x * 100) + ' %' : String(x).replace('.', ',')}</b></div>`).join('')}
      <p class="adSm">Cartes : ${top(v.maps, mapName)}</p><p class="adSm">Niveau des bots : ${top(v.levels, lvlName)}</p><p class="adSm">Format : ${top(v.formats)}</p></div>`).join('') : '<p class="sub">Aucune partie sur cette période.</p>'}</div>`;
}

/* ---------- joueurs ---------- */
function drawUsersFrame() {
  $('adBox').innerHTML = `<input type="search" id="adQ" class="adQ" placeholder="Rechercher un pseudo ou un e-mail…" value="${esc(q)}" autocomplete="off"><div id="adList"></div>`;
  drawUsers();
}
function drawUsers() {
  const l = $('adList'); if (!l || !users) return;
  const k = q.trim().toLowerCase(), rows = users.filter(u => !k || (u.pseudo || '').toLowerCase().includes(k) || (u.email || '').toLowerCase().includes(k));
  l.innerHTML = `<p class="adSm">${rows.length} compte${rows.length > 1 ? 's' : ''}</p>` + rows.map(u => `<button class="adU" data-u="${u.id}">
    <b>${esc(u.pseudo)}</b>${u.role === 'admin' ? '<span class="badge">admin</span>' : ''}${u.banned ? '<span class="badge red">suspendu</span>' : ''}${u.league_ban ? '<span class="badge">hors ligue</span>' : !u.in_league ? '<span class="badge grey">caché</span>' : ''}${u.warns ? `<span class="badge">⚠️ ${u.warns}</span>` : ''}
    <span class="adSm">${esc(u.email || '')} · ${u.provider === 'google' ? 'Google' : 'e-mail'}${u.confirmed ? '' : ' (non confirmé)'}</span>
    <span class="adSm">vu ${when(u.last_seen)} · ${u.games} partie${u.games > 1 ? 's' : ''} · ${fpts(u.week)} pts cette semaine</span></button>`).join('');
}
async function drawUser(id) {
  const u = await rpc('admin_user', { target: id }), p = u.profile, me = id === ACC.user.id;
  const modes = Object.entries(u.modes || {});
  const codeSel = `<select id="mdC">${MOD_CODES.map(c => `<option value="${c[0]}">${esc(c[1])}</option>`).join('')}</select>`;
  $('adBox').innerHTML = `<button class="ghost" data-a="list">‹ Tous les joueurs</button>
    <div class="adUser"><h3>${esc(p.pseudo)} ${p.role === 'admin' ? '<span class="badge">admin</span>' : ''}${p.banned ? '<span class="badge red">suspendu</span>' : ''}</h3>
    <p class="adSm">${esc(u.email || '')} · ${u.provider === 'google' ? 'Google' : 'e-mail'} · inscrit le ${esc(frDate(p.created_at))} · vu ${when(p.last_seen)}</p>
    ${p.banned ? `<p class="note">Suspendu le ${esc(frDate(p.banned_at))} · ${esc(modLabel(p.ban_code))}${p.ban_note ? ' : ' + esc(p.ban_note) : ''}</p>` : ''}
    <div class="adCols">
      <div><h4>Points par mode (depuis le début)</h4>${modes.length ? `<table class="accModes"><tr><th>Mode</th><th>Parties</th><th>Vict.</th><th>Points</th></tr>${modes.map(([m, v]) => `<tr><td>${esc(modeName(m))}</td><td>${v.games}</td><td>${v.wins}</td><td>${fpts(v.pts)}</td></tr>`).join('')}</table>` : '<p class="adSm">Aucune partie comptée.</p>'}
        <h4>30 derniers jours</h4><p class="adSm">${(u.days || []).map(d => `${d.day.slice(8, 10)}/${d.day.slice(5, 7)} : ${fpts(d.pts)} pts (${d.games})`).join(' · ') || '—'}</p>
        <h4>Connexions</h4><p class="adSm">${(u.logins || []).map(t => new Date(t).toLocaleString('fr-FR', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' })).join(' · ') || '—'}</p>
        <h4>Avertissements</h4>${(u.warnings || []).map(w => `<p class="adSm">${esc(frDate(w.at))} · <b>${esc(modLabel(w.code))}</b> : ${esc(w.msg)} ${w.seen_at ? '(lu)' : '(pas encore lu)'}</p>`).join('') || '<p class="adSm">Aucun.</p>'}
        <h4>Réexamens</h4>${(u.appeals || []).map(a => `<p class="adSm">${esc(frDate(a.at))} · ${a.status === 'pending' ? 'en attente' : a.status === 'accepted' ? 'accepté' : 'refusé'} : ${esc(a.msg)}${a.reply ? ' → ' + esc(a.reply) : ''}</p>`).join('') || '<p class="adSm">Aucun.</p>'}
        <h4>Journal de l’administration</h4>${(u.log || []).map(l => `<p class="adSm">${when(l.at)} · ${esc(l.action)} ${l.detail ? esc(JSON.stringify(l.detail)) : ''}</p>`).join('') || '<p class="adSm">Rien.</p>'}
      </div>
      <div class="adAct">${me ? '<p class="adSm">C’est ton compte.</p>' : `
        <h4>Modération</h4>
        <label>Motif ${codeSel}</label><textarea id="mdM" rows="3" maxlength="1000" placeholder="Message au joueur (obligatoire)"></textarea>
        <div class="row wrap"><button class="ghost" data-a="warn">⚠️ Avertir</button>${p.banned ? '<button class="ghost" data-a="unban">Lever la suspension</button>' : '<button class="ghost danger" data-a="ban">⛔ Suspendre</button>'}</div>
        <h4>Pseudo</h4><div class="row wrap"><input id="mdP" maxlength="13" placeholder="Nouveau pseudo"><button class="ghost" data-a="setps">Imposer</button><button class="ghost" data-a="resetps">Lui faire choisir un autre</button></div>
        <h4>Ligues</h4><div class="row wrap"><button class="ghost" data-a="league" data-v="${p.league_ban ? 1 : 0}">${p.league_ban ? 'Réintégrer dans les ligues' : 'Écarter des ligues'}</button></div>
        <div class="row wrap"><select id="mdMode">${MODE_LIST.map(m => `<option value="${m.id}">${esc(m.name)}</option>`).join('')}</select><input id="mdD" type="number" step="1" placeholder="± points" style="width:90px"><button class="ghost" data-a="adjust">Corriger (aujourd’hui)</button></div>
        <div class="row wrap"><button class="ghost danger" data-a="clear" data-p="week">Effacer ses points de la semaine</button><button class="ghost danger" data-a="clear" data-p="month">… du mois</button></div>`}
        <p class="msg" id="mdR"></p></div>
    </div></div>`;
}

/* ---------- réglages des ligues ---------- */
const BAR = { loup_touch: 'Loup : par touche', loup_free: 'Loup : pas loup à la fin', loup_place: 'Loup : place (max)', loup_long: 'Loup : malus par tranche de 5 s de trop', ep_catch: 'Épervier : par prise', ep_all: 'Épervier : tout le monde en 1 manche', ep_nest: 'Épervier : nid rejoint', ep_inc: 'Épervier : en plus à chaque nid suivant', ep_place: 'Épervier : place de l’oiseau (max)',
  dr_div: 'Drapeau : score divisé par', dr_flag: 'Drapeau : en main à la fin', dr_best: 'Drapeau : meilleur score', zo_hit: 'Zone : par touche', zo_place: 'Zone : place (max)', zo_last: 'Zone : vainqueur', dp_top: 'Dropper : premier arrivé (puis de moins en moins)', dp_end: 'Dropper : arrivé au fond', pa_win: 'Parcours : maximum', pa_step: 'Parcours : secondes par point', pa_min: 'Parcours : minimum du chat gagnant', pa_lose: 'Parcours : maximum du perdant',
  dn_play: 'Déneigeuse : partie finie', dn_t: 'Déneigeuse : par tonne', dn_place: 'Déneigeuse : place (max)',
  nb: 'Par joueur au-delà de 2 (0,1 = + 10 %)', to_play: 'Tournoi : participation', to_win: 'Tournoi : vainqueur', to_mult5: 'Tournoi : × en 5 manches', to_mult7: 'Tournoi : × en 7 manches' };
const BAR_DEF = { loup_touch: 2, loup_free: 5, loup_place: 10, loup_long: 0.5, ep_catch: 2, ep_all: 4, ep_nest: 2.5, ep_inc: 0.25, ep_place: 5, dr_div: 4, dr_flag: 5, dr_best: 5, zo_hit: 3, zo_place: 10, zo_last: 5, dp_top: 18, dp_end: 5, pa_win: 10, pa_step: 5, pa_min: 6, pa_lose: 4, dn_play: 5, dn_t: 5, dn_place: 6, nb: 0.1, to_play: 5, to_win: 10, to_mult5: 1.2, to_mult7: 1.5 };
function drawLeague(s) {
  const num = (id, v, l, step) => `<label>${l}<input type="number" id="${id}" value="${v}" min="0" step="${step || 1}"></label>`;
  $('adBox').innerHTML = `<div class="adForm">
    <p class="adSm">Points d’une partie = les actions du mode (ci-dessous) × force moyenne des adversaires × nombre de joueurs × coefficient du mode, puis plafonnés ; le bonus de tournoi s’ajoute. Une partie « vérifiée » se joue en ligne avec au moins deux comptes sur deux appareils ; les autres ont leur propre plafond du jour. Les joueurs ne voient pas les plafonds.</p>
    <h4>Barème</h4><div class="adGrid">${Object.entries(BAR).map(([k, l]) => num('lsR_' + k, (s.bar || {})[k] ?? BAR_DEF[k], l, k === 'nb' ? 0.05 : 0.1)).join('')}</div>
    <h4>Plafonds et force</h4>
    <div class="adGrid">${num('lsDay', s.daily_cap, 'Plafond par jour')}${num('lsSolo', s.solo_cap, 'dont parties non vérifiées')}${num('lsGame', s.game_cap, 'Plafond par partie')}${num('lsHour', s.hour_games, 'Parties comptées par heure')}${num('lsMin', s.min_seconds, 'Durée minimale (s)')}${num('lsHum', s.human_w, 'Force d’un humain (compte)', 0.05)}${num('lsGuest', s.guest_w, 'Force d’un invité', 0.05)}</div>
    <h4>Force d’un bot selon son niveau</h4><div class="adGrid">${Object.keys(BOT_LVL).map(k => num('lsB_' + k, (s.bot_w || {})[k] ?? 0.5, lvlName(k), 0.05)).join('')}</div>
    <h4>Coefficient de chaque mode (0 = ne compte pas)</h4><div class="adGrid">${MODE_LIST.map(m => num('lsM_' + m.id, (s.mode_mult || {})[m.id] ?? 1, m.name, 0.1)).join('')}</div>
    <button class="big" data-a="saveLeague">Enregistrer</button><p class="msg" id="mdR"></p>
    <p class="adSm">Dernière modification : ${esc(frDate(s.updated_at))}</p></div>`;
}

/* ---------- pseudos interdits ---------- */
function drawWords(words, flagged) {
  $('adBox').innerHTML = `<div class="adForm">
    <p class="adSm">Un mot interdit est cherché dans le pseudo sans tenir compte des majuscules, des accents, des espaces ni des chiffres déguisés (c0nn4rd = connard). « Mot seul » : interdit seulement s’il est un mot à part entière (utile pour les mots courts : « con » interdit, « bacon » permis).</p>
    <div class="row wrap"><input id="wW" maxlength="40" placeholder="Mot ou nom"><label class="ck"><input type="checkbox" id="wE"> Mot seul</label><input id="wN" maxlength="40" placeholder="Note (facultatif)"><button class="big" data-a="addWord">Ajouter</button></div>
    <p class="msg" id="mdR"></p>
    ${flagged.length ? `<h4>Pseudos déjà pris qui tombent sous la liste</h4>${flagged.map(f => `<div class="adRow"><b>${esc(f.pseudo)}</b><button class="ghost" data-a="resetps" data-u="${f.id}">Lui faire choisir un autre</button></div>`).join('')}` : '<p class="adSm">Aucun pseudo existant ne tombe sous la liste.</p>'}
    <h4>${words.length} mots</h4><div class="adWords">${words.map(w => `<span class="adW" title="${esc(w.note || '')}">${esc(w.word)}${w.exact ? ' <i>seul</i>' : ''}<button data-a="delWord" data-w="${esc(w.word)}" aria-label="Retirer">✕</button></span>`).join('')}</div></div>`;
}

/* ---------- suggestions ---------- */
// « Traiter » : la suggestion passe dans l'historique ; le joueur (s'il a un compte) reçoit une notification avec la réponse
function drawSugg(d) {
  const row = s => `<div class="adUser sg"><h3>${esc(SG_KIND[s.kind] || s.kind)} · ${s.pseudo ? esc(s.pseudo) : '<i>sans compte</i>'} <small>${esc(frDate(s.at))}</small></h3><p class="note">${esc(s.msg)}</p>`;
  $('adBox').innerHTML = `<p class="adSm">Réponds (facultatif) puis « Traiter » : le joueur reçoit une notification dans le jeu avec ta réponse, s’il a un compte.</p>`
    + (d.new.length ? d.new.map(s => row(s) + `<textarea id="sgR${s.id}" rows="2" maxlength="1000" placeholder="${s.account ? 'Réponse au joueur (facultatif)' : 'Joueur sans compte : il ne verra pas de réponse'}"></textarea>
      <div class="row wrap"><button class="big" data-a="sdone" data-id="${s.id}">Traiter${s.account ? ' et prévenir' : ''}</button></div></div>`).join('') : '<p class="sub">Aucune nouvelle suggestion.</p>')
    + '<p class="msg" id="mdR"></p>'
    + (d.done.length ? `<h4>Déjà traitées</h4>${d.done.map(s => row(s) + `${s.reply ? `<p class="adSm">↳ ${esc(s.reply)}</p>` : ''}<p class="adSm">Traitée ${esc(when(s.done_at))}${s.pseudo ? (s.seen ? ' · vue par le joueur' : ' · pas encore vue') : ''}</p></div>`).join('')}` : '');
}

/* ---------- réexamens ---------- */
function drawAppeals(list) {
  $('adBox').innerHTML = list.length ? list.map(a => `<div class="adUser"><h3>${esc(a.pseudo)} <small>${esc(frDate(a.at))}</small></h3>
    <p class="adSm">Suspendu pour : <b>${esc(modLabel(a.code))}</b>${a.note ? ' · ' + esc(a.note) : ''}</p><p class="note">${esc(a.msg)}</p>
    <textarea id="apR${a.id}" rows="2" maxlength="1000" placeholder="Réponse au joueur (obligatoire)"></textarea>
    <div class="row wrap"><button class="ghost" data-a="ano" data-id="${a.id}">Refuser</button><button class="big" data-a="ayes" data-id="${a.id}">Accepter (lever la suspension)</button></div></div>`).join('') + '<p class="msg" id="mdR"></p>'
    : '<p class="sub">Aucune demande en attente.</p>';
}

/* ---------- actions ---------- */
async function onClick(e) {
  const b = e.target.closest('button'); if (!b) return;
  const say = (t, ok) => { const R = $('mdR'); if (R) { R.textContent = t; R.className = 'msg ' + (ok ? 'ok' : 'ko'); } };
  const val = id => (($(id) || {}).value || '').trim();
  if (b.dataset.u && b.classList.contains('adU')) { sel = b.dataset.u; load(); return; }
  const a = b.dataset.a; if (!a) return;
  try {
    if (a === 'list') { sel = null; load(); return; }
    if (a === 'warn') { if (val('mdM').length < 5) return say('Écris un message au joueur (5 caractères au moins).'); await rpc('admin_warn', { target: sel, code: val('mdC'), msg: val('mdM') }); }
    if (a === 'ban') {
      if (val('mdM').length < 10) return say('Un motif détaillé est obligatoire (10 caractères au moins).');
      if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Confirmer la suspension'; return; }
      await rpc('admin_ban', { target: sel, code: val('mdC'), note: val('mdM') });
    }
    if (a === 'unban') await rpc('admin_unban', { target: sel });
    if (a === 'setps') await rpc('admin_set_pseudo', { target: sel, p: val('mdP') });
    if (a === 'resetps') await rpc('admin_reset_pseudo', { target: b.dataset.u || sel });
    if (a === 'league') await rpc('admin_league', { target: sel, allowed: b.dataset.v === '1' });
    if (a === 'adjust') { const d = +val('mdD'); if (!d) return say('Indique un nombre de points (négatif pour en retirer).'); await rpc('admin_adjust_points', { target: sel, md: val('mdMode'), delta: d, note: 'correction' }); }
    if (a === 'clear') {
      if (b.dataset.ok !== '1') { b.dataset.ok = '1'; b.textContent = 'Confirmer l’effacement'; return; }
      await rpc('admin_clear_points', { target: sel, p_period: b.dataset.p, p_offset: 0 });
    }
    if (a === 'saveLeague') {
      const n = id => +($(id) || {}).value || 0;
      await rpc('admin_settings', { p: { daily_cap: n('lsDay'), game_cap: n('lsGame'), min_seconds: n('lsMin'), human_w: n('lsHum'),
        guest_w: n('lsGuest'), bar: Object.fromEntries(Object.keys(BAR).map(k => [k, n('lsR_' + k)])), solo_cap: n('lsSolo'), hour_games: n('lsHour'),
        bot_w: Object.fromEntries(Object.keys(BOT_LVL).map(k => [k, n('lsB_' + k)])), mode_mult: Object.fromEntries(MODE_LIST.map(m => [m.id, n('lsM_' + m.id)])) } });
      say('Réglages enregistrés ✓', true); return;
    }
    if (a === 'addWord') {
      const w = val('wW'); if (w.length < 2) return say('Écris un mot (2 caractères au moins).');
      const r = await ACC.sb.from('banned_pseudos').insert({ word: w.toLowerCase(), exact: $('wE').checked, note: val('wN') || null });
      if (r.error) return say(/duplicate/.test(r.error.message) ? 'Ce mot est déjà dans la liste.' : r.error.message);
    }
    if (a === 'delWord') { const r = await ACC.sb.from('banned_pseudos').delete().eq('word', b.dataset.w); if (r.error) return say(r.error.message); }
    if (a === 'sdone') await rpc('admin_suggestion_done', { sid: +b.dataset.id, p_reply: val('sgR' + b.dataset.id) });
    if (a === 'ayes' || a === 'ano') {
      const rp = val('apR' + b.dataset.id); if (rp.length < 5) return say('Écris une réponse au joueur (5 caractères au moins).');
      await rpc('admin_decide_appeal', { aid: +b.dataset.id, accept: a === 'ayes', reply: rp });
    }
    await load();
    say('C’est fait ✓', true);
  } catch (err) { say(err.message); }
}
