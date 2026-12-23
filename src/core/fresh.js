// Versions mélangées : juste après une mise à jour (les copies du site sur les serveurs de GitHub se
// renouvellent fichier par fichier, en 10 min environ) ou si le réseau coupe pendant le chargement, le
// navigateur peut garder une ancienne page avec des scripts récents (ou l'inverse), et le jeu plante.
// index.html porte sa version (<meta name="ldm-version">, tenue à jour par tools/fix-imports.mjs) :
// si elle ne correspond pas aux scripts, on vide les copies et on recharge tout depuis le réseau.

// tous les fichiers du site déjà chargés (page, scripts, styles) : on force le navigateur à les redemander
function siteFiles() {
  const own = (performance.getEntriesByType ? performance.getEntriesByType('resource') : []).map(e => e.name.split('?')[0])
    .filter(u => u.startsWith(location.origin) && /\.(js|css|html|webmanifest)$/.test(u));
  return [...new Set([location.href.split('?')[0].split('#')[0], ...own])];
}
// recharge propre : copies du service worker vidées, fichiers redemandés au serveur, puis rechargement
export async function freshReload() {
  try { const C = window.caches; if (C) { const ks = await C.keys(); await Promise.all(ks.map(k => C.delete(k))); } } catch (e) { /* pas de cache */ }
  await Promise.all(siteFiles().map(u => fetch(u, { cache: 'reload' }).catch(() => {})));
  const u = new URL(location.href); u.searchParams.set('v', Date.now().toString(36));
  location.replace(u.pathname + u.search + u.hash);
}
// au démarrage, avant tout : true si la page et les scripts vont ensemble
export async function ensureFresh(version) {
  const m = document.querySelector('meta[name="ldm-version"]'), page = m ? m.content : '?';
  // la marque de rechargement ne sert qu'une fois : on la retire de l'adresse
  if (/[?&]v=/.test(location.search)) { const u = new URL(location.href); u.searchParams.delete('v'); window.history.replaceState(null, '', u.pathname + u.search + u.hash); }
  if (page === version) return true;
  const key = page + '/' + version;
  let tried = null; try { tried = sessionStorage.getItem('ldm_fix'); sessionStorage.setItem('ldm_fix', key); } catch (e) { /* rien */ }
  if (tried !== key) { await freshReload(); return new Promise(() => {}); }   // on attend le rechargement
  // deuxième essai raté : les serveurs ne sont pas encore tous à jour, on prévient au lieu de planter
  const d = document.createElement('div'); d.className = 'freshNote';
  d.innerHTML = '<div><h2>Mise à jour en cours…</h2><p>Une nouvelle version du jeu arrive sur les serveurs. Réessaie dans une minute.</p><button class="big">Réessayer</button></div>';
  d.querySelector('button').onclick = () => { try { sessionStorage.removeItem('ldm_fix'); } catch (e) { /* rien */ } freshReload(); };
  document.body.appendChild(d);
  return new Promise(() => {});
}
