import { $, esc, fmtFloor } from '../core/util.js';
import { ACC, rpc } from '../account/account.js';
import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { MAP_BUILDERS } from '../maps/index.js';
import { MODE_INFO } from '../modes/index.js';
import { NET, TAPE, leave, replayJump, replayOpen } from '../net/session.js';
import { detailHTML } from '../account/report.js';
import { fpts } from '../account/ui.js';
import { hideTouch } from '../input/index.js';
import { rankOf } from '../game/game.js';
import { show } from './screens.js';
import { toast } from './toast.js';
// Mes dernières parties : la liste et les points viennent du serveur (my_games) ; le film de chaque partie est gardé sur l'appareil.
// Un film, ce sont les instantanés qu'un spectateur recevrait (15 à 30 par seconde), compressés. Les 15 derniers sont gardés.
const KEEP = 15, DB = 'ldm-films';
let cur = null, play = null;

/* ---------- la réserve (IndexedDB ; si le navigateur la refuse, pas de film, c'est tout) ---------- */
const db = () => new Promise((ok, ko) => { const r = indexedDB.open(DB, 1); r.onupgradeneeded = () => { r.result.createObjectStore('info', { keyPath: 'id' }); r.result.createObjectStore('film'); }; r.onsuccess = () => ok(r.result); r.onerror = () => ko(r.error); });
const tx = async (w, f) => { const d = await db(); try { return await new Promise((ok, ko) => { const t = d.transaction(['info', 'film'], w ? 'readwrite' : 'readonly'), q = f(t.objectStore('info'), t.objectStore('film')); t.oncomplete = () => ok(q && q.result); t.onerror = () => ko(t.error); }); } finally { d.close(); } };
const films = () => tx(false, i => i.getAll()).catch(() => []);
const zip = async (s, way) => { const C = way ? window.CompressionStream : window.DecompressionStream; return new Response((way ? new Blob([s]) : s).stream().pipeThrough(new C('gzip'))); };
// une carte retouchée depuis ferait flotter les joueurs : sa signature doit être la même
const sign = id => { const m = MAP_BUILDERS[id](); let h = 7; for (const s of m.solids) h = (h * 31 + Math.round(s.x + s.y * 3 + s.w * 7)) | 0; for (const s of m.slopes) h = (h * 31 + Math.round(s.x1 + s.y1 * 3 + s.x2 * 7 + s.y2)) | 0; return h; };

/* ---------- enregistrer ---------- */
function start(m) { cur = { m: JSON.stringify(m), s: [], n: 0 }; }
function snap(d) { if (!d || !cur || cur.n > 6e6) return; const s = JSON.stringify(d); cur.n += s.length; cur.s.push(s); }   // 6 Mo au plus avant compression
export function replayEnd(r) {
  const f = cur; cur = null; if (!f || NET.watch || settings.demo || !G || f.s.length < 40) return;
  const g = G, me = g.net ? NET.you : Math.max(0, g.players.findIndex(p => !p.bot)), row = rankOf(r).find(e => e[0] === me), id = g.map.id;
  const info = { at: Date.now(), mode: settings.mode, map: id, sig: sign(id), n: g.players.length, bots: g.players.filter(p => p.bot).length, place: row ? row[1] : 0, sec: Math.round(g.elapsed), tour: TOUR ? `${TOUR.round}/${TOUR.bestOf}` : null };
  (async () => {
    if (!window.CompressionStream || !window.indexedDB) return; const tk = await Promise.resolve(g.tk).catch(() => null), body = await (await zip(`{"m":${f.m},"s":[${f.s.join()}]}`, true)).blob(); info.id = tk || 'l' + info.at;
    await tx(true, (i, o) => { i.put(info); o.put(body, info.id); }); const all = (await films()).sort((a, b) => b.at - a.at).slice(KEEP); if (all.length) await tx(true, (i, o) => { for (const x of all) { i.delete(x.id); o.delete(x.id); } });
  })().catch(e => console.warn('film', e));
}

/* ---------- revoir ---------- */
const at = d => d.ck;   // instant de la simulation, présent dans chaque instantané
export async function watchFilm(id) {
  const info = (await films()).find(x => x.id === id), body = info && await tx(false, (i, o) => o.get(id)).catch(() => null); if (!body) { toast('Ce film n’est plus sur cet appareil.', [], 4000); return; }
  if (sign(info.map) !== info.sig) { toast('La carte a changé depuis cette partie : on ne peut plus la revoir.', [], 5000); return; }
  const f = JSON.parse(await (await zip(body, false)).text()), feed = await replayOpen('');
  setTOUR(null); f.m.tour = null; let ck = 0; for (const d of f.s) { if (d.ck === undefined) d.ck = ck; ck = d.ck; }
  feed(f.m); play = { f, feed, i: 0, t: at(f.s[0]), t0: at(f.s[0]), t1: at(f.s[f.s.length - 1]), on: true, last: performance.now() }; $('rpBar').hidden = false; $('rpPlay').textContent = '⏸'; requestAnimationFrame(tick);
}
const label = () => { const p = play; $('rpT').textContent = `${fmtFloor(p.t - p.t0)} / ${fmtFloor(p.t1 - p.t0)}`; if (!p.drag) $('rpAt').value = (p.t - p.t0) / Math.max(.1, p.t1 - p.t0) * 1000; };
function tick(now) {
  const p = play; if (!p) return; if (!G || !NET.link || !NET.link.replay) { play = null; $('rpBar').hidden = true; return; }
  const dt = Math.min(.1, (now - p.last) / 1000); p.last = now; if (p.on) { p.t += dt; while (p.i < p.f.s.length && at(p.f.s[p.i]) <= p.t) p.feed({ t: 'snap', d: p.f.s[p.i++] }); if (p.t >= p.t1) { p.t = p.t1; p.on = false; $('rpPlay').textContent = '↻'; } }
  label(); requestAnimationFrame(tick);
}
function seek(k) { const p = play; if (!p) return; p.t = p.t0 + k * (p.t1 - p.t0); let i = 0; p.f.s.forEach((d, j) => { if (d.full && at(d) <= p.t) i = j; }); replayJump(); p.i = i; while (p.i < p.f.s.length && at(p.f.s[p.i]) <= p.t) p.feed({ t: 'snap', d: { ...p.f.s[p.i++], F: undefined } }); label(); }
const pause = v => { const p = play; if (!p) return; if (v && p.t >= p.t1) seek(0); p.on = v; $('rpPlay').textContent = v ? '⏸' : '▶'; };
async function quit() { play = null; $('rpBar').hidden = true; hideTouch(); setG(null); await leave(); show('scrLeague'); }

/* ---------- la liste ---------- */
const ICON = { loup: '🐺', epervier: '🦅', drapeau: '🚩', zone: '❤️', dropper: '🪂', parcours: '🧀', deneige: '⛄' }, WHEN = d => { const t = new Date(d), k = t.toDateString() === new Date().toDateString(); return k ? t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }) : t.toLocaleDateString('fr-FR', { day: 'numeric', month: 'short' }) + ' ' + t.toLocaleTimeString('fr-FR', { hour: '2-digit', minute: '2-digit' }); };
const mapName = id => { try { return MAP_BUILDERS[id]().name; } catch (e) { return ''; } };
let more = false;
export async function drawHistory(box) {
  if (!box) return; const have = await films(), ids = new Set(have.map(x => x.id)); let rows = [], old = false;
  if (ACC.user) try { rows = await rpc('my_games', { p_n: 40 }) || []; } catch (e) { old = true; }
  const seen = new Set(rows.map(x => x.id)); rows = rows.concat(have.filter(x => !seen.has(x.id)).map(x => ({ ...x, local: true }))).sort((a, b) => new Date(b.at) - new Date(a.at)); if (!box.isConnected) return;
  const L = rows.slice(0, more ? 60 : 6);
  box.innerHTML = `<h2>Mes dernières parties</h2>${old ? '<p class="hint">Les points de chaque partie arrivent bientôt ici.</p>' : ''}${L.length ? `<ul>${L.map(x => { const det = x.detail && +x.pts > 0 ? detailHTML(x.detail) : '', o = (x.with || []).map(esc).join(', ');
    return `<li><i>${ICON[x.mode] || '🎮'}</i><span><b>${esc((MODE_INFO[x.mode] || {}).name || x.mode)}</b> · ${x.place ? `${x.place === 1 ? '1<sup>re</sup>' : `${+x.place}<sup>e</sup>`} sur ${+x.n}` : ''}<small>${esc(WHEN(x.at))} · ${esc(mapName(x.map))}${x.tour ? ` · tournoi ${esc(x.tour)}` : ''}${o ? ` · avec ${o}` : ''}</small></span>${x.local ? '<span class="p nil">–</span>' : `<span class="p${+x.pts > 0 ? '' : ' nil'}">+${fpts(x.pts)}</span>`}${ids.has(x.id) ? `<button class="rv" data-film="${esc(x.id)}">▶ Revoir</button>` : '<span></span>'}${det ? `<details><summary>Détail des points</summary>${det}</details>` : ''}</li>`; }).join('')}</ul>${rows.length > L.length ? '<button class="link" data-more>Voir plus</button>' : ''}` : '<p class="frEmpty">Joue une partie : elle s’affichera ici avec tes points.</p>'}<p class="hint">Les ${KEEP} dernières parties jouées sur cet appareil se revoient en entier.</p>`;
  box.onclick = e => { const b = e.target.closest('button'); if (!b) return; if (b.dataset.film) { b.disabled = true; watchFilm(b.dataset.film).finally(() => { b.disabled = false; }); } else if ('more' in b.dataset) { more = true; drawHistory(box); } };
}
export function initReplay() {
  TAPE.start = start; TAPE.snap = snap;
  $('rpPlay').onclick = () => play && pause(!play.on); $('rpQuit').onclick = quit; const a = $('rpAt'); let was = true;
  a.addEventListener('pointerdown', () => { if (play) { was = play.on; play.on = false; play.drag = true; } }); a.addEventListener('input', () => seek(a.value / 1000)); a.addEventListener('change', () => { if (play) { play.drag = false; play.on = was; $('rpPlay').textContent = was ? '⏸' : '▶'; } });
}
