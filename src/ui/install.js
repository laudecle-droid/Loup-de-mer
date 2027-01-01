import { $ } from '../core/util.js';
import { G } from '../core/state.js';
import { NET } from '../net/session.js';
import { VERSION } from '../core/config.js';
import { current } from './screens.js';
import { freshReload } from '../core/fresh.js';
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
  if (inApp()) { $('installTxt').textContent = `🧭 Mieux dans ${real()}`; $('installAdd').textContent = 'Ouvrir'; }
  $('installBar').hidden = inst || later() || !(DIP || isIOS || isAndroid) || !document.querySelector('#scrOnline.on');
}
export async function installApp() {
  if (inApp()) { leaveApp(); return; }
  if (standalone()) return;
  if (DIP) {
    const d = DIP; DIP = null; let ok = false;
    try { d.prompt(); ok = (await d.userChoice).outcome === 'accepted'; } catch (e) { /* refusé */ }
    refreshInstall();
    if (ok && isXiaomi()) setTimeout(() => openModal(`<h2>C’est installé</h2><p class="mStep first">Si l’icône n’apparaît pas sur l’écran d’accueil : <b>Paramètres → Applications → Gérer les applications → Chrome → Autorisations</b>, autorise « <b>Raccourcis sur l’écran d’accueil</b> », puis réinstalle depuis le menu ⋮ de Chrome.</p><div class="row mActs"><button class="big" data-close>Compris</button></div>`), 1500);
    return;
  }
  installHelp();
}
// Le navigateur ne propose pas toujours l'installation lui-même (Xiaomi/Redmi/POCO, navigateurs intégrés, Firefox…) :
// on explique alors la manipulation propre au navigateur utilisé, et le réglage des téléphones qui bloquent les raccourcis.
const UA = navigator.userAgent;
function browserName() {
  if (/; wv\)|Instagram|FBAN|FBAV|Snapchat|Line\/|TikTok|musical_ly/i.test(UA)) return 'inapp';
  if (/MiuiBrowser|XiaoMi\//i.test(UA)) return 'mi';
  if (/SamsungBrowser/i.test(UA)) return 'samsung';
  if (/Firefox|FxiOS/i.test(UA)) return 'firefox';
  if (/EdgA|EdgiOS|Edg\//i.test(UA)) return 'edge';
  if (/OPR|Opera/i.test(UA)) return 'opera';
  if (/CriOS|Chrome/i.test(UA)) return 'chrome';
  return isIOS ? 'safari' : 'autre';
}
// Le lien ouvert depuis Instagram, TikTok… reste dans le petit navigateur de l'appli : l'écran n'y tourne souvent pas, Google y refuse la connexion, et rien ne s'installe.
// On propose donc d'en sortir : lien direct vers Chrome sur Android, marche à suivre sur iPhone (Apple ne permet pas de bouton).
export const inApp = () => browserName() === 'inapp';
const real = () => isIOS ? 'Safari' : 'Chrome';
export function leaveApp(why) {
  const url = siteUrl() + location.search;
  openModal(`<h2>Ouvre le jeu dans ${real()}</h2><p class="mStep first">${why || 'Tu es dans le navigateur d’une appli (Instagram, TikTok…). Dans un vrai navigateur, le jeu passe en grand et l’écran tourne.'}</p>
    <p class="mStep">${isIOS ? 'Touche <b>•••</b> en haut ou en bas de l’écran, puis « <b>Ouvrir dans le navigateur</b> ». Sinon, copie le lien et colle-le dans Safari.' : 'Si le bouton ne marche pas : touche <b>⋮</b> en haut, puis « <b>Ouvrir dans le navigateur</b> ».'}</p><p class="mMsg" id="outMsg"></p>
    <div class="row mActs"><button class="ghost" data-close>Rester ici</button><button class="${isIOS ? 'big' : 'ghost'}" id="outCopy">Copier le lien</button>${isIOS ? '' : `<a class="big btnA" href="intent://${esc(url.replace(/^https?:\/\//, ''))}#Intent;scheme=https;package=com.android.chrome;end">Ouvrir Chrome</a>`}</div>`, box => {
    box.querySelector('#outCopy').onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(url) : Promise.reject()).then(() => { box.querySelector('#outMsg').textContent = `Lien copié : colle-le dans ${real()}.`; }, () => { box.querySelector('#outMsg').textContent = url; });
  });
}
// marque du téléphone : Chrome ne la met plus dans son identifiant, on la demande à part quand c'est possible
let MODEL = UA;
if (navigator.userAgentData && navigator.userAgentData.getHighEntropyValues) navigator.userAgentData.getHighEntropyValues(['model']).then(v => { MODEL = (v.model || '') + ' ' + UA; }).catch(() => {});
const isXiaomi = () => /redmi|poco|xiaomi|miui|hyperos|\bmi \d|\bM2\d{3}[A-Z]|\b2\d{4,}[A-Z]{2,}/i.test(MODEL);
const ANDROID_STEPS = {
  chrome: 'Touche le menu <b>⋮</b> en haut à droite, puis « <b>Ajouter à l’écran d’accueil</b> » (ou « Installer l’application »), puis « Installer ».',
  samsung: 'Touche le menu <b>≡</b> en bas à droite, puis « <b>Ajouter la page à</b> », puis « <b>Écran d’accueil</b> ».',
  firefox: 'Touche le menu <b>⋮</b>, puis « <b>Installer</b> » (ou « Ajouter à l’écran d’accueil »).',
  edge: 'Touche le menu <b>···</b> en bas, puis « <b>Ajouter au téléphone</b> ».',
  opera: 'Touche le menu <b>⋮</b>, puis « <b>Écran d’accueil</b> ».',
};
function installHelp() {
  const b = browserName(), copy = '<div class="row mActs"><button class="ghost" id="instCopy">Copier le lien du jeu</button></div><p class="mMsg" id="instMsg"></p>';
  let html = '<h2>Ajouter à l’écran d’accueil</h2>';
  if (isIOS) {
    html += `<p class="mStep first"><b>iPhone et iPad</b><br>${b === 'safari' || b === 'chrome' || b === 'edge'
      ? 'Touche le bouton <b>Partager</b> (le carré avec une flèche vers le haut), puis « <b>Sur l’écran d’accueil</b> », puis « Ajouter ».'
      : 'Ouvre le jeu dans <b>Safari</b>, touche <b>Partager</b>, puis « <b>Sur l’écran d’accueil</b> ».'}</p>`;
    if (b === 'inapp') html += `<p class="mStep">Tu es dans le navigateur d’une appli (Instagram, Snapchat…) : il ne sait pas installer. Copie le lien et ouvre-le dans Safari.</p>${copy}`;
  } else if (isAndroid) {
    if (b === 'mi') {   // navigateur Xiaomi : pas d'installation, mais un raccourci par les favoris (Chrome reste conseillé)
      html += `<p class="mStep first"><b>Le mieux : ouvrir le jeu dans Chrome</b><br>Le navigateur Xiaomi (Mi Browser) n’installe pas les jeux : copie le lien, colle-le dans <b>Chrome</b>, puis ⋮ → « Ajouter à l’écran d’accueil ». Le jeu s’ouvrira alors en plein écran.</p>${copy}`
        + '<p class="mStep"><b>Ou rester dans Mi Browser</b><br>Menu <b>≡</b> en bas → « <b>Ajouter aux favoris</b> ». Ouvre ensuite les favoris, modifie celui du jeu, choisis « <b>Écran d’accueil</b> » et valide. (Simple raccourci : les barres du navigateur restent affichées.)</p>';
    } else if (b === 'inapp' || b === 'autre') {
      html += `<p class="mStep first"><b>Ouvre le jeu dans Chrome</b><br>${b === 'inapp' ? 'Tu es dans le navigateur d’une appli (Instagram, Snapchat…) : il ne sait pas installer.' : 'Ce navigateur ne sait peut-être pas installer.'} Copie le lien, colle-le dans <b>Chrome</b>, puis touche ⋮ → « Ajouter à l’écran d’accueil ».</p>${copy}`;
    } else html += `<p class="mStep first"><b>${{ chrome: 'Chrome', samsung: 'Samsung Internet', firefox: 'Firefox', edge: 'Edge', opera: 'Opera' }[b]}</b><br>${ANDROID_STEPS[b]}</p>`;
    // certains téléphones bloquent les raccourcis tant qu'on n'a pas donné l'autorisation au navigateur (pas Samsung)
    if (b !== 'samsung' || isXiaomi()) html += `<p class="mStep${isXiaomi() ? ' first' : ''}"><b>${isXiaomi() ? 'Xiaomi, Redmi, POCO : une autorisation à donner' : 'L’icône n’apparaît pas ?'}</b><br>`
      + `Va dans <b>Paramètres → Applications → Gérer les applications → ${b === 'samsung' ? 'Samsung Internet' : b === 'mi' ? 'Chrome (ou Navigateur)' : 'Chrome'} → Autorisations</b> (ou « Autres autorisations ») et autorise « <b>Raccourcis sur l’écran d’accueil</b> ». Recommence ensuite l’ajout.`
      + `${isXiaomi() ? '' : ' (Réglage présent surtout sur Xiaomi, Redmi, POCO, Oppo, Realme, Vivo et Huawei.)'}</p>`;
  } else {
    html += '<p class="mStep first"><b>Ordinateur (Chrome ou Edge)</b><br>Clique sur l’icône d’installation à droite de la barre d’adresse, ou ouvre le menu puis « Installer Loup de mer ».</p>'
      + '<p class="mStep"><b>Téléphone</b><br>Ouvre le jeu sur le téléphone (bouton « QR code »), puis touche « Installer » dans le menu.</p>';
  }
  openModal(html + '<div class="row mActs"><button class="big" data-close>Compris</button></div>', box => {
    const c = box.querySelector('#instCopy');
    if (c) c.onclick = () => (navigator.clipboard ? navigator.clipboard.writeText(siteUrl()) : Promise.reject()).then(() => { box.querySelector('#instMsg').textContent = 'Lien copié.'; }, () => { box.querySelector('#instMsg').textContent = siteUrl(); });
  });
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
// Une appli installée reste ouverte des jours en arrière-plan sans jamais recharger : à chaque retour au premier plan
// (et toutes les 5 min), on regarde si une nouvelle version est en ligne ; on recharge au menu, sinon on prévient.
// Tant que le joueur n'est pas sur la dernière version, une barre le dit sur tous les menus, avec un bouton pour recharger (demandé par Clément).
let newer = null;
export const verNum = v => { const [a, b] = String(v).split('.'); return (+a || 0) * 1000 + (+b || 0); };
const tried = () => { try { return sessionStorage.getItem('ldm-reload') === newer; } catch (e) { return true; } };
export async function checkUpdate(force) {   // rend la version en ligne si elle est plus récente, '' si l'on est à jour, null si l'on n'a pas pu savoir
  if (location.protocol === 'file:' || document.hidden && force !== true) return null;
  try {
    const t = await (await fetch('src/core/config.js', { cache: 'no-store' })).text(), v = (t.match(/VERSION = '([^']+)'/) || [])[1]; if (!v) return null;
    if (verNum(v) <= verNum(VERSION)) { newer = null; showUpd(); return ''; }   // (un serveur en retard peut encore donner l'ancienne)
    newer = v; if (force !== true) reloadIfIdle(); showUpd(); return v;
  } catch (e) { return null; }   // hors ligne : on réessaiera
}
function showUpd() {
  const b = $('updBar'); b.hidden = !newer; if (!newer) return;
  b.querySelector('span').innerHTML = tried() ? `<b>Version ${newer}</b> : elle arrive sur les serveurs, réessaie dans une minute` : `<b>Nouvelle version ${newer}</b> du jeu <small>(tu as la ${VERSION})</small>`;
}
export function updateNow() { if (newer) try { sessionStorage.setItem('ldm-reload', newer); } catch (e) { /* stockage bloqué */ } $('updGo').disabled = true; $('updGo').textContent = 'Un instant…'; freshReload(); }
// on ne recharge de soi-même qu'à l'accueil, hors salon en ligne (jamais en pleine partie) ; sinon la barre le propose
export function reloadIfIdle() {
  if (!newer || NET.role || current !== 'scrOnline' || tried()) return;   // une seule tentative par version
  updateNow();
}
// dans les Paramètres : la version, et de quoi vérifier soi-même
export function versionLine(box) {
  const p = box.querySelector('#cfgVer'), show = (t, b, f) => { p.innerHTML = `<span>${t}</span>${b ? `<button class="ghost sm">${b}</button>` : ''}`; if (b) p.querySelector('button').onclick = f; };
  const look = async () => { show(`Version ${VERSION} · je vérifie…`); const v = await checkUpdate(true); if (v) show(`Version ${VERSION} · la <b>${v}</b> est sortie`, '↻ Recharger', updateNow); else if (v === '') show(`✓ Version ${VERSION}, la dernière`, 'Vérifier', look); else show(`Version ${VERSION} · impossible de vérifier`, 'Réessayer', look); }; look();
}
export function initInstall() {
  document.addEventListener('visibilitychange', checkUpdate);
  setInterval(checkUpdate, 5 * 60 * 1000);
  setTimeout(checkUpdate, 4000); $('updGo').onclick = updateNow;
  addEventListener('beforeinstallprompt', e => { e.preventDefault(); DIP = e; refreshInstall(); });
  addEventListener('appinstalled', () => { DIP = null; refreshInstall(); });
  if ('serviceWorker' in navigator && (location.protocol === 'https:' || location.hostname === 'localhost')) {
    navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' }).catch(() => {});
    // une nouvelle version vient de prendre la main : on recharge si l'on n'est pas en pleine partie
    const had = !!navigator.serviceWorker.controller;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (had) { if (!G) location.reload(); return; }
      // toute première visite : la copie hors connexion n'existait pas encore, on redemande les fichiers déjà chargés pour la remplir (déjà en mémoire du navigateur, presque rien à télécharger)
      const mine = performance.getEntriesByType('resource').map(e => e.name.split('?')[0]).filter(u => u.startsWith(location.origin) && !/\/(audio|vendor)\//.test(u));
      setTimeout(() => { for (const u of new Set([location.origin + location.pathname, ...mine])) fetch(u).catch(() => {}); }, 6000);
    });
  }
  $('btnInstall').onclick = installApp;
  if (inApp()) { $('rotWhy').textContent = 'Dans Instagram ou TikTok, l’écran ne tourne pas toujours.'; $('rotOut').hidden = false; $('rotOut').textContent = `Ouvrir dans ${real()}`; $('rotOut').onclick = () => leaveApp(); }
  $('btnQr').onclick = () => qrModal(siteUrl(), 'QR code du site', 'Scanne-le avec l’appareil photo d’un téléphone pour ouvrir Loup de mer.', 'qr-loup-de-mer.png');
  $('installAdd').onclick = installApp;
  $('installLater').onclick = () => { try { localStorage.setItem(LATER_KEY, String(Date.now() + 30 * 864e5)); } catch (e) { /* tant pis */ } refreshInstall(); };
  refreshInstall();
}
