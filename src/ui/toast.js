// Petite carte en haut de l'écran : elle informe sans bloquer. html : texte déjà échappé ; acts : [[libellé, action]…]
let el = null, timer = 0;
export function toast(html, acts = [], ms = 6000) {
  closeToast();
  el = document.createElement('div'); el.className = 'toast'; el.setAttribute('role', 'status');
  el.innerHTML = `<span>${html}</span>`;
  for (const [i, [txt, f]] of acts.entries()) { const b = document.createElement('button'); b.className = i ? 'ghost sm' : 'big sm'; b.textContent = txt; b.onclick = () => { closeToast(); f(); }; el.appendChild(b); }
  const x = document.createElement('button'); x.className = 'frX'; x.textContent = '✕'; x.setAttribute('aria-label', 'Fermer'); x.onclick = closeToast; el.appendChild(x);
  document.body.appendChild(el);
  if (ms) timer = setTimeout(closeToast, ms);
}
export function closeToast() { clearTimeout(timer); if (el) el.remove(); el = null; }
