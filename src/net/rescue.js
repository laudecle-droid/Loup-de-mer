import { ACC } from '../account/account.js';
import { iceServers } from './ice.js';
import { relayAsk, relayWait } from './relay.js';
// Deuxième porte du salon, à côté du serveur public PeerJS (qui a des ratés) : les deux navigateurs s'échangent leur « offre » et leur
// « réponse » par un canal temps réel de Supabase (Broadcast), puis se parlent directement ; et s'ils n'y arrivent pas (4G/5G), tout passe
// par ce serveur (relay.js). L'hôte écoute aux deux portes, l'invité frappe aux deux : la première qui s'ouvre gagne. Rien n'est gardé en base.
export const canRescue = () => !!(ACC.sb && ACC.sb.channel && window.RTCPeerConnection);
const chan = code => ACC.sb.channel('ldm-salon-' + code, { config: { broadcast: { self: false, ack: false } } });
const join = (ch, on) => new Promise((ok, ko) => {
  const t = setTimeout(() => ko(new Error('Le salon de secours ne répond pas.')), 8000);
  ch.on('broadcast', { event: 's' }, m => on(m.payload || {})).subscribe(s => { if (s === 'SUBSCRIBED') { clearTimeout(t); ok(); } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT') { clearTimeout(t); ko(new Error('Le salon de secours ne répond pas.')); } });
});
const say = (ch, payload) => ch.send({ type: 'broadcast', event: 's', payload });
// description complète, chemins réseau compris (on attend 3 s au plus : un serveur STUN muet ne doit pas tout bloquer)
async function described(pc) {
  if (pc.iceGatheringState !== 'complete') await new Promise(ok => { const t = setTimeout(ok, 3000); pc.addEventListener('icegatheringstatechange', () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }); });
  return { type: pc.localDescription.type, sdp: pc.localDescription.sdp };
}
const read = (e, f) => { try { f(JSON.parse(e.data)); } catch (x) { console.error(x); } };

// côté hôte. La porte s'ouvre quand Supabase est prêt, et se rouvre au retour d'une mise en veille : pour envoyer le code, l'hôte quitte
// souvent la page, et un téléphone la met en pause (l'invité, lui, continue de frapper).
export function rescueHost(code, h) {
  const conns = new Map(), lines = new Map(); let ch = null, over = false, timer = 0, tries = 0, hid = 0, busy = false, okReady, koReady;
  const ready = new Promise((ok, ko) => { okReady = ok; koReady = ko; }); ready.catch(() => {});
  const gone = id => { const c = conns.get(id); if (!c) return; conns.delete(id); try { c.pc.close(); } catch (e) { /* déjà fermé */ } if (c.line) c.line.close(); if (c.open) h.onLeave(id); };
  const knock = async m => {
    if (over || m.k !== 'offer' || !m.from) return; const was = conns.get(m.from);
    if (was) { if (was.answer) say(ch, { k: 'answer', to: m.from, sdp: was.answer }); return; }   // il frappe encore : notre réponse s'est perdue
    if (conns.size > 14) return;
    const pc = new RTCPeerConnection({ iceServers: iceServers() }), c = { pc, dc: null, open: false, answer: null }; conns.set(m.from, c);
    pc.ondatachannel = e => { c.dc = e.channel; const up = () => { if (c.open) return; c.open = true; h.onPeer(m.from); }; c.dc.onopen = up; c.dc.onmessage = v => { up(); read(v, d => h.onData(m.from, d)); }; c.dc.onclose = () => { if (!c.line) gone(m.from); }; if (c.dc.readyState === 'open') up(); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState) && c.open && !c.line) gone(m.from); }; setTimeout(() => { if (!c.open) gone(m.from); }, 70000);
    relayWait(code + '-' + m.from, lines, { onMsg: d => h.onData(m.from, d), onLost: () => { if (conns.get(m.from) === c && (c.line || !c.open)) gone(m.from); }, onUp: l => { c.line = l; c.open = true; h.onPeer(m.from); } });
    try { await pc.setRemoteDescription(m.sdp); await pc.setLocalDescription(await pc.createAnswer()); c.answer = await described(pc); say(ch, { k: 'answer', to: m.from, sdp: c.answer }); } catch (e) { /* liaison directe impossible : il reste celle par le serveur */ }
  };
  const open = async () => {
    clearTimeout(timer); if (over || busy) return; busy = true; const old = ch; ch = null;
    try { if (old) ACC.sb.removeChannel(old); if (!canRescue()) throw new Error('pas encore prêt'); const c = chan(code); ch = c; await join(c, knock); if (over) { ACC.sb.removeChannel(c); return; } tries = 0; okReady(); }
    catch (e) { if (ch) ACC.sb.removeChannel(ch); ch = null; if (++tries === 3) koReady(e); if (!over) timer = setTimeout(open, Math.min(30000, 1500 * 2 ** tries)); }
    finally { busy = false; }
  };
  const vis = () => { if (document.hidden) hid = Date.now(); else if (hid && Date.now() - hid > 3000) { hid = 0; tries = 0; open(); } }, back = () => { tries = 0; open(); };
  document.addEventListener('visibilitychange', vis); addEventListener('online', back); open();
  const send = (c, s) => { if (c && c.line) c.line.send(s); else if (c && c.dc && c.dc.readyState === 'open') c.dc.send(s); };
  return { rescue: true, ready, has: id => conns.has(id), send: (id, msg) => send(conns.get(id), JSON.stringify(msg)), broadcast(msg) { const s = JSON.stringify(msg); for (const c of conns.values()) send(c, s); }, drop: id => gone(id), slowFor: id => !!(conns.get(id) || {}).line,
    close() { over = true; clearTimeout(timer); document.removeEventListener('visibilitychange', vis); removeEventListener('online', back); if (ch) ACC.sb.removeChannel(ch); for (const l of [...lines.values()]) l.close(); for (const c of conns.values()) try { c.pc.close(); } catch (e) { /* déjà fermé */ } conns.clear(); } };
}

// côté invité. On frappe toutes les 2,5 s pendant « wait() » millisecondes : l'hôte a peut-être quitté la page un instant
export async function rescueClient(code, h, wait = () => 45000) {
  const me = 'r' + Math.random().toString(36).slice(2, 10), ch = chan(code), pc = new RTCPeerConnection({ iceServers: iceServers() }), dc = pc.createDataChannel('jeu', { ordered: true }); let up = false, over = false, line = null;
  const quit = () => { over = true; try { pc.close(); } catch (e) { /* déjà fermé */ } ACC.sb.removeChannel(ch); };
  try {
    let heard = false; await join(ch, m => { if (m.k === 'answer' && m.to === me) { heard = true; if (pc.signalingState === 'have-local-offer') pc.setRemoteDescription(m.sdp).catch(() => {}); } });
    await pc.setLocalDescription(await pc.createOffer()); const sdp = await described(pc), t0 = performance.now();
    await new Promise((ok, ko) => {
      const done = f => { clearInterval(ask); f(); };
      const ask = setInterval(() => { const t = performance.now() - t0; if (h.over && h.over()) { done(() => ko(new Error('abandon'))); return; } if (t > wait()) { done(() => ko(Object.assign(new Error(heard ? 'Connexion impossible entre vos deux appareils.' : 'Le salon ne répond pas.'), { heard }))); return; }
        if (!heard) { say(ch, { k: 'offer', from: me, sdp }); if (t > 6000 && h.onStep) h.onStep('Ton ami ne répond pas encore : dis-lui de revenir sur la page du jeu, on continue d’essayer…'); } }, 2500);
      relayAsk(code + '-' + me, () => up || over || (h.over && h.over()), { onMsg: d => h.onData('host', d), onLost: () => h.onLeave('host') }, () => {}).then(l => { if (!l) return; if (up || over) { l.close(); return; } line = l; done(ok); });
      dc.onopen = () => { if (line) return; up = true; done(ok); }; say(ch, { k: 'offer', from: me, sdp }); });
  } catch (e) { quit(); throw e; }
  if (line) { quit(); return { rescue: true, slow: true, send: msg => line.send(JSON.stringify(msg)), close: () => line.close() }; }
  ACC.sb.removeChannel(ch);   // la liaison est directe : le canal ne sert plus
  const lost = () => { if (!up || over) return; up = false; over = true; try { pc.close(); } catch (e) { /* déjà fermé */ } h.onLeave('host'); };
  dc.onmessage = e => read(e, d => h.onData('host', d)); dc.onclose = lost; pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') lost(); };
  return { rescue: true, send(msg) { if (dc.readyState === 'open') dc.send(JSON.stringify(msg)); }, close() { over = true; setTimeout(() => { try { pc.close(); } catch (e) { /* déjà fermé */ } }, 60); } };
}
