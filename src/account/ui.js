import { $, esc } from '../core/util.js';
import { ACC, acceptTerms, ackWarning, deleteAccount, forgotPassword, modCheck, onAccount, provisional, rpc, setInLeague, setPassword, setPseudo, signIn, signInGoogle, signOut, signUp, submitAppeal } from './account.js';
import { G } from '../core/state.js';
import { MODE_INFO } from '../modes/index.js';
import { NET, leave } from '../net/session.js';
import { closeModal, modalOpen, openModal } from '../ui/modal.js';
import { guestChosen, setGuest } from '../core/storage.js';
import { inApp, leaveApp } from '../ui/install.js';
import { openAdmin } from './admin.js';
import { openLeague } from './league.js';
import { refreshSalon } from '../ui/online.js';
import { seatCodeModal } from './seats.js';
import { show } from '../ui/screens.js';
import { showNotes } from './suggest.js';
// Écrans du compte : connexion / inscription, ma fiche, conditions, pseudo, avertissements, suspension.

export const MOD_CODES = [
  ['pseudo', 'Pseudo inapproprié', 'Pseudo injurieux, vulgaire, humiliant ou discriminatoire, ou qui reprend le nom d’une personnalité liée à des crimes graves.'],
  ['cheat', 'Triche', 'Manipulation des points, des classements ou des parties ; usage d’une faille du site.'],
  ['vulgar', 'Propos vulgaires ou injurieux', 'Langage grossier ou insultant envers d’autres joueurs ou l’auteur du site.'],
  ['harass', 'Harcèlement ou propos haineux', 'Propos discriminatoires, menaces ou harcèlement.'],
  ['usurp', 'Usurpation d’identité', 'Se faire passer pour une autre personne ou pour l’administrateur.'],
  ['repeat', 'Avertissements répétés', 'Plusieurs avertissements sans changement de comportement.'],
  ['other', 'Autre motif', 'Précisé par l’administrateur dans son message.'],
];
export const modLabel = c => (MOD_CODES.find(x => x[0] === c) || [c, 'Motif non précisé'])[1];
export const frDate = t => { try { return new Date(t).toLocaleDateString('fr-FR', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } };
export const fpts = x => String(Math.round((+x || 0) * 10) / 10).replace('.', ',');

const TERMS = `
<h3>Conditions d’utilisation des comptes</h3>
<ol class="terms">
<li><b>Âge.</b> Il faut avoir 15 ans ou plus pour créer un compte. On peut jouer sans compte à tout âge.</li>
<li><b>Pseudo.</b> Ton pseudo est visible par les autres joueurs (ligues, jeu en ligne). Il ne doit être ni injurieux, ni vulgaire, ni humiliant, ni discriminatoire, ni reprendre le nom d’une personnalité liée à des crimes graves, ni se faire passer pour quelqu’un d’autre ou pour l’administrateur.</li>
<li><b>Ligues.</b> Chaque partie terminée rapporte des points selon ce que tu y fais (le barème est dans l’écran Ligues), la force de tes adversaires (humains ou bots, et leur niveau) et leur nombre, avec un maximum par jour. Classements de la semaine (lundi → dimanche) et du mois, à l’heure de Paris. Avec un compte privé, tu es classé sans que ton pseudo soit montré. Tu peux aussi ne pas y figurer du tout : ton pseudo et tes points restent alors cachés.</li>
<li><b>Triche.</b> Manipuler les points, les classements ou les parties, ou utiliser une faille du site, est un motif de bannissement. L’administrateur peut corriger ou effacer des points et écarter un joueur des ligues.</li>
<li><b>Un seul appareil.</b> Ton compte est ouvert sur un seul appareil à la fois : te connecter ailleurs déconnecte le précédent.</li>
<li><b>Amis.</b> Les amis que tu acceptes voient ton pseudo, si tu es en ligne ou en partie, et peuvent rejoindre ton salon. Personne d’autre ne le voit. Retirer un ami arrête tout de suite ce partage. Seule ta dernière activité est gardée, pas l’historique.</li>
<li><b>Modération.</b> L’administrateur peut t’avertir ou suspendre ton compte, avec un motif. Un compte suspendu peut demander un réexamen.</li>
<li><b>Données.</b> Sont gardés : ton e-mail (jamais montré aux autres joueurs), ton pseudo, tes points, tes parties (mode, carte, durée, place), ta liste d’amis et tes dates de connexion. Rien n’est revendu ni partagé. Tu peux supprimer ton compte et tout ce qui va avec depuis ta fiche. Les parties jouées sans compte sont comptées sans rien qui permette de savoir qui a joué (mode, carte, durée), pour les statistiques du site. Le détail est sur la <a href="confidentialite.html" target="_blank" rel="noopener">page de confidentialité</a>.</li>
</ol>`;

/* ---------- bouton du menu ---------- */
export function initAccountUI() {
  $('btnAcc').onclick = () => openAccount();
  $('btnLeague').onclick = () => openLeague();
  onAccount(why => {
    drawButton();
    // le salon suit le compte : connecté → ouvert en ligne à son pseudo ; déconnecté → on ferme son salon en ligne
    const cur = (document.querySelector('.screen.on') || {}).id;
    if ((why === 'in' || why === 'profile' || why === 'unbanned') && cur === 'scrOnline') show('scrOnline');
    if ((why === 'out' || why === 'kicked' || why === 'banned') && NET.role === 'host' && !NET.lobby.some(l => l.peer) && !(G && G.net)) { leave(true); NET.status = ''; if (cur === 'scrOnline') show('scrOnline'); }
    if (why === 'kicked') openAccount('login', 'Ton compte vient d’être ouvert sur un autre appareil : un seul appareil à la fois. Reconnecte-toi ici pour reprendre (l’autre sera déconnecté).');
    if (why === 'terms') termsModal();
    if (why === 'pseudo') pseudoModal('Choisis le pseudo que les autres joueurs verront.');
    if (why === 'banned') banScreen();
    if (why === 'unbanned') { const b = $('banScr'); if (b) b.remove(); }
    if (why === 'warn' && !modalOpen()) warnModal();
    if (why === 'notes') showNotes();
    if (why === 'out' || why === 'kicked') { const n = $('notif'); if (n) n.remove(); }
    if (why === 'recovery') recoveryModal();
    if (why === 'welcome' && !guestChosen() && !modalOpen()) welcomeModal();
    if (why === 'confirmed') openAccount('login', 'Lien ouvert ✓ Si tu viens de confirmer ton adresse, connecte-toi pour continuer.');
    if (why === 'in' && pendingAccount) { pendingAccount = false; openAccount(); }
    syncOnlineName();
  });
  drawButton();
}
let pendingAccount = false;
function drawButton() {
  const b = $('btnAcc'); if (!b) return;
  b.hidden = ACC.state === 'off';
  $('btnLeague').hidden = ACC.state === 'off';
  b.textContent = ACC.prof ? `👤 ${provisional(ACC.prof.pseudo) ? 'Mon compte' : ACC.prof.pseudo}` : '👤 Se connecter';
  b.classList.toggle('logged', !!ACC.prof);
}
// en ligne, le pseudo du compte remplace le nom tapé à la main (personne ne peut prendre le tien dans un salon)
export function syncOnlineName() { refreshSalon(); }

/* ---------- accueil : se connecter, créer un compte ou jouer en invité ---------- */
export const GUEST_TXT = 'En invité, tu joues à tout, mais rien n’est gardé sur un compte : ni points de ligue, ni progression, ni casier, ni cartes créées.';
function welcomeModal() {
  let nav = false;   // vers la connexion ou l'inscription : ce n'est pas un choix « invité »
  openModal(`<div class="acc welcome"><h2>Bienvenue dans Loup de mer 🐟</h2>
    <p class="sub">Avec un compte, tes parties rapportent des points dans les ligues de la semaine et du mois, et ta progression te suit.</p>
    <div class="row wrap"><button class="big" id="wSign">Créer un compte</button><button class="ghost" id="wLog">Se connecter</button></div>
    <div class="or">ou</div>
    <button class="ghost" id="wGuest">Jouer en invité</button>
    <p class="hint">${GUEST_TXT}</p></div>`, box => {
    box.querySelector('#wSign').onclick = () => { nav = true; openAccount('signup'); };
    box.querySelector('#wLog').onclick = () => { nav = true; openAccount('login'); };
    box.querySelector('#wGuest').onclick = () => { setGuest(true); closeModal(); drawButton(); };
  }, () => { if (!nav && !ACC.user) { setGuest(true); drawButton(); } });   // fermer l'accueil = jouer en invité
}

/* ---------- fenêtre « Compte » ---------- */
let tab = 'login';
export function openAccount(t, note) {
  if (t) tab = t;
  if (ACC.state === 'loading') return openModal('<h2>Compte</h2><p class="sub">Connexion au serveur…</p>');
  if (ACC.state !== 'ready') return openModal(`<h2>Compte</h2><p class="sub">${esc(ACC.msg || 'Comptes indisponibles.')}</p>`);
  if (!ACC.user) return authModal(note);
  if (!ACC.prof) { pendingAccount = true; return openModal('<h2>Compte</h2><p class="sub">Chargement de ta fiche…</p>'); }
  profileModal();
}

function authModal(note) {
  const su = tab === 'signup';
  openModal(`<div class="acc auth">
    <h2>${su ? 'Créer un compte' : 'Se connecter'}</h2>
    <div class="seg"><button data-t="login" class="${su ? '' : 'on'}">Se connecter</button><button data-t="signup" class="${su ? 'on' : ''}">Créer un compte</button></div>
    ${note ? `<p class="note">${esc(note)}</p>` : ''}
    <button class="gBtn" id="aGoogle"><span class="gG">G</span> Continuer avec Google</button>
    <div class="or">ou avec ton e-mail</div>
    <form id="aForm" class="fm" autocomplete="on">
      <label>E-mail<input type="email" id="aMail" required autocomplete="email" maxlength="120"></label>
      <label>Mot de passe<input type="password" id="aPw" required minlength="8" autocomplete="${su ? 'new-password' : 'current-password'}" maxlength="72"></label>
      ${su ? `<label>Pseudo<input type="text" id="aPs" required maxlength="13" autocomplete="nickname" placeholder="3 à 13 caractères"></label>
      <label class="ck"><input type="checkbox" id="aLeague" checked> Participer aux ligues (mon pseudo et mes points visibles)</label>
      <label class="ck"><input type="checkbox" id="aTerms" required> <span>J’ai 15 ans ou plus et j’accepte les <a href="#" id="aSeeTerms">conditions d’utilisation</a>. Tes données : <a href="confidentialite.html" target="_blank" rel="noopener">confidentialité</a>.</span></label>` : ''}
      <p class="msg" id="aMsg"></p>
      <button class="big" type="submit" id="aGo">${su ? 'Créer mon compte' : 'Se connecter'}</button>
    </form>
    ${su ? '' : '<button class="link" id="aForgot">Mot de passe oublié ?</button>'}
    <button class="link" id="aGuest">Continuer en invité</button>
  </div>`, box => {
    box.querySelectorAll('.seg button').forEach(b => b.onclick = () => { tab = b.dataset.t; authModal(); });
    box.querySelector('#aGuest').onclick = () => { setGuest(true); closeModal(); drawButton(); };
    const msg = (t, ok) => { const m = box.querySelector('#aMsg'); m.textContent = t; m.className = 'msg ' + (ok ? 'ok' : 'ko'); };
    box.querySelector('#aGoogle').onclick = async () => {
      if (su && !box.querySelector('#aTerms').checked) return msg('Coche d’abord « J’ai 15 ans ou plus et j’accepte les conditions ».');
      if (inApp()) { leaveApp('Google refuse la connexion dans le navigateur d’Instagram, TikTok et des autres applis. Ouvre le jeu dans un vrai navigateur, ou utilise ton e-mail.'); return; }
      try { await signInGoogle(); } catch (e) { msg(e.message); }
    };
    const see = box.querySelector('#aSeeTerms'); if (see) see.onclick = e => { e.preventDefault(); openModal(TERMS + '<button class="ghost" id="tBack">‹ Retour</button>', b2 => { b2.querySelector('#tBack').onclick = () => authModal(); }); };
    const fg = box.querySelector('#aForgot');
    if (fg) fg.onclick = async () => {
      const em = box.querySelector('#aMail').value.trim();
      if (!/.+@.+\..+/.test(em)) return msg('Écris d’abord ton e-mail, puis clique encore sur « Mot de passe oublié ? ».');
      try { await forgotPassword(em); msg('E-mail envoyé : ouvre le lien reçu pour choisir un nouveau mot de passe.', true); } catch (e) { msg(e.message); }
    };
    box.querySelector('#aForm').onsubmit = async e => {
      e.preventDefault();
      const go = box.querySelector('#aGo'), email = box.querySelector('#aMail').value.trim(), password = box.querySelector('#aPw').value;
      go.disabled = true; msg('…', true);
      try {
        if (su) {
          if (password.length < 8 || !/[A-Za-z]/.test(password) || !/[0-9]/.test(password)) throw new Error('Mot de passe : 8 caractères au moins, avec des lettres et des chiffres.');
          const r = await signUp({ email, password, pseudo: box.querySelector('#aPs').value.trim(), inLeague: box.querySelector('#aLeague').checked });
          if (r === 'confirm') { openModal(`<h2>Vérifie ta boîte mail 📬</h2><p class="sub">Un lien de confirmation vient d’être envoyé à <b>${esc(email)}</b>. <b>Ton compte ne marche qu’après avoir ouvert ce lien.</b> Reviens ensuite ici : la connexion se fera toute seule.</p><p class="hint">Rien reçu au bout de deux minutes ? Regarde dans les courriers indésirables, ou recommence avec « Continuer avec Google ».</p>`); return; }
          pendingAccount = true;
        } else { await signIn(email, password); pendingAccount = true; }
      } catch (err) { msg(err.message); go.disabled = false; }
    };
  });
}

async function profileModal() {
  const p = ACC.prof;
  openModal(`<div class="acc">
    <h2>👤 ${esc(provisional(p.pseudo) ? 'Mon compte' : p.pseudo)}${ACC.admin ? ' <span class="badge">admin</span>' : ''}</h2>
    <p class="sub">${esc(ACC.user.email || '')}</p>
    <div class="accSum" id="pSum"><p class="sub">Chargement de tes points…</p></div>
    <label class="ck"><input type="checkbox" id="pLeague" ${p.in_league ? 'checked' : ''}> Participer aux ligues (mes points sont classés)</label>
    <label class="ck" id="pPrivL" hidden><input type="checkbox" id="pPriv"> <span>🔒 <b>Compte privé</b> : mon pseudo n’apparaît pas dans les ligues, on y lit « Joueur privé »</span></label>
    ${p.league_ban ? '<p class="note">L’administrateur t’a écarté des ligues : tes points ne sont pas classés.</p>' : ''}
    <div class="row wrap">
      <button class="big" id="pLig">🏆 Ligues</button>
      ${ACC.admin ? '<button class="big" id="pAdm">🛠 Administration</button>' : ''}
    </div>
    <div class="row wrap">
      <button class="ghost" id="pSeat">📱 Jouer sur l’écran d’un ami</button>
      <button class="ghost" id="pPs">Changer de pseudo</button>
      <button class="ghost" id="pOut">Se déconnecter</button>
    </div>
    <button class="link danger" id="pDel">Supprimer mon compte</button>
    <button class="link" id="pTerms">Conditions d’utilisation</button>
  </div>`, async box => {
    box.querySelector('#pLig').onclick = () => { closeModal(); openLeague(); };
    const adm = box.querySelector('#pAdm'); if (adm) adm.onclick = () => { closeModal(); openAdmin(); };
    box.querySelector('#pPs').onclick = () => pseudoModal();
    box.querySelector('#pSeat').onclick = () => seatCodeModal(profileModal);
    box.querySelector('#pOut').onclick = async () => { await signOut(); closeModal(); };
    box.querySelector('#pTerms').onclick = () => openModal(TERMS + '<button class="ghost" id="tBack">‹ Retour</button>', b2 => { b2.querySelector('#tBack').onclick = () => profileModal(); });
    box.querySelector('#pLeague').onchange = async e => { try { await setInLeague(e.target.checked); } catch (err) { e.target.checked = !e.target.checked; } };
    box.querySelector('#pDel').onclick = () => deleteModal();
    try {
      const s = await rpc('my_summary');
      const line = (lbl, x) => `<div class="kv"><span>${lbl}</span><b>${x ? `${fpts(x.pts)} pts · ${x.rank}<sup>e</sup>` : '—'}</b></div>`;
      const modes = Object.entries(s.modes || {}).sort((a, b) => b[1].pts - a[1].pts);
      const sum = box.querySelector('#pSum'); if (!sum) return;
      if (typeof s.private === 'boolean') {   // absent tant que la base n'a pas été mise à jour
        const c = box.querySelector('#pPriv'); c.checked = s.private; box.querySelector('#pPrivL').hidden = false;
        c.onchange = async () => { const v = c.checked; c.disabled = true; try { await rpc('set_private', { p_on: v }); } catch (e) { c.checked = !v; } c.disabled = false; };
      }
      sum.innerHTML = line('Cette semaine', s.week) + line('Ce mois-ci', s.month) +
        `<div class="kv"><span>Aujourd’hui</span><b>${fpts(s.today)} pts</b></div>` +
        (modes.length ? `<table class="accModes"><tr><th>Mode</th><th>Parties</th><th>Victoires</th><th>Points</th></tr>${modes.map(([m, v]) => `<tr><td>${esc((MODE_INFO[m] || { name: m }).name)}</td><td>${v.games}</td><td>${v.wins}</td><td>${fpts(v.pts)}</td></tr>`).join('')}</table>`
          : '<p class="hint">Termine une partie pour gagner tes premiers points.</p>');
    } catch (e) { const sum = box.querySelector('#pSum'); if (sum) sum.innerHTML = `<p class="sub">${esc(e.message)}</p>`; }
  });
}

export function pseudoModal(lead) {
  const cur = ACC.prof && !provisional(ACC.prof.pseudo) ? ACC.prof.pseudo : '';
  openModal(`<div class="acc"><h2>Ton pseudo</h2><p class="sub">${esc(lead || 'C’est le nom que les autres joueurs voient (ligues, jeu en ligne).')}</p>
    <form class="fm" id="psF"><label>Pseudo<input type="text" id="psI" maxlength="13" autocomplete="nickname" placeholder="3 à 13 caractères" value="${esc(cur)}"></label>
    <p class="msg ko" id="psM"></p><button class="big" type="submit">Valider</button></form></div>`, box => {
    const i = box.querySelector('#psI'); i.focus(); i.addEventListener('keydown', e => e.stopPropagation());
    box.querySelector('#psF').onsubmit = async e => {
      e.preventDefault();
      try { await setPseudo(i.value); closeModal(); } catch (err) { box.querySelector('#psM').textContent = err.message; }
    };
  });
}

function termsModal() {
  openModal(`<div class="acc">${TERMS}<label class="ck"><input type="checkbox" id="tOk"> J’ai 15 ans ou plus et j’accepte ces conditions</label><p class="msg ko" id="tM"></p>
    <div class="row wrap"><button class="ghost" id="tNo">Refuser (se déconnecter)</button><button class="big" id="tYes">Accepter</button></div></div>`, box => {
    box.querySelector('#tNo').onclick = async () => { await signOut(); closeModal(); };
    box.querySelector('#tYes').onclick = async () => {
      if (!box.querySelector('#tOk').checked) { box.querySelector('#tM').textContent = 'Coche la case pour continuer.'; return; }
      try { await acceptTerms(); closeModal(); if (provisional(ACC.prof.pseudo)) pseudoModal('Choisis le pseudo que les autres joueurs verront.'); }
      catch (e) { box.querySelector('#tM').textContent = e.message; }
    };
  }, () => { if (ACC.prof && ACC.prof.terms_v < 1) setTimeout(() => { if (ACC.prof && ACC.prof.terms_v < 1) termsModal(); }, 50); });
}

function deleteModal() {
  openModal(`<div class="acc"><h2>Supprimer mon compte</h2><p class="sub">Ton pseudo, tes points et ton historique seront effacés pour toujours. Écris <b>SUPPRIMER</b> pour confirmer.</p>
    <form class="fm" id="dF"><input type="text" id="dI" autocomplete="off"><p class="msg ko" id="dM"></p>
    <div class="row wrap"><button class="ghost" type="button" id="dNo">Annuler</button><button class="big danger" type="submit">Supprimer</button></div></form></div>`, box => {
    box.querySelector('#dI').addEventListener('keydown', e => e.stopPropagation());
    box.querySelector('#dNo').onclick = () => profileModal();
    box.querySelector('#dF').onsubmit = async e => {
      e.preventDefault();
      if (box.querySelector('#dI').value.trim().toUpperCase() !== 'SUPPRIMER') { box.querySelector('#dM').textContent = 'Écris SUPPRIMER pour confirmer.'; return; }
      try { await deleteAccount(); openModal('<h2>Compte supprimé</h2><p class="sub">Toutes tes données ont été effacées. Tu peux toujours jouer sans compte.</p>'); }
      catch (err) { box.querySelector('#dM').textContent = err.message; }
    };
  });
}

function recoveryModal() {
  openModal(`<div class="acc"><h2>Nouveau mot de passe</h2><form class="fm" id="rF"><label>Mot de passe<input type="password" id="rI" minlength="8" autocomplete="new-password"></label>
    <p class="msg ko" id="rM"></p><button class="big" type="submit">Enregistrer</button></form></div>`, box => {
    box.querySelector('#rF').onsubmit = async e => {
      e.preventDefault(); const v = box.querySelector('#rI').value;
      if (v.length < 8 || !/[A-Za-z]/.test(v) || !/[0-9]/.test(v)) { box.querySelector('#rM').textContent = '8 caractères au moins, avec des lettres et des chiffres.'; return; }
      try { await setPassword(v); openModal('<h2>C’est fait ✓</h2><p class="sub">Ton mot de passe est changé.</p>'); } catch (err) { box.querySelector('#rM').textContent = err.message; }
    };
  });
}

/* ---------- avertissements et suspension ---------- */
function warnModal() {
  const w = (ACC.status && ACC.status.warnings || [])[0]; if (!w) return;
  openModal(`<div class="acc"><h2>⚠️ Avertissement</h2><p class="sub">${esc(frDate(w.at))} · <b>${esc(modLabel(w.code))}</b></p>
    <p class="note">${esc(w.msg)}</p><p class="hint">${esc((MOD_CODES.find(x => x[0] === w.code) || [0, 0, ''])[2])}</p>
    <p class="hint">Plusieurs avertissements peuvent mener à la suspension du compte.</p><button class="big" id="wOk">J’ai compris</button></div>`, box => {
    box.querySelector('#wOk').onclick = async () => { await ackWarning(w.id); ACC.status.warnings.shift(); closeModal(); if (ACC.status.warnings.length) warnModal(); };
  });
}
function banScreen() {
  const s = ACC.status; if (!s) return;
  let d = $('banScr');
  if (!d) { d = document.createElement('div'); d.id = 'banScr'; d.setAttribute('role', 'alertdialog'); document.body.appendChild(d); }
  const a = s.appeal;
  d.innerHTML = `<div class="mBox acc"><h2>⛔ Compte suspendu</h2><p class="sub">Depuis le ${esc(frDate(s.at))} · motif : <b>${esc(modLabel(s.code))}</b></p>
    ${s.note ? `<p class="note">${esc(s.note)}</p>` : ''}
    <p class="hint">Tu peux toujours jouer sans compte. Tes points ne comptent plus et ton pseudo n’apparaît plus dans les ligues.</p>
    ${a && a.status === 'pending' ? `<p class="note">Ta demande de réexamen du ${esc(frDate(a.at))} est en cours d’examen.</p>`
      : a && a.status === 'refused' ? `<p class="note">Réexamen refusé${a.reply ? ' : ' + esc(a.reply) : ''}.</p>` : ''}
    ${!a || a.status !== 'pending' ? `<form class="fm" id="apF"><label>Demander un réexamen<textarea id="apT" rows="4" maxlength="1500" placeholder="Explique en quelques phrases (20 caractères au moins)."></textarea></label><p class="msg ko" id="apM"></p><button class="big" type="submit">Envoyer</button></form>` : ''}
    <button class="ghost" id="banOut">Se déconnecter</button></div>`;
  const f = d.querySelector('#apF');
  if (f) { d.querySelector('#apT').addEventListener('keydown', e => e.stopPropagation()); f.onsubmit = async e => { e.preventDefault(); try { await submitAppeal(d.querySelector('#apT').value); banScreen(); } catch (err) { d.querySelector('#apM').textContent = err.message; } }; }
  d.querySelector('#banOut').onclick = async () => { await signOut(); d.remove(); };
}
// au retour sur la page, la suspension ou un avertissement peut être tombé entre-temps
export function refreshStatus() { modCheck(); }
