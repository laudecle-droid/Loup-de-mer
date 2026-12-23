import { $ } from '../core/util.js';
// Panneaux du salon (« La partie », « Joueurs de cet écran ») : par-dessus la scène. OK, Échap ou un clic à côté les ferment.
export const sheetOpen = () => !!document.querySelector('.sheet.on');
export function openSheet(id) { closeSheets(); $(id).classList.add('on'); }
export function closeSheets() { document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on')); }
export function initSheets() { document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-shut]')) closeSheets(); })); }
