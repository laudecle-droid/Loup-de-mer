/* ---------- outils ---------- */
export const $ = id => document.getElementById(id);

export const rand = (a, b) => a + Math.random() * (b - a);

export const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export const lerp = (a, b, t) => a + (b - a) * t;

export const shuffle = a => { a = a.slice(); for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };

export function mulberry32(a) { return function () { a |= 0; a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; }; }

export function rr(c, x, y, w, h, r) { r = Math.max(0, Math.min(r, w / 2, h / 2)); c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

export const fmtFloor = t => { t = Math.max(0, Math.floor(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

export const fmtCeil = t => { t = Math.max(0, Math.ceil(t)); return Math.floor(t / 60) + ':' + String(t % 60).padStart(2, '0'); };

export const hexRgb = h => [1, 3, 5].map(i => parseInt(h.slice(i, i + 2), 16));

export const easeOut = t => 0.5 * t + 0.5 * (1 - (1 - t) * (1 - t));
// texte sûr à insérer dans du HTML (pseudos, messages venus du serveur)
export const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
// ce qui vient d'une autre page (en ligne) n'est jamais cru sur parole : couleur, nombre, et textes sans balise
export const safeHue = c => /^#[0-9a-f]{3,8}$/i.test(c) ? c : '#8899aa';
export const safeNum = (v, max = 1e6) => Number.isFinite(+v) ? Math.max(0, Math.min(max, +v)) : 0;
export const safeMsg = (v, d = 0) => typeof v === 'string' ? v.replace(/[<>"]/g, '').slice(0, 400) : !v || typeof v !== 'object' || d > 6 ? (typeof v === 'object' && v ? null : v) : Array.isArray(v) ? v.slice(0, 200).map(x => safeMsg(x, d + 1)) : Object.fromEntries(Object.entries(v).slice(0, 100).filter(([k]) => k !== '__proto__').map(([k, x]) => [k, safeMsg(x, d + 1)]));
// prévient quand un élément change de taille, à l'image suivante : modifier la page pendant la mesure fait râler le navigateur (« ResizeObserver loop »)
export const onResize = (el, fn) => { let id = 0; new ResizeObserver(() => { cancelAnimationFrame(id); id = requestAnimationFrame(fn); }).observe(el); };
