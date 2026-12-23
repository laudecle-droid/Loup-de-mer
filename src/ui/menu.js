import { $, clamp, esc } from '../core/util.js';
import { BOT_LVL } from '../bots/bots.js';
import { FONT, PLAYER_DEFS, VERSION } from '../core/config.js';
import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { MAPS, MAP_BUILDERS } from '../maps/index.js';
import { MODES, MODE_LIST } from '../modes/index.js';
import { connectedPads, padName, pollPads, takePad } from '../input/gamepad.js';
import { current, nextOrAgain, show, stopOrMenu } from './screens.js';
import { desktopOnly, isTouchDevice } from '../input/touch.js';
import { deviceOf } from '../input/index.js';
import { drawDyn, drawRot } from '../render/world-draw.js';
import { drawSkin } from '../render/skins.js';
import { fitPlayers, mapIdFor } from '../modes/common.js';
import { layersFor } from '../render/layers.js';
import { loadSettings, saveSettings } from '../core/storage.js';
import { openModal } from './modal.js';
import { openSuggest } from '../account/suggest.js';
import { pause, quitToMenu, resume, startGame, tourDecided } from '../game/game.js';
import { prepHide } from '../maps/kit.js';
import { rotVerts } from '../engine/geometry.js';
import { seatHTML, seatName } from '../account/seats.js';
export function setupChoices(id, cb) {
  const el = $(id);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    el.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); cb(b.dataset.v); saveSettings();
  });
}

export function selectBtn(id, v) { $(id).querySelectorAll('button').forEach(x => x.classList.toggle('sel', x.dataset.v === String(v))); }

export function refreshMenu() {
  const md = MODES[settings.mode] || MODE_LIST[0]; settings.mode = md.id;
  $('modeDesc').textContent = md.desc;
  // joueurs : ce qu'accepte le mode ; bots : au plus un de moins que le nombre de joueurs (il reste toujours un humain)
  fitPlayers(settings);
  $('chPlayers').querySelectorAll('button').forEach(b => b.disabled = +b.dataset.v < md.players.min || +b.dataset.v > md.players.max);
  selectBtn('chPlayers', settings.players); selectBtn('chBots', settings.bots);
  $('chBots').querySelectorAll('button').forEach(b => b.disabled = +b.dataset.v > settings.players - 1);
  $('chLevel').style.display = $('lblLevel').style.display = settings.bots > 0 ? '' : 'none';
  // qui joue, en clair
  const hum = settings.players - (settings.bots || 0);
  $('whoSum').innerHTML = `${hum} humain${hum > 1 ? 's' : ''}` + (settings.bots ? ` + <b>${settings.bots} bot${settings.bots > 1 ? 's' : ''} ${BOT_LVL[settings.botLevel].label.toLowerCase()}${settings.bots > 1 ? 's' : ''}</b>` : ' · aucun bot');
  // durée de la partie, ou temps par manche, ou rien
  const kind = md.time || 'none';
  if ($('chTime').dataset.kind !== kind) {
    $('chTime').dataset.kind = kind;
    $('lblTime').textContent = kind === 'round' ? 'Temps / manche' : 'Durée';
    $('chTime').innerHTML = (kind === 'round' ? [[30, '30 s'], [45, '45 s'], [60, '1 min']] : [[60, '1 min'], [120, '2 min'], [180, '3 min'], [240, '4 min'], [300, '5 min']]).map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('');
    selectBtn('chTime', kind === 'round' ? settings.epRound : settings.duration);
  }
  $('chTime').style.visibility = $('lblTime').style.visibility = kind !== 'none' ? 'visible' : 'hidden';
  $('chBest').style.display = $('lblBest').style.display = settings.format === 'tournament' ? '' : 'none';
  drawMapPicker();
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
export function drawMapPicker() {
  const c = $('mapCv').getContext('2d'), md = MODES[settings.mode], ids = md.maps, sel = mapIdFor(settings);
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
    $('mapLbl').textContent = 'Clique sur une carte pour la choisir';
  } else {
    const t = thumbFor(sel), h = Math.min(600, t.height);
    if (t.width === 200) { const sh = Math.ceil(t.height / 3); for (let i = 0; i < 3; i++) c.drawImage(t, 0, i * sh, 200, sh, i * 200, Math.max(0, (600 - sh) / 2), 200, Math.min(600, sh)); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(199, 0, 2, 600); c.fillRect(399, 0, 2, 600); }
    else c.drawImage(t, 0, 0, 600, t.height, 0, (600 - h) / 2, 600, h);
    label(MAPS[sel].name, 16, true);
    $('mapLbl').textContent = 'Carte propre à ce mode';
  }
}

/* =========================================================
   PRÉPARATION
   ========================================================= */

export let loadTimers = [];

// carte d'un joueur sur l'écran de préparation : personnage + choix de la manière de jouer (Clavier, Manette, Tactile)
const DEV_TABS = [['kb', '⌨️', 'Clavier'], ['pad', '🎮', 'Manette'], ['touch', '✋', 'Tactile']];
function deviceHTML(i, d) {
  if (i >= settings.players - (settings.bots || 0)) return `<div class="keys"><div class="kc"><div class="key" style="width:auto;padding:0 10px">BOT</div>${BOT_LVL[settings.botLevel].label}</div></div>`;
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
export function chooseDevice(i, kind) {
  const devs = settings.devices, cur = deviceOf(i);
  if (kind === 'kb') devs[i] = 'kb';
  else if (kind === 'touch') { devs.forEach((d, j) => { if (j !== i && d === 'touch') devs[j] = 'kb'; }); devs[i] = 'touch'; }
  else {
    const mine = cur.startsWith('pad') && cur !== 'pad' ? +cur.slice(3) : -1;
    const others = new Set(); for (let j = 0; j < settings.players; j++) if (j !== i) { const o = deviceOf(j); if (/^pad\d$/.test(o)) others.add(+o.slice(3)); }
    const free = connectedPads().filter(k => !others.has(k) || k === mine);
    // déjà sur une manette : on passe à la manette libre suivante ; sinon la première libre (ou « en attente »)
    const next = mine >= 0 ? free[(free.indexOf(mine) + 1) % free.length] : free[0];
    devs[i] = next === undefined ? 'pad' : 'pad' + next;
    if (next !== undefined) devs.forEach((d, j) => { if (j !== i && d === devs[i]) devs[j] = 'pad'; });
  }
  saveSettings(); renderCards();
}
export function flashCard(i) { const c = document.querySelector(`#cards canvas[data-p="${i}"]`); if (c) { c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); } }
export function renderCards() {
  const wrap = $('cards'); wrap.innerHTML = ''; wrap.classList.toggle('many', settings.players > 4);
  const md = MODES[settings.mode], skin = MAPS[mapIdFor(settings)].skin;
  for (let i = 0; i < settings.players; i++) {
    const d = PLAYER_DEFS[i], card = document.createElement('div');
    card.className = 'card'; card.style.setProperty('--c', d.color);
    const humans = settings.players - (settings.bots || 0), nm = seatName(i);
    card.innerHTML = `<div class="nm">${nm ? esc(nm) : d.name}</div><div class="role">${md.roleName ? md.roleName(i) : md.name}</div><canvas width="128" height="112" data-p="${i}"></canvas>${deviceHTML(i, d)}${seatHTML(i, humans)}`;
    wrap.appendChild(card);
    const c = card.querySelector('canvas').getContext('2d');
    c.scale(2, 2); c.translate(32, 50);
    drawSkin(c, md.skinFor ? md.skinFor(i) : skin, d.color, d.dark, 1, { sx: 1.6, sy: 1.6 });
  }
}
export function goPrep() {
  fitPlayers(settings);
  saveSettings();
  const id = mapIdFor(settings);
  renderCards();
  $('prepTitle').textContent = `${settings.format === 'tournament' ? 'Tournoi · ' : ''}${MODES[settings.mode].name} · ${MAPS[id].name}`;
  $('rules').innerHTML = MODES[settings.mode].rules();
  show('scrPrep');
  const bar = $('loadBar'), txt = $('loadTxt'), btn = $('btnStart');
  btn.disabled = true; loadTimers.forEach(clearTimeout);
  bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth;
  bar.style.transition = 'width 1.2s cubic-bezier(.4,.1,.3,1)'; bar.style.width = '100%';
  txt.textContent = 'Préparation de la carte…';
  // on prépare les couches pendant la barre de chargement
  setTimeout(() => { const m = MAP_BUILDERS[id](); layersFor(m); }, 30);
  loadTimers = [setTimeout(() => { btn.disabled = false; txt.textContent = connectedPads().length ? 'Prêt ! A pour prendre une manette, Start pour lancer' : isTouchDevice() ? 'Prêt ! Touche « Lancer la partie »' : 'Prêt ! Teste tes touches, puis Entrée'; }, 1250)];
}

// Manettes dans les menus : A choisit / prend la manette, Start lance ou met en pause.
let padsSeen = '';
export function padUiTick() {
  pollPads();
  const now = connectedPads().join();   // une manette branchée ou débranchée : les cartes se mettent à jour
  if (now !== padsSeen) { padsSeen = now; if (current === 'scrPrep') renderCards(); }
  for (const i of connectedPads()) {
    const a = takePad(i, 'a'), st = takePad(i, 'start');
    if (G && (G.state === 'play' || G.state === 'countdown')) { if (st) pause(); continue; }   // en jeu, A sert à sauter
    if (current === 'scrPause') { if (a || st) resume(); continue; }
    if (current === 'scrMenu') { if (a || st) goPrep(); continue; }
    if (current === 'scrEnd' || current === 'scrPodium') { if (a || st) nextOrAgain(); continue; }
    if (current === 'scrPrep') {
      const humans = settings.players - (settings.bots || 0);
      let mine = -1; for (let j = 0; j < humans; j++) if (deviceOf(j) === 'pad' + i) mine = j;
      if (a) {
        if (mine >= 0) flashCard(mine);
        else {   // manette sans joueur : elle rejoint le premier joueur encore au clavier (jamais un joueur au tactile)
          for (let j = 0; j < humans; j++) if (deviceOf(j) === 'kb') { settings.devices[j] = 'pad' + i; saveSettings(); renderCards(); flashCard(j); break; }
        }
      }
      if (st && !$('btnStart').disabled) startGame();
    }
  }
}

export function initMenu() {
  loadSettings();
  // téléphone ou tablette sans souris : le joueur 1 joue au doigt (on peut changer sur sa carte)
  if (isTouchDevice() && !settings.touchInit) { settings.devices[0] = 'touch'; settings.touchInit = true; saveSettings(); }
  $('scrMenu').insertAdjacentHTML('beforeend', `<div class="ver">v${VERSION}</div>`);
  // boutons des modes, construits depuis le registre
  $('chMode').innerHTML = MODE_LIST.map(m => `<button data-v="${m.id}">${m.name}</button>`).join('');
  $('cards').addEventListener('click', e => { const b = e.target.closest('.devPick button'); if (b && !b.disabled) chooseDevice(+b.dataset.p, b.dataset.d); });
  setupChoices('chMode', v => { settings.mode = v; refreshMenu(); });
  setupChoices('chPlayers', v => { settings.players = +v; refreshMenu(); });
  setupChoices('chBots', v => { settings.bots = +v; refreshMenu(); });
  setupChoices('chLevel', v => settings.botLevel = v);
  setupChoices('chTime', v => { if (MODES[settings.mode].time === 'round') settings.epRound = +v; else settings.duration = +v; });
  $('sens').addEventListener('input', e => setSens(e.target.value));
  setSens(settings.sens);
  setupChoices('chKeys', v => { applyKeyLayout(v); refreshMenu(); });
  applyKeyLayout(settings.keys2 === 'qwerty' ? 'qwerty' : 'azerty');
  // boutons du menu alignés sur les réglages sauvegardés
  for (const [id, k] of [['chMode', 'mode'], ['chPlayers', 'players'], ['chBots', 'bots'], ['chLevel', 'botLevel'], ['chFormat', 'format'], ['chBest', 'bestOf']]) selectBtn(id, settings[k]);
  setupChoices('chFormat', v => { settings.format = v; refreshMenu(); });
  setupChoices('chBest', v => settings.bestOf = +v);
  $('title').innerHTML = [...'LOUP'].map((c, i) => `<span style="animation-delay:${i * .12}s">${c}</span>`).join('') + '<small>de</small>' + [...'MER'].map((c, i) => `<span style="animation-delay:${(i + 5) * .12}s">${c}</span>`).join('');
  $('mapCv').addEventListener('click', e => {
    const md = MODES[settings.mode]; if (md.maps.length < 2) return;
    const r = e.currentTarget.getBoundingClientRect(), px = (e.clientX - r.left) / r.width * 600, py = (e.clientY - r.top) / r.height * 600;
    const cells = mapCells(md), d = q => Math.hypot(Math.max(q.x - px, 0, px - q.x - q.w), Math.max(q.y - py, 0, py - q.y - q.h));
    const hit = cells.reduce((a, q) => d(q) < d(a) ? q : a);   // la case touchée, ou la plus proche (clic entre deux cases)
    settings.map = hit.id;
    saveSettings(); drawMapPicker();
  });
  $('btnNext').onclick = goPrep;
  // Paramètres (en haut à droite) : sensibilité et touches de J2, prêtés à la fenêtre puis rangés
  $('btnCfg').onclick = () => {
    const box = $('cfgBox');
    openModal('<h2>Paramètres</h2><div class="cfgSlot"></div><div class="row mActs"><button class="ghost" id="btnSugg">💡 Faire une suggestion</button><button class="big" data-close>OK</button></div>', b => {
      b.querySelector('.cfgSlot').appendChild(box);
      b.querySelector('#btnSugg').onclick = openSuggest;   // idée, bug, carte… envoyée à l'administrateur
    }, () => $('cfgHold').appendChild(box));
  };
  $('btnBack').onclick = () => show('scrMenu');
  $('btnStart').onclick = startGame;
  $('btnResume').onclick = resume;
  $('btnQuit').onclick = quitToMenu;
  $('btnAgain').onclick = nextOrAgain;
  $('btnMenu').onclick = () => { if (TOUR && tourDecided()) quitToMenu(); else stopOrMenu(); };
  $('btnPodMenu').onclick = quitToMenu;
  $('btnPodAgain').onclick = () => { setTOUR(null); startGame(); };
  $('btnPause').onclick = () => pause();
}
