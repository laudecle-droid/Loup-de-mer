import { $ } from '../core/util.js';
import { MUS, hold } from '../core/music.js';
import { SEASON } from '../cosmetics/catalog.js';
import { audioCtx, sample, sfx } from '../core/sfx.js';
import { current } from './screens.js';
import { settings } from '../core/state.js';
// L'arrivée dans le jeu : l'écran de chargement de la saison, le trailer 3D (une fois par appareil et par saison), et l'ambiance de Noël du salon.
const KEY = 'ldm-trailer-' + SEASON.id, day = () => new Date().toLocaleDateString('sv', { timeZone: 'Europe/Paris' }), inSeason = () => day() >= SEASON.from && day() <= SEASON.to;
const seen = () => { try { return !!localStorage.getItem(KEY); } catch (e) { return true; } }, mark = () => { try { localStorage.setItem(KEY, '1'); } catch (e) { /* stockage bloqué */ } };
const still = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
export function initIntro() {
  const el = $('load'), q = new URLSearchParams(location.search), bye = () => { el.classList.add('out'); setTimeout(() => el.remove(), 520); }; ambiance();
  if (!el) return; if (navigator.webdriver && !q.has('intro')) { el.remove(); return; }   // les tests n'attendent pas
  el.classList.add('ready');
  if (seen() || !inSeason() || q.has('salon') || q.has('code')) { setTimeout(bye, Math.max(0, 900 - performance.now())); return; }
  $('loadGo').hidden = false; $('loadBar').hidden = true;
  $('loadPlay').onclick = async () => { mark(); $('loadPlay').disabled = true; $('loadPlay').textContent = 'Un instant…'; await playTrailer(); el.remove(); };
  $('loadSkip').onclick = () => { mark(); bye(); };
}

/* ---------- trailer ---------- */
let busy = false;
export async function playTrailer() {
  if (busy) return; busy = true; hold(true); const box = document.createElement('div'); box.id = 'film';
  box.innerHTML = `<canvas></canvas><div class="fmCap" aria-live="polite"></div><div class="fmWhite"></div><button class="ghost fmSkip">Passer ⏭</button>
    <div class="fmEnd"><h1>Loup <small>de</small> Mer</h1><p>Saison ${SEASON.id}</p><h2>${SEASON.name}</h2><div class="row"><button class="ghost" data-fm="again">↻ Revoir</button><button class="big" data-fm="go">Jouer</button></div></div>`;
  const cv = box.querySelector('canvas'), cap = box.querySelector('.fmCap'), white = box.querySelector('.fmWhite'), a = audioCtx(); let film = null, F = null, raf = 0, src = null, t0 = 0, last = '', slow = 0, dpr = Math.min(1.75, devicePixelRatio || 1), prev = 0, played = {};
  const gain = a && a.createGain(); if (gain) { gain.gain.value = MUS.off ? 0 : ((settings.music ?? 4) / 10) ** 1.6 * 1.1; gain.connect(a.destination); }
  const now = () => a && src ? a.currentTime - t0 : performance.now() / 1000 - t0, size = () => film.size(box.clientWidth, box.clientHeight, dpr);
  const stop = () => { cancelAnimationFrame(raf); raf = 0; if (src) try { src.stop(); } catch (e) { /* déjà fini */ } src = null; };
  let buf = null, done; const finished = new Promise(f => { done = f; });
  const close = () => { stop(); removeEventListener('resize', onSize); document.removeEventListener('visibilitychange', onHide); removeEventListener('keydown', onKey, true); box.classList.add('out'); setTimeout(() => { if (film) film.dispose(); box.remove(); }, 450); busy = false; hold(false); done(); };
  const end = () => { stop(); if (film) film.draw(F.FILM.T); white.style.opacity = 0; cap.className = 'fmCap'; box.classList.add('end'); };
  const onSize = () => { if (film) { size(); if (!raf) film.draw(F.FILM.T); } }, onHide = () => { if (document.hidden && raf) end(); }, onKey = e => { e.stopImmediatePropagation(); if (e.code === 'Escape') { if (box.classList.contains('end')) close(); else end(); } else if ((e.code === 'Enter' || e.code === 'Space') && box.classList.contains('end')) { e.preventDefault(); close(); } };
  // sons posés sur l'image : [instant, son, volume]
  const FX = [[2.85, 'rires-1', .5], [4.2, 'rires-2', .35], [12.36, 'boule-de-neige', .5], [12.55, 'rires-1', .7], [16.8, 'rires-2', .5], [20.5, 'luge-neige', .5], [23.2, 'rires-1', .45], [25, 'luge-neige', .8], ...[30.9, 31.4, 31.8, 32.3, 32.9, 33.4].map((t, i) => [t, 'boule-de-neige', .4 + i * .08]), [34.15, 'boule-de-neige', 1.4], [37.4, 'rires-1', .6], [40.4, 'foule', .25]];
  const start = () => {
    box.classList.remove('end'); played = {}; slow = 0; prev = 0; if (a && buf) { src = a.createBufferSource(); src.buffer = buf; src.connect(gain); t0 = a.currentTime + .05; src.start(t0, F.FILM.music); } else t0 = performance.now() / 1000;
    const step = n => {
      const t = now(); if (t >= F.FILM.T) { raf = 0; end(); return; } raf = requestAnimationFrame(step); film.draw(Math.max(0, t));
      if (prev) { slow = slow * .94 + (n - prev) * .06; if (slow > 34 && t > 1.5 && dpr > .7) { dpr *= .78; slow = 18; size(); } } prev = n;   // appareil trop lent : on allège l'image
      const c = F.captionAt(t), k = c ? c[2] : ''; if (k !== last) { last = k; cap.className = 'fmCap' + (c ? ' on ' + (c[3] || '') : ''); if (c) cap.textContent = k; }
      white.style.opacity = t < .7 ? 1 - t / .7 : t > 33.95 && t < 36.4 ? Math.min(1, (t - 33.95) / .22) * (t > 34.7 ? 1 - (t - 34.7) / 1.7 : 1) : 0;
      if (t > F.FILM.title) box.classList.add('end'); FX.forEach(([s, id, v], i) => { if (t >= s && !played[i]) { played[i] = 1; if (t - s < .4) sfx.play(id, v); } });
    }; raf = requestAnimationFrame(step);
  };
  box.querySelector('.fmSkip').onclick = end; box.addEventListener('click', e => { const b = e.target.closest('[data-fm]'); if (!b) return; if (b.dataset.fm === 'go') close(); else if (film) { stop(); start(); } });
  try {
    const [T, M, B] = await Promise.all([import('../../vendor/three.module.min.js'), import('../trailer/film.js'), sample('trailer')]); buf = B; F = M; film = F.buildFilm(T, cv); ['rires-1', 'rires-2', 'boule-de-neige', 'luge-neige'].forEach(sample);
    document.body.appendChild(box); size(); for (const t of [2, 11, 15, 20, 30, 38]) { film.draw(t); await new Promise(requestAnimationFrame); }   // tout est préparé avant de commencer : pas d'à-coup
  } catch (e) { console.warn('trailer', e); if (film) film.dispose(); busy = false; hold(false); return; }   // pas de 3D sur cet appareil : on entre dans le jeu
  addEventListener('resize', onSize); document.addEventListener('visibilitychange', onHide); addEventListener('keydown', onKey, true); start(); return finished;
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
