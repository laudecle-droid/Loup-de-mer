// Petite fenêtre par-dessus l'écran (QR code, aide à l'installation…). Échap, ✕ ou un clic à côté la ferment.
let el = null, onClose = null;
// onShut : appelé quand cette fenêtre se ferme ou est remplacée (pour rendre un élément qu'on y avait prêté)
export function openModal(html, onReady, onShut) {
  if (onClose) { const f = onClose; onClose = null; f(); }
  if (!el) {
    el = document.createElement('div'); el.id = 'modal';
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-close]')) closeModal(); });
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="mBox" role="dialog" aria-modal="true"><button class="mX" data-close aria-label="Fermer">✕</button>${html}</div>`;
  el.classList.add('on');
  onClose = onShut || null;
  if (onReady) onReady(el.querySelector('.mBox'));
}
export function closeModal() { if (el) el.classList.remove('on'); if (onClose) { const f = onClose; onClose = null; f(); } }
export const modalOpen = () => !!(el && el.classList.contains('on'));
