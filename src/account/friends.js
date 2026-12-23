import { $, esc } from '../core/util.js';
import { ACC, onAccount, rpc } from './account.js';
import { G } from '../core/state.js';
import { NET, hostRoom } from '../net/session.js';
import { joinCode, mainName } from '../ui/online.js';
import { openAccount } from './ui.js';
import { show } from '../ui/screens.js';
import { toast } from '../ui/toast.js';
import { watchCode } from '../ui/watch.js';
// Onglet Amis : la liste (avec un compte), les demandes, les invitations ; le code du salon marche aussi sans compte.
// Pas de notifications poussées : le jeu demande des nouvelles au serveur toutes les 8 s sur l'onglet, 20 s ailleurs.

export const FR = { data: null, err: '', busy: '' };
let timer = 0, seenInv = '', seenAsk = '';
const on = () => !!(ACC.on && ACC.user && ACC.prof && !(ACC.status && ACC.status.banned));
const page = () => !!document.querySelector('#scrFriends.on');

export async function syncFriends() {
  clearTimeout(timer);
  if (!on() || document.hidden) { if (!on()) { FR.data = null; badge(); if (page()) renderFriends(); } return; }
  try {
    const d = await rpc('friends_sync', { p_room: NET.role && !NET.watch ? NET.code : null, p_state: G && !NET.watch ? 'game' : 'home' });
    FR.data = d || { friends: [], asks: [], sent: [], invites: [] }; FR.err = '';
    notify();
  } catch (e) { FR.err = e.message; }
  badge(); if (page()) renderFriends();
  timer = setTimeout(syncFriends, page() ? 8000 : 20000);
}
function badge() {
  const n = FR.data ? FR.data.asks.length + FR.data.invites.length : 0, b = $('frBadge');
  b.hidden = !n; b.textContent = n;
}
// invitation ou demande reçue : une carte en haut de l'écran (jamais pendant une partie)
function notify() {
  if (G) return;
  const inv = FR.data.invites.find(i => i.room !== NET.code), key = inv ? inv.id + inv.room : '';
  if (inv && key !== seenInv) {
    seenInv = key;
    toast(`<b>${esc(inv.pseudo)}</b> t’invite dans son salon`, [['Rejoindre', () => accept(inv)], ['Plus tard', () => ack(inv.id)]], 20000);
    return;
  }
  const ask = FR.data.asks[0];
  if (ask && ask.id !== seenAsk && !page()) { seenAsk = ask.id; toast(`<b>${esc(ask.pseudo)}</b> te demande en ami`, [['Voir', () => show('scrFriends')]], 9000); }
}
const ack = id => rpc('friend_invite_ack', { p_id: id }).then(syncFriends, () => {});
async function accept(i) { ack(i.id); await joinCode(i.room); }

const ADD_MSG = { sent: ['ok', 'Demande envoyée.'], ok: ['ok', 'Vous êtes maintenant amis !'], already: ['ok', 'Vous êtes déjà amis.'], wait: ['ok', 'Demande déjà envoyée : on attend sa réponse.'],
  none: ['ko', 'Aucun joueur avec ce pseudo.'], self: ['ko', 'C’est toi !'], full: ['ko', 'Ta liste d’amis est pleine (100).'], many: ['ko', 'Trop de demandes d’affilée : réessaie dans une heure.'] };

export function renderFriends() {
  const box = $('frBox'); if (!box) return;
  const inp = $('frPseudo'), typed = inp ? inp.value : '', foc = inp && document.activeElement === inp;
  if (ACC.state === 'off') box.innerHTML = '<p class="frEmpty">Les comptes ne sont pas activés ici. Le code du salon marche quand même.</p>';
  else if (!on()) {
    box.innerHTML = `<div class="frEmpty"><div class="frIco">👥</div><p><b>Garde tes amis sous la main</b></p><p>Avec un compte, tu les ajoutes par leur pseudo, tu vois qui est en ligne et tu les rejoins en un clic.</p>
      ${ACC.on ? '<div class="row wrap"><button class="big" data-f="signup">Créer un compte</button><button class="ghost" data-f="login">Se connecter</button></div>' : `<p class="hint">${esc(ACC.state === 'loading' ? 'Connexion au serveur…' : ACC.msg)}</p>`}</div>`;
  } else {
    const d = FR.data, who = f => `<span class="av">${esc(f.pseudo.charAt(0).toUpperCase())}</span><span class="pn">${esc(f.pseudo)}`;
    const line = f => {
      const here = f.room && f.room === NET.code, st = !f.on ? 'Hors ligne' : here ? 'Dans ton salon' : f.state === 'game' ? 'En partie' : f.room ? 'Dans un salon' : 'En ligne';
      const b = FR.busy === f.id ? '<span class="hint">…</span>' : !f.on || here ? '' : `${f.room && f.state === 'game' ? `<button class="big sm" data-f="watch" data-id="${f.id}">👁 Regarder</button>` : ''}${f.room ? `<button class="${f.state === 'game' ? 'ghost' : 'big'} sm" data-f="join" data-id="${f.id}">Rejoindre</button>` : ''}${f.room && f.state === 'game' ? '' : `<button class="ghost sm" data-f="invite" data-id="${f.id}">Inviter</button>`}`;
      return `<li class="fr${f.on ? ' on' : ''}">${who(f)}<small><i></i>${st}</small></span>${b}<button class="frX" data-f="del" data-id="${f.id}" title="Retirer ${esc(f.pseudo)}" aria-label="Retirer ${esc(f.pseudo)}">✕</button></li>`;
    };
    const up = d ? d.friends.filter(f => f.on) : [], off = d ? d.friends.filter(f => !f.on) : [];
    box.innerHTML = `<form class="frAdd" id="frAdd"><input id="frPseudo" maxlength="13" placeholder="Pseudo d’un ami" autocomplete="off" spellcheck="false" aria-label="Pseudo d’un ami"><button class="big sm" type="submit">Ajouter</button></form><p class="msg" id="frMsg"></p>`
      + (FR.err ? `<p class="note">${esc(/Base non préparée/.test(FR.err) ? 'La liste d’amis arrive : la base du jeu doit encore être mise à jour par l’administrateur.' : FR.err)}</p>` : '')
      + (!d ? (FR.err ? '' : '<p class="hint">Chargement…</p>') : ''
        + d.invites.filter(i => i.room !== NET.code).map(i => `<div class="fr ask">${who(i)}<small>t’invite dans son salon</small></span><button class="big sm" data-f="acc" data-id="${i.id}">Rejoindre</button><button class="frX" data-f="ack" data-id="${i.id}" aria-label="Refuser l’invitation">✕</button></div>`).join('')
        + d.asks.map(a => `<div class="fr ask">${who(a)}<small>te demande en ami</small></span><button class="big sm" data-f="yes" data-id="${a.id}">Accepter</button><button class="ghost sm" data-f="no" data-id="${a.id}">Refuser</button></div>`).join('')
        + (up.length ? `<h3>En ligne · ${up.length}</h3><ul>${up.map(line).join('')}</ul>` : '')
        + (off.length ? `<h3>Hors ligne · ${off.length}</h3><ul>${off.map(line).join('')}</ul>` : '')
        + (d.sent.length ? `<h3>Demandes envoyées</h3><ul>${d.sent.map(s => `<li class="fr">${who(s)}<small>en attente</small></span><button class="frX" data-f="del" data-id="${s.id}" aria-label="Annuler la demande">✕</button></li>`).join('')}</ul>` : '')
        + (!d.friends.length && !d.asks.length && !d.sent.length ? '<div class="frEmpty"><div class="frIco">👥</div><p>Pas encore d’amis ici. Ajoute-en un avec son pseudo.</p></div>' : ''));
    const n = $('frPseudo'); n.value = typed; if (foc) n.focus();
  }
}
function say(k) { const m = $('frMsg'); if (m && k) { m.className = 'msg ' + k[0]; m.textContent = k[1]; } }
async function act(e) {
  const b = e.target.closest('[data-f]'); if (!b) return;
  const f = b.dataset.f, id = b.dataset.id, d = FR.data;
  if (f === 'signup' || f === 'login') { openAccount(f); return; }
  if (f === 'join') { const q = d.friends.find(x => x.id === id); if (q && q.room) await joinCode(q.room); return; }
  if (f === 'watch') { const q = d.friends.find(x => x.id === id); if (q && q.room) { b.disabled = true; await watchCode(q.room, q.pseudo); } return; }
  if (f === 'acc') { const i = d.invites.find(x => x.id === id); if (i) await accept(i); return; }
  if (f === 'ack') { ack(id); return; }
  if (f === 'del' && !b.classList.contains('sure')) { b.classList.add('sure'); b.textContent = 'Retirer ?'; setTimeout(() => { if (b.isConnected) { b.classList.remove('sure'); b.textContent = '✕'; } }, 3000); return; }
  b.disabled = true;
  try {
    if (f === 'invite') {
      if (!NET.role) await hostRoom(mainName());   // pas encore de salon ouvert : on l'ouvre
      const r = NET.role ? await rpc('friend_invite', { p_id: id, p_room: NET.code }) : 'no';
      say(r === 'ok' ? ['ok', 'Invitation envoyée.'] : r === 'wait' ? ['ok', 'Invitation déjà envoyée : laisse-lui le temps de répondre.'] : ['ko', NET.status || 'Invitation impossible.']);
      setTimeout(() => { if (b.isConnected) b.disabled = false; }, 4000); return;
    }
    if (f === 'yes' || f === 'no') await rpc('friend_answer', { p_id: id, p_yes: f === 'yes' });
    if (f === 'del') await rpc('friend_remove', { p_id: id });
  } catch (err) { say(['ko', err.message]); }
  syncFriends();
}
export function initFriends() {
  $('frBox').addEventListener('click', act);
  $('frBox').addEventListener('keydown', e => e.stopPropagation());
  $('frBox').addEventListener('submit', async e => {
    e.preventDefault(); const p = $('frPseudo').value.trim(); if (!p) return;
    let k; try { k = ADD_MSG[await rpc('friend_add', { p_pseudo: p })]; } catch (err) { k = ['ko', err.message]; }
    if (k && k[0] === 'ok') $('frPseudo').value = '';
    await syncFriends(); say(k);
  });
  onAccount(why => { if (['in', 'out', 'kicked', 'profile', 'banned', 'unbanned', 'state'].includes(why)) syncFriends(); });
  document.addEventListener('visibilitychange', () => { if (!document.hidden) syncFriends(); });
  // on quitte la page : les amis le voient tout de suite
  addEventListener('pagehide', () => { if (on()) rpc('friends_sync', { p_room: null, p_state: 'off' }).catch(() => {}); });
}
