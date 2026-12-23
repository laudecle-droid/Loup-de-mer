import { $, clamp } from '../core/util.js';
import { BOT_LVL } from '../bots/bots.js';
import { FONT, MAX_PLAYERS, PLAYER_DEFS, VERSION } from '../core/config.js';
import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { MAPS, MAP_BUILDERS } from '../maps/index.js';
import { MODES, MODE_LIST } from '../modes/index.js';
import { NET } from '../net/session.js';
import { connectedPads, padName, pollPads, takePad } from '../input/gamepad.js';
import { current, nextOrAgain, stopOrMenu } from './screens.js';
import { desktopOnly, isTouchDevice } from '../input/touch.js';
import { deviceOf } from '../input/index.js';
import { drawDyn, drawRot } from '../render/world-draw.js';
import { loadSettings, saveSettings } from '../core/storage.js';
import { mapIdFor } from '../modes/common.js';
import { openModal } from './modal.js';
import { openSuggest } from '../account/suggest.js';
import { pause, quitToMenu, resume, startGame, tourDecided } from '../game/game.js';
import { prepHide } from '../maps/kit.js';
import { rotVerts } from '../engine/geometry.js';
// le salon branche ici ce qui suit un changement de réglage (prévenir les amis, redessiner)
export const menuHooks = { changed: () => {} };
const locked = () => $('sCfg').classList.contains('locked');   // invité dans le salon d'un ami : il voit les réglages du chef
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
  $('modeDesc').textContent = md.desc;
  $('sCfg').classList.toggle('locked', !!lock); $('cfgLock').hidden = !lock;
  selectBtn('chMode', md.id); selectBtn('chBots', s.bots || 0); selectBtn('chLevel', s.botLevel); selectBtn('chFormat', s.format || 'single'); selectBtn('chBest', s.bestOf || 3);
  const maxBots = botRoom(md, humans);
  $('chBots').querySelectorAll('button').forEach(b => b.disabled = +b.dataset.v > maxBots);
  $('chLevel').style.display = $('lblLevel').style.display = s.bots > 0 ? '' : 'none';
  // qui joue, en clair
  $('whoSum').innerHTML = `${humans} joueur${humans > 1 ? 's' : ''}` + (s.bots ? ` + <b>${s.bots} bot${s.bots > 1 ? 's' : ''} ${(BOT_LVL[s.botLevel] || BOT_LVL.intermediaire).label.toLowerCase()}${s.bots > 1 ? 's' : ''}</b>` : ' · aucun bot');
  // durée de la partie, ou temps par manche, ou rien
  const kind = md.time || 'none';
  if ($('chTime').dataset.kind !== kind) {
    $('chTime').dataset.kind = kind;
    $('lblTime').textContent = kind === 'round' ? 'Temps / manche' : 'Durée';
    $('chTime').innerHTML = (kind === 'round' ? [[30, '30 s'], [45, '45 s'], [60, '1 min']] : [[60, '1 min'], [120, '2 min'], [180, '3 min'], [240, '4 min'], [300, '5 min']]).map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('');
  }
  selectBtn('chTime', kind === 'round' ? s.epRound : s.duration);
  $('chTime').style.visibility = $('lblTime').style.visibility = kind !== 'none' ? 'visible' : 'hidden';
  $('chBest').style.display = $('lblBest').style.display = s.format === 'tournament' ? '' : 'none';
  drawMapPicker(s);
}
// places libres pour des bots : jusqu'au maximum du mode (6 au plus), il reste toujours au moins un humain
export const botRoom = (md, humans) => Math.max(0, Math.min(5, Math.min(md.players.max, MAX_PLAYERS) - humans));
// mes réglages remis d'aplomb pour ces joueurs : mode existant, bots dans les places libres, total de joueurs
export function fitSettings(humans) {
  const md = MODES[settings.mode] || MODE_LIST[0]; settings.mode = md.id;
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
  const tall = m.H > 3 * m.W, sc = (tall ? 200 : 600) / m.W, c = document.createElement('canvas');
  c.width = tall ? 200 : 600; c.height = Math.ceil(m.H * sc);
  const g = c.getContext('2d'); g.scale(sc, sc);
  const saveG = G; setG(null);
  m.paintFar(g); m.paintBack(g); m.paintFore(g);
  setG({ map: m, trapOpen: false, players: [], solids: m.solids });
  for (const s of m.solids) if (s.dyn) drawDyn(g, s);
  if (m.rot) { rotVerts(m.rot); drawRot(g, m.rot); }
  setG(saveG);
  return thumbs[id] = c;
}

// cases du sélecteur (coordonnées du canvas 600 × 600) : les vignettes sont collées, sans espace, comme un plan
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

// sélecteur de carte : une case par carte jouable dans le mode (clic pour choisir)
export function drawMapPicker(s = settings) {
  const c = $('mapCv').getContext('2d'), md = MODES[s.mode] || MODES[settings.mode], ids = md.maps, sel = mapIdFor(s);
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#071c21'; c.fillRect(0, 0, 600, 600);
  c.font = `900 34px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
  const label = (txt, y, on) => { c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(txt, 20, y); c.fillStyle = on ? '#fff' : 'rgba(255,255,255,.6)'; c.fillText(txt, 20, y); };
  if (ids.length > 1) {
    // une carte par case, séparées, chaque carte vue en entier (proportions gardées), titre sous l'image ;
    // en grille de deux colonnes si le mode le demande (cases choisies par Clément), sinon l'une sous l'autre
    const cells = mapCells(md);
    for (const { id, x, y, w, h } of cells) {
      c.drawImage(thumbFor(id), x, y, w, h);
      if (id !== sel) { c.fillStyle = 'rgba(4,16,20,.45)'; c.fillRect(x, y, w, h); }
      // nom de la carte, dans l'image, en bas
      const fs = Math.max(18, Math.min(28, w / 11)); c.font = `900 ${fs}px ${FONT}`; c.textAlign = 'center'; c.textBaseline = 'bottom';
      c.lineWidth = 5; c.strokeStyle = 'rgba(0,0,0,.7)'; c.strokeText(MAPS[id].name, x + w / 2, y + h - 8);
      c.fillStyle = id === sel ? '#fff' : 'rgba(255,255,255,.75)'; c.fillText(MAPS[id].name, x + w / 2, y + h - 8);
    }
    const q = cells.find(q => q.id === sel);
    if (q) { c.strokeStyle = '#c9fbff'; c.lineWidth = 6; c.strokeRect(q.x + 3, q.y + 3, q.w - 6, q.h - 6); }
    c.textAlign = 'left'; c.textBaseline = 'top'; c.font = `900 34px ${FONT}`;
    $('mapLbl').textContent = locked() ? 'Carte choisie par le chef du salon' : 'Clique sur une carte pour la choisir';
  } else {
    const t = thumbFor(sel), h = Math.min(600, t.height);
    if (t.width === 200) { const sh = Math.ceil(t.height / 3); for (let i = 0; i < 3; i++) c.drawImage(t, 0, i * sh, 200, sh, i * 200, Math.max(0, (600 - sh) / 2), 200, Math.min(600, sh)); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(199, 0, 2, 600); c.fillRect(399, 0, 2, 600); }
    else c.drawImage(t, 0, 0, 600, t.height, 0, (600 - h) / 2, 600, h);
    label(MAPS[sel].name, 16, true);
    $('mapLbl').textContent = 'Carte propre à ce mode';
  }
}

/* =========================================================
   COMMANDES DES JOUEURS DE CET ÉCRAN
   ========================================================= */

// commandes d'un joueur de cet écran (dans le salon) : Clavier (avec ses touches), Manette ou Tactile
const DEV_TABS = [['kb', '⌨️', 'Clavier'], ['pad', '🎮', 'Manette'], ['touch', '✋', 'Tactile']];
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
    if (current === 'scrEnd') { if (a || st) $('btnEndReady').hidden ? nextOrAgain() : $('btnEndReady').click(); continue; }
    if (current === 'scrPodium') { if (a || st) $('btnPodAgain').click(); continue; }
    if (current === 'scrOnline') {
      if (a && menuHooks.padJoin) menuHooks.padJoin(i);   // A : la manette prend un joueur de cet écran (ou en ajoute un)
      if (st) $('btnReady').click();
    }
  }
}

export function initMenu() {
  loadSettings();
  // téléphone ou tablette sans souris : le joueur 1 joue au doigt (on peut changer sur sa carte)
  // (et seul sur son écran : sur un téléphone, on joue rarement à deux sur le même écran ; un bot pour commencer)
  if (isTouchDevice() && !settings.touchInit) { settings.devices[0] = 'touch'; settings.touchInit = true; settings.localExtra = []; settings.bots = Math.max(1, settings.bots || 0); saveSettings(); }
  $('scrOnline').insertAdjacentHTML('beforeend', `<div class="ver">v${VERSION}</div>`);
  // boutons des modes, construits depuis le registre
  $('chMode').innerHTML = MODE_LIST.map(m => `<button data-v="${m.id}">${m.name}</button>`).join('');
  setupChoices('chMode', v => { settings.mode = v; });
  setupChoices('chBots', v => { settings.bots = +v; });
  setupChoices('chLevel', v => settings.botLevel = v);
  setupChoices('chTime', v => { if (MODES[settings.mode].time === 'round') settings.epRound = +v; else settings.duration = +v; });
  $('sens').addEventListener('input', e => setSens(e.target.value));
  setSens(settings.sens);
  setupChoices('chKeys', v => { applyKeyLayout(v); });
  applyKeyLayout(settings.keys2 === 'qwerty' ? 'qwerty' : 'azerty');
  // boutons du menu alignés sur les réglages sauvegardés
  for (const [id, k] of [['chMode', 'mode'], ['chBots', 'bots'], ['chLevel', 'botLevel'], ['chFormat', 'format'], ['chBest', 'bestOf']]) selectBtn(id, settings[k]);
  setupChoices('chFormat', v => { settings.format = v; });
  setupChoices('chBest', v => settings.bestOf = +v);
  $('title').innerHTML = [...'LOUP'].map((c, i) => `<span style="animation-delay:${i * .12}s">${c}</span>`).join('') + '<small>de</small>' + [...'MER'].map((c, i) => `<span style="animation-delay:${(i + 5) * .12}s">${c}</span>`).join('');
  $('mapCv').addEventListener('click', e => {
    const md = MODES[settings.mode]; if (md.maps.length < 2 || locked()) return;
    const r = e.currentTarget.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 600, py = (e.clientY - r.top) / r.height * 600;
    const cells = mapCells(md), d = q => Math.hypot(Math.max(q.x - px, 0, px - q.x - q.w), Math.max(q.y - py, 0, py - q.y - q.h));
    const hit = cells.reduce((a, q) => d(q) < d(a) ? q : a);   // la case touchée, ou la plus proche (clic entre deux cases)
    settings.map = hit.id;
    saveSettings(); menuHooks.changed();
  });
  // Paramètres (en haut à droite) : sensibilité et touches de J2, prêtés à la fenêtre puis rangés
  $('btnCfg').onclick = () => {
    const box = $('cfgBox');
    openModal('<h2>Paramètres</h2><div class="cfgSlot"></div><div class="row mActs"><button class="ghost" id="btnSugg">💡 Faire une suggestion</button><button class="big" data-close>OK</button></div>', b => {
      b.querySelector('.cfgSlot').appendChild(box);
      b.querySelector('#btnSugg').onclick = openSuggest;   // idée, bug, carte… envoyée à l'administrateur
    }, () => $('cfgHold').appendChild(box));
  };
  $('btnResume').onclick = resume;
  $('btnQuit').onclick = quitToMenu;
  $('btnAgain').onclick = nextOrAgain;
  $('btnMenu').onclick = () => { if (TOUR && tourDecided()) quitToMenu(); else stopOrMenu(); };
  // podium : en ligne, chacun retourne au salon (le prochain tournoi part quand tout le monde est prêt)
  $('btnPodMenu').onclick = () => { if (NET.role && menuHooks.toLobby) menuHooks.toLobby(); else quitToMenu(); };
  $('btnPodAgain').onclick = () => { if (NET.role && menuHooks.toLobby) { menuHooks.toLobby(); return; } setTOUR(null); startGame(); };
  $('btnPause').onclick = () => pause();
}
