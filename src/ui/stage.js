import { drawSkin } from '../render/skins.js';
import { thumbFor } from './menu.js';
// Scène du salon en ligne (façon Fortnite) : les joueurs en vrai, debout chacun sur sa flaque, en perspective.
// Moi au premier plan au centre, les autres de chaque côté ; au-dessus de chacun, son nom, une couronne pour le chef
// du salon, une petite tête de robot pour les bots, et son état (prêt, pas prêt…). Les persos suivent la carte choisie.

let cv = null, data = null, raf = 0, bg = null, bgId = '', bgCv = null, bgKey = '';

// e : [{ name, color, dark, skin, chef, bot, state ('ok' | 'wait' | 'end' | 'away'), me, label }]
export function setStage(canvas, entries, mapId) {
  cv = canvas; data = entries;
  if (mapId !== bgId) { bgId = mapId; try { bg = thumbFor(mapId); } catch (e) { bg = null; } }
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

// le fond ne bouge pas : dessiné une fois par taille d'écran (le flou est obtenu en réduisant puis en agrandissant : léger,
// et il marche aussi sur iPhone, où le filtre du canvas n'existe pas)
function backdrop(W, H, dpr) {
  const key = `${bgId}|${W}|${H}|${dpr}`; if (key === bgKey && bgCv) return bgCv;
  bgKey = key; bgCv = document.createElement('canvas'); bgCv.width = Math.round(W * dpr); bgCv.height = Math.round(H * dpr);
  const c = bgCv.getContext('2d'); c.scale(dpr, dpr); c.imageSmoothingQuality = 'high';
  c.fillStyle = '#0a2430'; c.fillRect(0, 0, W, H);
  if (bg) {
    const k = Math.max(W / bg.width, H / bg.height) * 1.04, bw = bg.width * k, bh = bg.height * k, sm = document.createElement('canvas'), q = Math.min(1, 300 / bw);
    sm.width = Math.ceil(bw * q); sm.height = Math.ceil(bh * q); const g2 = sm.getContext('2d'); g2.imageSmoothingQuality = 'high'; g2.drawImage(bg, 0, 0, sm.width, sm.height);
    c.drawImage(sm, (W - bw) / 2, (H - bh) * .4, bw, bh);
  }
  let g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(4,16,26,.62)'); g.addColorStop(.2, 'rgba(4,16,26,.18)'); g.addColorStop(.52, 'rgba(4,18,28,.34)'); g.addColorStop(1, 'rgba(3,12,20,.93)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  const hz = H * .5; g = c.createRadialGradient(W / 2, H * .66, 10, W / 2, H * .66, W * .5); g.addColorStop(0, 'rgba(120,220,255,.26)'); g.addColorStop(1, 'rgba(120,220,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.lineWidth = 1; for (let k = -12; k <= 12; k++) { g = c.createLinearGradient(0, hz, 0, H); g.addColorStop(0, 'rgba(160,230,255,0)'); g.addColorStop(1, 'rgba(160,230,255,.13)'); c.strokeStyle = g; c.beginPath(); c.moveTo(W / 2 + k * W * .025, hz); c.lineTo(W / 2 + k * W * .16, H); c.stroke(); }
  return bgCv;
}
// Place des joueurs : moi au centre, devant ; les autres de chaque côté, un peu plus loin à chaque pas. Des places
// régulières : les étiquettes ne se recouvrent jamais, quel que soit l'écran.
const SIDE = [0, -1, 1, -2, 2, -3];
function draw(t) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight; if (!W || !H) return;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.drawImage(backdrop(W, H, dpr), 0, 0, W, H);
  const list = (data || []).slice(0, 6), n = list.length, tall = H > W, room = W * (tall ? .96 : .84);
  const k = Math.min(H / (tall ? 150 : 96), room / Math.max(n, tall ? 3 : 3.6) / 31), gap = Math.min(room / n, k * 48), mid = n % 2 ? 0 : .5, floor = H * (tall ? .52 : .7);
  list.map((e, i) => ({ e, o: SIDE[i], i })).sort((a, b) => Math.abs(b.o) - Math.abs(a.o))
    .forEach(({ e, o, i }) => { const d = Math.abs(o); drawOne(c, e, W / 2 + (o + mid) * gap, floor - d * H * .035, k * (1 - d * .1), t + i * .7, o + mid > 0 ? -1 : 1, gap - 6); });
}

function drawOne(c, e, x, y, k, t, face, room) {
  const away = e.state === 'away';
  // flaque : eau qui brille, rides qui s'étalent ; anneau vert quand le joueur est prêt
  const rx = 21 * k, ry = 6.5 * k;
  c.save(); c.globalAlpha = away ? 0.45 : 1;
  let g = c.createRadialGradient(x, y, 1, x, y, rx);
  g.addColorStop(0, 'rgba(150,235,255,.95)'); g.addColorStop(0.55, 'rgba(60,170,220,.8)'); g.addColorStop(1, 'rgba(20,90,140,.15)');
  c.fillStyle = g; c.beginPath(); c.ellipse(x, y, rx, ry, 0, 0, Math.PI * 2); c.fill();
  for (let r = 0; r < 2; r++) {
    const ph = (t * 0.6 + r * 0.5) % 1;
    c.strokeStyle = `rgba(220,250,255,${0.5 * (1 - ph)})`; c.lineWidth = 1.2;
    c.beginPath(); c.ellipse(x, y, rx * (0.35 + 0.6 * ph), ry * (0.35 + 0.6 * ph), 0, 0, Math.PI * 2); c.stroke();
  }
  if (e.state === 'ok' && !e.bot) { c.strokeStyle = 'rgba(90,230,120,.9)'; c.lineWidth = 2.5; c.shadowColor = '#5ae678'; c.shadowBlur = 10; c.beginPath(); c.ellipse(x, y, rx + 3, ry + 1.5, 0, 0, Math.PI * 2); c.stroke(); c.shadowBlur = 0; }
  // perso : il respire, saute de joie de temps en temps s'il est prêt
  const hop = e.state === 'ok' ? Math.max(0, Math.sin(t * 2.4)) ** 8 * 7 * k : 0;
  const bob = Math.sin(t * 2) * 0.6 * k;
  c.fillStyle = 'rgba(0,20,30,.35)'; c.beginPath(); c.ellipse(x, y, 9 * k * (1 - hop / (30 * k)), 2.4 * k, 0, 0, Math.PI * 2); c.fill();
  c.save(); c.translate(x, y - hop - Math.max(0, bob));
  drawSkin(c, e.skin, e.color, e.dark, face, { sx: k, sy: k * (1 + Math.sin(t * 2) * 0.015), wag: Math.sin(t * 5) * 2 });
  c.restore();
  // étiquette : icône (couronne, robot), nom, état
  let fs = Math.max(11, Math.min(19, 4.6 * k)), name = e.name; const ty = y - 31 * k - hop - fs;
  const icon = e.chef || e.bot ? fs * 1.15 : 0, wide = () => { c.font = `800 ${fs}px system-ui, sans-serif`; return c.measureText(name).width + icon + (icon ? 6 : 0) + 16; };
  c.textBaseline = 'middle'; while (wide() > room && fs > 10) fs -= .5;
  while (wide() > room && name.length > 3) name = name.replace(/…$/, '').slice(0, -1) + '…';   // jamais plus large que sa place
  const w = wide(), h = fs + 9;
  c.fillStyle = 'rgba(6,22,32,.78)'; rr(c, x - w / 2, ty - h / 2, w, h, h / 2); c.fill();
  c.strokeStyle = e.me ? '#fff' : e.color; c.lineWidth = e.me ? 2 : 1.5; c.stroke();
  let ix = x - w / 2 + 8;
  if (e.chef) { crown(c, ix + icon / 2, ty, icon); ix += icon + 6; } else if (e.bot) { robot(c, ix + icon / 2, ty, icon); ix += icon + 6; }
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(name, ix, ty + 0.5);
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
