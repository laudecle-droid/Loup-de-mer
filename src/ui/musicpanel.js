import { $, esc, mulberry32, rr } from '../core/util.js';
import { ITEMS } from '../cosmetics/catalog.js';
import { LISTS, MUS, SOUND_BY, next, onMusic, pick, player, prev, setAuto, setLoop, setVol, toggle, track } from '../core/music.js';
import { PLAYER_DEFS } from '../core/config.js';
import { SEA } from '../account/season.js';
import { drawLook } from '../cosmetics/extras.js';
import { fitOn } from '../cosmetics/looks.js';
import { openModal } from './modal.js';
import { paintScene } from './scenes.js';
import { saveSettings } from '../core/storage.js';
import { settings } from '../core/state.js';
import { sfx } from '../core/sfx.js';
// Le panneau musique : son propre personnage aux platines, dans le décor de la playlist, qui bouge avec le son.
const I = {
  prev: '<path d="M7 5v14M19 5.5v13L9 12z"/>', next: '<path d="M17 5v14M5 5.5v13L15 12z"/>', play: '<path d="M7 4.5v15L20 12z"/>', pause: '<path d="M8 5v14M16 5v14" stroke-width="4.6"/>',
  loop: '<path fill="none" d="M4 11V9a3 3 0 0 1 3-3h12M16 3l3 3-3 3M20 13v2a3 3 0 0 1-3 3H5M8 21l-3-3 3-3"/>',
};
const ic = k => `<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor" stroke="currentColor" stroke-width="2.2" stroke-linejoin="round" stroke-linecap="round">${I[k]}</svg>`;
const mmss = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
let tab = null, bg = null, bgKey = '', raf = 0, beat = 0, avg = 0, off = null, drag = false;
const bins = new Uint8Array(64);
export function openMusic() {
  tab = MUS.list;
  openModal(`<div class="mus"><div class="muDeck"><canvas id="muCv"></canvas><div class="muNow"><b id="muT"></b><span id="muBy"></span></div></div>
    <div class="muBar"><span id="muA">0:00</span><input type="range" id="muP" min="0" max="1000" value="0" aria-label="Position dans le morceau"><span id="muB">0:00</span></div>
    <div class="muBtns"><button class="muS" id="muLoop" title="Répéter ce morceau" aria-label="Répéter ce morceau">${ic('loop')}</button><button class="muM" id="muPrev" title="Morceau précédent" aria-label="Morceau précédent">${ic('prev')}</button><button class="muL" id="muPlay" aria-label="Lecture ou pause"></button><button class="muM" id="muNext" title="Morceau suivant" aria-label="Morceau suivant">${ic('next')}</button><button class="muS" id="muCred" title="Crédits" aria-label="Crédits">©</button></div>
    <div class="muVols"><label><span>🎵 Musique</span><input type="range" id="muV" min="0" max="10" value="${settings.music ?? 4}"></label><label><span>🔔 Sons</span><input type="range" id="muS" min="0" max="10" value="${settings.sfx ?? 5}"></label></div>
    <button class="muAuto" id="muAuto" role="switch"><i></i><span><b>Suivre le jeu</b><small>La musique change avec l’écran et le mode</small></span></button>
    <div class="muTabs" id="muTabs"></div><div class="muList" id="muList"></div></div>`, box => {
    box.classList.add('musBox'); const q = id => box.querySelector('#' + id);
    q('muPrev').onclick = () => prev(); q('muNext').onclick = () => next(); q('muPlay').onclick = () => toggle(); q('muLoop').onclick = () => setLoop(!MUS.loop); q('muCred').onclick = credits;
    q('muV').oninput = e => { settings.music = +e.target.value; setVol(); saveSettings(); }; q('muS').oninput = e => { settings.sfx = +e.target.value; saveSettings(); }; q('muS').onchange = () => sfx.coin();
    q('muAuto').onclick = () => { setAuto(!MUS.auto); tab = MUS.list; draw(); };
    q('muP').oninput = () => { drag = true; const p = player(); if (p && p.duration) q('muA').textContent = mmss(q('muP').value / 1000 * p.duration); };
    q('muP').onchange = () => { const p = player(); if (p && p.duration) p.currentTime = q('muP').value / 1000 * p.duration; drag = false; };
    q('muTabs').onclick = e => { const b = e.target.closest('button'); if (b) { tab = b.dataset.l; draw(); } };
    q('muList').onclick = e => { const b = e.target.closest('button'); if (!b) return; const i = +b.dataset.i; if (tab === MUS.list && i === MUS.i && player() && player().src) toggle(); else pick(tab, i); };
    off = onMusic(() => { if (MUS.auto) tab = MUS.list; draw(); }); draw(); raf = requestAnimationFrame(loop);
  }, () => { cancelAnimationFrame(raf); raf = 0; if (off) off(); off = null; });
}
function draw() {
  const g = $('muT'); if (!g) return; const t = track(); g.textContent = t.title; $('muBy').textContent = `${t.by} · ${LISTS[MUS.list].name}`; $('muPlay').innerHTML = ic(MUS.on ? 'pause' : 'play'); $('muLoop').classList.toggle('on', MUS.loop); $('muAuto').classList.toggle('on', MUS.auto); $('muAuto').setAttribute('aria-checked', MUS.auto);
  $('muTabs').innerHTML = Object.entries(LISTS).map(([k, l]) => `<button data-l="${k}" class="${k === tab ? 'on' : ''}">${l.icon} ${l.name}${k === MUS.list && MUS.on ? '<em></em>' : ''}</button>`).join('');
  $('muList').innerHTML = LISTS[tab].l.map((x, i) => { const me = tab === MUS.list && i === MUS.i; return `<button data-i="${i}" class="${me ? 'on' : ''}"><i>${me && MUS.on ? '<s></s><s></s><s></s>' : i + 1}</i><span><b>${esc(x.title)}</b><small>${esc(x.by)}</small></span></button>`; }).join('');
}
function credits() {
  openModal(`<div class="cred"><h2>Musiques et sons</h2><p>Merci à ces artistes. Morceaux et sons viennent de Pixabay (licence de contenu Pixabay).</p>${Object.entries(LISTS).filter(([k]) => k !== 'neige').map(([, l]) => `<h3>${l.icon} ${l.name}</h3><ul>${l.l.map(t => `<li><b>${esc(t.title)}</b> ${esc(t.by)}</li>`).join('')}</ul>`).join('')}<h3>🎬 Trailer</h3><ul><li><b>One Last Time</b> ADMfreemusic</li></ul><h3>🔔 Sons</h3><ul>${SOUND_BY.map(([a, b]) => `<li><b>${a}</b> ${b}</li>`).join('')}</ul><p class="hint">Les autres sons sont fabriqués par le jeu.</p><button class="big" id="crBack">Retour</button></div>`, b => { b.querySelector('#crBack').onclick = openMusic; });
}
function loop(now) {
  const cv = $('muCv'); if (!cv) { raf = 0; return; } raf = requestAnimationFrame(loop); const t = now / 1000, p = player();
  if (p && !drag) { $('muP').value = p.duration ? p.currentTime / p.duration * 1000 : 0; $('muA').textContent = mmss(p.currentTime || 0); $('muB').textContent = p.duration ? mmss(p.duration) : '0:00'; } $('muP').style.setProperty('--p', $('muP').value / 10 + '%');
  const W = cv.clientWidth, H = cv.clientHeight, dpr = Math.min(2, devicePixelRatio || 1); if (!W) return; const w = Math.round(W * dpr), h = Math.round(H * dpr); if (cv.width !== w || cv.height !== h) { cv.width = w; cv.height = h; }
  const map = LISTS[MUS.list].map, key = map + w; if (key !== bgKey) { bgKey = key; bg = document.createElement('canvas'); bg.width = w; bg.height = h; const b = bg.getContext('2d'); b.scale(dpr, dpr); paintScene(b, map, W, H, H * .7); const v = b.createLinearGradient(0, 0, 0, H); v.addColorStop(0, 'rgba(4,14,30,.15)'); v.addColorStop(1, 'rgba(4,14,30,.62)'); b.fillStyle = v; b.fillRect(0, 0, W, H); }
  if (MUS.an && MUS.on) MUS.an.getByteFrequencyData(bins); else for (let i = 0; i < 64; i++) bins[i] *= .9;
  const low = (bins[1] + bins[2] + bins[3]) / 765; avg += (low - avg) * .05; beat = Math.max(beat * .88, Math.min(1, Math.max(0, low - avg) * 5)); if (MUS.on && low < .02) beat = Math.max(beat, Math.max(0, Math.sin(t * 6)) * .3);
  const c = cv.getContext('2d'); c.setTransform(1, 0, 0, 1, 0, 0); c.drawImage(bg, 0, 0); c.setTransform(dpr, 0, 0, dpr, 0, 0); const k = H / 100, cx = W / 2, fy = H * .73;
  // barres du son, en arc derrière le personnage
  const n = Math.min(44, Math.floor(W / (6.4 * k / 1.6))), bw = W / n; for (let i = 0; i < n; i++) { const m = Math.abs(i - (n - 1) / 2) / (n / 2), v = bins[Math.min(50, 1 + Math.floor(m * 34))] / 255, bh = (3 + v * 50 * (1 - m * .35)) * k; c.fillStyle = `hsla(${186 - m * 34 + v * 24},90%,${66 + v * 16}%,${.28 + v * .5})`; rr(c, i * bw + bw * .18, fy + 8 * k - bh, bw * .64, bh, Math.min(bw * .3, 3)); c.fill(); }
  // le personnage, casque sur la tête
  const w0 = SEA.ready ? SEA.worn : {}, col = ITEMS[w0.color] || null, S = 2.05 * k, hop = beat * 3.4 * k; c.save(); c.translate(cx - S, fy + 3 * k - hop); c.rotate(Math.sin(t * 3) * .035 * (MUS.on ? 1 : .2)); drawLook(c, { fit: fitOn(w0), color: col ? col.hex : PLAYER_DEFS[0].color, dark: col ? col.dk : PLAYER_DEFS[0].dark }, 1, S, t, { sy: 1 + beat * .05, sx: 1 - beat * .03 });
  if (!w0.head) { c.strokeStyle = '#10182c'; c.lineWidth = 3.4 * S; c.lineCap = 'round'; c.beginPath(); c.arc(S, -15 * S, 10.4 * S, Math.PI * 1.02, Math.PI * 1.98); c.stroke(); c.strokeStyle = '#5fe3ee'; c.lineWidth = 1.6 * S; c.stroke(); }
  rr(c, -11.6 * S, -17.4 * S, 6 * S, 9 * S, 2.4 * S); c.fillStyle = '#10182c'; c.fill(); rr(c, -10.6 * S, -16.4 * S, 4 * S, 7 * S, 1.6 * S); c.fillStyle = '#5fe3ee'; c.fill(); c.restore();
  // la table et les deux disques
  const ty = fy + 4 * k; rr(c, cx - 46 * k, ty, 92 * k, 34 * k, 5 * k); let g = c.createLinearGradient(0, ty, 0, ty + 30 * k); g.addColorStop(0, '#26324f'); g.addColorStop(1, '#0c1326'); c.fillStyle = g; c.fill(); c.strokeStyle = '#5fe3ee'; c.lineWidth = .7 * k; c.stroke();
  for (const s of [-1, 1]) { c.save(); c.translate(cx + s * 29 * k, ty + 7.6 * k); c.scale(1, .42); c.fillStyle = '#05080f'; c.beginPath(); c.arc(0, 0, 14.5 * k, 0, 7); c.fill(); c.strokeStyle = 'rgba(255,255,255,.13)'; c.lineWidth = .5 * k; for (const r of [12.6, 10.6, 8.6]) { c.beginPath(); c.arc(0, 0, r * k, 0, 7); c.stroke(); } c.rotate((MUS.on ? t : 0) * 3.4 * (s > 0 ? 1 : .96)); c.fillStyle = 'rgba(255,255,255,.12)'; for (const a of [0, Math.PI]) { c.beginPath(); c.moveTo(0, 0); c.arc(0, 0, 14 * k, a, a + .4); c.fill(); } c.fillStyle = s > 0 ? '#ff7a2b' : '#2f8fe0'; c.beginPath(); c.arc(0, 0, 5.4 * k, 0, 7); c.fill(); c.fillStyle = '#fff'; c.beginPath(); c.arc(2.8 * k, 0, 1.1 * k, 0, 7); c.fill(); c.restore(); }
  for (let i = 0; i < 5; i++) { const x = cx + (i - 2) * 5 * k, v = bins[4 + i * 6] / 255; c.fillStyle = 'rgba(255,255,255,.16)'; c.fillRect(x - .4 * k, ty + 3 * k, .8 * k, 11 * k); rr(c, x - 1.7 * k, ty + (11 - v * 8) * k, 3.4 * k, 2.2 * k, .8 * k); c.fillStyle = ['#ff5a5a', '#ffd34d', '#5fe08a', '#5fb8ff', '#ff8ad6'][i]; c.fill(); }
  // notes qui s'envolent
  if (MUS.on) { const r = mulberry32(9); for (let i = 0; i < 6; i++) { const q = (t * .22 + r()) % 1, x = cx + (r() - .5) * W * .7 + Math.sin(t * 1.6 + i * 2) * 5 * k; c.globalAlpha = Math.sin(q * Math.PI) * .85; c.fillStyle = '#fff'; c.font = `900 ${(8 + r() * 5) * k}px system-ui,sans-serif`; c.textAlign = 'center'; c.fillText(i % 2 ? '♪' : '♫', x, fy - 4 * k - q * 62 * k); } c.globalAlpha = 1; }
}
export function initMusicUI() {
  $('btnMus').onclick = openMusic; $('btnPzMus').onclick = openMusic;
  onMusic(() => { $('btnMus').classList.toggle('playing', MUS.on); $('pzTrack').textContent = MUS.on ? track().title : 'Musique coupée'; });
}
