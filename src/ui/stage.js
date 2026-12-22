import { drawSkin } from '../render/skins.js';
import { thumbFor } from './menu.js';
// Scène du salon en ligne (façon Fortnite) : les joueurs en vrai, debout chacun sur sa flaque, en perspective.
// Moi au premier plan au centre, les autres en V derrière ; au-dessus de chacun, son nom, une couronne pour le chef
// du salon, une petite tête de robot pour les bots, et son état (prêt, pas prêt…). Les persos suivent la carte choisie.

// places : x (part de la largeur), profondeur (1 = devant)
const SLOTS = [[0.5, 1], [0.3, 0.84], [0.7, 0.84], [0.13, 0.7], [0.87, 0.7], [0.5, 0.62]];
let cv = null, data = null, raf = 0, bg = null, bgId = '';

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

function draw(t) {
  const dpr = Math.min(2, window.devicePixelRatio || 1), W = cv.clientWidth, H = cv.clientHeight;
  if (cv.width !== Math.round(W * dpr) || cv.height !== Math.round(H * dpr)) { cv.width = Math.round(W * dpr); cv.height = Math.round(H * dpr); }
  const c = cv.getContext('2d'); c.setTransform(dpr, 0, 0, dpr, 0, 0); c.clearRect(0, 0, W, H);
  // fond : la carte choisie, floutée et assombrie, avec un sol qui fuit vers l'horizon
  c.save(); rr(c, 0, 0, W, H, 14); c.clip();
  if (bg) {
    const s = Math.max(W / bg.width, H / bg.height) * 1.15, bw = bg.width * s, bh = bg.height * s;
    c.filter = 'blur(3px) saturate(1.1)'; c.drawImage(bg, (W - bw) / 2, H - bh * 0.92, bw, bh); c.filter = 'none';
  } else { c.fillStyle = '#123'; c.fillRect(0, 0, W, H); }
  let g = c.createLinearGradient(0, 0, 0, H);
  g.addColorStop(0, 'rgba(4,16,24,.25)'); g.addColorStop(0.55, 'rgba(4,16,24,.35)'); g.addColorStop(1, 'rgba(4,16,24,.85)');
  c.fillStyle = g; c.fillRect(0, 0, W, H);
  const hz = H * 0.5;   // horizon du sol
  g = c.createRadialGradient(W / 2, H * 0.62, 10, W / 2, H * 0.62, W * 0.55);
  g.addColorStop(0, 'rgba(120,220,255,.22)'); g.addColorStop(1, 'rgba(120,220,255,0)');
  c.fillStyle = g; c.fillRect(0, hz - 40, W, H);
  c.strokeStyle = 'rgba(160,230,255,.08)'; c.lineWidth = 1;   // lignes du sol en perspective
  for (let k = -8; k <= 8; k++) { c.beginPath(); c.moveTo(W / 2 + k * W * 0.02, hz); c.lineTo(W / 2 + k * W * 0.16, H); c.stroke(); }
  for (let k = 1; k < 6; k++) { const y = hz + (H - hz) * (k / 6) ** 1.6; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
  // les joueurs, du fond vers l'avant
  const list = (data || []).slice(0, SLOTS.length).map((e, i) => ({ e, s: SLOTS[i], i })).sort((a, b) => a.s[1] - b.s[1]);
  const base = Math.min(H / 62, W / 132);   // échelle d'un perso au premier plan
  for (const { e, s, i } of list) drawOne(c, e, W * s[0], hz + (H - hz) * (0.14 + 0.64 * (s[1] - 0.55) / 0.45), base * s[1], t + i * 0.7, s[0] > 0.5 ? -1 : 1);
  c.restore();
}

function drawOne(c, e, x, y, k, t, face) {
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
  const fs = Math.max(11, Math.min(15, 5.2 * k)), ty = y - 31 * k - hop - 10;
  c.font = `800 ${fs}px system-ui, sans-serif`; c.textBaseline = 'middle';
  const icon = e.chef || e.bot ? fs * 1.15 : 0, tw = c.measureText(e.name).width, w = tw + icon + (icon ? 6 : 0) + 16, h = fs + 9;
  c.fillStyle = 'rgba(6,22,32,.78)'; rr(c, x - w / 2, ty - h / 2, w, h, h / 2); c.fill();
  c.strokeStyle = e.me ? '#fff' : e.color; c.lineWidth = e.me ? 2 : 1.5; c.stroke();
  let ix = x - w / 2 + 8;
  if (e.chef) { crown(c, ix + icon / 2, ty, icon); ix += icon + 6; } else if (e.bot) { robot(c, ix + icon / 2, ty, icon); ix += icon + 6; }
  c.fillStyle = '#fff'; c.textAlign = 'left'; c.fillText(e.name, ix, ty + 0.5);
  const st = { ok: ['Prêt', '#6be38a'], wait: ['Pas prêt', '#ff8a7a'], end: ['Aux résultats', '#c5d3dc'], away: ['Reconnexion…', '#c5d3dc'], bot: [e.label || 'Bot', '#9fd8ff'] }[e.bot ? 'bot' : e.state] || ['', '#fff'];
  c.font = `700 ${Math.max(10, fs - 3)}px system-ui, sans-serif`; c.textAlign = 'center'; c.fillStyle = st[1];
  c.fillText(st[0], x, ty + h / 2 + fs * 0.65);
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
