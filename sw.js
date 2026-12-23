// Service worker : permet d'installer le jeu et de le rouvrir sans connexion.
// Toujours le réseau d'abord (une nouvelle version s'affiche tout de suite, indispensable pour le jeu en ligne
// où tout le monde doit avoir la même version) ; la copie locale ne sert que hors connexion.
const CACHE = 'loupdemer-v2';
self.addEventListener('install', () => self.skipWaiting());
self.addEventListener('activate', e => e.waitUntil(
  caches.keys().then(keys => Promise.all(keys.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())));
self.addEventListener('fetch', e => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== 'GET' || url.origin !== location.origin) return;   // PeerJS, polices… : le navigateur s'en charge
  if (url.pathname.includes('/audio/')) return;   // musiques : lues par morceaux, le navigateur s'en charge
  // no-cache : on redemande toujours au serveur (sinon le cache HTTP de GitHub Pages, 10 min, servait d'anciens fichiers)
  e.respondWith(fetch(req.url, { cache: 'no-cache', credentials: 'same-origin' }).then(res => {
    if (res.ok) { const copy = res.clone(); caches.open(CACHE).then(c => c.put(req, copy)); }
    return res;
  }).catch(() => caches.match(req, { ignoreSearch: true }).then(r => r || (req.mode === 'navigate' ? caches.match('./index.html') : null) || Response.error())));   // jamais la page à la place d'un script
});
