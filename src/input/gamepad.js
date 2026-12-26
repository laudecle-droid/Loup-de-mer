import { charge, resetCharge } from './charge.js';
// Manettes (API Gamepad) : stick gauche ou croix pour se déplacer, A (ou B) pour sauter, X (ou Y) pour lancer, Start pour la pause.
// L'état est relu à chaque pas de simulation ; les appuis sont détectés par front montant.
const DEAD = 0.38;
const pads = [];                 // état par index de manette : { connected, id, dir, jump, start, a, prev }

function readPad(gp) {
  const b = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
  const ax = gp.axes[0] || 0;
  const dir = (b(15) || ax > DEAD ? 1 : 0) - (b(14) || ax < -DEAD ? 1 : 0);
  return { dir, jump: b(0) || b(1), act: b(2) || b(3), start: b(9), a: b(0) };
}

export function pollPads() {
  const list = navigator.getGamepads ? navigator.getGamepads() : [];
  for (let i = 0; i < 4; i++) {
    const gp = list[i], st = pads[i] || (pads[i] = { connected: false, prev: {}, pend: { jump: false, act: false, start: false, a: false } });
    if (!gp || !gp.connected) { st.connected = false; st.dir = 0; continue; }
    const now = readPad(gp);
    for (const k of ['jump', 'act', 'start', 'a']) if (now[k] && !st.prev[k]) st.pend[k] = true;   // front montant
    st.prev = now; st.connected = true; st.id = gp.id; st.dir = now.dir;
  }
}
export function padConnected(i) { return !!(pads[i] && pads[i].connected); }
export function connectedPads() { const r = []; for (let i = 0; i < 4; i++) if (padConnected(i)) r.push(i); return r; }
export function padDir(i) { return pads[i] && pads[i].connected ? pads[i].dir : 0; }
export function takePad(i, what) { const st = pads[i]; if (!st || !st.pend[what]) return false; st.pend[what] = false; return true; }
export const padAct = i => charge(`p${i}`, !!(pads[i] && pads[i].connected && pads[i].prev.act), takePad(i, 'act'));   // lancer : la force, au relâchement
export function resetPads() { resetCharge(); for (const st of pads) if (st) for (const k in st.pend) st.pend[k] = false; }
export function padName(i) { const id = (pads[i] && pads[i].id) || ''; return /xbox|xinput/i.test(id) ? 'Xbox' : /054c|playstation|dualsense|dualshock/i.test(id) ? 'PlayStation' : /057e|switch|pro controller/i.test(id) ? 'Switch' : 'Manette'; }
