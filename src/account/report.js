import { ACC, checkSession } from './account.js';
import { G, TOUR, settings } from '../core/state.js';
import { NET } from '../net/session.js';
import { SEATS } from './seats.js';
import { TOUR_BONUS } from '../game/tournament.js';
import { endSnow } from './snow.js';
import { esc } from '../core/util.js';
import { openAccount } from './ui.js';
import { rankOf } from '../game/game.js';
import { setBar } from './points.js';
// Points de ligue, sans pouvoir tricher en trafiquant ce que le jeu envoie :
// - au début de la partie, le serveur ouvre un ticket (mode, carte, adversaires fixés ; heure de départ notée par lui) ;
//   en ligne, chaque invité avec compte s'y inscrit ; sur un même écran, les places J2, J3… aussi ;
// - à la fin, celui qui a ouvert le ticket envoie le classement ; le serveur mesure la durée lui-même et calcule les
//   points de tous les inscrits. En ligne, chaque invité renvoie le classement reçu de l'hôte : s'ils diffèrent, la
//   partie est annulée (et signalée à l'administrateur).

// quelques chiffres propres à chaque mode, pour les statistiques de l'administrateur (moyennes)
const EXTRA = {
  loup: () => ({ touches: G.players.reduce((a, p) => a + (p.tags || 0), 0) }),
  drapeau: r => ({ score_gagnant: r.rows[0] && typeof r.rows[0].pts === 'number' ? r.rows[0].pts : 0 }),
  epervier: () => ({ manches: (G.ep && G.ep.round) || 0, oiseaux_libres: G.players.filter(p => !p.hawk).length }),
  zone: () => ({ touches: G.players.reduce((a, p) => a + (p.hits || 0), 0), vies_gagnant: Math.max(0, ...G.players.map(p => p.out ? 0 : p.hp || 0)) }),
  dropper: () => ({ chutes: G.players.reduce((a, p) => a + (p.falls || 0), 0), arrives: G.players.filter(p => p.finished !== null && p.finished !== undefined).length }),
  parcours: () => ({ souris_gagne: G.won === 'mouse' ? 1 : 0 }),
};
const WHY = {
  cap: 'assez de points pour aujourd’hui, ça repart demain', solo: 'assez de points sans autre joueur en ligne pour aujourd’hui',
  hour: 'beaucoup de parties cette heure-ci, fais une pause', short: 'partie trop courte pour compter', banned: 'compte suspendu',
  other: 'compte ouvert sur un autre appareil', off: 'ce mode ne compte pas en ce moment', dispute: 'résultats différents d’un appareil à l’autre : partie annulée',
  rows: 'classement manquant', expired: 'partie trop longue', done: 'partie déjà comptée', ticket: 'partie non enregistrée', nostart: 'partie non enregistrée au départ',
  old: 'recharge la page pour la dernière version', wait: 'en attente de l’hôte', none: 'pas inscrit à cette partie',
};
const f1 = n => String(Math.round(n * 10) / 10).replace('.', ','), f2 = n => String(Math.round(n * 100) / 100).replace('.', ',');


// Début de la partie (fin du compte à rebours) : chez l'hôte en ligne ou sur l'écran local
export function reportStart() {
  const net = !!(G && G.net);   // partie en ligne (sinon sur cet écran, même si le salon est ouvert)
  if (!ACC.on || settings.demo || !G || (net && NET.role === 'client')) return;
  const seated = !net && G.players.some((p, i) => SEATS[i] && !p.bot);
  if (!ACC.user && !seated) return;   // sans compte ni place : pas de ticket (la partie sera notée pour les statistiques)
  const g = G, me = net ? 0 : Math.max(0, G.players.findIndex(p => !p.bot));
  g.tk = (async () => {
    const r = await ACC.sb.rpc('start_game', { p: { mode: settings.mode, map: g.map.id, online: net, slot: me,
      humans: g.players.filter(p => !p.bot).length, bots: g.players.filter(p => p.bot).length, level: settings.botLevel,
      ...(TOUR && TOUR.id ? { tour: TOUR.id, tour_n: TOUR.round + 1 } : {}) } });
    const id = r.error ? null : r.data;
    if (!id) return null;
    if (net && G === g) { NET.ticket = id; NET.link && NET.link.broadcast({ t: 'tk', id }); }
    if (!net) for (const [i, s] of Object.entries(SEATS)) if (g.players[i] && !g.players[i].bot) await ACC.sb.rpc('seat_game', { tk: id, slot: +i, seat: s.token });
    return id;
  })().catch(() => null);
}
// tournoi terminé : le serveur refait le classement et donne le bonus (une seule fois ; c'est l'hôte, ou cet écran, qui le demande)
export async function closeTour(box) {
  const T = TOUR; if (!T || !T.id || T.closed || T.round < TOUR_BONUS || NET.role === 'client' || !ACC.on || !ACC.user) return; T.closed = true;
  await Promise.resolve(G && G.sent).catch(() => null);   // la dernière manche d'abord
  try { const r = await ACC.sb.rpc('close_tour', { p_tour: T.id }); const l = r.data && r.data.tour; if (l && l.length && box) box.innerHTML = l.map(x => row(x, 't')).join(''); } catch (e) { /* hors ligne, ou base pas encore à jour : pas de bonus */ }
}
// le barème réglé par l'administrateur : il sert au total du tournoi et aux points affichés pendant la partie
function loadBar(n = 0) { if (ACC.on && ACC.sb) ACC.sb.rpc('league_rules').then(r => { if (r.data && r.data.bar) { setBar(r.data.bar, r.data.mode_mult); ACC.oldBase = r.data.bar.pa_step === undefined; } }, () => {}); else if (n < 20) setTimeout(() => loadBar(n + 1), 1500); }
// en ligne, chez l'invité : il s'inscrit sur le ticket de l'hôte (branché au démarrage, après le chargement des modules)
export function initReport() {
  loadBar();
  NET.onTicket = id => {
    if (!ACC.on || !ACC.user || !G) return;
    const g = G;
    g.tk = ACC.sb.rpc('join_game', { tk: id, slot: NET.you }).then(r => (!r.error && r.data === 'ok') ? id : null, () => null);
  };
}

export const reportHooks = { done: null };   // appelé quand le serveur a compté la partie (pass, défis, records)
export function reportEnd(r, box) {
  if (box) box.textContent = '';
  if (!ACC.on || settings.demo || !G) return;
  if (G.mode.free && G.mode.free()) { endSnow(box); return; }   // balade : les points sont comptés au fil de l'eau (snow.js)
  const g = G, net = !!g.net, client = net && NET.role === 'client';
  let extra = {}; try { extra = EXTRA[settings.mode] ? EXTRA[settings.mode](r) : {}; } catch (e) { /* chiffres facultatifs */ }
  const rows = net && NET.lastRank ? NET.lastRank : rankOf(r);
  const info = { format: TOUR ? 'tournoi' : 'partie', seconds: Math.round(g.elapsed), extra, log: !client };
  g.sent = (async () => {
    if (client) return clientResult(g, rows);
    const id = g.tk ? await g.tk : null;
    if (!id) {
      // sans compte : la partie est notée (anonyme) pour les statistiques du site
      if (!ACC.user) await ACC.sb.rpc('finish_game', { p: Object.assign({ mode: settings.mode, map: g.map.id, online: net, humans: g.players.filter(p => !p.bot).length,
        bots: g.players.filter(p => p.bot).length, level: settings.botLevel }, info) }).catch(() => {});
      return ACC.user ? [{ who: '', res: { pts: 0, why: g.tk ? 'nostart' : 'ticket' } }] : null;
    }
    if (ACC.user && !(await checkSession())) return [{ who: '', res: { pts: 0, why: 'other' } }];
    const res = (await ACC.sb.rpc('finish_game', { p: Object.assign({ ticket: id, rows }, info) })).data;
    if (!res) return null;
    const list = (res.players || []).map(x => ({ who: x.pseudo, res: x }));
    // le compte de cet écran d'abord, avec le détail de son calcul
    const mine = list.findIndex(x => ACC.prof && x.who === ACC.prof.pseudo);
    if (mine >= 0) list[mine].res = Object.assign({}, list[mine].res, res);
    if (net && mine >= 0) return [list[mine]];   // en ligne : chacun voit ses propres points (les invités lisent les leurs)
    return mine > 0 ? [list[mine], ...list.filter((_, i) => i !== mine)] : list;
  })().then(list => showPts(box, list), () => showPts(box, null)).then(() => { if (reportHooks.done && G === g) reportHooks.done(box); });
}

// chez l'invité : envoie le classement reçu de l'hôte, puis attend que l'hôte ait fini pour lire ses points
async function clientResult(g, rows) {
  const id = g.tk ? await g.tk : null;
  if (!id) return ACC.user ? [{ who: '', res: { pts: 0, why: g.tk ? 'none' : 'nostart' } }] : null;
  for (let k = 0; k < 15; k++) {
    const r = await ACC.sb.rpc('confirm_game', { tk: id, r: rows });
    if (r.error) return null;
    if (r.data && r.data.why !== 'wait') return [{ who: (ACC.prof && ACC.prof.pseudo) || '', res: r.data }];
    await new Promise(ok => setTimeout(ok, 1500));
  }
  return [{ who: '', res: { pts: 0, why: 'wait' } }];
}

// le détail du calcul, action par action (les clés viennent du serveur : ldm_score et ldm_tour)
const pl = (n, w) => `${n} ${w}${n > 1 ? 's' : ''}`, th = n => n === 1 ? '1re place' : `${n}e place`;
const LINE = {
  loup_touch: n => pl(n, 'touche'), loup_free: () => 'pas loup à la fin', loup_place: th, loup_long: n => `${n} s de trop en loup`,
  ep_catch: n => pl(n, 'prise'), ep_all: n => `tout le monde pris en ${pl(n, 'manche')}`, ep_nest: n => n > 1 ? `${n} nids rejoints` : 'nid rejoint', ep_place: th,
  dr_div: n => `${n} s de drapeau`, dr_flag: () => 'drapeau en main à la fin', dr_best: () => 'meilleur score',
  zo_hit: n => pl(n, 'touche'), zo_place: th, zo_last: () => 'dernier debout', dp_place: th, dp_first: () => 'premier au fond', dp_top: n => n === 1 ? 'premier au fond' : `${n}e au fond`, dp_end: () => 'arrivé au fond', pa_catch: n => `souris attrapée en ${n} s`, pa_beat: n => `tu l’as poursuivie ${n} s`, pa_hold: n => `tu as tenu ${n} s`, pa_win: () => 'perle rapportée',
  dn_play: () => 'partie finie', dn_t: n => `${n} kg de neige`, dn_place: th,
  to_play: () => 'tournoi joué', to_win: n => `tournoi gagné en ${n} manches`,
};
const row = ([k, n, p], c = '') => `<li class="${+p < 0 ? 'mal' : c}"><span>${esc(LINE[k] ? LINE[k](+n) : k)}</span><b>${+p < 0 ? '−' : '+'}${f1(Math.abs(+p))}</b></li>`;
export function detailHTML(d) {
  if (!d || !Array.isArray(d.lines)) return '';
  const k = [];
  if (d.lines.length) {
    if (+d.force !== 1) k.push(`<li class="k"><span>force des adversaires</span><b>× ${f2(+d.force)}</b></li>`);
    if (+d.nb !== 1) k.push(`<li class="k"><span>${d.n} joueurs</span><b>× ${f2(+d.nb)}</b></li>`);
    if (+d.mult !== 1) k.push(`<li class="k"><span>ce mode</span><b>× ${f2(+d.mult)}</b></li>`);
  }
  return `<ul class="ptd">${d.lines.map(l => row(l)).join('') || '<li><span>aucune action qui rapporte</span></li>'}${k.join('')}${(d.tour || []).map(l => row(l, 't')).join('')}</ul>`;
}
function showPts(box, list) {
  if (!box) return;
  if (!list) {
    if (!ACC.user) { box.innerHTML = 'Mode invité : pas de points de ligue. <button class="link inl" id="endAcc">Créer un compte</button>'; const b = document.getElementById('endAcc'); if (b) b.onclick = () => openAccount('signup'); }
    return;
  }
  const many = list.length > 1;
  box.innerHTML = list.filter(x => x.res).map(({ who, res }, i) => {
    const pts = +res.pts || 0, why = res.why === 'cap' || res.why === 'solo' ? ` <small>${WHY[res.why]}</small>` : '', nil = pts <= 0 && res.why !== 'ok';
    const head = `🏆 ${many && who ? `${esc(who)} ` : ''}${nil ? `pas de points (${WHY[res.why] || 'partie non comptée'})` : `<b>+${f1(pts)}</b>${many ? '' : ` point${pts >= 2 ? 's' : ''} de ligue`}${why}`}`;
    const det = nil ? '' : detailHTML(res.detail);
    return many && det ? `<details${i ? '' : ' open'}><summary>${head}</summary>${det}</details>` : `<div>${head}</div>${det}`;
  }).join('');
}
