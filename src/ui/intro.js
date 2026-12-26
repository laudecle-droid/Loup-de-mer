import { $ } from '../core/util.js';
import { ACC } from '../account/account.js';
import { MAP_BUILDERS } from '../maps/index.js';
import { SEA } from '../account/season.js';
import { SEASON } from '../cosmetics/catalog.js';
import { audioCtx, sample, sfx } from '../core/sfx.js';
import { current } from './screens.js';
import { drawLogo } from './logo.js';
import { hold } from '../core/music.js';
import { paintMenu, thumbFor } from './menu.js';
import { settings } from '../core/state.js';
// L'arrivée dans le jeu : l'écran de chargement de la saison, le trailer 3D (une fois par appareil et par saison), et l'ambiance de Noël du salon.
const KEY = 'ldm-trailer-' + SEASON.id, day = () => new Date().toLocaleDateString('sv', { timeZone: 'Europe/Paris' }), inSeason = () => day() >= SEASON.from && day() <= SEASON.to;
const seen = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } }, mark = () => { try { localStorage.setItem(KEY, '1'); } catch (e) { /* stockage bloqué */ } };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function initIntro() {
  const el = $('load'), q = new URLSearchParams(location.search), bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 520); }; ambiance();
  if (!el) return;
  if (navigator.webdriver && !q.has('intro')) { el.remove(); return; }   // les tests n'attendent pas
  el.classList.add('ready'); const first = !(seen() || !inSeason() || q.has('salon') || q.has('code'));
  prepare(el, first).then(() => { if (!first) { bye(); return; } $('loadGo').hidden = false; $('loadBar').hidden = true; });
  $('loadPlay').onclick = async () => { mark(); $('loadPlay').disabled = true; $('loadPlay').textContent = 'Un instant…'; await playTrailer(); el.remove(); };
  $('loadSkip').onclick = () => { mark(); bye(); };
}
// Tout ce que l'accueil montre est préparé derrière l'écran de chargement : on arrive dans un menu prêt (demandé par Clément).
// Les images des cartes, les polices, le titre, puis le compte et sa tenue. Rien ne peut bloquer l'entrée : 5 s au plus pour le réseau, 10 s en tout.
const wait = ms => new Promise(f => setTimeout(f, ms)), paint = () => Promise.race([new Promise(f => requestAnimationFrame(() => setTimeout(f, 0))), wait(120)]);   // (un onglet caché n'a pas d'images : on n'attend pas)
async function until(ok, ms) { const end = performance.now() + ms; while (!ok() && performance.now() < end) await wait(80); }
export const accountReady = () => ACC.known && (!ACC.coming || (!!ACC.prof && SEA.ready));
async function prepare(el, first) {
  const bar = el.querySelector('#loadBar i'), img = el.querySelector('img'), ids = Object.keys(MAP_BUILDERS), n = ids.length + 3; let k = 0; const step = () => { k++; if (bar) { bar.style.animation = 'none'; bar.style.transition = 'width .25s'; bar.style.width = `${k / n * 100}%`; } };
  const t0 = performance.now(), net = until(accountReady, 5000).then(step), title = Promise.race([img.complete ? 0 : new Promise(f => { img.onerror = f; img.addEventListener('load', f); }), wait(3000)]).then(step), work = (async () => {
    await paint(); if (document.fonts) await Promise.race([document.fonts.ready, wait(2000)]);
    for (const id of ids) { try { thumbFor(id); } catch (e) { console.warn('vignette', id, e); } step(); await paint(); }
    paintMenu(); await paint(); await paint(); step();
  })();
  await Promise.race([Promise.all([net, title, work]), wait(10000)]); if (bar) bar.style.width = '100%';
  await wait(Math.max(first ? 0 : 250, 1100 - (performance.now() - t0)));   // le temps de voir le titre, et la barre finir
}

/* ---------- trailer ---------- */
let busy = false;
export async function playTrailer() {
  if (busy) return; busy = true; hold(true); const box = document.createElement('div'); box.id = 'film';
  box.innerHTML = `<canvas></canvas><div class="fmPo"><b class="l0"></b><b class="l1"></b><b class="l2"></b></div><div class="fmWhite"></div><button class="ghost fmSkip">Passer ⏭</button>
    <div class="fmEnd"><div class="fmT"><h1 class="fmLogo" aria-label="Banquise Party"></h1><p class="ldm">Loup <small>de</small> Mer</p></div><div class="row"><button class="ghost" data-fm="again">↻ Revoir</button><button class="big" data-fm="go">Jouer</button></div></div>`;
  const cv = box.querySelector('canvas'), white = box.querySelector('.fmWhite'), a = audioCtx(); let film = null, F = null, raf = 0, src = null, t0 = 0, slow = 0, dpr = Math.min(1.75, devicePixelRatio || 1), prev = 0;
  const gain = a && a.createGain(); if (gain) { gain.gain.value = ((settings.music ?? 4) / 10) ** 1.6 * 1.1; gain.connect(a.destination); }
  const now = () => a && src ? a.currentTime - t0 : performance.now() / 1000 - t0, size = () => film.size(box.clientWidth, box.clientHeight, dpr);
  const stop = () => { cancelAnimationFrame(raf); raf = 0; if (src) try { src.stop(); } catch (e) { /* déjà fini */ } src = null; };
  const session = v => { try { if (navigator.audioSession) navigator.audioSession.type = v; } catch (e) { /* ancien navigateur */ } }; session('playback');   // iPhone en silencieux : sans cela, la musique du film est muette alors que celle du salon s'entend (une pause de la musique du salon ne coupe pas non plus le film)
  const vol = gain ? gain.gain.value : 0, fade = s => { const q = src; src = null; if (!q) return; gain.gain.cancelScheduledValues(a.currentTime); gain.gain.setValueAtTime(gain.gain.value, a.currentTime); gain.gain.linearRampToValueAtTime(0, a.currentTime + s); setTimeout(() => { try { q.stop(); } catch (e) { /* déjà fini */ } }, s * 1000 + 60); };
  let buf = null, done; const finished = new Promise(f => { done = f; });
  const close = () => { fade(1); stop(); removeEventListener('resize', onSize); document.removeEventListener('visibilitychange', onHide); removeEventListener('keydown', onKey, true); box.classList.add('out'); setTimeout(() => { if (film) film.dispose(); box.remove(); }, 1000); busy = false; session('auto'); hold(false); done(); };
  // le titre tombe comme un bloc de banquise : au choc, l'image tremble et les fissures courent (images préparées avant)
  const logo = box.querySelector('.fmLogo'); let marks = [];
  const crackAt = k => [...logo.children].forEach((c, i) => { c.style.visibility = i === k ? 'visible' : 'hidden'; }), logos = () => { const tall = innerHeight > innerWidth; logo.classList.toggle('tall', tall); logo.replaceChildren(...[0, .4, .75, 1].map(k => { const c = document.createElement('canvas'); drawLogo(c, tall, k); return c; })); crackAt(box.classList.contains('end') ? 3 : 0); };
  const title = anim => { box.classList.toggle('slam', !!anim); box.classList.add('end'); marks.forEach(clearTimeout); marks = []; if (!anim) { crackAt(3); return; } crackAt(0); marks = [setTimeout(() => { sfx.poum(1); }, 270), ...[[290, 1], [390, 2], [520, 3]].map(([ms, k]) => setTimeout(() => crackAt(k), ms))]; };
  const end = () => { fade(2.4); stop(); if (film) film.draw(F.FILM.T); white.style.opacity = 0; if (!box.classList.contains('end')) title(false); };
  const onSize = () => { if (film) { size(); if ((innerHeight > innerWidth) !== logo.classList.contains('tall')) logos(); if (!raf) film.draw(F.FILM.T); } }, onHide = () => { if (document.hidden && raf) end(); }, onKey = e => { e.stopImmediatePropagation(); if (e.code === 'Escape') { if (box.classList.contains('end')) close(); else end(); } else if ((e.code === 'Enter' || e.code === 'Space') && box.classList.contains('end')) { e.preventDefault(); close(); } };
  const start = () => {
    box.classList.remove('end', 'slam'); marks.forEach(clearTimeout); slow = 0; prev = 0; if (a && buf) { src = a.createBufferSource(); src.buffer = buf; src.connect(gain); gain.gain.cancelScheduledValues(0); gain.gain.value = vol; t0 = a.currentTime + .05; src.start(t0, F.FILM.music); } else t0 = performance.now() / 1000;
    const step = n => {
      const t = now(); if (t >= F.FILM.T) { raf = 0; end(); return; } raf = requestAnimationFrame(step); film.draw(Math.max(0, t));
      if (prev) { slow = slow * .94 + (n - prev) * .06; if (slow > 34 && t > 1.5 && dpr > .7) { dpr *= .78; slow = 18; size(); } } prev = n;   // appareil trop lent : on allège l'image
      white.style.opacity = F.FILM.flash(t);
      if (t > F.FILM.title && !box.classList.contains('end')) title(true);
    }; raf = requestAnimationFrame(step);
  };
  box.querySelector('.fmSkip').onclick = end; box.addEventListener('click', e => { const b = e.target.closest('[data-fm]'); if (!b) return; if (b.dataset.fm === 'go') close(); else if (film) { stop(); start(); } });
  try {
    const [T, M, B] = await Promise.all([import('../../vendor/three.module.min.js'), import('../trailer/film.js'), sample('trailer')]); buf = B; F = M; film = F.buildFilm(T, cv);
    document.body.appendChild(box); size(); logos(); for (const t of [2, 4.6, 8, 10.6, 12.6, 15, 17.4, 20, 21.6, 22.6, 24, 26.5, 29, 31.5, 33.6, 34.6, 36.4, 37.6, 38.9, 40]) { film.draw(t); await new Promise(requestAnimationFrame); }   // tout est préparé avant de commencer : pas d'à-coup
  } catch (e) { console.warn('trailer', e); if (film) film.dispose(); busy = false; session('auto'); hold(false); return; }   // pas de 3D sur cet appareil : on entre dans le jeu
  addEventListener('resize', onSize); document.addEventListener('visibilitychange', onHide); addEventListener('keydown', onKey, true); if (a && a.state !== 'running') await Promise.race([a.resume(), new Promise(f => setTimeout(f, 600))]).catch(() => {}); if (a && a.state !== 'running') buf = null; start(); return finished;   // son bloqué par le navigateur : le film avance quand même
}

/* ---------- ambiance de Noël du salon : une guirlande sous la barre et quelques flocons ---------- */
function ambiance() {
  if (!inSeason()) return; document.body.classList.add('noel'); const cv = document.createElement('canvas'); cv.id = 'noel'; cv.setAttribute('aria-hidden', 'true'); $('onStage').after(cv);
  const COL = ['#ff5a5a', '#ffd34d', '#5fe08a', '#5fb8ff', '#ff8ad6'], fl = Array.from({ length: 34 }, (_, i) => ({ x: (i * .618) % 1, y: (i * .377) % 1, r: 1 + (i * 7 % 5) * .42, v: .014 + (i % 7) * .0032, p: i * 1.7 })); let lastT = 0;
  const draw = now => {
    requestAnimationFrame(draw); if (current !== 'scrOnline' || document.hidden || now - lastT < 32) return; const t = still() ? 3 : now / 1000; lastT = now;
    const W = cv.clientWidth, H = cv.clientHeight, d = Math.min(2, devicePixelRatio || 1); if (!W) return; if (cv.width !== Math.round(W * d) || cv.height !== Math.round(H * d)) { cv.width = Math.round(W * d); cv.height = Math.round(H * d); }
    const c = cv.getContext('2d'); c.setTransform(d, 0, 0, d, 0, 0); c.clearRect(0, 0, W, H); const s = Math.min(1.25, Math.max(.78, H / 620));
    for (const f of fl) { const y = ((f.y + t * f.v) % 1.05) * H, x = ((f.x + Math.sin(t * .35 + f.p) * .018 + 1) % 1) * W; c.fillStyle = `rgba(255,255,255,${.35 + (f.r - 1) * .24})`; c.beginPath(); c.arc(x, y, f.r * s * 1.15, 0, 7); c.fill(); }
    const top = $('topBar').offsetHeight + 1, n = Math.max(2, Math.round(W / 250)), w = W / n; c.lineCap = 'round';
    for (let i = 0; i < n; i++) {
      const sag = (15 + (i % 2) * 7) * s, Y = k => top - 3 + Math.sin(k * Math.PI) * sag + Math.sin(t * .8 + i + k * 2) * 1.2 * Math.sin(k * Math.PI); c.strokeStyle = '#0e3b33'; c.lineWidth = 2 * s; c.beginPath(); for (let k = 0; k <= 1.001; k += .05) c.lineTo((i + k) * w, Y(k)); c.stroke();
      const m = Math.max(4, Math.round(w / 38)); for (let j = 0; j < m; j++) { const k = (j + .5) / m, x = (i + k) * w, y = Y(k) + 5 * s, id = i * m + j, on = .5 + .5 * Math.sin(t * 1.7 + id * 1.9), col = COL[id % 5]; const g = c.createRadialGradient(x, y, 0, x, y, 13 * s); g.addColorStop(0, col); g.addColorStop(1, col + '00'); c.globalAlpha = .16 + on * .5; c.fillStyle = g; c.fillRect(x - 13 * s, y - 13 * s, 26 * s, 26 * s); c.globalAlpha = 1; c.fillStyle = '#0e3b33'; c.fillRect(x - 1.5 * s, y - 5 * s, 3 * s, 3 * s); c.fillStyle = col; c.globalAlpha = .55 + on * .45; c.beginPath(); c.ellipse(x, y, 2.7 * s, 3.8 * s, 0, 0, 7); c.fill(); c.globalAlpha = 1; c.fillStyle = 'rgba(255,255,255,.8)'; c.beginPath(); c.arc(x - .8 * s, y - 1.2 * s, .8 * s, 0, 7); c.fill(); }
    }
  }; requestAnimationFrame(draw);
}
