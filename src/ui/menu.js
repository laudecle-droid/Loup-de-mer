import { $, clamp } from '../core/util.js';
import { BOT_LVL } from '../bots/bots.js';
import { FONT, PLAYER_DEFS } from '../core/config.js';
import { G, TOUR, setG, setTOUR, settings } from '../core/state.js';
import { MAP_BUILDERS } from '../maps/index.js';
import { MODE_INFO } from '../modes/index.js';
import { connectedPads, padName, pollPads, takePad } from '../input/gamepad.js';
import { current, nextOrAgain, show, stopOrMenu } from './screens.js';
import { deviceOf } from '../input/index.js';
import { drawDyn, drawRot } from '../render/world-draw.js';
import { drawSkin } from '../render/skins.js';
import { isTouchDevice } from '../input/touch.js';
import { layersFor } from '../render/layers.js';
import { loadSettings, saveSettings } from '../core/storage.js';
import { mapIdFor } from '../modes/common.js';
import { parcoursMouse } from '../modes/parcours.js';
import { pause, quitToMenu, resume, startGame, tourDecided } from '../game/game.js';
import { prepHide } from '../maps/kit.js';
import { rotVerts } from '../engine/geometry.js';
export function setupChoices(id, cb) {
  const el = $(id);
  el.addEventListener('click', e => {
    const b = e.target.closest('button'); if (!b || b.disabled) return;
    el.querySelectorAll('button').forEach(x => x.classList.toggle('sel', x === b)); cb(b.dataset.v); saveSettings();
  });
}

export function selectBtn(id, v) { $(id).querySelectorAll('button').forEach(x => x.classList.toggle('sel', x.dataset.v === String(v))); }

export function refreshMenu() {
  const info = MODE_INFO[settings.mode];
  $('modeDesc').textContent = info.desc;
  const par = settings.mode === 'parcours';
  $('chPlayers').querySelectorAll('button').forEach(b => b.disabled = par && b.dataset.v !== '2');
  if (par) { settings.players = 2; selectBtn('chPlayers', 2); }
  // bots : au plus un de moins que le nombre de joueurs (il reste toujours un humain)
  if (settings.bots > settings.players - 1) { settings.bots = settings.players - 1; selectBtn('chBots', settings.bots); }
  $('chBots').querySelectorAll('button').forEach(b => b.disabled = +b.dataset.v > settings.players - 1);
  $('chLevel').style.display = $('lblLevel').style.display = settings.bots > 0 ? '' : 'none';
  const ep = settings.mode === 'epervier';
  if ($('chTime').dataset.kind !== (ep ? 'ep' : 'game')) {
    $('chTime').dataset.kind = ep ? 'ep' : 'game';
    $('lblTime').textContent = ep ? 'Temps / manche' : 'Durée';
    $('chTime').innerHTML = (ep ? [[30, '30 s'], [45, '45 s'], [60, '1 min']] : [[60, '1 min'], [120, '2 min'], [180, '3 min'], [240, '4 min'], [300, '5 min']]).map(([v, t]) => `<button data-v="${v}">${t}</button>`).join('');
    selectBtn('chTime', ep ? settings.epRound : settings.duration);
  }
  $('chTime').style.visibility = $('lblTime').style.visibility = (info.timed || ep) ? 'visible' : 'hidden';
  $('chBest').style.visibility = $('lblBest').style.visibility = settings.format === 'tournament' ? 'visible' : 'hidden';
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

export function drawMapPicker() {
  const c = $('mapCv').getContext('2d');
  c.setTransform(1, 0, 0, 1, 0, 0); c.fillStyle = '#071c21'; c.fillRect(0, 0, 600, 600);
  if (settings.mode === 'loup') {
    const fa = thumbFor('favelas'), ep = thumbFor('epave');
    // favelas en haut (on garde le bas : la plage), épave en dessous (la surface en haut)
    c.drawImage(fa, 0, fa.height - 300, 600, 300, 0, 0, 600, 300);
    c.drawImage(ep, 0, 0, 600, 300, 0, 300, 600, 300);
    const g = c.createLinearGradient(0, 270, 0, 330); g.addColorStop(0, 'rgba(63,159,198,0)'); g.addColorStop(.5, 'rgba(120,200,220,.9)'); g.addColorStop(1, 'rgba(120,200,220,0)');
    c.fillStyle = g; c.fillRect(0, 270, 600, 60);
    const top = settings.map === 'favelas';
    c.fillStyle = 'rgba(4,16,20,.55)'; c.fillRect(0, top ? 300 : 0, 600, 300);
    c.strokeStyle = '#c9fbff'; c.lineWidth = 6; c.strokeRect(3, top ? 3 : 303, 594, 294);
    c.font = `900 34px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'top';
    for (const [lbl, y, on] of [['Les Favelas', 16, top], ["L'Épave", 316, !top]]) { c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(lbl, 20, y); c.fillStyle = on ? '#fff' : 'rgba(255,255,255,.6)'; c.fillText(lbl, 20, y); }
    $('mapLbl').textContent = 'Clique en haut ou en bas pour choisir la carte';
  } else {
    const t = thumbFor(settings.mode), h = Math.min(600, t.height);
    if (t.width === 200) { const sh = Math.ceil(t.height / 3); for (let i = 0; i < 3; i++) c.drawImage(t, 0, i * sh, 200, sh, i * 200, Math.max(0, (600 - sh) / 2), 200, Math.min(600, sh)); c.fillStyle = 'rgba(0,0,0,.5)'; c.fillRect(199, 0, 2, 600); c.fillRect(399, 0, 2, 600); }
    else c.drawImage(t, 0, 0, 600, t.height, 0, (600 - h) / 2, 600, h);
    const nm = MAP_BUILDERS[settings.mode]().name;
    c.font = `900 34px ${FONT}`; c.textAlign = 'left'; c.textBaseline = 'top'; c.lineWidth = 6; c.strokeStyle = 'rgba(0,0,0,.6)'; c.strokeText(nm, 20, 16); c.fillStyle = '#fff'; c.fillText(nm, 20, 16);
    $('mapLbl').textContent = 'Carte propre à ce mode';
  }
}

/* =========================================================
   PRÉPARATION
   ========================================================= */
export const RULES = {
  loup: () => `Le <b>loup</b> porte une flèche rouge : touche un autre joueur pour lui passer le rôle. Le joueur touché est figé une seconde. Les <b>perles</b> vont par paire et te téléportent ; ${settings.map === 'epave' ? 'le <b>coffre</b> te propulse en haut de l’épave' : 'la <b>rivière</b> te propulse sur les toits'}. Le moins longtemps loup gagne.`,
  epervier: () => `L’<b>épervier</b> part du nid au centre. Les oiseaux attendent dans la colonne de gauche, qui a deux sorties (en bas, et en haut à gauche où apparaît parfois une <b>perle</b>). Il faut atteindre le <b>trou à droite</b> : là, on est à l’abri. Un oiseau touché devient épervier. Chaque manche dure 30 s : qui n’est pas arrivé est pris. Les oiseaux à l’abri repartent de la niche à la manche suivante.`,
  drapeau: () => `Chaque joueur a sa <b>zone</b>, teintée de sa couleur. Prends le <b>drapeau</b> au centre, touche celui qui le porte pour le lui voler, et garde-le chez toi : <b>1 point par seconde</b>. Attention au mur qui tombe et au carré qui tourne.`,
  zone: () => `<b>Chacun pour soi</b>, 5 vies (la barre au-dessus de chaque personnage). <b>Saute sur la tête</b> d’un adversaire : il perd une vie (se cogner de côté ne fait que repousser). Au bout de ${Math.round(Math.min(60, Math.max(15, settings.duration * 0.2)))} s, la <b>zone</b> se referme sur la <b>croix rouge</b> : elle s’arrête 20 s à 70 %, puis 10 s à 80 %, se ferme complètement, et il reste 10 s. <b>2 s dehors = une vie en moins</b>. Les <b>geysers</b> soufflent par moments et te portent vers le haut, la <b>roche ponce</b> s’effrite sous tes pieds, des <b>blocs de basalte</b> tombent sur le sommet. Un <b>cœur</b> rend une vie, ou en donne une sixième si tu es au maximum.`,
  dropper: () => `À <b>« Plongez ! »</b> la trappe s’ouvre : c’est une <b>course en chute</b> jusqu’au fond de la fosse. Dirige-toi à gauche et à droite pour éviter les <b>coraux</b>, les <b>murènes</b> qui glissent, les <b>méduses</b> et les <b>ancres</b> qui tournent. Si tu en touches un, tu repars du dernier <b>palier</b> franchi. Tu peux <b>pousser</b> les autres en les cognant. Le <b>premier au fond</b> gagne ; dès qu’un joueur arrive, les autres ont 20 s.`,
  parcours: () => `La <b>souris</b> part en haut à gauche, le <b>chat</b> en bas avec 2 s de retard. La souris doit tirer le <b>levier</b> au fond du couloir : le chat est figé 3 s, la trappe entre les pics s’ouvre, le passage tout en bas du grand mur s’ouvre, et la passerelle du milieu tombe. Passe sous les pics (ou par la trappe), monte par les <b>hachures</b> (le chat passe au travers) et touche la <b>perle</b>.`,
};

export let loadTimers = [];

// carte d'un joueur sur l'écran de préparation : personnage + appareil de contrôle (clic pour changer)
function deviceHTML(i, d) {
  if (i >= settings.players - (settings.bots || 0)) return `<div class="keys"><div class="kc"><div class="key" style="width:auto;padding:0 10px">BOT</div>${BOT_LVL[settings.botLevel].label}</div></div>`;
  const dev = deviceOf(i);
  if (dev.startsWith('pad')) return `<button class="dev" data-p="${i}"><div class="key" style="width:auto;padding:0 10px">🎮 ${padName(+dev.slice(3))} ${+dev.slice(3) + 1}</div><span>Stick ou croix · A pour sauter</span></button>`;
  if (dev === 'touch') return `<button class="dev" data-p="${i}"><div class="key" style="width:auto;padding:0 10px">✋ Tactile</div><span>Flèches et saut à l'écran</span></button>`;
  return `<button class="dev" data-p="${i}"><div class="keys">${['left', 'jump', 'right'].map((k, j) => `<div class="kc"><div class="key" data-k="${d.keys[k]}">${d.labels[j]}</div>${['Gauche', 'Sauter', 'Droite'][j]}</div>`).join('')}</div></button>`;
}
// appareils proposés à un joueur : son clavier, chaque manette libre, le tactile
function deviceChoices(i) {
  const used = new Set(settings.devices.filter((d, j) => j !== i && j < settings.players));
  const list = ['kb', ...connectedPads().map(n => 'pad' + n).filter(d => !used.has(d))];
  if (isTouchDevice() && !used.has('touch')) list.push('touch');
  return list;
}
export function cycleDevice(i) {
  const list = deviceChoices(i), k = list.indexOf(deviceOf(i));
  settings.devices[i] = list[(k + 1) % list.length]; saveSettings(); renderCards();
}
export function flashCard(i) { const c = document.querySelector(`#cards canvas[data-p="${i}"]`); if (c) { c.classList.remove('hop'); void c.offsetWidth; c.classList.add('hop'); } }
export function renderCards() {
  const wrap = $('cards'); wrap.innerHTML = '';
  const id = mapIdFor(settings), skin = MAP_BUILDERS[id]().skin;
  for (let i = 0; i < settings.players; i++) {
    const d = PLAYER_DEFS[i], card = document.createElement('div');
    card.className = 'card'; card.style.setProperty('--c', d.color);
    card.innerHTML = `<div class="nm">${d.name}</div><div class="role">${settings.mode === 'parcours' ? (i === parcoursMouse ? 'la souris' : 'le chat') : MODE_INFO[settings.mode].name}</div><canvas width="128" height="112" data-p="${i}"></canvas>${deviceHTML(i, d)}`;
    wrap.appendChild(card);
    const c = card.querySelector('canvas').getContext('2d');
    c.scale(2, 2); c.translate(32, 50);
    drawSkin(c, settings.mode === 'parcours' ? (i === parcoursMouse ? 'mouse' : 'cat') : skin, d.color, d.dark, 1, { sx: 1.6, sy: 1.6 });
  }
}
export function goPrep() {
  if (settings.mode === 'parcours') settings.players = 2;
  saveSettings();
  const id = mapIdFor(settings);
  renderCards();
  $('prepTitle').textContent = `${settings.format === 'tournament' ? 'Tournoi · ' : ''}${MODE_INFO[settings.mode].name} · ${MAP_BUILDERS[id]().name}`;
  $('rules').innerHTML = RULES[settings.mode]();
  show('scrPrep');
  const bar = $('loadBar'), txt = $('loadTxt'), btn = $('btnStart');
  btn.disabled = true; loadTimers.forEach(clearTimeout);
  bar.style.transition = 'none'; bar.style.width = '0%'; void bar.offsetWidth;
  bar.style.transition = 'width 1.2s cubic-bezier(.4,.1,.3,1)'; bar.style.width = '100%';
  txt.textContent = 'Préparation de la carte…';
  // on prépare les couches pendant la barre de chargement
  setTimeout(() => { const m = MAP_BUILDERS[id](); layersFor(m); }, 30);
  loadTimers = [setTimeout(() => { btn.disabled = false; txt.textContent = connectedPads().length ? 'Prêt ! A pour prendre une manette, Start pour lancer' : 'Prêt ! Teste tes touches, puis Entrée'; }, 1250)];
}

// Manettes dans les menus : A choisit / prend la manette, Start lance ou met en pause.
export function padUiTick() {
  pollPads();
  for (const i of connectedPads()) {
    const a = takePad(i, 'a'), st = takePad(i, 'start');
    if (G && (G.state === 'play' || G.state === 'countdown')) { if (st) pause(); continue; }   // en jeu, A sert à sauter
    if (current === 'scrPause') { if (a || st) resume(); continue; }
    if (current === 'scrMenu') { if (a || st) goPrep(); continue; }
    if (current === 'scrEnd' || current === 'scrPodium') { if (a || st) nextOrAgain(); continue; }
    if (current === 'scrPrep') {
      const mine = settings.devices.indexOf('pad' + i);
      if (a) {
        if (mine >= 0 && mine < settings.players) flashCard(mine);
        else {   // la manette rejoint le premier joueur humain encore au clavier
          const humans = settings.players - (settings.bots || 0);
          for (let j = 0; j < humans; j++) if (deviceOf(j) === 'kb') { settings.devices[j] = 'pad' + i; saveSettings(); renderCards(); flashCard(j); break; }
        }
      }
      if (st && !$('btnStart').disabled) startGame();
    }
  }
}

export function initMenu() {
  loadSettings();
  $('cards').addEventListener('click', e => { const b = e.target.closest('.dev'); if (b) cycleDevice(+b.dataset.p); });
  setupChoices('chMode', v => { settings.mode = v; refreshMenu(); });
  setupChoices('chPlayers', v => { settings.players = +v; refreshMenu(); });
  setupChoices('chBots', v => { settings.bots = +v; refreshMenu(); });
  setupChoices('chLevel', v => settings.botLevel = v);
  setupChoices('chTime', v => { if (settings.mode === 'epervier') settings.epRound = +v; else settings.duration = +v; });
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
    if (settings.mode !== 'loup') return;
    const r = e.currentTarget.getBoundingClientRect();
    settings.map = (e.clientY - r.top) < r.height / 2 ? 'favelas' : 'epave';
    drawMapPicker();
  });
  $('btnNext').onclick = goPrep;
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
