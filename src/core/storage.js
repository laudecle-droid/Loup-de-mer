import { settings } from './state.js';
// Sauvegarde locale versionnée : une seule clé localStorage, un numéro de version, des migrations.
// Contenu : réglages du menu, statistiques, historique des dernières parties (base de la progression).
// Pour faire évoluer le format : augmenter VERSION et ajouter une étape dans migrate().

const KEY = 'loupdemer', VERSION = 1, HISTORY_MAX = 60;
// réglages retenus d'une visite à l'autre (et valeurs admises)
const SAVED = {
  mode: v => typeof v === 'string', map: v => typeof v === 'string', format: v => v === 'single' || v === 'tournament',
  players: v => [1, 2, 3, 4, 5, 6].includes(v), bots: v => [0, 1, 2, 3, 4, 5].includes(v), duration: v => v >= 30 && v <= 600,
  snowT: v => [0, 60, 120, 180].includes(v),   // Déneigeuse : balade sans fin, ou une, deux, trois minutes
  epRound: v => v >= 15 && v <= 120, bestOf: v => v >= 3 && v <= 9,
  prog: v => Array.isArray(v) && v.length <= 9 && v.every(q => q && typeof q.mode === 'string' && typeof q.map === 'string' && q.n >= 1 && q.n <= 9 && q.duration >= 30 && q.duration <= 600 && q.epRound >= 15 && q.epRound <= 120 && [0, 60, 120, 180].includes(q.snowT)),   // programme du tournoi
  sens: v => v >= 1 && v <= 10,
  botLevel: v => typeof v === 'string', keys2: v => v === 'azerty' || v === 'qwerty',
  devices: v => Array.isArray(v) && v.length >= 4 && v.length <= 6 && v.every(d => typeof d === 'string'),
  netName: v => typeof v === 'string' && v.length <= 13,
  localExtra: v => Array.isArray(v) && v.length <= 5 && v.every(n => typeof n === 'string' && n.length <= 13),   // joueurs ajoutés sur cet écran (noms)
  music: v => v >= 0 && v <= 10, musicOff: v => typeof v === 'boolean',
  lum: v => v >= 70 && v <= 140,   // luminosité du jeu, en %
  sfx: v => v >= 0 && v <= 10, fire: v => v >= 0 && v <= 10, plain: v => typeof v === 'boolean',   // volume des sons ; traînées, animaux et cadre masqués
  touchInit: v => typeof v === 'boolean',
};
let data = null, timer = 0;

const blank = () => ({ v: VERSION, settings: {}, stats: { games: 0, seconds: 0, byMode: {} }, history: [], visitDay: '', guest: false });
function migrate(d) {
  if (!d || typeof d !== 'object' || typeof d.v !== 'number') return blank();
  // if (d.v < 2) { …transformer d…; d.v = 2; }
  return Object.assign(blank(), d, { v: VERSION });
}
function legacy(d) {   // anciennes clés séparées (avant la refonte)
  try {
    const s = localStorage.getItem('ldm_sens'); if (s !== null) d.settings.sens = +s;
    const k = localStorage.getItem('ldm_keys2'); if (k) d.settings.keys2 = k;
  } catch (e) { /* stockage indisponible (navigation privée…) */ }
  return d;
}
export function load() {
  if (data) return data;
  try { const raw = localStorage.getItem(KEY); data = raw ? migrate(JSON.parse(raw)) : legacy(blank()); }
  catch (e) { data = blank(); }
  return data;
}
function persist() {
  clearTimeout(timer);
  timer = setTimeout(() => { try { localStorage.setItem(KEY, JSON.stringify(data)); } catch (e) { /* plein ou interdit : tant pis */ } }, 150);
}
export function loadSettings() {
  const s = load().settings;
  for (const k in SAVED) if (k in s && SAVED[k](s[k])) settings[k] = Array.isArray(s[k]) ? s[k].slice() : s[k];
  while (settings.devices.length < 6) settings.devices.push('kb');   // réglages d'avant les 6 joueurs
  // avant le salon unique (24.0), on choisissait « Joueurs » et « Dont bots » : les humains deviennent des joueurs de cet écran
  if (!Array.isArray(settings.localExtra)) settings.localExtra = Array(Math.max(0, Math.min(5, (s.players || 2) - (s.bots || 0) - 1))).fill('');
}
export function saveSettings() {
  const d = load(); d.settings = {};
  for (const k in SAVED) if (settings[k] !== undefined) d.settings[k] = settings[k];
  persist();
}
// une partie terminée : { mode, map, seconds, players: [{ id, human, rank, score }] }
export function recordGame(r) {
  const d = load(), m = d.stats.byMode[r.mode] || (d.stats.byMode[r.mode] = { games: 0, wins: 0 });
  d.stats.games++; d.stats.seconds += Math.round(r.seconds || 0); m.games++;
  if (r.players.some(p => p.human && p.rank === 1)) m.wins++;
  d.history.unshift(Object.assign({ at: Date.now() }, r)); d.history.length = Math.min(d.history.length, HISTORY_MAX);
  persist();
}
export function stats() { return load().stats; }
// (pas « history » : ce nom est celui de l'historique du navigateur, et fix-imports les confondait)
export function playHistory() { return load().history; }
// Déneigeuse : ce qui est gardé sur l'appareil
export function snowBook() { const d = load(); const b = d.neige || (d.neige = {}); if (b.best && !b.bests) b.bests = { 180: b.best }; if (b.total === undefined) b.total = b.cour && +b.cour.kg > 0 ? +b.cour.kg : 0; return b; }
// la cour comme on l'a laissée (balade, seul) et le record de chaque durée
export function saveYard(y) { snowBook().cour = y; persist(); }
// le carnet : combien de fois chaque objet perdu a été retrouvé ; rend ce nombre
export function snowFind(o) { const b = snowBook(), f = b.finds || (b.finds = {}); f[o] = (f[o] || 0) + 1; persist(); return f[o]; }
// missions réussies (et pannes réparées) que le serveur ne connaît pas encore
export function snowOwe(mis, cut) { const b = snowBook(), o = b.owe || (b.owe = { mis: 0, cut: 0 }), d = b.did || (b.did = { mis: 0, cut: 0 }); if (mis > 0) d.mis += mis; if (cut > 0) d.cut += cut; o.mis = Math.max(0, o.mis + mis); o.cut = Math.max(0, o.cut + cut); persist(); }
// la fin de l'histoire a été vue : elle ne se rejoue pas toute seule
export function snowEnd() { snowBook().fin = Date.now(); persist(); }
// tous les kilos pelletés sur cet appareil, balades et parties chronométrées : on repart toujours de là
export function snowTotal(kg) { const b = snowBook(); if (kg > 0) { b.total = Math.round((b.total + kg) * 10) / 10; persist(); } return b.total; }
export function snowBest(t, kg) { const b = snowBook(); if (!b.bests) b.bests = { 180: b.best || 0 }; const old = b.bests[t] || 0; if (kg > old) { b.bests[t] = kg; persist(); } return old; }
// salon en ligne en cours (pour y revenir après avoir quitté ou rechargé la page) : { role, code, name, token, t }
// gardé pour l'onglet (sessionStorage, prioritaire : deux onglets ne se mélangent pas) et pour l'appareil (onglet fermé puis rouvert)
export function saveRoom(r) {
  const d = load(); d.room = r ? Object.assign({}, r, { t: Date.now() }) : null; persist();
  try { if (d.room) sessionStorage.setItem('ldm_room', JSON.stringify(d.room)); else sessionStorage.removeItem('ldm_room'); } catch (e) { /* indisponible */ }
}
export function loadRoom(maxAge) {
  let r = null;
  try { r = JSON.parse(sessionStorage.getItem('ldm_room') || 'null'); } catch (e) { /* indisponible */ }
  r = r || load().room;
  return r && typeof r.code === 'string' && Date.now() - (r.t || 0) < maxAge ? r : null;
}
// compte : une visite comptée par jour et par appareil (statistiques du site)
export function firstVisitToday() {
  const d = load(), day = new Date().toISOString().slice(0, 10);
  if (d.visitDay === day) return false;
  d.visitDay = day; persist(); return true;
}
// compte : « cet appareil devient le seul connecté » à retenir le temps d'un aller-retour chez Google
export function setClaim(on) { try { if (on) sessionStorage.setItem('ldm_claim', '1'); else sessionStorage.removeItem('ldm_claim'); } catch (e) { /* indisponible */ } }
export function takeClaim() { try { const v = sessionStorage.getItem('ldm_claim') === '1'; sessionStorage.removeItem('ldm_claim'); return v; } catch (e) { return false; } }
// compte : cet appareil a choisi de jouer en invité (on ne repropose plus l'accueil à chaque visite)
export function guestChosen() { return !!load().guest; }
export function setGuest(on) { load().guest = !!on; persist(); }
