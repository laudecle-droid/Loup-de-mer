import { BUFFER, PH, PLAYER_DEFS, PW, RUN, STEP } from '../core/config.js';
import { G, held, setG } from '../core/state.js';
import { MAP_BUILDERS } from '../maps/index.js';
import { newPlayer, updatePlayer } from './player.js';
/* outils de test */
export function sim(x, y, plan, mapId) {
  const saveG = G, saveH = { ...held };
  for (const k in held) held[k] = false;
  const m = mapId && typeof mapId === 'object' ? mapId : (saveG ? saveG.map : MAP_BUILDERS[mapId || 'epave']());
  setG({ map: m, solids: m.solids, movers: [], rot: null, players: [], parts: [], state: 'play', trapOpen: !!plan.trap, mode: { canMove: () => true, speed: () => 1, onCrush() {} } });
  const p = newPlayer(PLAYER_DEFS[0], { x, y }); G.players.push(p);
  p.onGround = true; p.mvx = plan.v0 !== undefined ? plan.v0 : (plan.dir || 0) * RUN * 0.9;   // on arrive en courant (ou à l'arrêt)
  let t = 0, air = false, res = null;
  while (t < 4) {
    const d = (plan.sw && t >= plan.sw[0]) ? plan.sw[1] : plan.dir;
    held[p.keys.left] = d < 0; held[p.keys.right] = d > 0; held[p.keys.jump] = !!plan.jump && t < 0.03; if (plan.jump && t === 0) p.jumpBuf = BUFFER;
    updatePlayer(p, STEP); t += STEP;
    for (const s of m.solids) if (s.kind === 'oneway' && p.y + PH <= s.y + 0.5 && p.x + PW > s.x && p.x < s.x + s.w) s.solidFor.add(p);
    if (!p.onGround) air = true;
    if (air && p.onGround) { res = { x: p.x + PW / 2, y: p.y + PH, time: t }; break; }
  }
  const b = p.bonks;
  for (const s of m.solids) if (s.solidFor) s.solidFor.delete(p);
  setG(saveG); for (const k in held) held[k] = !!saveH[k];
  return Object.assign(res || { x: p.x + PW / 2, y: p.y + PH, timeout: true }, { bonks: b });
}
