import { ACC, onAccount, rpc } from './account.js';
import { ITEMS } from '../cosmetics/catalog.js';
import { loadRecords } from './records.js';
// La saison du compte connecté : coraux, objets, pass, coffres, tenue. Tout vient du serveur (supabase/3-saisons.sql) ;
// ici on demande, on garde la réponse et on prévient les écrans.
export const SEA = { live: false, ready: false, coral: 0, tag: null, items: new Set(), chests: [], worn: {}, sets: [], log: [], season: null, week: null, err: '' };   // week : défis de la semaine et cadeaux reçus (supabase/4-defis.sql ; null tant qu'il n'est pas lancé)
// live : la base connaît les saisons (sinon le jeu garde ses anciens personnages et cache les pages). Retenu pour le prochain démarrage.
try { SEA.live = localStorage.getItem('ldm-season') === '1'; } catch (e) { /* stockage bloqué */ }
const subs = new Set(); export const onSeason = f => { subs.add(f); };
const tell = () => subs.forEach(f => { try { f(); } catch (e) { console.error(e); } });
export async function probeSeason() {   // sans compte aussi : la fonction existe-t-elle ?
  if (!ACC.on) return; const r = await ACC.sb.rpc('worn_by', { p_tags: [] }), on = !r.error; if (r.error && /fetch|network/i.test(r.error.message || '')) return;
  if (on !== SEA.live) { SEA.live = on; try { localStorage.setItem('ldm-season', on ? '1' : '0'); } catch (e) { /* stockage bloqué */ } tell(); }
}
function clear() { Object.assign(SEA, { ready: false, coral: 0, tag: null, items: new Set(), chests: [], worn: {}, sets: [], log: [], season: null, week: null, day: null }); }
export async function loadSeason() {
  if (!ACC.canSave || !SEA.live) { clear(); tell(); return; }
  try {
    const d = await rpc('my_season'); if (!d || d.error) { clear(); tell(); return; }
    Object.assign(SEA, { ready: true, err: '', coral: d.coral, tag: d.tag, items: new Set(d.items), chests: d.chests, worn: d.worn || {}, sets: d.sets || [], log: d.log || [], season: d.season });
    try { const w = await rpc('my_quests'); SEA.week = w && !w.error ? w : null; } catch (e) { SEA.week = null; }
    try { const w = await rpc('my_dailies'); SEA.day = w && !w.error ? w : null; } catch (e) { SEA.day = null; }   // base pas encore à jour : pas de défis du jour, rien d'autre ne change
  } catch (e) { SEA.err = 'Pas de connexion au serveur : réessaie dans un instant.'; }
  tell(); loadRecords();
}
export function initSeason() { onAccount(async why => { if (why === 'in' || why === 'state' || why === 'welcome') { await probeSeason(); loadSeason(); } else if (why === 'out' || why === 'kicked' || why === 'banned') { clear(); tell(); } }); }
const WHY = { coral: 'Il te manque des coraux.', owned: 'Tu l’as déjà.', closed: 'La saison est finie.', points: 'Palier pas encore atteint.', pass: 'Il faut d’abord le pass.', banned: 'Compte suspendu.', anon: 'Connecte-toi d’abord.', quest: 'Défi pas encore réussi.', friend: 'Il faut être amis pour offrir un cadeau.', young: 'Gagne d’abord 300 points de ligue pour pouvoir offrir.', many: 'Tu as déjà offert 3 cadeaux aujourd’hui.', has: 'Ton ami a déjà cet objet.', mot: 'Ce mot ne passe pas : ni insulte, ni lien, ni numéro.', long: 'Ton mot est trop long (60 caractères au plus).', noel: 'Le cadeau de Noël s’ouvre le 25 décembre.' };
// une action du serveur ; renvoie sa réponse, ou lève une erreur en français. Le solde et la liste sont relus ensuite.
export async function act(fn, args) {
  const r = await rpc(fn, args || {}); if (!r || r.error) throw new Error(WHY[r && r.error] || 'Impossible pour le moment.');
  await loadSeason(); return r;
}
export const has = id => SEA.items.has(id);
export async function saveOutfit(worn, sets) { const r = await rpc('save_outfit', { p_worn: worn, p_sets: sets }); if (r && r.error) throw new Error(WHY[r.error] || 'Impossible pour le moment.'); SEA.worn = r.worn; SEA.sets = r.sets; tell(); return r; }
// la tenue telle qu'elle part au salon et en jeu, avec les personnages de carte possédés (portés tout seuls sur leur carte)
export const myLook = () => SEA.ready ? { ...SEA.worn, own: [...SEA.items].filter(i => ITEMS[i] && ITEMS[i].map) } : null;
