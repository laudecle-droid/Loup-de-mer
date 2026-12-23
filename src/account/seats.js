import { $, esc } from '../core/util.js';
import { ACC, provisional, rpc } from './account.js';
import { NET } from '../net/session.js';
import { closeModal, openModal } from '../ui/modal.js';
import { fetchWorn } from '../cosmetics/looks.js';
// Plusieurs joueurs sur le même écran : chacun peut jouer avec son compte à sa place (J2, J3…).
// Sur son téléphone (fiche du compte), il demande un code à 6 chiffres ; il le tape sur sa place, ici.
// Pas de mot de passe tapé chez un autre, marche aussi avec Google, et son téléphone reste connecté.

export const SEATS = {};   // place → { token, pseudo } (pour la durée de la visite)

// nom affiché pour une place : le compte de l'écran pour J1, sinon le compte qui a rejoint la place
export function seatName(i) {
  if (NET.role === 'client') return null;
  if (i === 0 && ACC.prof && !provisional(ACC.prof.pseudo)) return ACC.prof.pseudo;
  return SEATS[i] ? SEATS[i].pseudo : null;
}
// ligne sous le nom d'un joueur de cet écran (salon)
export function seatHTML(i, humans) {
  if (!ACC.on || NET.role === 'client' || i >= humans) return '';
  if (i === 0 && ACC.user) return '<div class="seat on">👤 ton compte</div>';
  if (SEATS[i]) return `<div class="seat on">👤 ${esc(SEATS[i].pseudo)} <button data-unseat="${i}" title="Quitter cette place" aria-label="Quitter cette place">✕</button></div>`;
  return `<button class="seat" data-seat="${i}">👤 Jouer avec mon compte</button>`;
}
export function initSeats(redraw) {
  $('onLocal').addEventListener('click', e => {
    const a = e.target.closest('[data-seat]'), b = e.target.closest('[data-unseat]');
    if (a) joinModal(+a.dataset.seat, redraw);
    if (b) { const i = +b.dataset.unseat, s = SEATS[i]; delete SEATS[i]; redraw(); if (s) rpc('seat_leave', { p_token: s.token }).catch(() => {}); }
  });
}
function joinModal(i, redraw) {
  openModal(`<div class="acc"><h2>Joueur ${i + 1} : ton compte</h2>
    <p class="sub">Sur <b>ton</b> téléphone : ouvre Loup de mer, 👤 ta fiche, puis « Jouer sur l’écran d’un ami ». Tape ici le code à 6 chiffres affiché.</p>
    <form class="fm" id="stF"><input id="stI" inputmode="numeric" maxlength="6" autocomplete="one-time-code" placeholder="000000" class="codeIn">
    <p class="msg ko" id="stM"></p><button class="big" type="submit">Rejoindre la place</button></form></div>`, box => {
    const inp = box.querySelector('#stI'); inp.focus(); inp.addEventListener('keydown', e => e.stopPropagation());
    box.querySelector('#stF').onsubmit = async e => {
      e.preventDefault();
      const m = box.querySelector('#stM'), code = inp.value.replace(/\D/g, '');
      if (code.length !== 6) { m.textContent = 'Le code fait 6 chiffres.'; return; }
      try {
        const r = await rpc('seat_join', { p_code: code });
        if (r.error) { m.textContent = r.error === 'busy' ? 'Trop d’essais en ce moment : patiente une minute.' : 'Code inconnu ou expiré : demandes-en un nouveau.'; return; }
        const taken = Object.entries(SEATS).some(([k, s]) => +k !== i && s.pseudo === r.pseudo) || r.same;
        if (taken) { m.textContent = 'Ce compte joue déjà à une autre place.'; rpc('seat_leave', { p_token: r.token }).catch(() => {}); return; }
        SEATS[i] = { token: r.token, pseudo: r.pseudo }; closeModal(); redraw(); fetchWorn([r.token], true).then(redraw);   // le joueur arrive avec sa tenue
      } catch (err) { m.textContent = err.message; }
    };
  });
}

// sur le téléphone du joueur : le code à montrer
export async function seatCodeModal(back) {
  openModal('<div class="acc"><h2>Jouer sur l’écran d’un ami</h2><p class="sub">Création du code…</p></div>');
  let r; try { r = await rpc('seat_code'); } catch (e) { openModal(`<div class="acc"><h2>Jouer sur l’écran d’un ami</h2><p class="note">${esc(e.message)}</p></div>`); return; }
  let tick = 0;
  openModal(`<div class="acc"><h2>Jouer sur l’écran d’un ami</h2>
    <p class="sub">Sur l’écran de jeu, dans le salon, touche « Jouer avec mon compte » sous ton joueur (J2, J3…) et tape :</p>
    <div class="bigCode">${r.code.slice(0, 3)} ${r.code.slice(3)}</div><p class="hint" id="scT"></p>
    <p class="hint">Tes points iront sur ton compte, et ton téléphone reste connecté.</p>
    <button class="ghost" id="scB">‹ Retour</button></div>`, box => {
    const end = new Date(r.expires_at).getTime(), t = box.querySelector('#scT');
    const upd = () => { const s = Math.max(0, Math.round((end - Date.now()) / 1000)); t.textContent = s ? `Valable encore ${Math.floor(s / 60)} min ${String(s % 60).padStart(2, '0')} s` : 'Code expiré : demandes-en un nouveau.'; };
    upd(); tick = setInterval(upd, 1000);
    box.querySelector('#scB').onclick = () => back();
  }, () => clearInterval(tick));
}
