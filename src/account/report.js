import { ACC, reportGame } from './account.js';
import { G, TOUR, settings } from '../core/state.js';
import { NET } from '../net/session.js';
import { SEATS } from './seats.js';
import { esc } from '../core/util.js';
import { openAccount } from './ui.js';
// Fin de partie : on envoie au serveur les faits (mode, carte, ma place, mes adversaires, la durée) ;
// il note la partie pour les statistiques du site et calcule mes points de ligue.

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
  seat: 'place expirée, reprends un code',
  cap: 'plafond du jour atteint', short: 'partie trop courte pour compter', fast: 'parties trop rapprochées',
  banned: 'compte suspendu', other: 'compte ouvert sur un autre appareil', off: 'ce mode ne compte pas en ce moment',
};

export function reportEnd(r, box) {
  if (box) box.textContent = '';
  if (!ACC.on || settings.demo || !G) return;
  let extra = {}; try { extra = EXTRA[settings.mode] ? EXTRA[settings.mode](r) : {}; } catch (e) { /* chiffres facultatifs */ }
  const base = {
    mode: settings.mode, map: G.map.id, online: !!NET.role, format: TOUR ? 'tournoi' : 'partie',
    humans: G.players.filter(p => !p.bot).length, bots: G.players.filter(p => p.bot).length, level: settings.botLevel,
    seconds: Math.round(G.elapsed), n: r.rows.length, extra,
  };
  const facts = p => ({ place: (r.rows.findIndex(o => o.p === p) + 1) || r.rows.length, win: r.winners.includes(p) });
  // moi : en ligne, mon personnage ; en local, J1 (le titulaire du compte de cet appareil, ou un invité)
  const me = NET.role === 'client' ? G.players[NET.you] : NET.role === 'host' ? G.players[0] : G.players.find(p => !p.bot);
  const calls = [];
  // en ligne, seul l'hôte note la partie (une fois pour tous) ; sans joueur humain identifiable, on la note quand même
  if (me) calls.push(reportGame(Object.assign({}, base, facts(me), { log: NET.role !== 'client' })).then(res => ({ who: ACC.user ? (ACC.prof && ACC.prof.pseudo) || '' : 'guest', res })));
  // en local : les joueurs qui ont rejoint leur place avec leur compte (J2, J3…)
  if (!NET.role) G.players.forEach((p, i) => {
    const s = SEATS[i]; if (!s || p.bot) return;
    calls.push(reportGame(Object.assign({}, base, facts(p), { log: false, seat: s.token })).then(res => ({ who: s.pseudo, res })));
  });
  Promise.all(calls).then(list => {
    if (!box) return;
    const parts = [];
    for (const { who, res } of list) {
      if (who === 'guest') continue;
      if (!res) continue;
      const name = list.length > 1 && who ? `${esc(who)} ` : '';
      if (res.pts > 0) parts.push(`${name}<b>+${String(res.pts).replace('.', ',')}</b>` + (res.why === 'cap' ? ' (plafond du jour)' : ''));
      else if (WHY[res.why]) parts.push(`${name}pas de points (${WHY[res.why]})`);
    }
    if (parts.length) box.innerHTML = `🏆 ${parts.join(' · ')}` + (list.length === 1 && list[0].res.pts > 0 ? ' point' + (list[0].res.pts >= 2 ? 's' : '') + ' de ligue' : '');
    else if (!ACC.user) { box.innerHTML = 'Mode invité : pas de points de ligue. <button class="link inl" id="endAcc">Créer un compte</button>'; const b = document.getElementById('endAcc'); if (b) b.onclick = () => openAccount('signup'); }
  });
}
