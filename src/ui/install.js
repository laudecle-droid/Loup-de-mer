import { $ } from '../core/util.js';
import { G } from '../core/state.js';
import { openModal } from './modal.js';
import { qrPng, qrSvg } from './qr.js';
// Installation sur l'écran d'accueil et QR codes (le site, ou un salon en ligne).
// Android et ordinateur (Chrome, Edge) : la vraie proposition d'installation du navigateur.
// iPhone et iPad : Apple n'autorise pas de bouton, on explique « Partager → Sur l'écran d'accueil ».

let DIP = null;   // proposition d'installation gardée pour le clic sur le bouton
const LATER_KEY = 'loupdemer-install-later';
export const standalone = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
const isIOS = /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
const isAndroid = /android/i.test(navigator.userAgent);
export const siteUrl = () => location.origin + location.pathname.replace(/index\.html$/, '');
const later = () => { try { return +localStorage.getItem(LATER_KEY) > Date.now(); } catch (e) { return false; } };
const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function refreshInstall() {
  const inst = standalone();
  $('btnInstall').hidden = inst;
  $('installBar').hidden = inst || later() || !(DIP || isIOS || isAndroid) || !document.querySelector('#scrMenu.on');
}
export async function installApp() {
  if (standalone()) return;
  if (DIP) { const d = DIP; DIP = null; try { d.prompt(); await d.userChoice; } catch (e) { /* refusé */ } refreshInstall(); return; }
  installHelp();
}
function installHelp() {
  const L = [
    ['iPhone et iPad (Safari)', 'Touche le bouton Partager (le carré avec une flèche vers le haut), puis « Sur l’écran d’accueil », puis « Ajouter ».'],
    ['Android (Chrome)', 'Touche le menu ⋮ en haut à droite, puis « Installer l’application » ou « Ajouter à l’écran d’accueil ».'],
    ['Ordinateur (Chrome ou Edge)', 'Clique sur l’icône d’installation à droite de la barre d’adresse, ou ouvre le menu puis « Installer Loup de mer ».'],
  ];
  const first = isIOS ? 0 : isAndroid ? 1 : 2, order = [first, ...[0, 1, 2].filter(i => i !== first)];
  openModal(`<h2>Ajouter à l’écran d’accueil</h2>${order.map((i, k) => `<p class="mStep${k ? '' : ' first'}"><b>${L[i][0]}</b><br>${L[i][1]}</p>`).join('')}<div class="row mActs"><button class="big" data-close>Compris</button></div>`);
}
// fenêtre QR code : afficher, télécharger l'image, copier ou partager le lien
export function qrModal(url, title, sub, file) {
  openModal(`<h2>${esc(title)}</h2><p class="mSub">${esc(sub)}</p><div class="qrBox">${qrSvg(url)}</div><p class="mUrl">${esc(url)}</p><p class="mMsg" id="qrMsg"></p>
    <div class="row mActs"><button class="big" id="qrDl">Télécharger l’image</button><button class="ghost" id="qrCopy">Copier le lien</button>${navigator.share ? '<button class="ghost" id="qrShare">Partager</button>' : ''}</div>`, box => {
    const msg = t => { box.querySelector('#qrMsg').textContent = t; };
    box.querySelector('#qrDl').onclick = () => { const a = document.createElement('a'); a.download = file; a.href = qrPng(url, 12); document.body.appendChild(a); a.click(); a.remove(); msg('Image téléchargée.'); };
    box.querySelector('#qrCopy').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => msg('Lien copié.'), () => msg('Copie impossible : sélectionne le lien ci-dessus.'));
    const sh = box.querySelector('#qrShare'); if (sh) sh.onclick = () => { navigator.share({ title: 'Loup de mer', text: title, url }).catch(() => {}); };
  });
}
export function initInstall() {
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); DIP = e; refreshInstall(); });
  addEventListener('appinstalled', () => { DIP = null; refreshInstall(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
    // une nouvelle version vient de prendre la main : on recharge si l'on n'est pas en pleine partie
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => { if (had && !G) location.reload(); });
  }
  $('btnInstall').onclick = installApp;
  $('btnQr').onclick = () => qrModal(siteUrl(), 'QR code du site', 'Scanne-le avec l’appareil photo d’un téléphone pour ouvrir Loup de mer.', 'qr-loup-de-mer.png');
  $('installAdd').onclick = installApp;
  $('installLater').onclick = () => { try { localStorage.setItem(LATER_KEY, String(Date.now() + 30 * 864e5)); } catch (e) { /* tant pis */ } refreshInstall(); };
  refreshInstall();
}
