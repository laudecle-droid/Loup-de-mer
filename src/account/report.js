import { ACC, reportGame } from './account.js';
import { G, TOUR, settings } from '../core/state.js';
import { NET } from '../net/session.js';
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
  cap: 'plafond du jour atteint', short: 'partie trop courte pour compter', fast: 'parties trop rapprochées',
  banned: 'compte suspendu', other: 'compte ouvert sur un autre appareil', off: 'ce mode ne compte pas en ce moment',
};

export function reportEnd(r, box) {
  if (box) box.textContent = '';
  if (!ACC.on || settings.demo || !G) return;
  // moi : en ligne, mon personnage ; en local, le premier humain (le titulaire du compte de cet appareil)
  const me = NET.role === 'client' ? G.players[NET.you] : NET.role === 'host' ? G.players[0] : G.players.find(p => !p.bot);
  if (!me) return;
  const place = r.rows.findIndex(o => o.p === me) + 1, mode = settings.mode;
  let extra = {}; try { extra = EXTRA[mode] ? EXTRA[mode](r) : {}; } catch (e) { /* chiffres facultatifs */ }
  const info = {
    mode, map: G.map.id, online: !!NET.role, format: TOUR ? 'tournoi' : 'partie',
    humans: G.players.filter(p => !p.bot).length, bots: G.players.filter(p => p.bot).length, level: settings.botLevel,
    seconds: Math.round(G.elapsed), n: r.rows.length, place: place || r.rows.length, win: r.winners.includes(me),
    log: NET.role !== 'client',   // en ligne, seul l'hôte note la partie (une fois pour tous)
    extra,
  };
  reportGame(info).then(res => {   // invité : la partie compte quand même dans les statistiques du site (sans rien sur lui)
    if (box && !ACC.user) { box.innerHTML = 'Mode invité : pas de points de ligue. <button class="link inl" id="endAcc">Créer un compte</button>'; const b = document.getElementById('endAcc'); if (b) b.onclick = () => openAccount('signup'); return; }
    if (!box || !res) return;
    if (res.pts > 0) box.innerHTML = `🏆 <b>+${String(res.pts).replace('.', ',')}</b> point${res.pts >= 2 ? 's' : ''} de ligue` + (res.why === 'cap' ? ' (plafond du jour atteint)' : '');
    else if (WHY[res.why]) box.textContent = `Pas de points de ligue : ${WHY[res.why]}.`;
  });
}
