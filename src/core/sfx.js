import { settings } from './state.js';
// Petits sons fabriqués par le navigateur (aucun fichier). Ils ne partent qu'après un geste du joueur, et se coupent dans ⚙️.
let ctx = null;
function ac() { try { ctx = ctx || new (window.AudioContext || window.webkitAudioContext)(); if (ctx.state === 'suspended') ctx.resume(); } catch (e) { ctx = null; } return ctx; }
export const sfxVol = () => vol();
const vol = () => ((settings.sfx ?? 5) / 10) ** 2 * .75;   // l'oreille entend en puissance : le bas du curseur doit être vraiment bas
function note(f, at, len, v = .2, type = 'sine', to) {
  const a = ac(); if (!a || !vol()) return; const t = a.currentTime + at, o = a.createOscillator(), g = a.createGain();
  o.type = type; o.frequency.setValueAtTime(f, t); if (to) o.frequency.exponentialRampToValueAtTime(to, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * vol(), t + .012); g.gain.exponentialRampToValueAtTime(.0008, t + len); o.connect(g).connect(a.destination); o.start(t); o.stop(t + len + .05);
}
function noise(at, len, v, f0, f1) {   // souffle d'eau ou de neige
  const a = ac(); if (!a || !vol()) return; const t = a.currentTime + at, n = Math.floor(a.sampleRate * len), b = a.createBuffer(1, n, a.sampleRate), d = b.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1;
  const s = a.createBufferSource(), q = a.createBiquadFilter(), g = a.createGain(); s.buffer = b; q.type = 'bandpass'; q.Q.value = 1.2; q.frequency.setValueAtTime(f0, t); q.frequency.exponentialRampToValueAtTime(f1, t + len);
  g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(v * vol(), t + len * .3); g.gain.linearRampToValueAtTime(0, t + len); s.connect(q).connect(g).connect(a.destination); s.start(t);
}
const bell = (f, at, len, v) => { note(f, at, len, v); note(f * 2.76, at, len * .5, v * .35); note(f * 5.4, at, len * .22, v * .15); };
export const sfx = {
  tap() { note(520, 0, .07, .1, 'triangle', 700); },
  coin() { note(988, 0, .09, .14, 'square'); note(1319, .08, .28, .12, 'square'); },
  no() { note(220, 0, .14, .16, 'triangle', 150); },
  shake(k = 0) { note(90 + k * 40, 0, .12, .24, 'triangle', 60); noise(0, .12, .1, 500, 900); },
  poum(v = 1) { note(120, 0, .22, .3 * v, 'sine', 42); noise(0, .16, .16 * v, 900, 200); },
  // plus c'est rare, plus c'est long, grave et brillant
  rare(r) {
    if (r <= 1) { bell(659, 0, .5, .15); bell(880, .12, .6, .15); return; }
    if (r === 2) { [523, 659, 784].forEach((f, i) => bell(f, i * .1, .8, .16)); return; }
    if (r === 3) { noise(0, .7, .16, 300, 2400); [440, 554, 659, 880].forEach((f, i) => bell(f, .18 + i * .1, 1.1, .16)); return; }
    if (r === 4) { note(82, 0, 1.4, .3, 'triangle'); noise(0, .9, .2, 200, 3200); [392, 494, 587, 784, 988].forEach((f, i) => bell(f, .3 + i * .1, 1.6, .16)); [392, 494, 587].forEach(f => note(f, .9, 1.6, .08, 'sawtooth')); return; }
    [0, .5, .9, 1.2].forEach((at, i) => note(55, at, .4, .34 + i * .04, 'triangle', 38)); noise(1, .9, .28, 150, 5000);
    [277, 349, 415, 554, 698, 831, 1109].forEach((f, i) => bell(f, 1.55 + i * .07, 2.8, .15)); [69, 139, 208, 277].forEach(f => note(f, 1.55, 3, .13, 'sawtooth')); for (let i = 0; i < 10; i++) bell(1661 + (i * 397) % 1400, 2 + i * .13, .7, .06);
  },
};
// le feu lance un point : une étincelle ; un corail : des clochettes de cristal, lentes et précieuses
sfx.spark = (n = 1) => { noise(0, .18, .12, 2600, 900); [880, 1175, 1568].slice(0, n).forEach((f, i) => { note(f, .06 + i * .09, .5, .11, 'triangle'); note(f * 2, .06 + i * .09, .3, .035); }); };
sfx.jewel = () => { noise(0, 1.6, .05, 5200, 9000); [1047, 1319, 1568, 2093, 2637].forEach((f, i) => bell(f, i * .13, 2.4, .11)); [523, 659, 784].forEach(f => note(f, .65, 2.6, .05)); for (let i = 0; i < 14; i++) bell(2093 + (i * 523) % 2100, .9 + i * .11, .9, .028); };
// Déneigeuse : chaque trouvaille joue la note suivante de « Vive le vent » ; une mission finie, le début de « Mon beau sapin » (airs traditionnels)
const VENT = [659, 659, 659, 659, 659, 659, 659, 784, 523, 587, 659, 698, 698, 698, 698, 698, 659, 659, 659, 784, 784, 698, 587, 523]; let ventI = 0, ventT = 0;
sfx.found = r => { const now = performance.now(); if (now - ventT > 60000) ventI = 0; ventT = now; const f = VENT[ventI++ % VENT.length]; bell(f, 0, .9, .17); if (r > 1) bell(f * 1.5, .1, .9, .1); if (r > 2) [2, 2.5, 3].forEach((k, i) => bell(f * k, .2 + i * .09, 1.3, .08)); };
sfx.carol = () => { [[523, 0], [698, .3], [698, .72], [698, .92], [784, 1.24], [880, 1.56], [880, 1.98], [880, 2.18]].forEach(([f, t], i) => { bell(f, t, i === 7 ? 1.8 : .8, .15); note(f / 2, t, .7, .05, 'triangle'); }); };
sfx.jingle = () => { for (let i = 0; i < 6; i++) { noise(i * .13, .07, .07, 6500, 8200); note(2300 + (i % 2) * 300, i * .13, .08, .03); } };   // grelots : une mission commence
sfx.meow = () => { note(620, 0, .5, .1, 'triangle', 880); note(880, .22, .4, .07, 'triangle', 520); };
sfx.chirp = () => { [2600, 3100, 2800].forEach((f, i) => note(f, i * .09, .07, .05, 'sine', f * 1.25)); };
sfx.engine = () => { note(58, 0, 1.6, .2, 'sawtooth', 82); noise(0, 1.4, .06, 180, 320); [440, 554].forEach(f => { note(f, 1.1, .16, .07, 'square'); note(f, 1.34, .3, .07, 'square'); }); };
sfx.roar = () => { note(92, 0, 1.5, .26, 'sawtooth', 58); note(139, .05, 1.3, .12, 'square', 80); noise(0, 1.5, .14, 260, 520); };
sfx.wind = () => { for (let i = 0; i < 7; i++) noise(i * 1.9, 3.2, .2, 260 + (i % 3) * 120, 640 - (i % 2) * 240); };
sfx.powerOff = () => { note(320, 0, .9, .16, 'sawtooth', 40); noise(0, .12, .16, 2600, 700); }; sfx.powerOn = () => { note(70, 0, .8, .13, 'sawtooth', 300); [523, 784].forEach((f, i) => bell(f, .7 + i * .12, 1, .13)); };
sfx.slide = () => { noise(0, 1.6, .22, 500, 180); setTimeout(() => sfx.poum(.8), 1500); }; sfx.yip = () => { note(520, 0, .1, .12, 'triangle', 860); note(560, .16, .12, .12, 'triangle', 900); }; sfx.sleigh = () => { for (let i = 0; i < 26; i++) { noise(i * .2, .08, .05 * Math.sin((i + 1) / 27 * Math.PI) + .01, 6500, 8200); note(2300 + (i % 2) * 300, i * .2, .08, .028 * Math.sin((i + 1) / 27 * Math.PI) + .002); } };
// sons enregistrés (dossier audio/) : chargés à la première demande, gardés décodés
const files = {};
export function sample(name) { return files[name] = files[name] || (async () => { const a = ac(); if (!a) return null; try { const r = await fetch(`./audio/${name}.mp3`); if (r.ok) return await a.decodeAudioData(await r.arrayBuffer()); } catch (e) { /* réseau coupé */ } files[name] = null; return null; })(); }   // un échec n'est pas gardé : on réessaiera
let lastPlay = {};
const live = {};   // sons en cours, pour pouvoir les fondre
const stopAt = {};
sfx.play = async (name, v = .8, at = 0, gap = 0) => {   // at : départ dans n secondes ; gap : pas deux fois en moins de n secondes
  const a = ac(), now = performance.now() / 1000; if (!a || !vol() || (gap && now - (lastPlay[name] || -99) < gap)) return; lastPlay[name] = now; const t0 = a.currentTime;
  const b = await sample(name); if (!b) return; const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; g.gain.value = v * vol(); s.connect(g).connect(a.destination); if (stopAt[name] > now) return; s.start(Math.max(a.currentTime, t0 + at));
  const L = live[name] = live[name] || new Set(), e = { s, g }; L.add(e); s.onended = () => L.delete(e);
};
// fondu : le joueur passe à la suite, le son s'éteint en douceur (même s'il n'a pas encore commencé)
sfx.fade = (name, len = .5) => {
  const a = ctx; stopAt[name] = performance.now() / 1000; if (!a || !live[name]) return;
  for (const { s, g } of live[name]) { const t = a.currentTime; g.gain.cancelScheduledValues(t); g.gain.setValueAtTime(g.gain.value, t); g.gain.linearRampToValueAtTime(0, t + len); try { s.stop(t + len + .02); } catch (e) { /* déjà fini */ } }
  live[name].clear();
};
// une boucle sans coupure (le feu ; v : volume, ou une fonction qui le donne) : la boucle va de .2 s à la fin moins .2 s, le mp3 déborde des deux côtés. Rend de quoi la régler et l'arrêter
sfx.loop = async (name, v = .8) => {
  const a = ac(), b = a && await sample(name); if (!b) return null; const s = a.createBufferSource(), g = a.createGain(); s.buffer = b; s.loop = true; s.loopStart = .2; s.loopEnd = b.duration - .25;
  const set = (k = 1) => { g.gain.cancelScheduledValues(a.currentTime); g.gain.setTargetAtTime(Math.min(1.4, typeof v === 'function' ? v() : v * vol()) * k, a.currentTime, .3); }; g.gain.value = 0; s.connect(g).connect(a.destination); s.start(0, .2 + Math.random() * 20); set();
  return { set, stop() { g.gain.setTargetAtTime(0, a.currentTime, .25); setTimeout(() => { try { s.stop(); } catch (e) { /* déjà arrêté */ } }, 1500); } };
};
export const audioCtx = () => ac();
