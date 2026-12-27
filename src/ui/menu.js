import { $, clamp, esc, onResize } from '../core/util.js';
import { BOT_LVL } from '../bots/bots.js';
import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { MAPS, MAP_BUILDERS } from '../maps/index.js';
import { MAX_PLAYERS, PLAYER_DEFS, VERSION } from '../core/config.js';
import { MODES, MODE_LIST } from '../modes/index.js';
import { NET } from '../net/session.js';
import { SEA } from '../account/season.js';
import { TOUR_MAX, TOUR_MIN, addStep, dropStep, isTour, loadStep, moreRounds, progOf, roundsOf, syncStep, tourMax } from '../game/program.js';
import { carnetBtn, initCarnet } from './carnet.js';
import { connectedPads, padName, pollPads, takePad } from '../input/gamepad.js';
import { current, nextOrAgain, stopOrMenu } from './screens.js';
import { desktopOnly, isTouchDevice } from '../input/touch.js';
import { deviceOf } from '../input/index.js';
import { drawDyn, drawRot } from '../render/world-draw.js';
import { drawMini } from './minis.js';
import { initPicker, setPicker } from './mappick.js';
import { loadSettings, saveSettings } from '../core/storage.js';
import { mapIdFor } from '../modes/common.js';
import { openModal } from './modal.js';
import { openSuggest } from '../account/suggest.js';
import { pause, pauseQuit, quitToMenu, resume, startGame, tourDecided } from '../game/game.js';
import { prepHide } from '../maps/kit.js';
import { rotVerts } from '../engine/geometry.js';
import { setVol } from '../core/music.js';
import { sfx } from '../core/sfx.js';
import { skipPodium } from './podium.js';
import { versionLine } from './install.js';
// le salon branche ici ce qui suit un changement de réglage (prévenir les amis, redessiner)
export const menuHooks = { changed: () => {} };
export const locked = () => $('sCfg').classList.contains('locked');   // invité dans le salon d'un ami : il voit les réglages du chef
export function setupChoices(id, cb) {
  const el = $(id);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled || locked()) return;
    el.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); cb(b.dataset.v); saveSettings(); menuHooks.changed();
  });
}

export function selectBtn(id, v) { $(id).querySelectorAll('button').forEach(x => x.classList.toggle('sel', x.dataset.v === String(v))); }

// Réglages de la partie dans le salon. s : les réglages montrés (les miens, ou ceux du chef pour un invité) ;
// humans : joueurs humains présents (sur cet écran et en ligne). Les bots complètent jusqu'au maximum du mode.
export function paintCfg(s, lock, humans) {
  const md = MODES[s.mode] || MODE_LIST[0];
  $('modeDesc').textContent = md.descOf ? md.descOf(s) : md.desc;
  $('sCfg').classList.toggle('locked', !!lock); $('cfgLock').hidden = !lock;
  selectBtn('chMode', md.id); selectBtn('chBots', s.bots || 0); selectBtn('chLevel', s.botLevel); selectBtn('chFormat', s.format || 'single');
  const maxBots = botRoom(md, humans, s);
  $('chBots').querySelectorAll('button').forEach(b => b.disabled = +b.dataset.v > maxBots);
  $('chLevel').style.display = $('lblLevel').style.display = s.bots > 0 ? '' : 'none';
  // qui joue, en clair
  $('whoSum').innerHTML = `${humans} joueur${humans > 1 ? 's' : ''}` + (s.bots ? ` + <b>${s.bots} bot${s.bots > 1 ? 's' : ''} ${(BOT_LVL[s.botLevel] || BOT_LVL.intermediaire).label.toLowerCase()}${s.bots > 1 ? 's' : ''}</b>` : md.free && md.free() ? ' · les bots jouent à la course' : ' · aucun bot');
  // durée de la partie, ou temps par manche, ou rien
  const kind = md.time || 'none';
  if ($('chTime').dataset.kind !== kind) {
    $('chTime').dataset.kind = kind;
    $('lblTime').textContent = kind === 'round' ? 'Temps / manche' : kind === 'neige' ? 'Façon' : 'Durée';
    $('chTime').innerHTML = (kind === 'neige' ? [[0, 'Balade'], [60, 'Course 1 min'], [120, 'Course 2 min'], [180, 'Course 3 min']] : kind === 'round' ? [[30, '30 s'], [45, '45 s'], [60, '1 min']] : [[60, '1 min'], [120, '2 min'], [180, '3 min'], [240, '4 min'], [300, '5 min']]).map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('');
  }
  selectBtn('chTime', kind === 'neige' ? s.snowT || 0 : kind === 'round' ? s.epRound : s.duration);
  $('chTime').style.visibility = $('lblTime').style.visibility = kind !== 'none' ? 'visible' : 'hidden';
  carnetBtn(md.id === 'deneige' && !s.snowT);   // la collection se remplit en balade seulement
  if (kind === 'neige') $('chTime').querySelector('[data-v="0"]').disabled = isTour(s);   // un tournoi se joue en course : la balade n'a pas de fin
  for (const b of $('chMode').children) b.disabled = isTour(s) && MODES[b.dataset.v].players.max < humans;   // le Parcours se joue à deux
  paintProg(s, lock);
  paintModes(shown = s); setPicker(s);
}
// le programme du tournoi : une ligne par mode ; celle qu'on touche se règle avec les boutons du dessus (mode, carte, durée)
const lineInfo = q => { const md = MODES[q.mode], id = mapIdFor(q), t = md.time === 'neige' ? `course ${q.snowT / 60} min` : md.time === 'round' ? `${q.epRound} s` : md.time ? `${q.duration / 60} min`.replace('.', ',') : ''; return [md.maps.length > 1 ? MAPS[id].name : '', t].filter(Boolean).join(' · '); };
function paintProg(s, lock) {
  const on = isTour(s); $('prog').hidden = $('lblBest').hidden = !on; if (!on) return;
  const P = progOf(s), all = roundsOf(P), at = Math.min(P.length - 1, s.progAt || 0);
  $('prog').innerHTML = P.map((q, k) => `<div class="pgR${k === at ? ' on' : ''}"><button class="pgM" data-at="${k}" aria-pressed="${k === at}"><b>${esc(MODES[q.mode].name)}</b><small>${esc(lineInfo(q))}</small></button>${lock ? `<span class="pgN">${+q.n} manche${q.n > 1 ? 's' : ''}</span>` : `<button class="pgB" data-less="${k}" aria-label="Une manche de moins"${q.n < 2 || all <= TOUR_MIN ? ' disabled' : ''}>−</button><span class="pgN">${+q.n} manche${q.n > 1 ? 's' : ''}</span><button class="pgB" data-more="${k}" aria-label="Une manche de plus"${all >= TOUR_MAX ? ' disabled' : ''}>+</button><button class="pgB pgX" data-drop="${k}" aria-label="Retirer ce mode"${P.length < 2 ? ' disabled' : ''}>✕</button>`}</div>`).join('')
    + (lock ? '' : `<button class="ghost sm pgAdd" data-add${all >= TOUR_MAX ? ' disabled' : ''}>+ Ajouter un mode</button>`) + `<p class="hint">${all} manches en tout. Les points s’additionnent d’un mode à l’autre.</p>`;
}
function onProg(e) {
  const b = e.target.closest('button'); if (!b || b.disabled || locked()) return; const d = b.dataset; syncStep();
  if (d.at !== undefined) loadStep(+d.at); else if (d.less) moreRounds(+d.less, -1); else if (d.more) moreRounds(+d.more, 1); else if (d.drop) dropStep(+d.drop);
  else if ('add' in d) { const used = settings.prog.map(q => q.mode), n = settings.players - (settings.bots || 0), free = MODE_LIST.filter(m => m.players.max >= Math.max(3, n)), m = free.find(q => !used.includes(q.id)) || free[0]; addStep(m.id); }
  saveSettings(); menuHooks.changed();
}
let shown = settings;   // réglages montrés dans la fenêtre
// une miniature par mode, sur la carte où il se jouerait
export const paintMenu = () => { if (shown) paintModes(shown); };
function paintModes(s) { for (const b of $('chMode').children) drawMini(b.firstChild, b.dataset.v, mapIdFor({ mode: b.dataset.v, map: s.map })); }
// (Déneigeuse : la balade se fait sans bots, ils ne viennent que contre la montre)
// places libres pour des bots : jusqu'au maximum du mode (6 au plus), il reste toujours au moins un humain
export const botRoom = (md, humans, s = settings) => !isTour(s) && md.free && md.free() ? 0 : Math.max(0, Math.min(5, Math.min(isTour(s) ? tourMax(s) : md.players.max, MAX_PLAYERS) - humans));   // en tournoi : la place du mode le plus petit du programme
// mes réglages remis d'aplomb pour ces joueurs : mode existant, bots dans les places libres, total de joueurs
export function fitSettings(humans) {
  const md = MODES[settings.mode] || MODE_LIST[0]; settings.mode = md.id; syncStep();
  settings.bots = Math.max(0, Math.min(settings.bots || 0, botRoom(md, humans)));
  settings.players = humans + settings.bots;
}

export function setSens(v) { settings.sens = clamp(Math.round(+v) || 5, 1, 10); $('sens').value = settings.sens; $('sensVal').textContent = settings.sens; saveSettings(); }

export function applyKeyLayout(v) {
  settings.keys2 = v; const d = PLAYER_DEFS[1];
  // les touches sont lues par leur position physique (e.code) : Q Z D en AZERTY = A W D en QWERTY
  d.labels.splice(0, 3, ...(v === 'qwerty' ? ['A', 'W', 'D'] : ['Q', 'Z', 'D']));
  saveSettings();
  $('chKeys').querySelectorAll('button').forEach(x => x.classList.toggle('sel', x.dataset.v === v));
}

export const thumbs = {};

export function thumbFor(id) {
  if (thumbs[id]) return thumbs[id];
  const m = MAP_BUILDERS[id](); prepHide(m);
  const tall = m.H > 3 * m.W, sc = (tall ? 420 : 860) / m.W, c = document.createElement('canvas');
  c.width = tall ? 420 : 860; c.height = Math.ceil(m.H * sc);
  const g = c.getContext('2d', { willReadFrequently: true }); g.scale(sc, sc);   // gardée en mémoire ordinaire : un téléphone à court de mémoire graphique ne peut pas la vider
  const saveG = G; setG(null);
  m.paintFar(g); m.paintBack(g); m.paintFore(g);
  setG({ map: m, trapOpen: false, players: [], solids: m.solids });
  for (const s of m.solids) if (s.dyn) drawDyn(g, s);
  if (m.rot) { rotVerts(m.rot); drawRot(g, m.rot); }
  setG(saveG);
  return thumbs[id] = c;
}

// cases du sélecteur (repère 600 × 600, remis à l'échelle par mappick.js) : les vignettes sont collées, sans espace, comme un plan
// (choix de Clément). Grille du mode (mapGrid : id -> [colonne, ligne]) : la colonne de droite a une largeur fixe,
// chaque ligne prend la hauteur de sa vignette de droite, les autres vignettes de la ligne s'y alignent ; sans grille,
// les vignettes sont empilées. L'ensemble est agrandi au maximum puis centré.
export function mapCells(md) {
  const ids = md.maps, asp = id => { const t = thumbFor(id); return t.width / t.height; };
  let cells;
  if (md.mapGrid) {
    const cols = Math.max(...ids.map(id => md.mapGrid[id][0])) + 1, rows = Math.max(...ids.map(id => md.mapGrid[id][1])) + 1;
    const rowH = Array.from({ length: rows }, (_, r) => { const id = ids.filter(i => md.mapGrid[i][1] === r).sort((a, b) => md.mapGrid[b][0] - md.mapGrid[a][0])[0]; return id ? 1 / asp(id) : 0; });
    const colW = Array(cols).fill(0);
    for (const id of ids) { const [c, r] = md.mapGrid[id]; colW[c] = Math.max(colW[c], rowH[r] * asp(id)); }
    const x0 = c => colW.slice(0, c).reduce((a, b) => a + b, 0), y0 = r => rowH.slice(0, r).reduce((a, b) => a + b, 0);
    cells = ids.map(id => { const [c, r] = md.mapGrid[id], w = rowH[r] * asp(id); return { id, x: c < cols - 1 ? x0(c) + colW[c] - w : x0(c), y: y0(r), w, h: rowH[r] }; });   // collées sur la couture du milieu
  } else {
    let y = 0; cells = ids.map(id => { const h = 1 / asp(id), q = { id, x: 0, y, w: 1, h }; y += h; return q; });
  }
  const W = Math.max(...cells.map(q => q.x + q.w)), H = Math.max(...cells.map(q => q.y + q.h)), k = Math.min(600 / W, 600 / H), ox = (600 - W * k) / 2, oy = (600 - H * k) / 2;
  return cells.map(q => ({ id: q.id, x: ox + q.x * k, y: oy + q.y * k, w: q.w * k, h: q.h * k }));
}

/* =========================================================
   COMMANDES DES JOUEURS DE CET ÉCRAN
   ========================================================= */

// commandes d'un joueur de cet écran (dans le salon) : Clavier (avec ses touches), Manette ou Tactile
const DEV_TABS = [['kb', '⌨️', 'Clavier'], ['pad', '🎮', 'Manette'], ['touch', '👆', 'Tactile']];
export function deviceHTML(i, d) {
  const dev = deviceOf(i), kind = dev.startsWith('pad') ? 'pad' : dev;
  const tabs = DEV_TABS.map(([id, ic, lb]) => `<button data-p="${i}" data-d="${id}" class="${id === kind ? 'on' : ''}"${id === 'touch' && desktopOnly() ? ' disabled title="Pas d\'écran tactile sur cet appareil"' : ''}><b>${ic}</b>${lb}</button>`).join('');
  let info;
  if (dev === 'pad') info = `<span class="warn">Aucune manette détectée : branche-la et appuie sur A</span>`;
  else if (kind === 'pad') info = `<div class="key" style="width:auto;padding:0 10px">🎮 ${padName(+dev.slice(3))} ${+dev.slice(3) + 1}</div><span>Stick ou croix · A pour sauter${connectedPads().length > 1 ? ' · retouche « Manette » pour changer' : ''}</span>`;
  else if (dev === 'touch') info = `<span>Flèches et saut affichés à l'écran</span>`;
  else info = `<div class="keys">${['left', 'jump', 'right'].map((k, j) => `<div class="kc"><div class="key" data-k="${d.keys[k]}">${d.labels[j]}</div>${['Gauche', 'Sauter', 'Droite'][j]}</div>`).join('')}</div>`;
  return `<div class="devPick">${tabs}</div><div class="devInfo">${info}</div>`;
}
// choix manuel : un seul joueur au tactile (un seul jeu de boutons à l'écran), une manette par joueur
export function chooseDevice(i, kind, count = settings.devices.length) {
  const devs = settings.devices, cur = deviceOf(i);
  if (kind === 'kb') devs[i] = 'kb';
  else if (kind === 'touch') { devs.forEach((d, j) => { if (j !== i && d === 'touch') devs[j] = 'kb'; }); devs[i] = 'touch'; }
  else {
    const mine = cur.startsWith('pad') && cur !== 'pad' ? +cur.slice(3) : -1;
    const others = new Set(); for (let j = 0; j < count; j++) if (j !== i) { const o = deviceOf(j); if (/^pad\d$/.test(o)) others.add(+o.slice(3)); }
    const free = connectedPads().filter(k => !others.has(k) || k === mine);
    // déjà sur une manette : on passe à la manette libre suivante ; sinon la première libre (ou « en attente »)
    const next = mine >= 0 ? free[(free.indexOf(mine) + 1) % free.length] : free[0];
    devs[i] = next === undefined ? 'pad' : 'pad' + next;
    if (next !== undefined) devs.forEach((d, j) => { if (j !== i && d === devs[i]) devs[j] = 'pad'; });
  }
  saveSettings(); menuHooks.changed();
}
export function flashCard(i) { const c = document.querySelector(`#onLocal [data-lc="${i}"]`); if (c) { c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); } }

// Manettes dans les menus : A choisit / prend la manette, Start lance ou met en pause.
let padsSeen = '';
export function padUiTick() {
  pollPads();
  const now = connectedPads().join();   // une manette branchée ou débranchée : les commandes affichées se mettent à jour
  if (now !== padsSeen) { padsSeen = now; if (current === 'scrOnline') menuHooks.changed(); }
  for (const i of connectedPads()) {
    const a = takePad(i, 'a'), st = takePad(i, 'start');
    if (G && (G.state === 'play' || G.state === 'countdown')) { if (st) pause(); continue; }   // en jeu, A sert à sauter
    if (current === 'scrPause') { if (a || st) resume(); continue; }
    if (current === 'scrEnd') { if ((a || st) && !NET.watch) $('btnEndReady').hidden ? nextOrAgain() : $('btnEndReady').click(); continue; }
    if (current === 'scrPodium') { if ((a || st) && !skipPodium()) $('btnPodAgain').click(); continue; }
    if (current === 'scrOnline') {
      if (a && menuHooks.padJoin) menuHooks.padJoin(i);   // A : la manette prend un joueur de cet écran (ou en ajoute un)
      if (st) $('btnReady').click();
    }
  }
}

export function initMenu() {
  loadSettings(); if (isTour(settings)) loadStep(0);   // le programme gardé : on montre sa première ligne
  // téléphone ou tablette sans souris : le joueur 1 joue au doigt (on peut changer sur sa carte)
  // (et seul sur son écran : sur un téléphone, on joue rarement à deux sur le même écran ; un bot pour commencer)
  if (isTouchDevice() && !settings.touchInit) { settings.devices[0] = 'touch'; settings.touchInit = true; settings.localExtra = []; settings.bots = Math.max(1, settings.bots || 0); saveSettings(); }
  // boutons des modes, construits depuis le registre
  $('chMode').innerHTML = MODE_LIST.map(m => `<button data-v="${m.id}"><canvas></canvas>${m.exclu ? `<i>${m.exclu}</i>` : ''}<b>${m.name}</b></button>`).join('');
  onResize($('chMode'), () => paintModes(shown));
  initCarnet();
  let kept = 0;   // bots mis de côté pendant un mode sans bots, puis remis
  setupChoices('chMode', v => { const a = MODES[settings.mode], b = MODES[v]; if (isTour(settings)) { settings.mode = v; return; } if (b.calm && !(a && a.calm)) { kept = settings.bots || 0; settings.bots = 0; } else if (a && a.calm && !b.calm) settings.bots = kept; settings.mode = v; });
  setupChoices('chBots', v => { settings.bots = +v; });
  setupChoices('chLevel', v => settings.botLevel = v);
  setupChoices('chTime', v => { const k = MODES[settings.mode].time; if (k === 'neige') settings.snowT = +v; else if (k === 'round') settings.epRound = +v; else settings.duration = +v; });
  $('sens').addEventListener('input', e => setSens(e.target.value));
  setSens(settings.sens);
  const showVol = () => { $('sfxV').value = settings.sfx ?? 5; $('sfxVal').textContent = settings.sfx ?? 5; }; showVol();
  $('sfxV').addEventListener('input', e => { settings.sfx = +e.target.value; showVol(); saveSettings(); });
  // luminosité : un filtre sur l'image du jeu et du salon (rien à 100 %, donc aucun coût)
  const showLum = () => { const v = settings.lum ?? 100; $('lumV').value = v; $('lumVal').textContent = v + ' %'; for (const id of ['cv', 'onStage']) $(id).style.filter = v === 100 ? '' : `brightness(${v}%)`; }; showLum();
  $('lumV').addEventListener('input', e => { settings.lum = +e.target.value; showLum(); saveSettings(); });
  $('sfxV').addEventListener('change', () => sfx.coin());   // on entend le nouveau volume en lâchant le curseur
  const showMus = () => { $('musV').value = settings.music ?? 4; $('musVal').textContent = settings.music ?? 4; }; showMus();
  $('musV').addEventListener('input', e => { settings.music = +e.target.value; showMus(); setVol(); saveSettings(); });
  setupChoices('chPlain', v => { settings.plain = v === '1'; saveSettings(); }); selectBtn('chPlain', settings.plain ? '1' : '0');
  setupChoices('chKeys', v => { applyKeyLayout(v); });
  applyKeyLayout(settings.keys2 === 'qwerty' ? 'qwerty' : 'azerty');
  // boutons du menu alignés sur les réglages sauvegardés
  for (const [id, k] of [['chMode', 'mode'], ['chBots', 'bots'], ['chLevel', 'botLevel'], ['chFormat', 'format']]) selectBtn(id, settings[k]);
  setupChoices('chFormat', v => { settings.format = v; if (v === 'tournament') { settings.prog = settings.prog || []; settings.progAt = 0; if (settings.prog.length < 2) settings.prog = []; if (settings.prog.length) loadStep(0); syncStep(); } });
  $('prog').addEventListener('click', onProg);
  $('title').innerHTML = [...'LOUP'].map((c, i) => `<span style="animation-delay:${i * .12}s">${c}</span>`).join('') + '<small>de</small>' + [...'MER'].map((c, i) => `<span style="animation-delay:${(i + 5) * .12}s">${c}</span>`).join('');
  $('title').insertAdjacentHTML('beforeend', `<span class="ver">v${VERSION}</span>`);   // sous le logo : jamais sous un bouton
  initPicker();
  // Paramètres (en haut à droite) : sensibilité et touches de J2, prêtés à la fenêtre puis rangés
  $('btnCfg').onclick = () => {
    const box = $('cfgBox'); showMus(); showVol(); $('cfgSea').hidden = !SEA.live;
    openModal('<h2>Paramètres</h2><div class="cfgSlot"></div><p class="cfgVer" id="cfgVer"></p><div class="row mActs"><button class="ghost" id="btnSugg">💡 Faire une suggestion</button><button class="big" data-close>OK</button></div>', b => {
      b.querySelector('.cfgSlot').appendChild(box);
      versionLine(b); b.querySelector('#btnSugg').onclick = openSuggest;   // idée, bug, carte… envoyée à l'administrateur
    }, () => $('cfgHold').appendChild(box));
  };
  $('btnPzCfg').onclick = () => $('btnCfg').onclick();
  $('btnResume').onclick = resume;
  $('btnQuit').onclick = pauseQuit;
  $('btnAgain').onclick = nextOrAgain;
  $('btnMenu').onclick = () => { if (TOUR && tourDecided()) quitToMenu(); else stopOrMenu(); };
  // podium : en ligne, chacun retourne au salon (le prochain tournoi part quand tout le monde est prêt)
  $('podSkip').onclick = () => skipPodium();
  addEventListener('keydown', e => { if (current === 'scrPodium' && ['Escape', 'Enter', 'Space'].includes(e.code) && skipPodium()) { e.preventDefault(); e.stopImmediatePropagation(); } }, true);
  $('btnPodMenu').onclick = () => { if (NET.role && menuHooks.toLobby) menuHooks.toLobby(); else quitToMenu(); };
  $('btnPodAgain').onclick = () => { if (NET.role && menuHooks.toLobby) { menuHooks.toLobby(); return; } setTOUR(null); startGame(); };
  $('btnPause').onclick = () => pause();
}
