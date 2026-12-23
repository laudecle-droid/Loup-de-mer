import { ACC, ackSuggestion, rpc } from './account.js';
import { esc } from '../core/util.js';
import { frDate, openAccount } from './ui.js';
import { openModal } from '../ui/modal.js';
// Suggestions à l'administrateur (depuis Paramètres) : idée, bug, carte… Tout le monde peut en envoyer ;
// avec un compte, on est prévenu dans le jeu quand l'administrateur l'a traitée (avec sa réponse).

const KINDS = [['idee', '💡 Idée'], ['bug', '🐞 Bug'], ['carte', '🗺️ Carte'], ['autre', '✉️ Autre']];
const kindLbl = k => (KINDS.find(x => x[0] === k) || KINDS[3])[1];
let kind = 'idee';

export async function openSuggest() {
  const on = ACC.on, user = !!ACC.user;
  openModal(`<div class="acc sugg"><h2>Une suggestion ?</h2>
    <p class="sub">Une idée de mode ou de carte, un bug, une remarque : elle arrive directement à l’administrateur.</p>
    ${on ? `<form class="fm" id="sgF"><div class="seg sgK">${KINDS.map(([k, l]) => `<button type="button" data-k="${k}" class="${k === kind ? 'on' : ''}">${l}</button>`).join('')}</div>
      <textarea id="sgT" rows="5" maxlength="1500" placeholder="Explique en quelques phrases (10 caractères au moins)."></textarea>
      <p class="hint">${user ? 'Tu recevras une notification dans le jeu quand elle sera traitée.' : 'Sans compte, tu ne seras pas prévenu de la réponse. <button type="button" class="link inl" id="sgAcc">Créer un compte</button>'}</p>
      <p class="msg" id="sgM"></p><button class="big" type="submit">Envoyer</button></form>
      ${user ? '<div id="sgMine"></div>' : ''}` : `<p class="note">${esc(ACC.msg || 'Les suggestions arrivent dès que les comptes sont activés.')}</p>`}</div>`, box => {
    const f = box.querySelector('#sgF'); if (!f) return;
    const t = box.querySelector('#sgT');
    t.addEventListener('keydown', e => e.stopPropagation());   // taper ne pilote pas le jeu
    box.querySelector('.sgK').onclick = e => { const b = e.target.closest('button[data-k]'); if (!b) return; kind = b.dataset.k; box.querySelectorAll('.sgK button').forEach(x => x.classList.toggle('on', x === b)); };
    const acc = box.querySelector('#sgAcc'); if (acc) acc.onclick = () => openAccount('signup');
    f.onsubmit = async e => {
      e.preventDefault();
      const m = box.querySelector('#sgM'), btn = f.querySelector('button[type=submit]');
      btn.disabled = true;
      try {
        await rpc('submit_suggestion', { p_kind: kind, p_msg: t.value });
        t.value = ''; m.className = 'msg ok'; m.textContent = user ? 'Merci ! Tu seras prévenu quand elle sera traitée.' : 'Merci ! Ta suggestion est envoyée.';
        mine(box);
      } catch (err) { m.className = 'msg ko'; m.textContent = err.message; }
      btn.disabled = false;
    };
    mine(box);
  });
}
// ses dernières suggestions et leur état
async function mine(box) {
  const el = box.querySelector('#sgMine'); if (!el) return;
  try {
    const list = await rpc('my_suggestions');
    el.innerHTML = list.length ? `<h4>Mes suggestions</h4>${list.slice(0, 6).map(s => `<div class="sgRow ${s.status}"><small>${esc(kindLbl(s.kind))} · ${esc(frDate(s.at))} · ${s.status === 'done' ? '✅ traitée' : '⏳ en attente'}</small>
      <p>${esc(s.msg)}</p>${s.reply ? `<p class="rep">↳ ${esc(s.reply)}</p>` : ''}</div>`).join('')}` : '';
  } catch (e) { el.textContent = ''; }
}

// Notification « suggestion traitée » : une carte en haut de l'écran, qui ne bloque pas le jeu ; « OK » la marque vue
export function showNotes() {
  const notes = (ACC.status && ACC.status.notes) || [];
  let d = document.getElementById('notif');
  if (!notes.length) { if (d) d.remove(); return; }
  const n = notes[0];
  if (!d) { d = document.createElement('div'); d.id = 'notif'; d.setAttribute('role', 'status'); document.body.appendChild(d); }
  d.innerHTML = `<b>✅ Ta suggestion a été traitée</b><p class="q">« ${esc(n.msg.length > 90 ? n.msg.slice(0, 88) + '…' : n.msg)} »</p>
    ${n.reply ? `<p>${esc(n.reply)}</p>` : '<p>Merci pour ton aide !</p>'}<button class="big">OK</button>`;
  d.querySelector('button').onclick = async () => {
    notes.shift(); d.remove();
    await ackSuggestion(n.id);
    if (notes.length) setTimeout(showNotes, 400);
  };
}
