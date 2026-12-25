import { canRescue, rescueClient, rescueHost } from './rescue.js';
import { iceServers } from './ice.js';
// Transport réseau : relie les navigateurs des joueurs.
//  - « peer » (par défaut) : WebRTC pair à pair grâce à PeerJS. La mise en relation passe par le serveur
//    public et gratuit de PeerJS ; ensuite les données vont directement d'un navigateur à l'autre.
//  - « local » (?net=local dans l'adresse) : deux onglets du même navigateur, sans Internet. Sert aux tests ;
//    ?lag=80 ajoute 80 ms de retard dans chaque sens pour imiter une vraie connexion.
// Interface commune :
//   openHost(code, h)   -> { send(peerId, msg), broadcast(msg), drop(peerId), close() }
//   openClient(code, h) -> { send(msg), close() }
//   h = { onPeer(peerId), onData(peerId, msg), onLeave(peerId), onError(text) }  (côté client : peerId = 'host')
const PEERJS_URL = 'https://cdn.jsdelivr.net/npm/peerjs@1.5.4/+esm';
const PREFIX = 'loupdemer-v1-';
const params = new URLSearchParams(location.search);
export const NET_KIND = params.get('net') === 'local' ? 'local' : 'peer';
const LAG = Math.max(0, Math.min(500, +params.get('lag') || 0));
// ?jit=60 : retard variable en plus (0 à 60 ms), dans l'ordre comme une vraie connexion fiable (un paquet lent retient les suivants)
const JIT = Math.max(0, Math.min(500, +params.get('jit') || 0));
let nextAt = 0;

// certains navigateurs retiennent l'échec d'un import (réseau coupé) : on redemande avec une autre adresse
export const importRetry = url => import(url).catch(() => import(`${url}${url.includes('?') ? '&' : '?'}r=${Date.now()}`));

/* ---------- PeerJS ---------- */
let PeerClass = null;
async function loadPeer() {
  if (PeerClass) return PeerClass;
  let mod; try { mod = await importRetry(PEERJS_URL); } catch (e) { throw Object.assign(new Error(peerError({ type: 'network' })), { down: true }); }
  PeerClass = mod.Peer || mod.default;
  return PeerClass;
}
const peerError = e => ({
  'peer-unavailable': 'Aucun salon avec ce code.',
  'unavailable-id': 'Ce code est déjà pris.',
  'network': 'Impossible de joindre le serveur de mise en relation.',
  'server-error': 'Le serveur de mise en relation ne répond pas.',
  'browser-incompatible': 'Ce navigateur ne gère pas le jeu en ligne.',
  'webrtc': 'Connexion impossible entre vos deux appareils.',
}[e && e.type] || `Erreur réseau (${(e && (e.type || e.message)) || e}).`);

// inscription auprès du serveur de mise en relation. Il est public et gratuit : une panne d'un instant est courante, donc trois essais
const PASSING = ['network', 'server-error', 'socket-error', 'socket-closed', 'disconnected'];
async function openPeer(Peer, id) {
  const opt = { debug: 1, config: { iceServers: iceServers() } }; let err = null;
  for (const wait of canRescue() ? [0, 1200] : [0, 1200, 3500]) {
    if (wait) await new Promise(ok => setTimeout(ok, wait));
    const p = id ? new Peer(id, opt) : new Peer(opt);
    try {
      await new Promise((ok, ko) => { const t = setTimeout(() => ko({ type: 'network' }), 7000); p.on('open', () => { clearTimeout(t); ok(); }); p.on('error', e => { clearTimeout(t); ko(e); }); });
      return p;
    } catch (e) { err = e; try { p.destroy(); } catch (x) { /* déjà détruit */ } if (!PASSING.includes(e && e.type)) break; }
  }
  throw Object.assign(new Error(peerError(err)), { down: PASSING.includes(err && err.type), none: err && err.type === 'peer-unavailable' });
}
async function peerHost(code, h) {
  const Peer = await loadPeer();
  const peer = await openPeer(Peer, PREFIX + code);
  const conns = new Map();
  peer.on('error', e => { if (!PASSING.includes(e && e.type)) h.onError(peerError(e)); });   // coupure passagère : on se réinscrit en silence (ci-dessous)
  peer.on('connection', conn => {
    const id = conn.peer, gone = c => { if (conns.get(id) === c) { conns.delete(id); h.onLeave(id); } };
    conn.on('open', () => { if (conns.has(id)) return; conns.set(id, conn); h.onPeer(id); });
    conn.on('data', d => { if (conns.get(id) !== conn) return; try { h.onData(id, typeof d === 'string' ? JSON.parse(d) : d); } catch (e) { console.error(e); } });
    conn.on('close', () => gone(conn)); conn.on('error', () => gone(conn));
  });
  // perte du serveur de mise en relation (veille de l'ordinateur, panne) : les parties en cours continuent. On se réinscrit, de moins en moins vite
  let back = 0, timer = 0;
  peer.on('open', () => { back = 0; });
  peer.on('disconnected', () => { clearTimeout(timer); timer = setTimeout(() => { if (!peer.destroyed && peer.disconnected) try { peer.reconnect(); } catch (e) { /* déjà détruit */ } }, Math.min(30000, 500 * 2 ** back++)); });
  // téléphone sorti de veille : on se réinscrit tout de suite, sinon les amis voient le salon mais ne peuvent plus y entrer
  // (après une vraie pause, la prise est souvent morte sans le savoir : on la refait. Les parties en cours n'en dépendent pas)
  let hid = 0; const wake = () => { if (document.hidden) { hid = Date.now(); return; } if (hid && Date.now() - hid > 8000 && !peer.destroyed && !peer.disconnected) try { peer.disconnect(); } catch (e) { /* déjà coupée */ } hid = 0; if (!peer.destroyed && peer.disconnected) { back = 0; clearTimeout(timer); try { peer.reconnect(); } catch (e) { /* déjà détruit */ } } }; document.addEventListener('visibilitychange', wake); addEventListener('online', wake);
  return {
    send(id, msg) { const c = conns.get(id); if (c && c.open) c.send(JSON.stringify(msg)); },
    broadcast(msg) { const s = JSON.stringify(msg); for (const c of conns.values()) if (c.open) c.send(s); },
    drop(id) { const c = conns.get(id); if (c) c.close(); },
    has: id => conns.has(id),
    close() { document.removeEventListener('visibilitychange', wake); removeEventListener('online', wake); clearTimeout(timer); for (const c of [...conns.values()]) c.close(); peer.destroy(); },
  };
}
async function peerClient(code, h) {
  const Peer = await loadPeer();
  const peer = await openPeer(Peer);
  // deux essais : une première négociation ratée (réseau mobile qui change d'adresse, relais lent) passe souvent au second
  let conn = null, lastErr = null;
  for (let attempt = 0; attempt < 2 && !conn && !h.over(); attempt++) {
    const c = peer.connect(PREFIX + code, { reliable: true, serialization: 'raw' });
    try {
      await new Promise((ok, ko) => {
        const t = setTimeout(() => ko(Object.assign(new Error('Le salon ne répond pas.'), { link: true })), 20000);
        c.on('open', () => { clearTimeout(t); ok(); });
        c.on('error', () => { clearTimeout(t); ko(Object.assign(new Error(peerError({ type: 'webrtc' })), { link: true })); });
        peer.on('error', e => { clearTimeout(t); ko(Object.assign(new Error(peerError(e)), { link: e && e.type === 'webrtc', none: e && e.type === 'peer-unavailable', down: e && PASSING.includes(e.type) })); });
      });
      conn = c;
    } catch (e) { lastErr = e; try { c.close(); } catch (x) { /* déjà fermée */ } if (!e.link) break; }   // code inconnu, serveur injoignable… : inutile de réessayer
  }
  if (!conn) { peer.destroy(); throw lastErr || new Error('abandon'); }
  conn.on('data', d => { try { h.onData('host', typeof d === 'string' ? JSON.parse(d) : d); } catch (e) { console.error(e); } });
  conn.on('close', () => h.onLeave('host'));
  peer.on('error', e => h.onError(peerError(e)));
  return { send(msg) { if (conn.open) conn.send(JSON.stringify(msg)); }, close() { conn.close(); peer.destroy(); } };
}

/* ---------- local (tests) ---------- */
function localChannel(code, me, onMsg) {
  const bc = new BroadcastChannel('ldm-' + code);
  bc.onmessage = e => { const m = e.data; if (m.to === me) onMsg(m); };
  let closed = false;
  const post = m => { if (!closed) bc.postMessage(JSON.parse(JSON.stringify(m))); };
  // copie faite à l'envoi (comme une vraie connexion) : un objet modifié ensuite ne doit pas changer le message en route
  const later = m => { const c = JSON.parse(JSON.stringify(m)), now = performance.now(); nextAt = Math.max(nextAt, now + LAG + Math.random() * JIT); setTimeout(() => post(c), nextAt - now); };
  return { post: m => (LAG || JIT) && m.kind !== 'bye' ? later(m) : post(m), close: () => { setTimeout(() => { closed = true; bc.close(); }, LAG + 50); } };
}
async function localHost(code, h) {
  const peers = new Set();
  const ch = localChannel(code, 'host', m => {
    if (m.kind === 'hello') { peers.add(m.from); ch.post({ to: m.from, from: 'host', kind: 'welcome' }); h.onPeer(m.from); }
    else if (m.kind === 'data' && peers.has(m.from)) h.onData(m.from, m.msg);
    else if (m.kind === 'bye' && peers.delete(m.from)) h.onLeave(m.from);
  });
  return {
    send(id, msg) { ch.post({ to: id, from: 'host', kind: 'data', msg }); },
    broadcast(msg) { for (const id of peers) ch.post({ to: id, from: 'host', kind: 'data', msg }); },
    drop(id) { if (peers.delete(id)) { ch.post({ to: id, from: 'host', kind: 'bye' }); h.onLeave(id); } },
    close() { for (const id of peers) ch.post({ to: id, from: 'host', kind: 'bye' }); ch.close(); },
  };
}
async function localClient(code, h) {
  const me = 'p' + Math.random().toString(36).slice(2, 8);
  let welcomed;
  const ch = localChannel(code, me, m => {
    if (m.kind === 'welcome') welcomed();
    else if (m.kind === 'data') h.onData('host', m.msg);
    else if (m.kind === 'bye') h.onLeave('host');
  });
  await new Promise((ok, ko) => { welcomed = ok; setTimeout(() => ko(new Error('Aucun salon avec ce code.')), 2500); ch.post({ to: 'host', from: me, kind: 'hello' }); });
  return { send(msg) { ch.post({ to: 'host', from: me, kind: 'data', msg }); }, close() { ch.post({ to: 'host', from: me, kind: 'bye' }); ch.close(); } };
}

// L'hôte écoute à deux portes : le serveur public (PeerJS) et Supabase. Une seule suffit pour que le salon soit ouvert.
async function doors(code, h) {
  const B = rescueHost(code, h); let A = null;
  try { A = await peerHost(code, h); } catch (e) { if (!e.down) { B.close(); throw e; } try { await B.ready; } catch (x) { B.close(); throw e; } }
  const all = A ? [A, B] : [B], of = id => all.find(l => l.has(id)) || all[0];
  return { send: (id, m) => of(id).send(id, m), broadcast: m => all.forEach(l => l.broadcast(m)), drop: id => of(id).drop(id), slowFor: id => B.slowFor(id), close: () => all.forEach(l => l.close()) };
}
const HOST_HINT = ' L’hôte doit garder la page du jeu ouverte à l’écran : s’il la quitte pour envoyer le code, son téléphone la met en pause.';
// L'invité frappe aux deux portes : la première qui s'ouvre gagne, l'autre est abandonnée sans bruit
async function knock(code, h) {
  let win = null, none = false;
  const via = k => ({ over: () => !!win && win !== k, onData: (...a) => { if (win === k) h.onData(...a); }, onLeave: (...a) => { if (win === k) h.onLeave(...a); }, onError: t => { if (win === k) h.onError(t); }, onStep: t => { if (!win && h.onStep) h.onStep(t); } });
  const take = (k, p) => p.then(l => { if (win) { l.close(); throw new Error('abandon'); } win = k; return l; });
  const A = take('A', peerClient(code, via('A'))); A.catch(e => { none = !!e.none; });
  if (!canRescue()) await new Promise(ok => setTimeout(ok, 1500));   // Supabase finit peut-être de se charger
  // code inconnu du serveur public : on frappe encore un moment à l'autre porte (hôte en pause, ou PeerJS en panne chez lui), mais moins longtemps
  const B = canRescue() ? take('B', rescueClient(code, via('B'), () => none ? 24000 : 60000)) : Promise.reject(new Error('')); B.catch(() => {});
  try { return await Promise.any([A, B]); }
  catch (e) { win = 'aucun'; const [a, b] = e.errors, m = none && !b.heard ? 'Aucun salon ouvert avec ce code : vérifie-le.' : b.message || a.message; throw Object.assign(new Error(m + (b.heard ? ' Essayez tous les deux en Wi-Fi, ou par le partage de connexion de l’hôte.' : a.down && !b.message ? '' : HOST_HINT)), { none, down: a.down }); }
}
export const openHost = (code, h) => NET_KIND === 'local' ? localHost(code, h) : doors(code, h);
export const openClient = (code, h) => NET_KIND === 'local' ? localClient(code, h) : knock(code, h);
// code de salon : 5 lettres sans ambiguïté (pas de O/0, I/1…)
export function newRoomCode() { const A = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789'; let s = ''; for (let i = 0; i < 5; i++) s += A[Math.floor(Math.random() * A.length)]; return s; }
