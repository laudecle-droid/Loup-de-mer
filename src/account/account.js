import { SUPA_KEY, SUPA_LIB, SUPA_URL, TERMS_V } from './config.js';
import { firstVisitToday, setClaim, setGuest, takeClaim } from '../core/storage.js';
import { importRetry } from '../net/transport.js';
import { siteUrl } from '../ui/install.js';
// Comptes (Supabase) : connexion par e-mail ou Google, un seul appareil à la fois, fiche du joueur,
// points de ligue envoyés à la fin de chaque partie (le serveur les calcule), modération.
// Le jeu ne dépend jamais de ce module : sans réseau ou sans configuration, on joue comme avant.

export const ACC = {
  state: 'off',    // 'off' (pas configuré) | 'loading' | 'error' | 'ready'
  msg: '',         // explication quand ça ne marche pas
  known: false, coming: false,   // sait-on déjà si quelqu'un est connecté ? un compte est-il en train d'arriver ? (écran de chargement)
  sb: null, user: null, prof: null, status: null,   // status : réponse de my_status (bannissement, avertissements)
  get on() { return this.state === 'ready'; },
  get admin() { return !!(this.prof && this.prof.role === 'admin'); },
  // invité : on joue à tout, mais rien n'est gardé sur un compte (points, progression, casier, cartes créées…)
  get guest() { return !this.user; },
  // ce qui doit être enregistré sur le compte (points, casier, cartes…) : seulement connecté et non suspendu
  get canSave() { return this.on && !!this.user && !!this.prof && !(this.status && this.status.banned); },
};
const subs = new Set();
// les écrans s'abonnent pour se redessiner quand le compte change ; why : 'kicked', 'banned', 'warn', 'terms', 'pseudo', 'recovery'…
export function onAccount(f) { subs.add(f); return () => subs.delete(f); }
const emit = why => subs.forEach(f => { try { f(why); } catch (e) { console.error(e); } });

export const provisional = p => /^joueur[0-9a-f]{6}$/.test(p || '');
export const PSEUDO_RE = /^[A-Za-zÀ-ÖØ-öø-ÿ0-9_. -]{3,13}$/;

// messages du serveur en français clair
export function frErr(e) {
  const m = String((e && (e.message || e.error_description || e.code)) || e || '');
  if (/Invalid login credentials/i.test(m)) return 'E-mail ou mot de passe incorrect.';
  if (/Email not confirmed/i.test(m)) return 'Ton e-mail n’est pas encore confirmé : ouvre le lien reçu, puis reviens ici.';
  if (/User already registered|already been registered/i.test(m)) return 'Un compte existe déjà avec cet e-mail : connecte-toi.';
  if (/Password should be at least|weak/i.test(m)) return 'Mot de passe trop faible : 8 caractères au moins, avec lettres et chiffres.';
  // l'envoi d'e-mails de Supabase est très limité tant qu'aucun serveur d'envoi n'est réglé (docs/COMPTES.md, 3) : dans ce cas le compte n'est pas créé
  if (/email rate limit|over_email_send|address not authorized|sending (confirmation|recovery|magic)|email_address_not/i.test(m)) return 'Ton compte n’a pas pu être créé : le jeu n’arrive pas à envoyer l’e-mail de confirmation. Utilise « Continuer avec Google », et préviens le créateur du jeu.';
  if (/rate limit|too many|security purposes/i.test(m)) return 'Trop d’essais d’affilée : patiente une minute puis réessaie.';
  if (/invalid email|Unable to validate email/i.test(m)) return 'Adresse e-mail invalide.';
  if (/pseudo interdit/i.test(m)) return 'Ce pseudo n’est pas autorisé : choisis-en un autre.';
  if (/pseudo invalide/i.test(m)) return 'Pseudo : 3 à 13 caractères (lettres, chiffres, espace, _ . -).';
  if (/duplicate|unique/i.test(m)) return 'Ce pseudo est déjà pris.';
  if (/Failed to fetch|NetworkError|Load failed/i.test(m)) return 'Pas de connexion au serveur : vérifie ton réseau.';
  if (/function .* does not exist|relation .* does not exist|schema cache/i.test(m)) return 'Base non préparée : exécute le script supabase/1-schema.sql dans Supabase.';
  return m.replace(/^Error:\s*/, '') || 'Erreur inconnue.';
}

/* ---------- démarrage ---------- */
export async function initAccount() {
  if (!SUPA_URL || !SUPA_KEY) { ACC.known = true; ACC.state = 'off'; ACC.msg = 'Comptes pas encore activés sur ce site.'; emit('state'); return; }
  ACC.state = 'loading'; emit('state');
  const fromLink = /[?&]code=/.test(location.search);   // retour d'un lien (confirmation d'e-mail, Google)
  let lib;
  try { lib = await importRetry(SUPA_LIB); }
  catch (e) { ACC.known = true; ACC.state = 'error'; ACC.msg = 'Le service des comptes ne se charge pas (pas de réseau, ou bloqueur de publicités ?).'; emit('state'); return; }
  try {
    ACC.sb = lib.createClient(SUPA_URL, SUPA_KEY, { auth: { flowType: 'pkce', detectSessionInUrl: true, persistSession: true, autoRefreshToken: true, storageKey: 'ldm-auth' }, realtime: { params: { eventsPerSecond: 40 } } });
    const t = await ACC.sb.rpc('pseudo_check', { p: 'zz test zz' });
    if (t.error) throw t.error;
  } catch (e) { ACC.known = true; ACC.sb = null; ACC.state = 'error'; ACC.msg = frErr(e); emit('state'); return; }
  ACC.state = 'ready';
  ACC.sb.auth.onAuthStateChange((ev, session) => {
    if (ev === 'PASSWORD_RECOVERY') emit('recovery');
    if (ev === 'SIGNED_OUT') { clearUser(); emit('out'); }
    if (ev === 'SIGNED_IN' && session && (!ACC.user || ACC.user.id !== session.user.id)) setTimeout(() => afterLogin(session.user), 0);
  });
  const { data } = await ACC.sb.auth.getSession();
  cleanUrl();
  if (firstVisitToday()) ACC.sb.rpc('log_visit').then(() => {}, () => {});
  ACC.known = true; if (data && data.session) { ACC.coming = true; await afterLogin(data.session.user); }
  else { emit('state'); emit(fromLink ? 'confirmed' : 'welcome'); }   // lien ouvert sur un autre appareil : l'adresse est confirmée, il reste à se connecter
  document.addEventListener('visibilitychange', () => { if (!document.hidden) { checkSession(); pendTry(); } });
}
// retour de Google ou d'un lien reçu par e-mail : on enlève les paramètres de l'adresse
function cleanUrl() {
  const u = new URL(location.href); let dirty = false;
  for (const k of ['code', 'error', 'error_code', 'error_description', 'type']) if (u.searchParams.has(k)) { u.searchParams.delete(k); dirty = true; }
  if (/access_token|error_description/.test(u.hash)) { u.hash = ''; dirty = true; }
  if (dirty) window.history.replaceState(null, '', u.pathname + u.search + u.hash);
}

/* ---------- un seul appareil à la fois ---------- */
let watch = 0, loginBusy = false;
async function claim() {
  const r = await ACC.sb.rpc('claim_session');
  if (!r.error) ACC.sb.auth.signOut({ scope: 'others' }).catch(() => {});   // les autres appareils perdent aussi leur jeton
}
// 'ok' | 'other' : quelqu'un s'est connecté ailleurs, cet appareil est déconnecté
export async function checkSession() {
  if (!ACC.on || !ACC.user) return true;
  try {
    const r = await ACC.sb.rpc('session_state');
    if (r.error) return true;
    if (r.data === 'other') { await kicked(); return false; }
    if (r.data === 'none') await claim();
  } catch (e) { /* hors ligne : on réessaiera */ }
  modCheck();
  return true;
}
async function kicked() {
  try { await ACC.sb.auth.signOut({ scope: 'local' }); } catch (e) { /* déjà déconnecté */ }
  clearUser(); emit('kicked');
}
function clearUser() { ACC.user = null; ACC.prof = null; ACC.status = null; clearInterval(watch); watch = 0; }

async function afterLogin(user) {
  if (loginBusy) return; loginBusy = true;
  try {
    ACC.user = user;
    if (takeClaim()) await claim();             // connexion choisie ici : cet appareil devient le seul
    if (!(await checkSession())) return;
    await loadProfile();
    if (!ACC.prof) { ACC.msg = 'Fiche du joueur introuvable : réessaie dans un instant.'; emit('state'); return; }
    clearInterval(watch); watch = setInterval(() => { if (!document.hidden) checkSession(); }, 30000);
    emit('in');
    if (ACC.prof.terms_v < TERMS_V) emit('terms');
    else if (provisional(ACC.prof.pseudo)) emit('pseudo');
  } finally { loginBusy = false; }
}
export async function loadProfile() {
  if (!ACC.user) return null;
  const r = await ACC.sb.from('profiles').select('id,pseudo,role,in_league,league_ban,terms_v,banned,created_at').eq('id', ACC.user.id).maybeSingle();
  ACC.prof = r.data || null; return ACC.prof;
}
// bannissement et avertissements
export async function modCheck() {
  if (!ACC.on || !ACC.user) return;
  try {
    const r = await ACC.sb.rpc('my_status'); if (r.error || !r.data) return;
    const was = ACC.status; ACC.status = r.data;
    if (r.data.banned) emit('banned');
    else if (was && was.banned) emit('unbanned');
    else if ((r.data.warnings || []).length) emit('warn');
    if (!r.data.banned && (r.data.notes || []).length) emit('notes');   // suggestion traitée par l'admin
    if (r.data.sugg_new !== undefined && r.data.sugg_new !== null) emit('admin');
  } catch (e) { /* hors ligne */ }
}

/* ---------- connexion, inscription ---------- */
let pend = null;   // inscription en attente de la confirmation de l'e-mail : on se connecte dès que c'est fait
export async function signUp({ email, password, pseudo, inLeague }) {
  const c = await ACC.sb.rpc('pseudo_check', { p: pseudo });
  if (c.data === 'format') throw new Error('Pseudo : 3 à 13 caractères (lettres, chiffres, espace, _ . -).');
  if (c.data === 'forbidden') throw new Error('Ce pseudo n’est pas autorisé : choisis-en un autre.');
  if (c.data === 'taken') throw new Error('Ce pseudo est déjà pris.');
  setClaim(true);
  const r = await ACC.sb.auth.signUp({ email, password, options: { emailRedirectTo: siteUrl(), data: { pseudo, in_league: !!inLeague, terms_v: TERMS_V } } });
  if (r.error) { setClaim(false); throw new Error(frErr(r.error)); }
  if (r.data && r.data.session) return 'in';
  if (r.data && r.data.user && r.data.user.identities && !r.data.user.identities.length) { setClaim(false); throw new Error('Un compte existe déjà avec cet e-mail : connecte-toi, ou choisis « Mot de passe oublié ? ».'); }   // Supabase ne le dit pas : aucun e-mail ne partirait
  pend = { email, password, t: Date.now() };
  return 'confirm';
}
async function pendTry() {
  if (!pend || ACC.user || Date.now() - pend.t > 3600e3) return;
  const r = await ACC.sb.auth.signInWithPassword({ email: pend.email, password: pend.password });
  if (!r.error) pend = null;
}
export async function signIn(email, password) {
  setClaim(true);
  const r = await ACC.sb.auth.signInWithPassword({ email, password });
  if (r.error) { setClaim(false); throw new Error(frErr(r.error)); }
}
export async function signInGoogle() {
  setClaim(true);
  const r = await ACC.sb.auth.signInWithOAuth({ provider: 'google', options: { redirectTo: siteUrl() } });
  if (r.error) { setClaim(false); throw new Error('Connexion Google impossible pour l’instant : utilise ton e-mail.'); }
}
export async function forgotPassword(email) {
  const r = await ACC.sb.auth.resetPasswordForEmail(email, { redirectTo: siteUrl() });
  if (r.error) throw new Error(frErr(r.error));
}
export async function setPassword(pw) { const r = await ACC.sb.auth.updateUser({ password: pw }); if (r.error) throw new Error(frErr(r.error)); }
export async function signOut() { setGuest(true); try { await ACC.sb.auth.signOut({ scope: 'local' }); } catch (e) { /* déjà déconnecté */ } clearUser(); emit('out'); }
export async function deleteAccount() {
  const r = await ACC.sb.rpc('delete_my_account'); if (r.error) throw new Error(frErr(r.error));
  await signOut();
}

/* ---------- fiche ---------- */
export async function setPseudo(p) {
  p = p.trim().replace(/\s+/g, ' ');
  if (!PSEUDO_RE.test(p)) throw new Error('Pseudo : 3 à 13 caractères (lettres, chiffres, espace, _ . -).');
  const c = await ACC.sb.rpc('pseudo_check', { p });
  if (c.data === 'forbidden') throw new Error('Ce pseudo n’est pas autorisé : choisis-en un autre.');
  if (c.data === 'taken') throw new Error('Ce pseudo est déjà pris.');
  const r = await ACC.sb.from('profiles').update({ pseudo: p }).eq('id', ACC.user.id);
  if (r.error) throw new Error(frErr(r.error));
  ACC.prof.pseudo = p; emit('profile');
}
export async function setInLeague(on) {
  const r = await ACC.sb.from('profiles').update({ in_league: !!on }).eq('id', ACC.user.id);
  if (r.error) throw new Error(frErr(r.error));
  ACC.prof.in_league = !!on; emit('profile');
}
export async function acceptTerms() { const r = await ACC.sb.rpc('accept_terms', { v: TERMS_V }); if (r.error) throw new Error(frErr(r.error)); ACC.prof.terms_v = TERMS_V; emit('profile'); }
export async function ackSuggestion(id) { try { await ACC.sb.rpc('ack_suggestion', { sid: id }); } catch (e) { /* hors ligne */ } }
export async function ackWarning(id) { await ACC.sb.rpc('ack_warning', { wid: id }); }
export async function submitAppeal(msg) { const r = await ACC.sb.rpc('submit_appeal', { msg }); if (r.error) throw new Error(frErr(r.error)); await modCheck(); }
export const rpc = async (fn, args) => { const r = await ACC.sb.rpc(fn, args); if (r.error) throw new Error(frErr(r.error)); return r.data; };

/* ---------- fin de partie ---------- */
// les faits de la partie (mode, place, adversaires, durée…) ; le serveur en déduit les points et les plafonne
export async function reportGame(info) {
  if (!ACC.on) return null;
  if (ACC.user && !(await checkSession())) return { pts: 0, why: 'other' };
  try { const r = await ACC.sb.rpc('finish_game', { p: info }); return r.error ? null : r.data; }
  catch (e) { return null; }
}
