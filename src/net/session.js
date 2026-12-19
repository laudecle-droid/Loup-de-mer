import { G, settings } from '../core/state.js';
import { MAX_PLAYERS, PH, PLAYER_DEFS, PW, STEP, VERSION } from '../core/config.js';
import { NEUTRAL } from '../input/index.js';
import { addPart } from '../engine/fx.js';
import { applyState, captureState, dec, diffState, enc, patchState } from './codec.js';
import { connectedPads, padDir, pollPads, takePad } from '../input/gamepad.js';
import { held, takeKey } from '../input/keyboard.js';
import { isTouchDevice, showTouchPad, takeTouchJump, touch, touchSeen } from '../input/touch.js';
import { makeBot } from '../bots/bots.js';
import { newRoomCode, openClient, openHost } from './transport.js';
import { rotVerts, setContactHook } from '../engine/geometry.js';
import { stepRot, updateMovers } from '../engine/world.js';
import { updatePlayer } from '../engine/player.js';
// Jeu en ligne : un joueur héberge le salon (son navigateur fait tourner la partie, bots compris),
// les autres envoient leurs commandes et reçoivent l'état ~30 fois par seconde.
// Pour que chacun sente sa propre réponse sans attendre le réseau, son personnage est simulé chez lui
// tout de suite (prédiction), puis recalé en douceur sur ce que dit l'hôte (réconciliation).

export const NET = {
  role: null,        // null (hors ligne), 'host' ou 'client'
  code: '', name: '', link: null,
  lobby: [],         // [{ peer, name }] — l'hôte en premier (peer null)
  you: 0,            // indice de mon joueur dans la partie
  status: '',        // message pour l'écran du salon
  ping: 0,           // aller-retour mesuré (ms), côté client
  onChange: () => {}, // l'interface se redessine
  mute: false,       // pas d'effets pendant la prédiction (l'hôte les envoie)
  fxOut: [],         // effets à transmettre (hôte)
  stats: { corr: [], hard: 0, starve: 0, merge: 0 },   // mesures (panneau F3, tests) : écarts de prédiction, commandes en retard
};
const SNAP_HZ = 30, KEYFRAME_EVERY = 2, INTERP = 0.06;
let lastSent = null, lastSendAt = 0, lastKeyAt = 0;
let mirror = null, snaps = [], clockOff = null, seq = 0, hist = [], pending = [], acc = 0, pingAt = 0;
let hooks = { startLocal: null, endLocal: null, toLobby: null, toMenu: null };   // fournis par le jeu et l'interface (évite les dépendances circulaires au chargement)
export function setNetHooks(h) { Object.assign(hooks, h); }

/* ---------- contrôleurs ---------- */
// sur sa propre machine en ligne : tous les appareils pilotent le même personnage
export function onlineController() {
  return {
    kind: 'online',
    sample() {
      pollPads();
      const k0 = PLAYER_DEFS[0].keys, k1 = PLAYER_DEFS[1].keys;
      let dir = (held[k0.right] || held[k1.right] ? 1 : 0) - (held[k0.left] || held[k1.left] ? 1 : 0);
      for (const i of connectedPads()) dir = dir || padDir(i);
      dir = dir || ((touch.right ? 1 : 0) - (touch.left ? 1 : 0));
      let jump = takeKey(k0.jump) | takeKey(k1.jump) | takeTouchJump();
      for (const i of connectedPads()) jump |= takePad(i, 'jump');
      return { dir: Math.sign(dir), jump: !!jump };
    },
  };
}
// chez l'hôte : un joueur distant joue les commandes reçues, une par pas de simulation
function remoteController() {
  return {
    kind: 'net', q: [], last: NEUTRAL, ack: 0, debt: 0, saved: null, rtt: 0.1,
    sample(p) {
      // les commandes en retard sont toutes arrivées : on remet le joueur où il était avant d'avoir été deviné
      // et on rejoue ses vraies commandes (un saut fait juste au bord d'une plateforme n'est plus perdu)
      if (this.debt > 0 && this.q.length >= this.debt) {
        if (this.saved && !p.travel && !this.saved.travel) {
          // touché pendant les pas devinés (gel ou protection remis à neuf) : on garde ce nouvel état
          const fr = p.frozenT, im = p.immuneT, fresh = fr > this.saved.frozenT - this.debt * STEP + 0.02 || im > this.saved.immuneT - this.debt * STEP + 0.02;
          Object.assign(p, this.saved); if (fresh) { p.frozenT = fr; p.immuneT = im; }
          NET.mute = true;
          for (let k = 0; k < this.debt; k++) { const d = this.q.shift(); p.cmd = { dir: d.dir, jump: d.jump }; updatePlayer(p, STEP); this.ack = d.seq; this.last = d; }
          NET.mute = false; NET.stats.replay = (NET.stats.replay || 0) + 1;
        } else {   // trop ancien ou téléporté entre-temps : on saute ces commandes en gardant un éventuel saut
          NET.stats.skip = (NET.stats.skip || 0) + 1;
          let jump = false; for (let k = 0; k < this.debt; k++) { const d = this.q.shift(); this.ack = d.seq; this.last = d; jump = jump || d.jump; }
          if (jump) this.q.unshift(Object.assign({}, this.q.shift() || this.last, { jump: true }));
        }
        this.debt = 0; this.saved = null;
      }
      const c = this.debt > 0 ? null : this.q.shift();
      if (!c) {   // commande pas encore arrivée : on devine (même direction, jamais figé en l'air) et on retient l'état d'avant
        NET.stats.starve++;
        if (this.debt === 0) this.saved = savePhys(p);
        if (this.debt < 36) this.debt++; else this.saved = null;
        return { dir: this.last.dir, jump: false };
      }
      if (this.q.length > 360) { NET.stats.merge += this.q.length; this.q.splice(0, this.q.length - 12); }   // 3 s de retard : on lâche le passé
      this.ack = c.seq; this.last = c; return { dir: c.dir, jump: c.jump };
    },
  };
}

/* ---------- HÔTE ---------- */
export async function hostRoom(name) {
  await leave(true);
  NET.name = name; NET.status = 'Création du salon…'; NET.onChange();
  for (let tries = 0; tries < 4; tries++) {
    const code = newRoomCode();
    try {
      NET.link = await openHost(code, { onPeer: () => {}, onData: hostData, onLeave: hostLeave, onError: t => { NET.status = t; NET.onChange(); } });
      NET.role = 'host'; NET.code = code; NET.lobby = [{ peer: null, name }]; NET.status = 'Salon ouvert : envoie le code à tes amis. Garde cet onglet ouvert et visible : la partie tourne chez toi.';
      NET.onChange(); return true;
    } catch (e) { NET.status = e.message; if (!/pris/.test(e.message)) break; }
  }
  NET.onChange(); return false;
}
function lobbyMsg() { return { t: 'lobby', players: NET.lobby.map(l => l.name), settings: pickSettings(), code: NET.code }; }
export function pickSettings() { const { mode, map, duration, epRound, bots, botLevel } = settings; return { mode, map, duration, epRound, bots, botLevel }; }
// en ligne, tout le monde roule avec la sensibilité de l'hôte : sinon l'invité prédit ses déplacements autrement et il est recalé sans cesse
export function hostBroadcastLobby() { if (NET.role === 'host') { NET.link.broadcast(lobbyMsg()); NET.onChange(); } }
function hostData(peer, m) {
  if (m.t === 'hello') {
    const inGame = G && G.net && G.state !== 'over';
    const why = m.v !== VERSION ? `Versions différentes (salon v${VERSION}, toi v${m.v}) : recharge la page.` : NET.lobby.length >= MAX_PLAYERS ? 'Le salon est complet.' : inGame ? 'Une partie est en cours, réessaie à la fin.' : null;
    if (why) { NET.link.send(peer, { t: 'refuse', why }); setTimeout(() => NET.link.drop(peer), 300); return; }
    NET.lobby.push({ peer, name: String(m.name || 'Joueur').slice(0, 12) });
    NET.link.send(peer, { t: 'welcome', code: NET.code });
    hostBroadcastLobby(); return;
  }
  if (m.t === 'in' && G && G.net) { const p = G.players.find(q => q.peer === peer); if (p && p.ctrl && p.ctrl.kind === 'net') for (const [s, d, j] of m.s) p.ctrl.q.push({ seq: s, dir: d, jump: !!j }); return; }
  if (m.t === 'ping') {
    NET.link.send(peer, { t: 'pong', c: m.c });
    const p = G && G.net ? G.players.find(q => q.peer === peer) : null;
    if (p && p.ctrl && p.ctrl.kind === 'net' && m.r > 0) p.ctrl.rtt = Math.min(0.5, m.r / 1000);
    return;
  }
}
function hostLeave(peer) {
  const i = NET.lobby.findIndex(l => l.peer === peer); if (i < 0) return;
  const who = NET.lobby[i].name; NET.lobby.splice(i, 1);
  if (G && G.net) {   // en pleine partie, un bot reprend sa place
    const p = G.players.find(q => q.peer === peer);
    if (p) { makeBot(p); G.banner = { text: `${who} est parti : un bot le remplace`, t: 2 }; }
  }
  hostBroadcastLobby();
}
// lance la partie : l'hôte est J1, les invités suivent, les bots complètent
export function hostStart() {
  if (NET.role !== 'host') return;
  const humans = NET.lobby.length;
  settings.players = Math.min(MAX_PLAYERS, humans + (settings.bots || 0));
  settings.bots = settings.players - humans; settings.format = 'single'; settings.seed = undefined;
  hooks.startLocal();
  G.net = { role: 'host' };
  G.players.forEach((p, i) => {
    const l = NET.lobby[i];
    if (l) { p.name = l.name; p.peer = l.peer; p.ctrl = l.peer ? remoteController() : onlineController(); }
  });
  showTouchPad(isTouchDevice() || touchSeen, true);
  hostContacts(true);
  lastSent = null; lastSendAt = 0; NET.fxOut = []; NET.stats = { corr: [], hard: 0, starve: 0, merge: 0 };
  G.netSens = settings.sens;
  const base = { t: 'start', settings: Object.assign(pickSettings(), { players: settings.players, bots: settings.bots }), seed: G.seed, names: G.players.map(p => p.name), sens: settings.sens };
  NET.lobby.forEach((l, i) => { if (l.peer) NET.link.send(l.peer, Object.assign({ you: i }, base)); });
}
// appelé à chaque image chez l'hôte : instantané ~30 fois par seconde
export function hostTick(now) {
  if (NET.role !== 'host' || !G || !G.net || now - lastSendAt < 1000 / SNAP_HZ) return;
  lastSendAt = now;
  if (now - lastKeyAt > KEYFRAME_EVERY * 1000) { lastSent = null; lastKeyAt = now; }   // image complète de temps en temps
  const A = {}; G.players.forEach((p, i) => { if (p.ctrl && p.ctrl.kind === 'net') A[i] = p.ctrl.ack; });
  // datés sur l'horloge de la simulation (et non de l'écran) : les autres joueurs restent fluides chez les invités même si l'hôte hoquette
  const cur = captureState({ ck: +(G.simT || 0).toFixed(4), A });
  const d = diffState(lastSent, cur); lastSent = cur;
  if (NET.fxOut.length) { d.F = NET.fxOut; NET.fxOut = []; }
  // invité dont les commandes sont en retard : sa vraie position (avant les pas devinés par l'hôte), pour sa prédiction
  const B = {}; let anyB = false;
  G.players.forEach((p, i) => { const c = p.ctrl; if (c && c.kind === 'net' && c.debt > 0 && c.saved) { const o = {}; for (const k of PHYS) o[k] = enc(c.saved[k]); B[i] = o; anyB = true; } });
  const msg = { t: 'snap', d }; if (anyB) msg.B = B;
  NET.link.broadcast(msg);
}
export function hostEnd(text) { if (NET.role === 'host' && G && G.net) { hostTick(Infinity); NET.link.broadcast({ t: 'end', text }); } }
export function hostToLobby() { if (NET.role === 'host') { NET.link.broadcast({ t: 'tolobby' }); hostBroadcastLobby(); } }
// effets visuels créés chez l'hôte : recopiés chez les invités
export function recordFx(o) {
  if (NET.role !== 'host' || !G || !G.net || NET.fxOut.length > 60) return;
  const c = {}; for (const k in o) c[k] = typeof o[k] === 'number' ? Math.round(o[k] * 100) / 100 : o[k];
  NET.fxOut.push(c);
}

/* ---------- INVITÉ ---------- */
export async function joinRoom(code, name) {
  await leave(true);
  code = code.trim().toUpperCase(); NET.name = name; NET.status = 'Connexion au salon ' + code + '…'; NET.onChange();
  try {
    NET.link = await openClient(code, { onData: clientData, onLeave: () => { if (NET.role === 'client') { NET.status = "L'hôte a fermé le salon."; NET.role = null; NET.link = null; hooks.toMenu && hooks.toMenu(NET.status); } }, onError: t => { NET.status = t; NET.onChange(); } });
  } catch (e) { NET.status = e.message; NET.onChange(); return false; }
  NET.role = 'client'; NET.code = code;
  NET.link.send({ t: 'hello', name, v: VERSION });
  return true;
}
function clientData(_, m) {
  if (m.t === 'refuse') { NET.status = m.why; leave(true); NET.onChange(); return; }
  if (m.t === 'welcome') { NET.status = "Connecté : en attente du lancement par l'hôte."; NET.onChange(); return; }
  if (m.t === 'lobby') { NET.lobby = m.players.map(n => ({ name: n })); NET.remoteSettings = m.settings; NET.onChange(); return; }
  if (m.t === 'start') { clientStart(m); return; }
  if (m.t === 'snap') { clientSnap(m.d, m.B); return; }
  if (m.t === 'end') { if (G && G.net) hooks.endLocal(m.text); return; }
  if (m.t === 'tolobby') { hooks.toLobby && hooks.toLobby(); return; }
  if (m.t === 'pong') { NET.ping = Math.round(performance.now() - m.c); return; }
}
function clientStart(m) {
  Object.assign(settings, m.settings); settings.format = 'single'; settings.seed = m.seed;
  hooks.startLocal();
  settings.seed = undefined;
  G.net = { role: 'client' };
  G.netSens = m.sens;
  NET.you = m.you;
  G.players.forEach((p, i) => { p.name = m.names[i] || p.name; p.ctrl = i === m.you ? onlineController() : null; p.cmd = NEUTRAL; p.bot = null; });
  G.bots = false;
  showTouchPad(isTouchDevice() || touchSeen, true);
  mirror = null; snaps = []; clockOff = null; seq = 0; hist = []; pending = []; acc = 0;
  NET.stats = { corr: [], hard: 0, starve: 0, merge: 0 };
}
function clientSnap(d, B) {
  if (!G || !G.net) return;
  if (!mirror && !d.full) return;   // instantané partiel avant la première image complète (partie précédente, paquet en avance) : on attend
  mirror = patchState(mirror, d);
  if (!mirror.P) { mirror = null; return; }
  const now = performance.now() / 1000, off = mirror.ck - now;
  clockOff = clockOff === null ? off : Math.min(off, clockOff + 0.002);   // l'écart le plus favorable, qui dérive doucement
  snaps.push({ ck: mirror.ck, s: mirror }); if (snaps.length > 30) snaps.shift();
  if (d.F) for (const o of d.F) addPart(Object.assign({}, o));
  // ma position : celle de l'hôte, puis on rejoue mes commandes qu'il n'a pas encore reçues
  const me = G.players[NET.you];
  if (!me) return;
  const ack = mirror.A && mirror.A[NET.you] !== undefined ? mirror.A[NET.you] : 0;
  const ox = me.x, oy = me.y;
  applyState(mirror, null);   // l'état le plus récent (y compris le mien, recalé)
  // l'hôte attend encore certaines de mes commandes et m'a fait avancer en devinant : je repars de ma vraie position
  if (B && B[NET.you]) { const o = B[NET.you]; for (const k in o) me[k] = dec(o[k]); }
  if (G.rot) rotVerts(G.rot);
  hist = hist.filter(h => h.seq > ack);
  if (G.state === 'play' || G.state === 'countdown') {
    NET.mute = true;
    for (const h of hist) { me.cmd = { dir: h.dir, jump: h.jump }; clientWorld(me); updatePlayer(me, STEP); }
    NET.mute = false;
  }
  const dx = ox - me.x, dy = oy - me.y;   // écart avec ce que j'affichais : rattrapé en douceur
  const st = NET.stats; st.corr.push(Math.round(Math.hypot(dx, dy) * 10) / 10); if (st.corr.length > 300) st.corr.shift(); if (!(Math.abs(dx) < 48 && Math.abs(dy) < 48)) st.hard++;
  if (Math.abs(dx) < 48 && Math.abs(dy) < 48) { me.vox = (me.vox || 0) + dx; me.voy = (me.voy || 0) + dy; } else me.vox = me.voy = 0;
}
// chez l'invité : plateformes mobiles et carré tournant avancent aussi chez lui, au rythme de sa prédiction,
// et portent son personnage comme chez l'hôte (sinon il glissait puis était recalé à chaque instantané)
function clientWorld(me) {
  if (G.movers && G.movers.length) updateMovers(STEP, [me], false);
  if (G.rot) stepRot(STEP, [me]);
}
// les autres sont affichés un peu dans le passé : s'ils se tiennent sur une plateforme mobile ou sur le carré,
// on les recale sur la position actuelle de ce support, pour qu'ils ne flottent pas à côté
function onSupport(p, pa, pb, k, a, b) {
  const g = pb.ground; if (!g) return;
  if (g.rot && G.rot && a.s.R !== undefined && b.s.R !== undefined) {
    const R = G.rot, ang = a.s.R + (b.s.R - a.s.R) * k, d = R.ang - ang, c = Math.cos(d), s = Math.sin(d);
    const fx = p.x + PW / 2 - R.cx, fy = p.y + PH - R.cy; p.x = R.cx + fx * c - fy * s - PW / 2; p.y = R.cy + fx * s + fy * c - PH; return;
  }
  const so = g.s && g.s.$s !== undefined ? G.solids[g.s.$s] : null, mi = so && G.movers ? G.movers.indexOf(so) : -1;
  if (mi < 0) return;
  const ma = a.s.M[mi], mb = b.s.M[mi]; if (!ma || !mb) return;
  p.x += so.x - (ma.x + (mb.x - ma.x) * k); p.y += so.y - (ma.y + (mb.y - ma.y) * k);
}
// à chaque image chez l'invité, à la place de la simulation complète
export function clientFrame(dt) {
  if (!G || !G.net || !NET.link) return;
  const me = G.players[NET.you];
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 12) {
    acc -= STEP; n++;
    if (G.state !== 'play' && G.state !== 'countdown') continue;
    const c = me.ctrl.sample(me); seq++;
    hist.push({ seq, dir: c.dir, jump: c.jump }); pending.push([seq, c.dir, c.jump ? 1 : 0]);
    me.cmd = c; NET.mute = true; clientWorld(me); updatePlayer(me, STEP); NET.mute = false;
  }
  if (n >= 12) acc = 0;
  if (pending.length) { NET.link.send({ t: 'in', s: pending }); pending = []; }
  if (hist.length > 600) hist.splice(0, hist.length - 600);
  // les autres : affichés un peu dans le passé, entre deux instantanés (mouvement régulier)
  if (snaps.length >= 2 && clockOff !== null) {
    const rt = performance.now() / 1000 + clockOff - INTERP;
    let i = snaps.length - 1; while (i > 0 && snaps[i - 1].ck > rt) i--;
    // au-delà du dernier instantané (paquet en retard), on prolonge le mouvement au plus 50 ms au lieu de figer puis sauter
    const a = snaps[Math.max(0, i - 1)], b = snaps[i], gap = b.ck - a.ck, k = gap > 0 ? Math.max(0, Math.min(1 + Math.min(0.05, Math.max(0, rt - b.ck)) / gap, (rt - a.ck) / gap)) : 1;
    const jump = 1500 * Math.max(gap, 0.033) + 24;   // plus loin que ce qu'on parcourt dans l'intervalle : téléportation
    G.players.forEach((p, j) => {
      if (p === me) return;
      const pa = a.s.P[j], pb = b.s.P[j]; if (!pa || !pb) return;
      if (Math.abs(pb.x - pa.x) > jump || Math.abs(pb.y - pa.y) > jump || pb.travel || pa.travel) { p.x = pb.x; p.y = pb.y; }
      else { p.x = pa.x + (pb.x - pa.x) * k; p.y = pa.y + (pb.y - pa.y) * k; onSupport(p, pa, pb, k, a, b); }
    });
  }
  const f = Math.exp(-dt * 14); if (me) { me.vox = (me.vox || 0) * f; me.voy = (me.voy || 0) * f; }
  if (G.state === 'pause') G.banner = { text: "Pause (l'hôte)", t: 0.2 };
  const now = performance.now(); if (now - pingAt > 1000) { pingAt = now; NET.link.send({ t: 'ping', c: now, r: NET.ping || 0 }); }
}
// à l'affichage : mon personnage décalé du reste de rattrapage
export function withMyOffset(draw) {
  const me = G && G.net && G.net.role === 'client' ? G.players[NET.you] : null;
  if (!me || (!me.vox && !me.voy)) return draw();
  me.x += me.vox; me.y += me.voy;
  try { draw(); } finally { me.x -= me.vox; me.y -= me.voy; }
}

// état physique d'un joueur (pour le rejouer quand ses commandes arrivent en retard)
const PHYS = ['x', 'y', 'vx', 'vy', 'mvx', 'kbVx', 'onGround', 'ground', 'coyote', 'jumpBuf', 'launchT', 'launchVx', 'face', 'walkT', 'squash', 'zipCD', 'travel', 'hidden', 'frozenT', 'immuneT'];
function savePhys(p) { const o = {}; for (const k of PHYS) o[k] = p[k]; return o; }

/* ---------- contacts compensés (hôte) ----------
 * Un invité voit les autres avec un retard (aller-retour + interpolation) : il touche un joueur à l'écran,
 * mais chez l'hôte ce joueur est déjà plus loin. On garde 0,5 s de positions et, pour un contact qui
 * concerne un invité, on compare aussi avec la position que cet invité avait sous les yeux. */
const HIST = 60, trail = new Map();
export function hostRecord() {
  for (const p of G.players) { let t = trail.get(p); if (!t) trail.set(p, t = []); t.push(p.x, p.y); if (t.length > HIST * 2) t.splice(0, 2); }
}
function seenBy(viewer, other) {   // position de other telle que viewer la voyait
  const t = trail.get(other); if (!t || !viewer.ctrl || viewer.ctrl.kind !== 'net') return null;
  const back = Math.min(HIST - 1, Math.round((viewer.ctrl.rtt + INTERP + 0.02) / STEP)), i = t.length / 2 - 1 - back;
  return i >= 0 ? [t[i * 2], t[i * 2 + 1]] : null;
}
const boxHit = (ax, ay, bx, by) => ax < bx + PW && ax + PW > bx && ay < by + PH && ay + PH > by;
function lagContact(a, b) {
  const sb = seenBy(a, b); if (sb && boxHit(a.x, a.y, sb[0], sb[1])) return true;
  const sa = seenBy(b, a); return !!(sa && boxHit(sa[0], sa[1], b.x, b.y));
}
export function hostContacts(on) { trail.clear(); setContactHook(on ? lagContact : null, on ? seenBy : null); }

/* ---------- commun ---------- */
export async function leave(silent) {
  const l = NET.link; NET.link = null; NET.role = null; NET.lobby = []; NET.code = '';
  if (l) try { l.close(); } catch (e) { /* déjà fermé */ }
  if (!silent) NET.onChange();
}
export const online = () => !!(G && G.net);
export const isClient = () => !!(G && G.net && G.net.role === 'client');
