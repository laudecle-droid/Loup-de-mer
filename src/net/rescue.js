import { ACC } from '../account/account.js';
import { FIRST_TRY, relayAsk, relayWait } from './relay.js';
import { iceServers } from './ice.js';
// Mise en relation de secours : quand le serveur public PeerJS est en panne, les deux navigateurs s'échangent leur « offre » et leur
// « réponse » par un canal temps réel de Supabase (Broadcast), puis se parlent directement, comme d'habitude. Rien n'est gardé en base.
// Ne sert qu'en cas de panne : le nombre de connexions temps réel gratuites est limité.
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

export async function rescueHost(code, h) {
  const conns = new Map(), lines = new Map(), ch = chan(code);
  const gone = id => { const c = conns.get(id); if (!c) return; conns.delete(id); try { c.pc.close(); } catch (e) { /* déjà fermé */ } if (c.line) c.line.close(); if (c.open) h.onLeave(id); };
  await join(ch, async m => {
    if (m.k !== 'offer' || !m.from || conns.has(m.from) || conns.size > 14) return;
    const pc = new RTCPeerConnection({ iceServers: iceServers() }), c = { pc, dc: null, open: false }; conns.set(m.from, c);
    pc.ondatachannel = e => { c.dc = e.channel; const up = () => { if (c.open) return; c.open = true; h.onPeer(m.from); }; c.dc.onopen = up; c.dc.onmessage = v => { up(); read(v, d => h.onData(m.from, d)); }; c.dc.onclose = () => { if (!c.line) gone(m.from); }; if (c.dc.readyState === 'open') up(); };
    pc.onconnectionstatechange = () => { if (['failed', 'closed'].includes(pc.connectionState) && c.open && !c.line) gone(m.from); }; setTimeout(() => { if (!c.open) gone(m.from); }, 45000);
    setTimeout(() => { if (!c.open && conns.get(m.from) === c) relayWait(code + '-' + m.from, lines, { onMsg: d => h.onData(m.from, d), onLost: () => gone(m.from), onUp: l => { c.line = l; c.open = true; h.onPeer(m.from); } }); }, FIRST_TRY - 1000);
    try { await pc.setRemoteDescription(m.sdp); await pc.setLocalDescription(await pc.createAnswer()); say(ch, { k: 'answer', to: m.from, sdp: await described(pc) }); } catch (e) { gone(m.from); }
  }).catch(e => { ACC.sb.removeChannel(ch); throw e; });
  const send = (c, s) => { if (c && c.line) c.line.send(s); else if (c && c.dc && c.dc.readyState === 'open') c.dc.send(s); };
  return { rescue: true, send: (id, msg) => send(conns.get(id), JSON.stringify(msg)), broadcast(msg) { const s = JSON.stringify(msg); for (const c of conns.values()) send(c, s); }, drop: id => gone(id), slowFor: id => !!(conns.get(id) || {}).line, close() { ACC.sb.removeChannel(ch); for (const l of [...lines.values()]) l.close(); for (const c of conns.values()) try { c.pc.close(); } catch (e) { /* déjà fermé */ } conns.clear(); } };
}

export async function rescueClient(code, h) {
  const me = 'r' + Math.random().toString(36).slice(2, 10), ch = chan(code), pc = new RTCPeerConnection({ iceServers: iceServers() }), dc = pc.createDataChannel('jeu', { ordered: true }); let up = false, over = false, line = null;
  const quit = () => { over = true; try { pc.close(); } catch (e) { /* déjà fermé */ } ACC.sb.removeChannel(ch); };
  try {
    await join(ch, m => { if (m.k === 'answer' && m.to === me && pc.signalingState === 'have-local-offer') pc.setRemoteDescription(m.sdp).catch(() => {}); });
    await pc.setLocalDescription(await pc.createOffer()); const sdp = await described(pc);
    await new Promise((ok, ko) => { const ask = setInterval(() => { if (pc.signalingState === 'have-local-offer') say(ch, { k: 'offer', from: me, sdp }); }, 2500), t = setTimeout(() => { clearInterval(ask); ko(new Error(pc.remoteDescription ? 'Connexion impossible entre vos deux appareils.' : 'Aucun salon avec ce code.')); }, 26000);
      relayAsk(code + '-' + me, () => up || over, { onMsg: d => h.onData('host', d), onLost: () => h.onLeave('host') }, () => h.onStep && h.onStep('Liaison directe difficile : essai par le serveur du jeu…')).then(l => { if (!l) return; if (up || over) { l.close(); return; } line = l; clearInterval(ask); clearTimeout(t); ok(); });
      dc.onopen = () => { if (line) return; clearInterval(ask); clearTimeout(t); up = true; ok(); }; say(ch, { k: 'offer', from: me, sdp }); });
  } catch (e) { quit(); throw e; }
  if (line) { quit(); return { rescue: true, slow: true, send: msg => line.send(JSON.stringify(msg)), close: () => line.close() }; }
  ACC.sb.removeChannel(ch);   // la liaison est directe : le canal ne sert plus
  const lost = () => { if (!up || over) return; up = false; over = true; try { pc.close(); } catch (e) { /* déjà fermé */ } h.onLeave('host'); };
  dc.onmessage = e => read(e, d => h.onData('host', d)); dc.onclose = lost; pc.onconnectionstatechange = () => { if (pc.connectionState === 'failed') lost(); };
  return { rescue: true, send(msg) { if (dc.readyState === 'open') dc.send(JSON.stringify(msg)); }, close() { over = true; setTimeout(() => { try { pc.close(); } catch (e) { /* déjà fermé */ } }, 60); } };
}
