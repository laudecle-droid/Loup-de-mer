import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { MAX_PLAYERS, PH, PLAYER_DEFS, PW, STEP, VERSION } from '../core/config.js';
import { MODES } from '../modes/index.js';
import { NEUTRAL, makeController } from '../input/index.js';
import { SEA, myLook } from '../account/season.js';
import { addPart } from '../engine/fx.js';
import { applyState, captureState, dec, diffState, enc, patchState } from './codec.js';
import { charged } from '../input/charge.js';
import { connectedPads, padAct, padDir, pollPads, takePad } from '../input/gamepad.js';
import { dressGame, fetchWorn, wornList, wornOf } from '../cosmetics/looks.js';
import { held, keyAct, takeKey } from '../input/keyboard.js';
import { isTouchDevice, showTouchPad, takeTouchJump, touch, touchAct, touchSeen } from '../input/touch.js';
import { makeBot } from '../bots/bots.js';
import { newRoomCode, openClient, openHost } from './transport.js';
import { rankOf, tourRecord } from '../game/game.js';
import { rotVerts, setContactHook } from '../engine/geometry.js';
import { safeMsg, safeNum } from '../core/util.js';
import { saveRoom } from '../core/storage.js';
import { stepRot, updateMovers } from '../engine/world.js';
import { updatePlayer } from '../engine/player.js';
import { verNum } from '../ui/install.js';
// Jeu en ligne : un joueur héberge le salon (son navigateur fait tourner la partie, bots compris),
// les autres envoient leurs commandes et reçoivent l'état ~30 fois par seconde.
// Pour que chacun sente sa propre réponse sans attendre le réseau, son personnage est simulé chez lui
// tout de suite (prédiction), puis recalé en douceur sur ce que dit l'hôte (réconciliation).

export const NET = {
  role: null,        // null (hors ligne), 'host' ou 'client'
  onDance: () => {}, wear: [],   // danse reçue au salon ; tenues de la partie en cours
  code: '', name: '', link: null,
  lobby: [],         // [{ peer, name, token, ready, where, away }] — l'hôte en premier (peer null) ; where : 'lobby', 'game' ou 'end'
  token: '',         // identifiant de ce joueur pour le salon : permet de reprendre sa place après une coupure
  go: 0,             // compte à rebours avant le lancement (tout le monde est prêt)
  you: 0,            // indice de mon joueur (le principal) dans la partie
  mine: [],          // tous mes joueurs (principal, puis ceux ajoutés sur mon écran)
  ticket: null,      // ticket de points de la partie en cours (ouvert par l'hôte, voir account/report.js)
  lastRank: null,    // classement envoyé par l'hôte à la fin : [[indice, place, victoire]…]
  onTicket: null,    // chez l'invité : appelé quand l'hôte envoie le ticket
  me: 0,             // ma place dans la liste du salon
  status: '',        // message pour l'écran du salon
  ping: 0,           // aller-retour mesuré (ms), côté client
  onChange: () => {}, // l'interface se redessine
  specs: [],         // hôte : spectateurs [{ peer, name }], sans place dans la partie
  joining: false,   // connexion au salon d'un autre en cours
  watchers: 0,       // chez les invités : nombre de spectateurs
  watch: false, watchName: '', own: null,   // je regarde seulement : chez qui, et mes propres réglages à remettre ensuite
  mute: false,       // pas d'effets pendant la prédiction (l'hôte les envoie)
  fxOut: [],         // effets à transmettre (hôte)
  stats: { corr: [], hard: 0, starve: 0, merge: 0 },   // mesures (panneau F3, tests) : écarts de prédiction, commandes en retard
};
const SNAP_HZ = 30, KEYFRAME_EVERY = 2, INTERP = 0.06, SLOW = 0.1;   // SLOW : retard d'affichage en plus quand on passe par le serveur (paquets toutes les 0,1 s)
let lastSent = null, lastSendAt = 0, lastKeyAt = 0;
let mirror = null, snaps = [], clockOff = null, seqs = [], hists = [], acc = 0, pingAt = 0;   // seqs/hists : un par joueur local de l'invité
// enregistrement de la partie pour la revoir (src/ui/replay.js) : le départ et les instantanés, tels qu'un spectateur les recevrait
export const TAPE = { start: null, snap: null };
const recStart = m => { if (TAPE.start && !NET.watch) TAPE.start(m); };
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
      let act = Math.max(keyAct(k0.act), keyAct(k1.act), touchAct()); for (const i of connectedPads()) act = Math.max(act, padAct(i));
      return { dir: Math.sign(dir), jump: !!jump, act };
    },
    hold: () => charged([PLAYER_DEFS[0].keys.act, PLAYER_DEFS[1].keys.act, 'touch', ...connectedPads().map(i => `p${i}`)]),
  };
}
// plusieurs joueurs sur le même appareil en ligne : chacun ses commandes (comme sur la carte de préparation :
// clavier avec ses touches, manette, tactile) ; seul, on garde onlineController (tout pilote le même personnage)
export function localController(k, n) {
  if (n <= 1) return onlineController();
  let dev = (settings.devices && settings.devices[k]) || 'kb';
  if (dev === 'bot') dev = 'kb';
  return makeController(dev, { keys: PLAYER_DEFS[k].keys });
}
// joueurs d'un appareil dans le salon : son joueur principal, puis ceux ajoutés sur le même écran
export const devicePlayers = l => [l.name, ...(l.extra || [])];
export const humansIn = list => list.reduce((a, l) => a + devicePlayers(l).length, 0);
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
          for (let k = 0; k < this.debt; k++) { const d = this.q.shift(); p.cmd = { dir: d.dir, jump: d.jump, act: d.act }; updatePlayer(p, STEP); this.ack = d.seq; this.last = d; }
          NET.mute = false; NET.stats.replay = (NET.stats.replay || 0) + 1;
        } else {   // trop ancien ou téléporté entre-temps : on saute ces commandes en gardant un éventuel saut
          NET.stats.skip = (NET.stats.skip || 0) + 1;
          let jump = false; for (let k = 0; k < this.debt; k++) { const d = this.q.shift(); this.ack = d.seq; this.last = d; jump = jump || d.jump; if (d.act) p.actQ = d.act; }
          if (jump) this.q.unshift(Object.assign({}, this.q.shift() || this.last, { jump: true }));
        }
        this.debt = 0; this.saved = null;
      }
      const c = this.debt > 0 ? null : this.q.shift();
      if (!c) {   // commande pas encore arrivée : on devine (même direction, jamais figé en l'air) et on retient l'état d'avant
        NET.stats.starve++;
        if (this.debt === 0) this.saved = savePhys(p);
        if (this.debt < 36) this.debt++; else this.saved = null;
        // plus de 0,3 s sans nouvelles (onglet caché, réseau coupé) : il s'arrête au lieu de courir sans fin
        return { dir: this.debt >= 36 ? 0 : this.last.dir, jump: false };
      }
      if (this.q.length > 360) { NET.stats.merge += this.q.length; const d = this.q.splice(0, this.q.length - 12).find(d => d.act); if (d) p.actQ = d.act; }   // 3 s de retard : on lâche le passé
      this.ack = c.seq; this.last = c; return { dir: c.dir, jump: c.jump, act: c.act };
    },
  };
}

/* ---------- HÔTE ---------- */
const newToken = () => Math.random().toString(36).slice(2, 10) + Date.now().toString(36);
// code : rouvrir le même salon (après un rechargement de la page de l'hôte) ; les invités s'y reconnectent seuls
let openSeq = 0;   // change à chaque départ : une ouverture lente ne doit pas prendre la place de ce qu'on a fait entre-temps
export async function hostRoom(name, code) {
  await leave(true); const seq = openSeq;
  NET.name = name; NET.status = code ? `Réouverture du salon ${code}…` : 'Création du salon…'; NET.onChange();
  for (let tries = 0; tries < (code ? 8 : 4); tries++) {
    const c = code || newRoomCode();
    try {
      const l = await openHost(c, { onPeer: () => {}, onData: hostData, onLeave: hostLeave, onError: t => { NET.status = t; NET.onChange(); } });
      if (seq !== openSeq) { l.close(); return false; }
      NET.link = l;
      NET.role = 'host'; NET.code = c; NET.token = newToken(); NET.go = 0;
      NET.lobby = [{ peer: null, name, token: NET.token, ready: false, where: 'lobby' }];
      NET.status = '';
      saveRoom({ role: 'host', code: c, name });
      NET.onChange(); return true;
    } catch (e) {
      if (seq !== openSeq) return false;
      NET.status = e.message; if (!/pris/.test(e.message)) break;
      if (code) await new Promise(ok => setTimeout(ok, 4000));   // l'ancien salon n'est pas encore libéré
    }
  }
  NET.onChange(); return false;
}
function lobbyMsg() { return { t: 'lobby', players: NET.lobby.map(l => ({ name: l.name, extra: l.extra || [], ready: !!l.ready, where: l.where, away: !!l.away, worn: (l === NET.lobby[0] ? myLook() : l.worn) || undefined })), settings: pickSettings(), code: NET.code, go: Math.ceil(NET.go), eyes: NET.specs.length }; }
// joueurs présents dans le salon (pas ceux qui se reconnectent)
// tenues et couleurs de la partie, décidées par l'hôte
const wearMsg = () => ({ wear: NET.wear || [], cols: G.players.map(p => [p.color, p.dark]) });
export const activeLobby = () => NET.lobby.filter(l => !l.away);
// l'hôte a changé un réglage : chacun doit reconfirmer « Prêt »
export function hostResetReady() { for (const l of NET.lobby) l.ready = false; NET.go = 0; clearInterval(goTimer); }
// tout le monde est dans le salon et prêt (et assez de joueurs) : compte à rebours de 3 s, puis lancement
let goTimer = 0;
export function hostCheckGo() {
  if (NET.role !== 'host') return;
  const act = activeLobby(), md = MODES[settings.mode];
  const hum = humansIn(act), ok = !(G && G.net && G.state !== 'over') && act.length && act.every(l => l.ready && l.where === 'lobby') && hum <= Math.min(md.players.max, MAX_PLAYERS) && hum + (settings.bots || 0) >= md.players.min;
  if (!ok) { if (NET.go) { NET.go = 0; clearInterval(goTimer); } return; }
  if (NET.go) return;
  NET.go = 3; clearInterval(goTimer);
  goTimer = setInterval(() => {
    if (!NET.go || NET.role !== 'host') { clearInterval(goTimer); return; }   // annulé entre-temps
    NET.go -= 1;
    if (NET.go <= 0) { clearInterval(goTimer); NET.go = 0; hostStart(); return; }
    hostBroadcastLobby();
  }, 1000);
}
export function hostSetReady(i, on) { const l = NET.lobby[i]; if (!l) return; l.ready = !!on; if (on) l.where = 'lobby'; hostCheckGo(); hostBroadcastLobby(); }
// chacun choisit, à la fin d'une partie, de revenir au salon (ou de le quitter)
export function backToLobby() {
  if (NET.role === 'host') { const l = NET.lobby[0]; if (l) { l.where = 'lobby'; l.ready = false; } hostBroadcastLobby(); }
  else if (NET.role === 'client' && NET.link) NET.link.send({ t: 'where', w: 'lobby' });
}
// joueurs ajoutés sur cet écran (noms) : au plus 3 de plus, et 6 humains en tout dans le salon
export function setExtra(names) {
  names = names.slice(0, 3).map((n, i) => String(n || '').trim().slice(0, 13) || `${NET.name || 'Joueur'} ${i + 2}`.slice(0, 13));
  if (NET.role === 'host') { const l = NET.lobby[0]; if (!l) return; hostSetExtra(l, names); }
  else if (NET.role === 'client' && NET.link) { const me = NET.lobby[NET.me]; if (me) me.extra = names; NET.link.send({ t: 'extra', names }); NET.onChange(); }
}
function hostSetExtra(l, names) {
  const others = humansIn(NET.lobby.filter(q => q !== l && !q.away));
  l.extra = names.slice(0, Math.max(0, Math.min(3, MAX_PLAYERS - others - 1)));
  hostResetReady(); hostCheckGo(); hostBroadcastLobby();
}
export function setReady(on) {
  if (NET.role === 'host') hostSetReady(0, on);
  else if (NET.role === 'client' && NET.link) { const me = NET.lobby[NET.me]; if (me) me.ready = on; NET.link.send({ t: 'ready', on: !!on }); NET.onChange(); }
}
export function pickSettings(from = settings) { const { mode, map, duration, epRound, snowT, bots, botLevel, format } = from; return { mode, map, duration, epRound, snowT, bots, botLevel, format }; }
// chacun reçoit la liste et sa propre place (me) ; les jetons ne circulent pas
export function hostBroadcastLobby() {
  if (NET.role !== 'host') return;
  const msg = lobbyMsg();
  NET.lobby.forEach((l, i) => { if (l.peer) NET.link.send(l.peer, Object.assign({ me: i }, msg)); });
  toSpecs(Object.assign({ me: -1 }, msg));
  NET.onChange();
}

/* ---------- spectateurs (hôte) ----------
 * Ils reçoivent les mêmes instantanés que les invités, sans joueur à eux. Une partie jouée seulement sur l'écran de l'hôte
 * (seul contre des bots, par exemple) leur est transmise aussi. */
const MAX_SPECS = 6;
const toSpecs = msg => { for (const q of NET.specs) NET.link.send(q.peer, msg); };
const running = () => !!G && G.state !== 'over';
const watchStart = () => Object.assign({ watch: true, you: -1, mine: [] }, startMsg());
// une partie locale commence chez l'hôte
export function castStart() { lastSent = null; lastSendAt = 0; recStart(watchStart()); if (NET.role === 'host' && NET.specs.length && G && !G.net) { lastSent = null; lastSendAt = 0; toSpecs(watchStart()); } }
// l'hôte a quitté sa partie locale avant la fin
export function castStop() { if (NET.role === 'host' && NET.link) toSpecs({ t: 'idle' }); }
const newerGuest = m => { if (m.v !== VERSION && verNum(m.v) > verNum(VERSION) && hooks.guestNewer) hooks.guestNewer(String(m.name || 'Quelqu’un').slice(0, 13)); };
function addSpec(peer, m) {
  const why = m.v !== VERSION ? `Versions différentes (chez ton ami v${VERSION}, toi v${m.v}) : recharge la page.` : NET.specs.length >= MAX_SPECS ? `Il y a déjà ${MAX_SPECS} spectateurs.` : null;
  if (why) { NET.link.send(peer, { t: 'refuse', why, hv: VERSION }); newerGuest(m); setTimeout(() => NET.link.drop(peer), 300); return; }
  const name = String(m.name || 'Quelqu’un').slice(0, 13); NET.specs.push({ peer, name });
  NET.link.send(peer, { t: 'watching', name: NET.lobby[0] ? NET.lobby[0].name : NET.name });
  if (running()) { NET.link.send(peer, watchStart()); lastSent = null; G.banner = { text: `👁 ${name} regarde la partie`, t: 1.6 }; }
  hostBroadcastLobby();
}
function hostData(peer, m) {
  if (!m || typeof m !== 'object' || typeof m.t !== 'string') return;
  if (m.t === 'hello' && m.watch) { addSpec(peer, m); return; }
  if (m.t === 'hello') {
    const inGame = G && G.net && G.state !== 'over';
    const back = m.token ? NET.lobby.find(l => l.token === m.token && l.peer !== null) || NET.lobby.find(l => l.token === m.token && l.away) : null;
    const why = m.v !== VERSION ? `Versions différentes (salon v${VERSION}, toi v${m.v}) : recharge la page.` : !back && NET.lobby.length >= MAX_PLAYERS ? 'Le salon est complet.' : null;
    if (why) { NET.link.send(peer, { t: 'refuse', why, hv: VERSION }); newerGuest(m); setTimeout(() => NET.link.drop(peer), 300); return; }
    const name = String(m.name || 'Joueur').slice(0, 13);
    let l = back;
    if (l) { const old = l.peer; l.peer = peer; l.away = false; l.name = name; if (old && old !== peer) NET.link.drop(old); }   // il revient : il reprend sa place
    else { l = { peer, name, token: m.token || newToken(), ready: false, where: 'lobby' }; NET.lobby.push(l); }
    NET.link.send(peer, { t: 'welcome', code: NET.code, token: l.token, me: NET.lobby.indexOf(l), inGame });
    if (inGame && back && G.players.some(p => p.tok === l.token)) resumeFor(l);
    else if (l.where === 'game') l.where = 'lobby';
    hostCheckGo(); hostBroadcastLobby(); return;
  }
  if (m.t === 'ready') { const i = NET.lobby.findIndex(l => l.peer === peer); if (i > 0) hostSetReady(i, m.on); return; }
  if (m.t === 'where') { const l = NET.lobby.find(q => q.peer === peer); if (l) { l.where = m.w === 'lobby' ? 'lobby' : 'end'; l.ready = false; hostCheckGo(); hostBroadcastLobby(); } return; }
  if (m.t === 'extra') { const l = NET.lobby.find(q => q.peer === peer); if (l && Array.isArray(m.names)) hostSetExtra(l, m.names.map(n => String(n || '').slice(0, 13))); return; }
  if (m.t === 'bye') { const l = NET.lobby.find(q => q.peer === peer); if (l) l.bye = true; return; }
  // tenue d'un invité : il donne son étiquette, l'hôte lit la tenue sur le serveur (une tenue annoncée ne serait pas crue)
  if (m.t === 'tag') { const l = NET.lobby.find(q => q.peer === peer); if (l && /^[0-9a-f-]{36}$/.test(m.tag || '')) fetchWorn([m.tag], true).then(() => { l.worn = wornOf(m.tag); hostBroadcastLobby(); }); return; }
  if (m.t === 'dance') { const i = NET.lobby.findIndex(q => q.peer === peer); if (i > 0) hostDance(i); return; }
  if (m.t === 'in' && G && G.net) { const k = m.k || 0, p = G.players.find(q => q.peer === peer && (q.slot || 0) === k); if (p && p.ctrl && p.ctrl.kind === 'net') for (const [s, d, j] of m.s) p.ctrl.q.push({ seq: s, dir: d, jump: !!(j & 1), act: j >> 1 & 15 }); return; }
  if (m.t === 'ping') {
    NET.link.send(peer, { t: 'pong', c: m.c });
    if (G && G.net && m.r > 0) for (const p of G.players) if (p.peer === peer && p.ctrl && p.ctrl.kind === 'net') p.ctrl.rtt = Math.min(0.5, m.r / 1000);
    return;
  }
}
// un invité se déconnecte : s'il n'a pas dit au revoir (page quittée, téléphone en veille, réseau coupé),
// on lui garde sa place 2 min ; en pleine partie, un bot joue pour lui en attendant
const GRACE = 120000;
function hostLeave(peer) {
  const si = NET.specs.findIndex(q => q.peer === peer); if (si >= 0) { NET.specs.splice(si, 1); hostBroadcastLobby(); return; }
  const l = NET.lobby.find(q => q.peer === peer); if (!l) return;
  const ps = G && G.net ? G.players.filter(q => q.peer === peer) : [];   // tous les joueurs de cet appareil
  if (l.bye) { NET.lobby.splice(NET.lobby.indexOf(l), 1); for (const p of ps) { makeBot(p); p.peer = null; } if (ps.length) G.banner = { text: `${l.name} est parti : un bot le remplace`, t: 2 }; }
  else {
    l.away = true; l.peer = null; l.ready = false;
    for (const p of ps) { makeBot(p); p.peer = null; }
    if (ps.length) G.banner = { text: `${l.name} a perdu la connexion : un bot joue pour lui`, t: 2 };
    setTimeout(() => { if (l.away && NET.lobby.includes(l)) { NET.lobby.splice(NET.lobby.indexOf(l), 1); hostCheckGo(); hostBroadcastLobby(); } }, GRACE);
  }
  hostCheckGo(); hostBroadcastLobby();
}
// un joueur revient pendant la partie : il reprend son personnage (le bot s'arrête) et reçoit la partie en cours
function resumeFor(l) {
  const mine = G.players.map((p, i) => p.tok === l.token ? i : -1).filter(i => i >= 0); if (!mine.length) return;
  for (const i of mine) { const p = G.players[i]; p.peer = l.peer; p.bot = null; p.ctrl = remoteController(); }
  l.where = 'game';
  NET.link.send(l.peer, Object.assign({ you: mine[0], mine, resume: true }, startMsg()));
  if (NET.ticket) NET.link.send(l.peer, { t: 'tk', id: NET.ticket });
  lastSent = null;   // prochaine image complète
  G.banner = { text: `${l.name} est de retour`, t: 1.6 };
}
// en ligne, tout le monde roule avec la sensibilité de l'hôte : sinon l'invité prédit ses déplacements autrement et il est recalé sans cesse
// le tournoi en cours voyage avec chaque départ (manche, points cumulés, zones de départ…) : données simples
const startMsg = () => ({ t: 'start', settings: Object.assign(pickSettings(), { players: settings.players, bots: settings.bots }), seed: G.seed, names: G.players.map(p => p.name), sens: G.netSens, tour: TOUR ? JSON.parse(JSON.stringify(TOUR)) : null, ...wearMsg() });
// lance la partie : l'hôte est J1, les invités suivent, les bots complètent
export function hostStart() {
  if (NET.role !== 'host') return;
  NET.ticket = null; NET.lastRank = null;
  const act = activeLobby();
  // une place par joueur : chaque appareil apporte son joueur principal et ceux ajoutés sur son écran
  const slots = []; act.forEach(l => devicePlayers(l).forEach((name, k) => slots.push({ l, k, name })));
  const humans = Math.min(MAX_PLAYERS, slots.length);
  NET.go = 0; clearInterval(goTimer);
  settings.players = Math.min(MAX_PLAYERS, humans + (settings.bots || 0));
  settings.bots = settings.players - humans; settings.seed = undefined;   // le format (partie ou tournoi) est celui du chef
  NET.wear = wornList();
  hooks.startLocal();
  G.net = { role: 'host' };
  G.players.forEach((p, i) => {
    const sl = slots[i]; if (!sl || i >= humans) return;
    const l = sl.l, n = devicePlayers(l).length;
    p.name = sl.name; p.peer = l.peer; p.tok = l.token; p.slot = sl.k; p.bot = null;
    p.ctrl = l.peer ? remoteController() : localController(sl.k, n);
    l.where = 'game'; l.ready = false;
  });
  dressGame(NET.wear);
  showTouchPad(isTouchDevice() || touchSeen, true);
  hostContacts(true);
  lastSent = null; lastSendAt = 0; lastKeyAt = 0; NET.fxOut = []; NET.stats = { corr: [], hard: 0, starve: 0, merge: 0 };
  G.netSens = settings.sens;
  const base = startMsg();
  act.forEach(l => {
    if (!l.peer) return;
    const mine = slots.map((sl, i) => sl.l === l && i < humans ? i : -1).filter(i => i >= 0);
    if (mine.length) NET.link.send(l.peer, Object.assign({ you: mine[0], mine }, base));
  });
  toSpecs(watchStart()); recStart(watchStart());
  hostBroadcastLobby();
}
// appelé à chaque image chez l'hôte : instantané ~30 fois par seconde
export function hostTick(now) {
  if (!G) return; const cast = NET.role === 'host' && !!(G.net || NET.specs.length), rec = !!TAPE.snap && !NET.watch && !(G.net && NET.role !== 'host');
  if (!(cast || rec) || now - lastSendAt < 1000 / (cast ? SNAP_HZ : 15)) return;
  lastSendAt = now;
  if (now - lastKeyAt > KEYFRAME_EVERY * 1000) { lastSent = null; lastKeyAt = now; }   // image complète de temps en temps
  const A = {}; G.players.forEach((p, i) => { if (p.ctrl && p.ctrl.kind === 'net') A[i] = p.ctrl.ack; });
  // datés sur l'horloge de la simulation (et non de l'écran) : les autres joueurs restent fluides chez les invités même si l'hôte hoquette
  const cur = captureState({ ck: +(G.simT || 0).toFixed(4), A });
  const d = diffState(lastSent, cur); lastSent = cur;
  if (NET.fxOut.length) { d.F = NET.fxOut; NET.fxOut = []; }
  if (rec) TAPE.snap(d);
  if (!cast) return;
  // invité dont les commandes sont en retard : sa vraie position (avant les pas devinés par l'hôte), pour sa prédiction
  const B = {}; let anyB = false;
  G.players.forEach((p, i) => { const c = p.ctrl; if (c && c.kind === 'net' && c.debt > 0 && c.saved) { const o = {}; for (const k of PHYS) o[k] = enc(c.saved[k]); B[i] = o; anyB = true; } });
  const msg = { t: 'snap', d }; if (anyB) msg.B = B;
  if (G.net) NET.link.broadcast(msg); else toSpecs(msg);
}
export function hostEnd(text) {
  if (NET.role !== 'host' || !G) return;
  if (!G.net) {   // partie sur l'écran de l'hôte : seulement pour ses spectateurs
    if (!NET.specs.length) return;
    try { tourRecord(G.mode.results()); } catch (e) { /* sans classement */ }
    hostTick(Infinity); toSpecs({ t: 'end', text, rank: null, tour: TOUR ? JSON.parse(JSON.stringify(TOUR)) : null }); return;
  }
  // le classement de l'hôte, envoyé à tous : chaque invité le renverra au serveur (contrôle des points)
  let rank = null;
  try {
    const r = G.mode.results(); rank = rankOf(r);
    tourRecord(r);   // tournoi : la manche est comptée ici, chez l'hôte, et le classement cumulé part avec la fin
  } catch (e) { /* sans classement */ }
  NET.lastRank = rank;
  hostTick(Infinity); NET.link.broadcast({ t: 'end', text, rank, tour: TOUR ? JSON.parse(JSON.stringify(TOUR)) : null });
  for (const l of NET.lobby) if (l.where === 'game') { l.where = 'end'; l.ready = false; }   // chacun choisira : retour au salon ou quitter
  hostBroadcastLobby();
}
// effets visuels créés chez l'hôte : recopiés chez les invités
export function recordFx(o) {
  if (!G || NET.fxOut.length > 60 || !(NET.role === 'host' && (G.net || NET.specs.length)) && !(TAPE.snap && !G.net)) return;
  const c = {}; for (const k in o) c[k] = typeof o[k] === 'number' ? Math.round(o[k] * 100) / 100 : o[k];
  NET.fxOut.push(c);
}

/* ---------- INVITÉ ---------- */
// rejoindre (ou rejoindre à nouveau après une coupure : même jeton, on retrouve sa place)
let rejoin = null;
const clientHandlers = () => ({ onData: clientData, onLeave: clientLost, onError: t => { NET.status = t; NET.onChange(); }, onStep: t => { NET.status = t; NET.onChange(); } });
// watch : { name, own } pour seulement regarder (nom de l'ami, mes réglages à remettre en partant)
const hello = () => NET.link.send({ t: 'hello', name: NET.name, v: VERSION, token: NET.token, watch: NET.watch });
export async function joinRoom(...a) { NET.joining = true; try { return await joinIt(...a); } finally { NET.joining = false; } }   // pendant ce temps, on ne rouvre pas son propre salon : cela annulait la connexion en silence
async function joinIt(code, name, token, watch) {
  await leave(true);
  code = code.trim().toUpperCase(); NET.name = name; NET.token = token || newToken(); NET.status = (token ? 'Reconnexion au salon ' : 'Connexion au salon ') + code + '…'; NET.onChange();
  const seq = openSeq;
  try { const l = await openClient(code, clientHandlers()); if (seq !== openSeq) { l.close(); return false; } NET.link = l; }
  catch (e) { if (seq !== openSeq) return false; NET.status = e.message; NET.onChange(); return false; }
  NET.role = 'client'; NET.code = code; NET.watchers = 0;
  if (watch) { NET.watch = true; NET.watchName = watch.name || ''; NET.own = watch.own; }
  hello();
  return true;
}
// lien perdu sans que l'hôte ait fermé : on réessaie pendant 2 min (et dès que la page redevient visible)
function clientLost() {
  if (NET.role !== 'client') return;
  NET.link = null;
  if (!rejoin) rejoin = { code: NET.code, until: Date.now() + GRACE };
  NET.status = 'Connexion perdue : reconnexion…'; NET.onChange();
  if (G && G.net) G.banner = { text: 'Reconnexion…', t: 3 };
  setTimeout(tryRejoin, 1500);
}
async function tryRejoin() {
  if (!rejoin || NET.link || rejoin.busy || NET.role !== 'client') return;
  if (Date.now() > rejoin.until) { rejoin = null; NET.role = null; saveRoom(null); hooks.toMenu && hooks.toMenu('Connexion au salon perdue.'); return; }
  rejoin.busy = true;
  try {
    const l = await openClient(rejoin.code, clientHandlers()); if (!rejoin || NET.role !== 'client') { l.close(); return; }   // parti entre-temps
    NET.link = l;
    hello();
    rejoin = null;
  } catch (e) { if (!rejoin) return; rejoin.busy = false; setTimeout(tryRejoin, 3000); }
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) tryRejoin(); });
function clientData(_, m) {
  if (!m || typeof m !== 'object') return; if (m.t !== 'snap') m = safeMsg(m);
  if (m.t === 'refuse') {
    // versions différentes : une fenêtre dit qui doit recharger (un salon d'avant la 28.41 ne donne sa version que dans la phrase)
    const w = NET.watch, code = NET.code, hv = /^Versions/.test(m.why) ? /^[\d.]{1,8}$/.test(m.hv) ? m.hv : (/v([\d.]{1,8})[,)]/.exec(m.why) || [])[1] : ''; NET.status = m.why; saveRoom(null); leave(true); NET.onChange(); if (w && hooks.toMenu) hooks.toMenu(m.why); if (hv && hooks.refusedFor) hooks.refusedFor({ hv, code, watch: w }); return; }
  if (m.t === 'watching') { NET.watchName = NET.watchName || m.name; NET.status = ''; NET.onChange(); return; }
  if (m.t === 'idle') { if (NET.watch && hooks.watchWait) hooks.watchWait(); return; }
  if (NET.watch && (m.t === 'tk' || (m.t === 'start' && !m.watch))) return;
  if (m.t === 'welcome') {
    NET.token = m.token || NET.token; NET.me = m.me; saveRoom({ role: 'client', code: NET.code, name: NET.name, token: NET.token });
    const atEnd = !!document.querySelector('#scrEnd.on');
    if (G && G.net && !m.inGame) setG(null);   // la partie s'est finie pendant la coupure
    NET.status = m.inGame && !(G && G.net) ? 'Une partie est en cours : tu joueras à la suivante.' : (NET.link && NET.link.slow ? 'Connecté par le serveur du jeu (un peu moins fluide)' : 'Connecté') + ' : clique sur « Prêt » quand tu veux jouer.';
    if (!(G && G.net)) { NET.link.send({ t: 'where', w: atEnd ? 'end' : 'lobby' }); if (!atEnd && hooks.toLobby) hooks.toLobby(); }
    sendTag(); NET.onChange(); return;
  }
  if (m.t === 'lobby') { NET.lobby = Array.isArray(m.players) ? m.players : []; NET.remoteSettings = m.settings; NET.go = safeNum(m.go, 9); NET.watchers = m.eyes || 0; if (m.me !== undefined) NET.me = m.me; NET.onChange(); return; }
  if (m.t === 'closed') { NET.status = "L'hôte a fermé le salon."; NET.role = null; saveRoom(null); const l = NET.link; NET.link = null; if (l) try { l.close(); } catch (e) { /* déjà fermé */ } hooks.toMenu && hooks.toMenu(NET.status); return; }
  if (m.t === 'dance') { NET.onDance(m.i); return; }
  if (m.t === 'tourEnd') { if (m.tour && typeof m.tour === 'object' && !(G && G.state !== 'over')) { setTOUR(m.tour); if (hooks.podium) hooks.podium(); } return; }   // le chef a terminé le tournoi
  if (m.t === 'start') { clientStart(m); if (!NET.watch) recStart(Object.assign({}, m, { watch: true, you: -1, mine: [] })); return; }
  if (m.t === 'snap') { if (TAPE.snap && !NET.watch) TAPE.snap(m.d); clientSnap(m.d, m.B); return; }
  if (m.t === 'end') {
    NET.lastRank = Array.isArray(m.rank) ? m.rank : null;
    if (G && G.net) { if (m.tour) { setTOUR(m.tour); G.counted = true; } hooks.endLocal(m.text); }   // le tournoi tel que compté chez l'hôte
    return;
  }
  if (m.t === 'tk') { NET.ticket = m.id; if (NET.onTicket && G && G.net) NET.onTicket(m.id); return; }
  if (m.t === 'pong') { NET.ping = Math.round(performance.now() - m.c); return; }
}
// revoir une partie enregistrée : on se met dans la peau d'un spectateur, et l'enregistrement joue le rôle de l'hôte
export async function replayOpen(name) {
  await leave(true); NET.watch = true; NET.watchName = name; NET.own = JSON.parse(JSON.stringify(settings)); NET.role = 'client'; NET.code = ''; NET.link = { replay: true, send() {}, close() {} };
  return m => { if (NET.link && NET.link.replay) clientData('host', m); };
}
export function replayJump() { mirror = null; snaps = []; clockOff = null; }
// danse au salon : vue par tout le monde
function hostDance(i) { NET.lobby.forEach(l => { if (l.peer) NET.link.send(l.peer, { t: 'dance', i }); }); toSpecs({ t: 'dance', i }); NET.onDance(i); }
export function sendDance() { if (NET.role === 'host') hostDance(0); else if (NET.role === 'client' && NET.link) NET.link.send({ t: 'dance' }); }
// tournoi terminé par l'hôte : le podium chez tout le monde
export function hostTourEnd() { if (NET.role !== 'host' || !NET.link) return; const m = { t: 'tourEnd', tour: JSON.parse(JSON.stringify(TOUR)) }; NET.lobby.forEach(l => { if (l.peer) NET.link.send(l.peer, m); }); toSpecs(m); }
export function sendTag() { if (NET.role === 'client' && NET.link && !NET.watch && SEA.tag) NET.link.send({ t: 'tag', tag: SEA.tag }); else if (NET.role === 'host') hostBroadcastLobby(); }
function clientStart(m) {
  NET.ticket = null; NET.lastRank = null;
  NET.status = '';
  if (!m.settings || !MODES[m.settings.mode] || !Array.isArray(m.names)) return;   // départ incompréhensible : on reste au salon
  Object.assign(settings, pickSettings(m.settings), { players: safeNum(m.settings.players, 6), bots: safeNum(m.settings.bots, 6) }); settings.seed = m.seed;
  setTOUR(m.tour || null); settings.format = m.tour ? 'tournament' : 'single';
  hooks.startLocal();
  settings.seed = undefined;
  G.net = { role: 'client' };
  G.netSens = m.sens;
  NET.mine = m.mine || [m.you]; NET.you = NET.mine[0];
  G.players.forEach((p, i) => { const k = NET.mine.indexOf(i); p.name = m.names[i] || p.name; p.ctrl = k >= 0 ? localController(k, NET.mine.length) : null; p.cmd = NEUTRAL; p.bot = null; });
  dressGame(m.wear, m.cols);
  G.bots = false;
  if (NET.watch) showTouchPad(false); else showTouchPad(isTouchDevice() || touchSeen, true);
  mirror = null; snaps = []; clockOff = null; seqs = NET.mine.map(() => 0); hists = NET.mine.map(() => []); acc = 0;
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
  // mes joueurs : la position de l'hôte, puis on rejoue leurs commandes qu'il n'a pas encore reçues
  const mine = (NET.mine || [NET.you]).map(i => G.players[i]).filter(Boolean);
  if (!mine.length) { applyState(mirror, null); if (G.rot) rotVerts(G.rot); return; }   // spectateur : rien à prédire
  const old = mine.map(me => [me.x, me.y]);
  applyState(mirror, null);   // l'état le plus récent (y compris les miens, recalés)
  if (G.rot) rotVerts(G.rot);
  mine.forEach((me, k) => {
    const i = NET.mine[k], ack = mirror.A && mirror.A[i] !== undefined ? mirror.A[i] : 0;
    // l'hôte attend encore certaines de ses commandes et l'a fait avancer en devinant : on repart de sa vraie position
    if (B && B[i]) { const o = B[i]; for (const key in o) me[key] = dec(o[key]); }
    hists[k] = (hists[k] || []).filter(h => h.seq > ack);
    if (G.state === 'play' || G.state === 'countdown') {
      NET.mute = true;
      for (const h of hists[k]) { me.cmd = { dir: h.dir, jump: h.jump }; clientWorld(me); updatePlayer(me, STEP); }
      NET.mute = false;
    }
    const dx = old[k][0] - me.x, dy = old[k][1] - me.y;   // écart avec ce que j'affichais : rattrapé en douceur
    const st = NET.stats; st.corr.push(Math.round(Math.hypot(dx, dy) * 10) / 10); if (st.corr.length > 300) st.corr.shift();
    if (!(Math.abs(dx) < 48 && Math.abs(dy) < 48)) { st.hard++; (st.hardLog = st.hardLog || []).push({ t: +G.elapsed.toFixed(2), k, x: Math.round(me.x), y: Math.round(me.y), dx: Math.round(dx), dy: Math.round(dy), travel: !!me.travel, out: !!me.out }); if (st.hardLog.length > 20) st.hardLog.shift(); }
    if (Math.abs(dx) < 48 && Math.abs(dy) < 48) { me.vox = (me.vox || 0) + dx; me.voy = (me.voy || 0) + dy; } else me.vox = me.voy = 0;
  });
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
  const mine = (NET.mine || [NET.you]).map(i => G.players[i]), mineSet = new Set(mine);
  const pend = mine.map(() => []);
  acc += dt;
  let n = 0;
  while (acc >= STEP && n < 12) {
    acc -= STEP; n++;
    if (G.state !== 'play' && G.state !== 'countdown') continue;
    if (!mine.length) { if (G.movers && G.movers.length) updateMovers(STEP, [], false); if (G.rot) stepRot(STEP, []); continue; }
    pollPads();
    mine.forEach((me, k) => {
      if (!me || !me.ctrl) return;
      const c = me.ctrl.sample(me), s = ++seqs[k];
      hists[k].push({ seq: s, dir: c.dir, jump: c.jump }); pend[k].push([s, c.dir, (c.jump ? 1 : 0) + (c.act && G.mode.act ? c.act << 1 : 0)]);
      me.cmd = c; NET.mute = true; clientWorld(me); updatePlayer(me, STEP); NET.mute = false;
    });
  }
  if (n >= 12) acc = 0;
  pend.forEach((s, k) => { if (s.length) NET.link.send(k ? { t: 'in', s, k } : { t: 'in', s }); });
  hists.forEach(h => { if (h.length > 600) h.splice(0, h.length - 600); });
  // les autres : affichés un peu dans le passé, entre deux instantanés (mouvement régulier)
  if (snaps.length >= 2 && clockOff !== null) {
    const rt = performance.now() / 1000 + clockOff - INTERP - (NET.link.slow ? SLOW : 0);
    let i = snaps.length - 1; while (i > 0 && snaps[i - 1].ck > rt) i--;
    // au-delà du dernier instantané (paquet en retard), on prolonge le mouvement au plus 50 ms au lieu de figer puis sauter
    const a = snaps[Math.max(0, i - 1)], b = snaps[i], gap = b.ck - a.ck, k = gap > 0 ? Math.max(0, Math.min(1 + Math.min(0.05, Math.max(0, rt - b.ck)) / gap, (rt - a.ck) / gap)) : 1;
    const jump = 1500 * Math.max(gap, 0.033) + 24;   // plus loin que ce qu'on parcourt dans l'intervalle : téléportation
    G.players.forEach((p, j) => {
      if (mineSet.has(p)) return;
      const pa = a.s.P[j], pb = b.s.P[j]; if (!pa || !pb) return;
      if (Math.abs(pb.x - pa.x) > jump || Math.abs(pb.y - pa.y) > jump || pb.travel || pa.travel) { p.x = pb.x; p.y = pb.y; }
      else { p.x = pa.x + (pb.x - pa.x) * k; p.y = pa.y + (pb.y - pa.y) * k; onSupport(p, pa, pb, k, a, b); }
    });
  }
  const f = Math.exp(-dt * 14); for (const me of mine) if (me) { me.vox = (me.vox || 0) * f; me.voy = (me.voy || 0) * f; }
  if (G.state === 'pause') G.banner = { text: "Pause (l'hôte)", t: 0.2 };
  const now = performance.now(); if (now - pingAt > 1000) { pingAt = now; NET.link.send({ t: 'ping', c: now, r: NET.ping || 0 }); }
}
// à l'affichage : mon personnage décalé du reste de rattrapage
export function withMyOffset(draw) {
  const mine = G && G.net && G.net.role === 'client' ? (NET.mine || [NET.you]).map(i => G.players[i]).filter(me => me && (me.vox || me.voy)) : [];
  if (!mine.length) return draw();
  for (const me of mine) { me.x += me.vox; me.y += me.voy; }
  try { draw(); } finally { for (const me of mine) { me.x -= me.vox; me.y -= me.voy; } }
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
  const back = Math.min(HIST - 1, Math.round((viewer.ctrl.rtt + INTERP + (NET.link && NET.link.slowFor && NET.link.slowFor(viewer.peer) ? SLOW : 0) + 0.02) / STEP)), i = t.length / 2 - 1 - back;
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
  if (!silent) NET.joining = false;   // il renonce
  openSeq++;
  const l = NET.link, role = NET.role; NET.link = null; NET.role = null; NET.lobby = []; NET.code = ''; NET.go = 0; NET.specs = []; NET.watchers = 0; rejoin = null;
  if (NET.watch) { NET.watch = false; NET.watchName = ''; if (NET.own) Object.assign(settings, NET.own); NET.own = null; }   // je reprends mes propres réglages
  clearInterval(goTimer);
  if (role) saveRoom(null);
  if (l) {   // on prévient : l'hôte ferme le salon pour tous, l'invité libère sa place tout de suite
    try { if (role === 'host') l.broadcast({ t: 'closed' }); else if (role === 'client') l.send({ t: 'bye' }); } catch (e) { /* déjà coupé */ }
    await new Promise(ok => setTimeout(ok, 120));
    try { l.close(); } catch (e) { /* déjà fermé */ }
  }
  if (!silent) NET.onChange();
}
export const online = () => !!(G && G.net);
export const isClient = () => !!(G && G.net && G.net.role === 'client');
