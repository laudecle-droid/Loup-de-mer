import { $, esc } from '../core/util.js';
import { ACC } from './account.js';
import { NET } from '../net/session.js';
import { settings } from '../core/state.js';
// Records du Dropper : mon meilleur temps et celui de tous les comptes (supabase : map_records, en centièmes de seconde)
export const REC = { ok: false, mine: null, top: null, who: null, me: false };
// en jeu, sous le chrono
export const recHud = () => REC.ok && REC.top ? `${REC.mine ? `Toi ${recT(REC.mine)} · ` : ''}Record ${recT(REC.top)}${REC.me ? '' : REC.who ? ` (${REC.who})` : ''}` : '';
export const recT = c => `${(c / 100).toFixed(1).replace('.', ',')} s`;
export async function loadRecords() {
  if (!ACC.on || !ACC.sb) return; let r = null; try { r = await ACC.sb.rpc('map_records', { p_map: 'dropper' }); } catch (e) { /* pas de réseau */ }
  if (r && !r.error && r.data) Object.assign(REC, { ok: true, mine: null, top: null, who: null, me: false }, r.data); renderRecords();
}
// au salon, sous « Modifier la partie » choisie sur le Dropper
export function renderRecords(mode = NET.role === 'client' && NET.remoteSettings ? NET.remoteSettings.mode : settings.mode) {
  const b = $('recLine'); b.hidden = mode !== 'dropper' || !REC.ok || !REC.top; if (b.hidden) return;
  b.innerHTML = `${ACC.user ? `<span>⏱ Toi <b>${REC.mine ? recT(REC.mine) : '–'}</b></span>` : ''}<span>👑 Record <b>${recT(REC.top)}</b>${REC.me ? ' (toi !)' : REC.who ? ` ${esc(REC.who)}` : ''}</span>`;
}
// fin de partie : a-t-on battu quelque chose ?
export async function recordsAfter(box) {
  if (settings.mode !== 'dropper') return; const mine = REC.mine, top = REC.top, me = REC.me; await loadRecords(); if (!REC.ok || !REC.top || !box.isConnected) return;
  const best = REC.me && (REC.top !== top || !me), own = REC.mine && REC.mine !== mine, d = document.createElement('div'); d.className = 'recEnd' + (best ? ' best' : own ? ' own' : '');
  d.innerHTML = best ? `👑 <b>Record de tous les comptes : ${recT(REC.top)} !</b>` : `${own ? `⭐ <b>Ton nouveau record : ${recT(REC.mine)}</b>` : REC.mine ? `⏱ Ton record : <b>${recT(REC.mine)}</b>` : ''}<span>👑 ${recT(REC.top)}${REC.who ? ` ${esc(REC.who)}` : ''}</span>`; box.append(d);
}
