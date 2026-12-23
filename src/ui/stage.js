import { DANCE_T, drawBadge } from '../cosmetics/extras.js';
import { SEA } from '../account/season.js';
import { drawWho } from '../cosmetics/looks.js';
import { paintAir, paintScene } from './scenes.js';
// Scène du salon en ligne (façon Fortnite) : les joueurs en vrai, debout sur un sol poli (ombre et reflet), en perspective.
// Moi au premier plan au centre, les autres de chaque côté ; au-dessus de chacun, son nom, une couronne pour le chef
// du salon, une petite tête de robot pour les bots, et son état (prêt, pas prêt…). Les persos suivent la carte choisie.

let cv = null, data = null, raf = 0, bgId = '', bgCv = null, bgKey = '';

const DANCING = {};   // qui danse : clé du joueur → début
export function danceNow(key) { DANCING[key] = performance.now() / 1000; }
// e : [{ name, color, dark, skin, chef, bot, state ('ok' | 'wait' | 'end' | 'away'), me, label }]
export function setStage(canvas, entries, mapId) {
  cv = canvas; data = entries;
  bgId = mapId;
  if (!raf) raf = requestAnimationFrame(frame);
}
export function stopStage() { if (raf) cancelAnimationFrame(raf); raf = 0; }

function frame(ts) {
  raf = 0;
  if (!cv || !cv.isConnected || !cv.offsetParent) return;   // écran caché : on s'arrête
  draw(ts / 1000);
  raf = requestAnimationFrame(frame);
}

function rr(c, x, y, w, h, r) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }

const floorK = (W, H) => H > W ? .52 : .7;   // hauteur du sol sous le joueur principal
// le décor de la carte (scenes.js) ne bouge pas : peint une fois par taille d'écran, en pleine définition
const horizon = (W, H) => H * (floorK(W, H) - .1);
function backdrop(W, H, dpr) {
  const key = `${bgId}|${W}|${H}|${dpr}`; if (key === bgKey && bgCv) return bgCv;
  bgKey = key; bgCv = document.createElement('canvas'); bgCv.width = Math.round(W * dpr); bgCv.height = Math.round(H * dpr);
  const c = bgCv.getContext('2d'); c.scale(dpr, dpr); paintScene(c, bgId, W, H, horizon(W, H));
  // un peu d'ombre sous les barres du haut et du bas (textes lisibles), une lumière douce sous les joueurs
  let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, 'rgba(4,16,26,.62)'); g.addColorStop(.2, 'rgba(4,16,26,0)'); g.addColorStop(.72, 'rgba(3,12,20,0)'); g.addColorStop(1, 'rgba(3,12,20,.8)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const fl = H * floorK(W, H); c.save(); c.translate(W / 2, fl); c.scale(1, .2); g = c.createRadialGradient(0, 0, 10, 0, 0, W * .5); g.addColorStop(0, 'rgba(255,255,255,.2)'); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.fillRect(-W / 2, -W * .5, W, W); c.restore();
  return bgCv;
}
// Place des joueurs : moi au centre, devant ; les autres de chaque côté, un peu plus loin à chaque pas. Des places
// régulières : les étiquettes ne se recouvrent jamais, quel que soit l'écran.
const SIDE = [0, -1, 1, -2, 2, -3];
function draw(t) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.drawImage(backdrop(W, H, dpr), 0, 0, W, H); paintAir(c, bgId, W, H, horizon(W, H), t);
  const list = (data || []).slice(0, 6), n = list.length, tall = H > W, room = W * (tall ? .96 : .84);
  const k = Math.min(H / (tall ? 150 : 96), room / Math.max(n, tall ? 3 : 3.6) / 31), gap = Math.min(room / n, k * 48), mid = n % 2 ? 0 : .5, floor = H * floorK(W, H);
  list.map((e, i) => ({ e, o: SIDE[i], i })).sort((a, b) => Math.abs(b.o) - Math.abs(a.o))
    .forEach(({ e, o, i }) => { const d = Math.abs(o); drawOne(c, e, W / 2 + (o + mid) * gap, floor - d * H * .035, k * (1 - d * .1), t + i * .7, o + mid > 0 ? -1 : 1, gap - 6); });
}

let rf = null;
function reflect(c, e, x, y, k, face, pose, hop) {   // le perso retourné, estompé vers le bas (dessiné à part pour le fondu)
  const w = Math.ceil(44 * k), h = Math.ceil(17 * k); rf = rf || document.createElement('canvas');
  if (rf.width !== w || rf.height !== h) { rf.width = w; rf.height = h; }
  const r = rf.getContext('2d'); r.setTransform(1, 0, 0, 1, 0, 0); r.globalCompositeOperation = 'source-over'; r.clearRect(0, 0, w, h);
  r.save(); r.translate(w / 2, hop); r.scale(1, -1); drawWho(r, e, k, face, pose.t, { ...pose, sx: pose.sx / k, sy: pose.sy / k }); r.restore();
  r.globalCompositeOperation = 'destination-in'; const g = r.createLinearGradient(0, 0, 0, h); g.addColorStop(0, 'rgba(0,0,0,.42)'); g.addColorStop(1, 'rgba(0,0,0,0)'); r.fillStyle = g; r.fillRect(0, 0, w, h);
  c.drawImage(rf, x - w / 2, y);
}

function drawOne(c, e, x, y, k, t, face, room) {
  const H = cv.clientHeight;
  const away = e.state === 'away';
  c.save(); c.globalAlpha = away ? 0.45 : 1;
  const hop = e.state === 'ok' && !e.bot ? Math.max(0, Math.sin(t * 2.4)) ** 8 * 7 * k : 0;   // il saute de joie de temps en temps s'il est prêt
  const dn = e.look && e.look.dance || 'd-saut', dt = DANCING[e.key] ? performance.now() / 1000 - DANCING[e.key] : -1; if (dt > DANCE_T[dn] * 2) delete DANCING[e.key];
  const pose = { t, sx: k, sy: k * (1 + Math.sin(t * 2) * 0.015), wag: Math.sin(t * 5) * 2 };
  // posé sur le sol : reflet qui s'efface, ombre de contact sous les pieds ; anneau vert quand le joueur est prêt
  reflect(c, e, x, y, k, face, pose, hop);
  // cercles d'eau, fins et discrets : deux fixes, un qui s'étale doucement
  for (const [q, a] of [[.62, .4], [1, .24], [.45 + .75 * ((t * .35) % 1), .42 * (1 - (t * .35) % 1)]]) { c.strokeStyle = `rgba(190,240,255,${a})`; c.lineWidth = 1.2; c.beginPath(); c.ellipse(x, y, 21 * k * q, 5.4 * k * q, 0, 0, Math.PI * 2); c.stroke(); }
  if (e.state === 'ok' && !e.bot) { c.strokeStyle = 'rgba(90,230,120,.9)'; c.lineWidth = 2.5; c.shadowColor = '#5ae678'; c.shadowBlur = 10; c.beginPath(); c.ellipse(x, y, 17 * k, 4 * k, 0, 0, Math.PI * 2); c.stroke(); c.shadowBlur = 0; }
  const sh = 1 - hop / (14 * k); c.save(); c.translate(x, y); c.scale(1, .24); const g = c.createRadialGradient(0, 0, 0, 0, 0, 14 * k * sh);
  g.addColorStop(0, `rgba(0,8,14,${.85 * sh})`); g.addColorStop(.55, `rgba(0,8,14,${.55 * sh})`); g.addColorStop(1, 'rgba(0,8,14,0)'); c.fillStyle = g; c.beginPath(); c.arc(0, 0, 14 * k * sh, 0, Math.PI * 2); c.fill(); c.restore();
  c.save(); c.translate(x, y - hop); drawWho(c, e, k, face, t, { ...pose, sx: pose.sx / k, sy: pose.sy / k, dance: dt >= 0 ? dn : null, dt, pet: true }); c.restore();
  // étiquette : icône (couronne, robot), nom, état
  let fs = Math.max(11, Math.min(19, 4.6 * k)), name = e.name; const tall = SEA.live && e.look && e.look.fit && (e.look.fit.head || ['s-casse', 's-givre', 's-lutin'].includes(e.look.fit.body)) ? 9 : 0, ty = Math.max(H * .17, y - (31 + tall) * k - hop - fs);
  let icon = e.chef || e.bot ? fs * 1.15 : 0; const wide = () => { c.font = `800 ${fs}px system-ui, sans-serif`; return c.measureText(name).width + icon + (icon ? 6 : 0) + 16; };
  c.textBaseline = 'middle'; while (wide() > room && fs > 10) fs -= .5;
  if (e.bot && wide() > room) icon = 0;   // à l'étroit : « Bot 2 » en entier plutôt que la tête de robot
  while (wide() > room && name.length > 3) name = name.replace(/…$/, '').slice(0, -1) + '…';   // jamais plus large que sa place
  const w = wide(), h = fs + 9;
  c.fillStyle = 'rgba(6,22,32,.78)'; rr(c, x - w / 2, ty - h / 2, w, h, h / 2); c.fill();
  if (e.look && e.look.badge) drawBadge(c, e.look.badge, x - w / 2, ty - h / 2, w, h, t); rr(c, x - w / 2, ty - h / 2, w, h, h / 2);
  c.strokeStyle = e.me ? '#fff' : e.color; c.lineWidth = e.me ? 2 : 1.5; c.stroke();
  let ix = x - w / 2 + 8;
  if (e.chef) { crown(c, ix + icon / 2, ty, icon); ix += icon + 6; } else if (icon) { robot(c, ix + icon / 2, ty, icon); ix += icon + 6; }
  c.fillStyle = '#fff'; c.textAlign = 'left'; if (e.look && e.look.badge) { c.lineWidth = 3; c.lineJoin = 'round'; c.strokeStyle = 'rgba(4,14,24,.8)'; c.strokeText(name, ix, ty + 0.5); } c.fillText(name, ix, ty + 0.5);
  const st = { ok: ['Prêt', '#6be38a'], wait: ['Pas prêt', '#ff8a7a'], end: ['Aux résultats', '#c5d3dc'], away: ['Reconnexion…', '#c5d3dc'], bot: [e.label || 'Bot', '#9fd8ff'] }[e.bot ? 'bot' : e.state] || ['', '#fff'];
  c.font = `700 ${Math.max(10, fs - 3)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillStyle = st[1];
  c.fillText(st[0], x, ty - h / 2 - fs * 0.5);
  c.restore();
}

function crown(c, x, y, s) {   // couronne du chef du salon
  const w = s, h = s * 0.72;
  c.save(); c.translate(x, y + h * 0.05);
  c.fillStyle = '#ffd34d'; c.strokeStyle = '#a5741a'; c.lineWidth = 1.2;
  c.beginPath(); c.moveTo(-w / 2, h / 2); c.lineTo(-w / 2, -h / 4); c.lineTo(-w / 4, h / 8); c.lineTo(0, -h / 2); c.lineTo(w / 4, h / 8); c.lineTo(w / 2, -h / 4); c.lineTo(w / 2, h / 2); c.closePath(); c.fill(); c.stroke();
  c.fillStyle = '#e8473b'; c.beginPath(); c.arc(0, h * 0.18, s * 0.09, 0, Math.PI * 2); c.fill();
  c.restore();
}
function robot(c, x, y, s) {   // petite tête de robot pour les bots
  const w = s * 0.86, h = s * 0.7;
  c.save(); c.translate(x, y + s * 0.08);
  c.strokeStyle = '#9fd8ff'; c.lineWidth = 1.3; c.beginPath(); c.moveTo(0, -h / 2); c.lineTo(0, -h / 2 - s * 0.18); c.stroke();
  c.fillStyle = '#9fd8ff'; c.beginPath(); c.arc(0, -h / 2 - s * 0.2, s * 0.08, 0, Math.PI * 2); c.fill();
  rr(c, -w / 2, -h / 2, w, h, s * 0.16); c.fillStyle = '#cfeaff'; c.fill();
  c.fillStyle = '#123'; c.beginPath(); c.arc(-w * 0.2, -h * 0.05, s * 0.09, 0, Math.PI * 2); c.arc(w * 0.2, -h * 0.05, s * 0.09, 0, Math.PI * 2); c.fill();
  c.fillRect(-w * 0.22, h * 0.2, w * 0.44, s * 0.06);
  c.restore();
}
