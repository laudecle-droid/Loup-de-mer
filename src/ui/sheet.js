import { $ } from '../core/util.js';
// Panneaux du salon (« La partie », « Joueurs de cet écran ») : par-dessus la scène. OK, Échap ou un clic à côté les ferment.
export const sheetOpen = () => !!document.querySelector('.sheet.on');
export function openSheet(id) { closeSheets(); $(id).classList.add('on'); onOpen(); }
let onOpen = () => {}; export const setOpen = f => { onOpen = f; };   // ce qui doit être dessiné à l'instant où un panneau s'ouvre
export function closeSheets() { document.querySelectorAll('.sheet.on').forEach(s => s.classList.remove('on')); }
export function initSheets() { document.querySelectorAll('.sheet').forEach(s => s.addEventListener('click', e => { if (e.target === s || e.target.closest('[data-shut]')) closeSheets(); })); }
