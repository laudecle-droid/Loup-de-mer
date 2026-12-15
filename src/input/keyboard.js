import { $ } from '../core/util.js';
import { BUFFER, PLAYER_DEFS } from '../core/config.js';
import { G, held, setTOUR } from '../core/state.js';
import { current, nextOrAgain, show } from '../ui/screens.js';
import { goPrep } from '../ui/menu.js';
import { pause, quitToMenu, resume, startGame } from '../game/game.js';
export function keyEls(k) { return document.querySelectorAll(`.key[data-k="${k.replace(/"/g, '')}"]`); }

export function initKeyboard() {
  addEventListener('keydown', e => {
    const k = e.code;
    if (k.startsWith('Arrow') || k === 'Space' || PLAYER_DEFS.some(d => Object.values(d.keys).includes(k))) e.preventDefault();
    if (e.repeat) return;
    held[k] = true;
    if (current === 'scrPrep') {
      keyEls(k).forEach(el => el.classList.add('on'));
      PLAYER_DEFS.forEach((d, i) => { if (d.keys.jump === k) { const c = document.querySelector(`#cards canvas[data-p="${i}"]`); if (c) { c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); } } });
      if ((k === 'Enter' || k === 'NumpadEnter') && !$('btnStart').disabled) startGame();
      else if (k === 'Escape') show('scrMenu');
      return;
    }
    if (current === 'scrMenu') { if ((k === 'Enter' || k === 'NumpadEnter')) goPrep(); return; }
    if (current === 'scrEnd') { if ((k === 'Enter' || k === 'NumpadEnter')) nextOrAgain(); else if (k === 'Escape') $('btnMenu').click(); return; }
    if (current === 'scrPodium') { if ((k === 'Enter' || k === 'NumpadEnter')) { setTOUR(null); startGame(); } else if (k === 'Escape') quitToMenu(); return; }
    if (current === 'scrPause') { if (k === 'Escape' || (k === 'Enter' || k === 'NumpadEnter')) resume(); return; }
    if (G && (G.state === 'play' || G.state === 'countdown')) {
      if (k === 'Escape') { pause(); return; }
      for (const p of G.players) if (k === p.keys.jump) p.jumpBuf = BUFFER;
    }
  });
  addEventListener('keyup', e => { const k = e.code; held[k] = false; keyEls(k).forEach(el => el.classList.remove('on')); });
  addEventListener('blur', () => { for (const k in held) held[k] = false; if (G && (G.state === 'play' || G.state === 'countdown')) pause(); });
}
