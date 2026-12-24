import { G } from '../core/state.js';
import { VERSION } from '../core/config.js';
import { fpsAvg, perf } from '../game/loop.js';
// Outils visibles en jeu :
//  - F3 : panneau de débogage (images/s, temps de calcul, joueurs, bots) ;
//  - toute erreur JavaScript s'affiche dans un bandeau au lieu de figer le jeu en silence.

let panel = null, on = false, lastDraw = 0;

export function initDebug() {
  panel = document.createElement('pre'); panel.id = 'debugPanel'; document.body.appendChild(panel);
  addEventListener('keydown', e => { if (e.code === 'F3') { e.preventDefault(); on = !on; panel.style.display = on ? 'block' : 'none'; } });
  const box = document.createElement('div'); box.id = 'errBox'; document.body.appendChild(box);
  const report = (msg, src) => {
    if (/ResizeObserver loop/.test(msg)) return;   // simple remarque du navigateur, pas une panne
    box.style.display = 'block';
    box.innerHTML = `<b>Oups, une erreur</b> (v${VERSION})<br><code></code><br><button>Fermer</button>`;
    box.querySelector('code').textContent = `${msg}${src ? `\n${src}` : ''}`;
    box.querySelector('button').onclick = () => { box.style.display = 'none'; };
  };
  addEventListener('error', e => report(e.message, e.filename ? `${e.filename.replace(location.origin, '')}:${e.lineno}` : ''));
  addEventListener('unhandledrejection', e => report(String(e.reason && e.reason.stack || e.reason)));
}
export function drawDebug() {
  if (!on || !panel) return;
  const now = performance.now(); if (now - lastDraw < 200) return; lastDraw = now;
  const lines = [`Loup de mer v${VERSION}`, `${fpsAvg.toFixed(0)} i/s · calcul ${perf.update.toFixed(2)} ms · dessin ${perf.render.toFixed(2)} ms · ${perf.steps} pas`];
  if (G) {
    lines.push(`${G.mode && G.mode.id || ''} · carte ${G.map.id} · ${G.state} · ${(G.elapsed || 0).toFixed(1)} s · graine ${G.seed}`);
    for (const p of G.players) {
      const c = p.cmd || {}, b = p.bot;
      lines.push(`J${p.id} ${p.ctrl ? p.ctrl.kind : '?'} x${Math.round(p.x)} y${Math.round(p.y)} dir${c.dir || 0}${p.onGround ? ' sol' : ''}${b ? ` · bot ${b.lvl.label} ${b.why || ''}` : ''}`);
    }
  }
  panel.textContent = lines.join('\n');
}
