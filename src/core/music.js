import { G, settings } from './state.js';
import { audioCtx } from './sfx.js';
import { current } from '../ui/screens.js';
import { saveSettings } from './storage.js';
// La musique : une playlist par lieu (salon, boutique, chaque mode). Elle suit l'écran, sauf si le joueur en choisit une dans le panneau.
// Deux lecteurs se relaient pour fondre les morceaux l'un dans l'autre ; le volume passe par WebAudio (iOS ignore audio.volume).
const T = (f, title, by) => ({ f, title, by });
export const LISTS = {
  salon: { name: 'Salon', icon: '🏠', map: 'neige', l: [T('salon-1', 'Cozy Christmas', 'Artur Aravidi'), T('salon-2', 'Christmas Lofi', 'SigmaMusicArt'), T('salon-3', 'Nostalgic Lofi Jazz', 'Yulius2Tudio'), T('salon-4', 'Christmas Magic', 'StudioKolomna'), T('salon-5', 'Christmas Lofi II', 'ZephiraMusic'), T('salon-6', 'Christmas Background', 'Nastelbom')] },
  boutique: { name: 'Boutique', icon: '🎁', map: 'neige', l: [T('boutique-1', 'Christmas Jazz Cafe Bossa', 'OpenMindAudio'), T('boutique-2', 'Christmas Morning', 'MiromaxMusic')] },
  neige: { name: 'Neige', icon: '❄️', map: 'neige', l: [T('salon-1', 'Cozy Christmas', 'Artur Aravidi'), T('boutique-2', 'Christmas Morning', 'MiromaxMusic'), T('salon-4', 'Christmas Magic', 'StudioKolomna'), T('salon-6', 'Christmas Background', 'Nastelbom')] },   // plus douce que celle du mode
  deneige: { name: 'Déneigeuse', icon: '⛄', map: 'cour', l: [T('salon-2', 'Christmas Lofi', 'SigmaMusicArt'), T('salon-1', 'Cozy Christmas', 'Artur Aravidi'), T('salon-5', 'Christmas Lofi II', 'Zephir'), T('boutique-1', 'Christmas Jazz Cafe Bossa', 'OpenMindAudio')] },
  loup: { name: 'Loup', icon: '🐺', map: 'epave', l: [T('loup-1', 'Funny Chase Music', 'Tunetank'), T('loup-2', 'Crazy Chase', 'Grand_Project'), T('loup-3', 'Cartoon Chase', 'Echo_Media')] },
  epervier: { name: 'Épervier', icon: '🦅', map: 'epervier', l: [T('epervier-1', 'Jungle Tribe, Action Tribal Drums', 'VasilYatsevich'), T('epervier-2', 'Running Through the Jungle', 'Moodmode'), T('epervier-3', 'Jungle Forest Wildlife', 'HitsLab')] },
  drapeau: { name: 'Drapeau', icon: '🚩', map: 'drapeau', l: [T('drapeau-1', 'A Cinematic Epic Heroic Battle', 'Alex_Besss'), T('drapeau-2', 'Battle for the Sun', 'VasilYatsevich'), T('drapeau-3', 'Epic Heroic Adventure', 'PlaySound')] },
  parcours: { name: 'Parcours', icon: '🐭', map: 'parcours', l: [T('parcours-1', 'Enchanted Pizzicato', 'Sonican'), T('parcours-2', 'Quirky Sneaky Music', 'MaksymMalko')] },
  zone: { name: 'Zone', icon: '🌋', map: 'zone', l: [T('zone-1', 'Lava', 'SoulProdMusic'), T('zone-2', 'Lavabrook', 'DMASSAIII'), T('zone-3', 'Dark Fight', 'MontogoRonto')] },
  dropper: { name: 'Dropper', icon: '🫧', map: 'dropper', l: [T('dropper-1', 'Space Ship Journal: Under Water', 'TheFealdoProject'), T('dropper-2', 'Atmospheric Soundscape Under Water', 'Onaldin_Music')] },
};
export const SOUND_BY = [['Rires d’enfants', 'freesound_community'], ['Rire', 'Marta Valentinyi'], ['Applaudissements', 'ScottishPerson'], ['Boule de neige', 'Alex_Jauk'], ['Pas dans la neige', 'RobMosCreative'], ['Luge sur la neige', 'SSPSurvival'], ['Feu de cheminée', 'capaholiczsfx']];
export const MUS = { list: 'salon', i: 0, on: false, auto: true, loop: false, off: false, an: null, hold: false };   // off : le joueur a mis en pause ; hold : le trailer a la main
const subs = new Set(); export const onMusic = f => { subs.add(f); return () => subs.delete(f); }; const tell = () => subs.forEach(f => f());
let A = [], cur = 0, order = [], ready = false, master = null, seq = 0;
const vol = () => ((settings.music ?? 4) / 10) ** 2 * .7;
// une petite mélodie du jeu passe devant : la musique s'efface un instant
let dipT = 0; export const dip = s => { dipT = Math.max(dipT, performance.now() + s * 1000); };
const duck = () => performance.now() < dipT ? .3 : current === 'scrFire' ? .3 : G && G.state === 'pause' ? .4 : 1;   // au coin du feu, on entend d'abord le feu
export const track = () => LISTS[MUS.list].l[MUS.i];
export const player = () => A[cur] && A[cur].el;
function setup() {
  const a = audioCtx(); if (!a) return false; master = a.createGain(); master.gain.value = vol(); MUS.an = a.createAnalyser(); MUS.an.fftSize = 128; MUS.an.smoothingTimeConstant = .78; master.connect(MUS.an); MUS.an.connect(a.destination);
  A = [0, 1].map(() => { const el = new Audio(), g = a.createGain(); el.preload = 'auto'; g.gain.value = 0; a.createMediaElementSource(el).connect(g).connect(master); el.addEventListener('ended', () => { if (el === player()) next(); }); el.addEventListener('timeupdate', () => { if (el === player()) tick(el); }); el.addEventListener('error', () => { if (el === player() && MUS.on) { MUS.on = false; tell(); } }); return { el, g }; });
  if ('mediaSession' in navigator) for (const [k, f] of [['play', () => toggle(true)], ['pause', () => toggle(false)], ['nexttrack', () => next()], ['previoustrack', () => prev()]]) try { navigator.mediaSession.setActionHandler(k, f); } catch (e) { /* non géré ici */ }
  return true;
}
const ramp = (g, v, s) => { const t = audioCtx().currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(v, t + s); };
function tick(el) { if (!MUS.loop && el.duration && el.duration - el.currentTime < 1.3 && !el.dataset.end) { el.dataset.end = '1'; next(); } }
// ordre mélangé, sans rejouer tout de suite le morceau qu'on vient d'entendre
function shuffle(n, last) { order = [...Array(n).keys()]; for (let i = n - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [order[i], order[j]] = [order[j], order[i]]; } if (n > 1 && order[0] === last) order.push(order.shift()); }
async function start(list, i, fade = 1.2) {
  const n = ++seq, was = A[cur]; MUS.list = list; MUS.i = i; cur = 1 - cur; const me = A[cur]; delete me.el.dataset.end; me.el.loop = MUS.loop; me.el.src = `./audio/${track().f}.mp3`; me.g.gain.value = 0; MUS.on = true; tell();
  ramp(was.g, 0, fade); setTimeout(() => { if (A[cur] !== was) was.el.pause(); }, fade * 1000 + 60);
  try { await me.el.play(); if (n !== seq) return; ramp(me.g, 1, fade); meta(); } catch (e) { if (n === seq) { MUS.on = false; tell(); } }
}
function meta() { if ('mediaSession' in navigator && window.MediaMetadata) navigator.mediaSession.metadata = new MediaMetadata({ title: track().title, artist: track().by, album: 'Loup de mer', artwork: [{ src: './icons/icon-512.png', sizes: '512x512', type: 'image/png' }] }); }
export function pick(list, i) { if (!ready) return; MUS.auto = false; MUS.off = false; settings.musicOff = false; saveSettings(); shuffle(LISTS[list].l.length, i); order = [i, ...order.filter(k => k !== i)]; start(list, i, .5); }
export function next() { if (!ready) return; const L = LISTS[MUS.list].l; if (!order.length || order.indexOf(MUS.i) >= order.length - 1 || order.indexOf(MUS.i) < 0) { shuffle(L.length, MUS.i); start(MUS.list, order[0]); } else start(MUS.list, order[order.indexOf(MUS.i) + 1]); MUS.off = false; }
export function prev() { if (!ready) return; const el = player(), k = order.indexOf(MUS.i); if (el.currentTime > 4 || k <= 0) { el.currentTime = 0; toggle(true); } else { start(MUS.list, order[k - 1], .5); MUS.off = false; } }
export function toggle(on = !MUS.on) {
  if (!ready) return; const me = A[cur]; MUS.off = !on; settings.musicOff = !on; saveSettings();
  if (!on) { ramp(me.g, 0, .25); MUS.on = false; setTimeout(() => { if (!MUS.on) me.el.pause(); }, 280); tell(); }
  else if (!me.el.src) follow(true); else { MUS.on = true; me.el.play().then(() => ramp(me.g, 1, .3)).catch(() => { MUS.on = false; tell(); }); tell(); }
}
export function setLoop(v) { MUS.loop = v; A.forEach(a => { a.el.loop = v; }); tell(); }
export function setAuto(v) { MUS.auto = v; if (v) follow(); tell(); }
export function setVol() { if (master) ramp(master, vol() * duck(), .12); }
const wanted = () => G && (current === null || ['scrPause', 'scrEnd', 'scrPodium'].includes(current)) ? G.map.id === 'neige' ? 'neige' : G.mode.id : ['scrLocker', 'scrPass', 'scrShop', 'scrCoral'].includes(current) ? 'boutique' : current === 'scrFire' ? 'neige' : 'salon';
let lastDuck = 1;
function follow(force) {
  if (!ready || document.hidden || MUS.hold) return; const d = duck(); if (d !== lastDuck) { lastDuck = d; ramp(master, vol() * d, .5); }
  if (MUS.off || (!MUS.auto && !force && player().src)) return; const w = MUS.auto ? wanted() : MUS.list; if (!LISTS[w] || (w === MUS.list && player().src && !force)) return;
  shuffle(LISTS[w].l.length, w === MUS.list ? MUS.i : -1); start(w, order[0]);
}
// le trailer prend la main sur la musique, puis la rend
export function hold(v) { MUS.hold = v; if (!ready) return; if (v) { ramp(A[cur].g, 0, .3); A[cur].el.pause(); } else if (!MUS.off) { if (A[cur].el.src) A[cur].el.play().then(() => ramp(A[cur].g, 1, 1)).catch(() => {}); follow(); } }
export function initMusic() {
  MUS.off = !!settings.musicOff;
  const go = () => { if (ready) return; ready = setup(); if (ready) { follow(); setInterval(follow, 400); } removeEventListener('pointerup', go); removeEventListener('keydown', go); };   // les navigateurs n'autorisent le son qu'après un geste
  addEventListener('pointerup', go); addEventListener('keydown', go);
  document.addEventListener('visibilitychange', () => { if (!ready || MUS.hold) return; if (document.hidden) A[cur].el.pause(); else if (MUS.on) A[cur].el.play().catch(() => {}); });
}
