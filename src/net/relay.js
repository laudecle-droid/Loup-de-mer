import { ACC } from '../account/account.js';
// Liaison de dernier recours : quand deux appareils n'arrivent pas à se joindre directement (4G/5G, box qui bloque) et qu'aucun relais
// TURN ne répond, les messages passent par le temps réel de Supabase (Broadcast). C'est un peu moins fluide, mais ça marche partout.
// Quota gratuit : 100 messages par seconde et 2 millions par mois, chaque envoi comptant double (envoyé + reçu). D'où les paquets :
// au plus dix envois par seconde et par sens. Broadcast ne garantit pas la livraison : les paquets sont numérotés et redemandés.
// Canal : le code du salon + l'identifiant tiré au hasard par l'invité, que seuls lui et l'hôte connaissent.
const KEEP = 120, DEAD = 20000;
export const FIRST_TRY = 4500;   // la liaison directe a ce temps d'avance
export function relayLine(name, me, { onMsg, onHi, onUp, onLost }) {
  const ch = ACC.sb.channel('ldm-relais-' + name, { config: { broadcast: { self: false, ack: false } } });
  const L = { iv: 100, up: false, over: false }, sent = new Map(), early = new Map(); let out = [], n = 0, want = 0, last = 0, heard = performance.now(), timer = 0, asked = 0, tail = 0;
  const post = o => { if (L.over !== 2) try { ch.send({ type: 'broadcast', event: 'r', payload: Object.assign({ f: me }, o) }); } catch (e) { /* canal coupé : redemandé plus tard */ } };
  const flush = () => { clearTimeout(timer); timer = 0; if (!out.length) return; last = performance.now(); const p = { n, iv: L.iv, m: '[' + out.join() + ']' }; out = []; sent.set(n++, p); sent.delete(n - KEEP); tail = 2; post(p); };
  const end = told => { if (L.over) return; L.over = 1; if (!told) { flush(); const bye = () => post({ k: 'bye', p: [...sent.values()].slice(-6) }); bye(); setTimeout(bye, 120); setTimeout(bye, 260); }   // l'au revoir emporte les derniers paquets, et se répète : plus personne ne pourra les redemander
    clearInterval(beat); clearTimeout(timer); setTimeout(() => { L.over = 2; ACC.sb && ACC.sb.removeChannel(ch); }, 400); if (L.up) onLost(); };
  const miss = () => { const t = performance.now(); if (t - asked > 350) { asked = t; post({ k: 'miss', n: want }); } };
  const deliver = p => { want++; let a; try { a = JSON.parse(p.m); } catch (e) { return; } for (const m of a) { if (L.over) return; try { onMsg(m); } catch (e) { console.error(e); } } };
  const take = p => {
    if (p.n > want) { if (early.size < KEEP) early.set(p.n, p); miss(); return; }
    if (p.n < want) return;
    deliver(p); while (early.has(want)) { const q = early.get(want); early.delete(want); deliver(q); }
  };
  ch.on('broadcast', { event: 'r' }, ({ payload: p }) => {
    if (!p || p.f === me || L.over) return; heard = performance.now();
    if (p.k === 'hi') { post({ k: 'yo' }); return; }
    if (p.k === 'yo') { if (onHi) onHi(); return; }
    if (p.k === 'bye') { if (L.up) for (const q of p.p || []) take(q); end(true); return; }
    if (!L.up && onUp) { L.up = true; onUp(); }   // premier vrai message : l'invité a choisi cette liaison
    if (p.k === 'miss') { if (p.n < n && !sent.has(p.n)) { end(); return; } for (let i = p.n; i < n; i++) post(sent.get(i)); return; }
    if (p.k === 'hb') { if (p.n > want) miss(); return; }
    if (!Number.isInteger(p.n) || typeof p.m !== 'string') return;
    if (me === 'c' && p.iv >= 100 && p.iv <= 1000) L.iv = p.iv;   // l'hôte donne la cadence, selon le nombre d'invités à relayer
    take(p);
  });
  const beat = setInterval(() => { const t = performance.now(); if (!L.up) return; if (t - heard > DEAD) { end(); return; } if (t - last > (tail ? 450 : 3000)) { last = t; tail = Math.max(0, tail - 1); post({ k: 'hb', n }); } }, 300);   // peu après le dernier paquet, deux rappels : s'il s'est perdu, l'autre le voit
  L.ready = new Promise(ok => { ch.subscribe(s => { if (s === 'SUBSCRIBED') ok(true); else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') ok(false); }); });
  L.hi = () => post({ k: 'hi' });
  L.send = s => { if (L.over) return; out.push(s); if (!timer) timer = setTimeout(flush, Math.max(0, last + L.iv - performance.now())); };
  L.close = () => end();
  return L;
}
// côté hôte : on attend l'invité dont la liaison directe tarde. up(ligne) quand il passe vraiment par ici
export function relayWait(name, lines, { onMsg, onUp, onLost }) {
  if (lines.has(name) || lines.size > 7) return;
  const pace = () => { const k = [...lines.values()].filter(l => l.up).length; for (const l of lines.values()) l.iv = Math.max(100, 50 * k); };
  const L = relayLine(name, 'h', { onMsg, onUp: () => { pace(); onUp(L); }, onLost: () => { lines.delete(name); pace(); onLost(); } });
  lines.set(name, L); setTimeout(() => { if (!L.up) { L.close(); lines.delete(name); } }, 70000);
}
// côté invité : donne la ligne dès que l'hôte y répond, null sinon. dead() vrai : la liaison directe a abouti, on arrête
export async function relayAsk(name, dead, cb, step) {
  await new Promise(ok => setTimeout(ok, FIRST_TRY)); if (dead()) return null; step();
  let yo = false; const L = relayLine(name, 'c', Object.assign({ onHi: () => { yo = true; } }, cb)); await L.ready;
  for (let i = 0; i < 75 && !yo && !dead(); i++) { L.hi(); await new Promise(ok => setTimeout(ok, 800)); }
  if (!yo || dead()) { L.close(); return null; }
  L.up = true; return L;
}
