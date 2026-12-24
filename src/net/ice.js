// Serveurs qui aident deux appareils à se joindre.
//  - STUN : chaque appareil apprend son adresse publique (suffit sur la plupart des box).
//  - TURN : relaie les données quand la connexion directe est impossible (4G/5G, réseaux d'entreprise ou d'école).
// Les relais gratuits de PeerJS sont souvent saturés : pour une connexion fiable, mettre ici les identifiants
// d'un service TURN (ExpressTURN, Metered Open Relay… ont des offres gratuites). Ils sont alors visibles dans le code du site.
export const TURN = [];   // exemple : { urls: ['turn:relay1.expressturn.com:3478'], username: '…', credential: '…' }

// identifiants ajoutés sur un appareil (localStorage « loupdemer-turn », tableau au même format) : pour essayer sans republier
function localTurn() { try { const v = JSON.parse(localStorage.getItem('loupdemer-turn') || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; } }

export function iceServers() {
  return [
    { urls: ['stun:stun.l.google.com:19302', 'stun:stun1.l.google.com:19302'] },
    { urls: 'stun:stun.cloudflare.com:3478' },
    { urls: ['turn:eu-0.turn.peerjs.com:3478', 'turn:us-0.turn.peerjs.com:3478'], username: 'peerjs', credential: 'peerjsp' },
    ...TURN, ...localTurn(),
  ];
}
export const hasOwnTurn = () => TURN.length + localTurn().length > 0;

// test du réseau de cet appareil : quels chemins sont possibles (local, adresse publique, relais) ?
export async function testNetwork(ms = 6000) {
  if (!window.RTCPeerConnection) return { ok: false, text: 'Ce navigateur ne gère pas le jeu en ligne.' };
  const pc = new RTCPeerConnection({ iceServers: iceServers() }), seen = new Set();
  pc.createDataChannel('test');
  pc.onicecandidate = e => { if (e.candidate && e.candidate.candidate) { const t = / typ (\w+)/.exec(e.candidate.candidate); if (t) seen.add(t[1]); } };
  await pc.setLocalDescription(await pc.createOffer());
  await new Promise(ok => { const t = setTimeout(ok, ms); pc.onicegatheringstatechange = () => { if (pc.iceGatheringState === 'complete') { clearTimeout(t); ok(); } }; });
  pc.close();
  const pub = seen.has('srflx'), relay = seen.has('relay');
  return { ok: pub || relay, pub, relay, types: [...seen],
    text: relay ? 'Réseau OK : connexion directe' + (pub ? '' : ' peut-être bloquée,') + ' et relais disponible.'
      : pub ? 'Connexion directe possible, mais aucun relais : si elle échoue, le jeu passera par son serveur au bout de quelques secondes (un peu moins fluide).'
        : 'Réseau très fermé : le jeu passera par son serveur (un peu moins fluide). Un autre Wi-Fi ira mieux.' };
}
