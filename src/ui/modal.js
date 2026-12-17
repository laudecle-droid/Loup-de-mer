// Petite fenêtre par-dessus l'écran (QR code, aide à l'installation…). Échap, ✕ ou un clic à côté la ferment.
let el = null;
export function openModal(html, onReady) {
  if (!el) {
    el = document.createElement('div'); el.id = 'modal';
    el.addEventListener('click', e => { if (e.target === el || e.target.closest('[data-close]')) closeModal(); });
    document.body.appendChild(el);
  }
  el.innerHTML = `<div class="mBox" role="dialog" aria-modal="true"><button class="mX" data-close aria-label="Fermer">✕</button>${html}</div>`;
  el.classList.add('on');
  if (onReady) onReady(el.querySelector('.mBox'));
}
export function closeModal() { if (el) el.classList.remove('on'); }
export const modalOpen = () => !!(el && el.classList.contains('on'));
