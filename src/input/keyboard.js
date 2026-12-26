import { $ } from '../core/util.js';
import { G } from '../core/state.js';
import { NET } from '../net/session.js';
import { PLAYER_DEFS } from '../core/config.js';
import { charge, resetCharge } from './charge.js';
import { closeModal, modalOpen } from '../ui/modal.js';
import { closeSheets, sheetOpen } from '../ui/sheet.js';
import { current, nextOrAgain } from '../ui/screens.js';
import { flashCard } from '../ui/menu.js';
import { pause, resume } from '../game/game.js';
import { toggleEndReady } from '../ui/online.js';
// Clavier : état des touches et raccourcis des écrans.
// Les sauts sont mémorisés à l'appui (un saut par appui) et consommés par la simulation.

export const held = {};          // touches enfoncées (par code physique : e.code)
const pressed = new Set();       // touches appuyées depuis le dernier pas de simulation

export function takeKey(code) { if (!pressed.has(code)) return false; pressed.delete(code); return true; }
export const keyAct = code => charge(code, !!held[code], takeKey(code));   // lancer : la force, au relâchement
export function resetKeyboard() { resetCharge(); for (const k in held) held[k] = false; pressed.clear(); }
export function keyEls(k) { return document.querySelectorAll(`.key[data-k="${String(k || '').replace(/"/g, '')}"]`); }
const isEnter = k => k === 'Enter' || k === 'NumpadEnter';

export function initKeyboard() {
  addEventListener('keydown', e => {
    const k = e.code;
    if (!k) return;   // remplissage automatique du navigateur (e-mail, mot de passe) : fausse frappe sans touche
    if (modalOpen()) { if (k === 'Escape') closeModal(); return; }   // une fenêtre est ouverte : pas de raccourcis du jeu
    if (k.startsWith('Arrow') || k === 'Space' || PLAYER_DEFS.some(d => Object.values(d.keys).includes(k))) e.preventDefault();
    if (e.repeat) return;
    held[k] = true;
    // salon : on essaie ses touches (elles s'allument sur sa carte), Entrée lance la partie (ou « Prêt ! »)
    if (current === 'scrOnline') {
      if (sheetOpen() && (k === 'Escape' || isEnter(k))) { closeSheets(); return; }
      keyEls(k).forEach(el => el.classList.add('on'));
      PLAYER_DEFS.forEach((d, i) => { if (d.keys.jump === k) flashCard(i); });
      if (isEnter(k) && !$('btnReady').disabled) $('btnReady').click();
      return;
    }
    if (current === 'scrEnd') { if (isEnter(k) && NET.watch) return; if (isEnter(k)) { if (!$('btnEndReady').hidden) toggleEndReady(); else nextOrAgain(); } else if (k === 'Escape' && !$('btnMenu').hidden) $('btnMenu').click(); return; }
    if (current === 'scrPodium') { if (isEnter(k)) $('btnPodAgain').click(); else if (k === 'Escape') $('btnPodMenu').click(); return; }
    if (current === 'scrPause') { if (k === 'Escape' || isEnter(k)) resume(); return; }
    if (G && (G.state === 'play' || G.state === 'countdown')) {
      if (k === 'Escape') { pause(); return; }
      pressed.add(k);
    }
  });
  addEventListener('keyup', e => { const k = e.code; if (!k) return; held[k] = false; keyEls(k).forEach(el => el.classList.remove('on')); });
  addEventListener('blur', () => { resetKeyboard(); if (G && !G.net && (G.state === 'play' || G.state === 'countdown')) pause(); });   // en ligne, on ne fige pas la partie des autres
}
