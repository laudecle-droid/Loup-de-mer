import { mulberry32 } from '../core/util.js';
// Le titre de la saison, « BANQUISE PARTY », taillé dans la banquise : gros blocs de glace en relief, fissurés, coiffés de neige.
// drawLogo(canvas, tall, crack) : tall, plus haut que large (téléphone debout) ; crack (0 à 1), les fissures qui courent dans la glace.
const FONT = '"Nunito","Baloo 2",system-ui,"Segoe UI Black",sans-serif';
export function drawLogo(cv, tall = false, crack = 1) {
  const W = tall ? 1000 : 1700, H = tall ? 680 : 860; if (cv.width !== W) { cv.width = W; cv.height = H; }
  const out = cv.getContext('2d'), layer = read => { const c = document.createElement('canvas'); c.width = W; c.height = H; const g = c.getContext('2d', { willReadFrequently: !!read }); g.lineJoin = 'round'; return g; }, r = mulberry32(21);
  // les lettres, une par une, un peu de travers comme des blocs qui dérivent
  const probe = layer(), F = s => `900 ${s}px ${FONT}`, L = [], row = (t, size, y, x0, w, sp) => { probe.font = F(size); const ws = [...t].map(c => probe.measureText(c).width * sp), sum = ws.reduce((a, b) => a + b, 0), k = Math.min(1.25, w / sum); let x = x0 + (w - sum * k) / 2; [...t].forEach((c, i) => { L.push({ c, s: size * k, x: x + ws[i] * k / 2, y: y + (r() - .5) * size * .05, a: (r() - .5) * .09 }); x += ws[i] * k; }); };
  if (tall) { row('BANQUISE', 230, 262, 34, 932, 1.09); row('PARTY', 330, 590, 60, 880, 1.09); } else { row('BANQUISE', 380, 378, 40, 1620, 1.09); row('PARTY', 420, 762, 230, 1240, 1.09); }
  const put = (g, f, dx = 0, dy = 0) => { for (const l of L) { g.save(); g.translate(l.x + dx, l.y + dy); g.rotate(l.a); g.font = F(l.s); g.textAlign = 'center'; g.textBaseline = 'alphabetic'; f(g, l); g.restore(); } };
  // masse des lettres, engraissée pour faire des blocs
  const solid = (g, col, w, dx, dy) => put(g, (q, l) => { q.fillStyle = q.strokeStyle = col; q.lineWidth = l.s * w; q.strokeText(l.c, 0, 0); q.fillText(l.c, 0, 0); }, dx, dy);
  const D = tall ? 30 : 26, mask = layer(true); solid(mask, '#000', .05, 0, 0);
  // face : glace claire en haut, profonde en bas, facettes, givre
  const face = layer(); face.drawImage(mask.canvas, 0, 0); face.globalCompositeOperation = 'source-in';
  for (const l of [0]) { const g = face.createLinearGradient(0, H * .12 + l, 0, H * .84); g.addColorStop(0, '#ffffff'); g.addColorStop(.3, '#d3f3ff'); g.addColorStop(.62, '#7fd0f7'); g.addColorStop(1, '#2f86d6'); face.fillStyle = g; face.fillRect(0, 0, W, H); }
  face.globalCompositeOperation = 'source-atop';
  // veines de la glace : longues bandes douces, sans arêtes
  face.filter = 'blur(9px)'; for (let i = 0; i < 26; i++) { const x = r() * W, y = r() * H, a = -.5 + r() * .5, s = 90 + r() * 200; face.strokeStyle = i % 2 ? `rgba(255,255,255,${.16 + r() * .22})` : `rgba(20,90,180,${.08 + r() * .12})`; face.lineWidth = 12 + r() * 30; face.beginPath(); face.moveTo(x, y); face.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s); face.stroke(); } face.filter = 'none';
  for (let i = 0; i < 420; i++) { face.fillStyle = `rgba(255,255,255,${.15 + r() * .5})`; face.beginPath(); face.arc(r() * W, r() * H, .8 + r() * 2.6, 0, 7); face.fill(); }
  // fissures : elles partent d'un choc et se ramifient ; un trait sombre, son arête claire juste à côté
  const lines = []; const split = (x, y, a, len, w, d) => { const p = [[x, y]]; let n = Math.max(3, Math.round(len / 26)); for (let i = 0; i < n; i++) { a += (r() - .5) * .95; x += Math.cos(a) * len / n; y += Math.sin(a) * len / n; p.push([x, y]); if (d > 0 && r() < .3) split(x, y, a + (r() < .5 ? -1 : 1) * (.5 + r() * .6), len * (.3 + r() * .35), w * .6, d - 1); } lines.push([p, w]); };
  for (const [x, y] of tall ? [[190, 190], [560, 170], [860, 210], [300, 480], [720, 500]] : [[250, 230], [760, 280], [1180, 220], [1520, 300], [520, 640], [1130, 620]]) { const n = 4 + Math.floor(r() * 2), a0 = r() * 6; for (let i = 0; i < n; i++) split(x, y, a0 + i * 6.283 / n + (r() - .5) * .5, 130 + r() * 190, 5.5, 2); }
  face.lineCap = 'round'; const shown = Math.max(0, Math.min(1, crack)); if (shown) for (const [col, dx, dy, k] of [['rgba(255,255,255,.85)', 2.5, 2.5, 1], ['#17559c', 0, 0, .8]]) for (const [p, w] of lines) { face.strokeStyle = col; const n = 1 + (p.length - 1) * shown; for (let i = 1; i < p.length && i < n + 1; i++) { const f = Math.min(1, n - i + 1); if (f <= 0) break; face.lineWidth = Math.max(1, w * k * (1 - i / p.length * .75)); face.beginPath(); face.moveTo(p[i - 1][0] + dx, p[i - 1][1] + dy); face.lineTo(p[i - 1][0] + (p[i][0] - p[i - 1][0]) * f + dx, p[i - 1][1] + (p[i][1] - p[i - 1][1]) * f + dy); face.stroke(); } }
  // biseau : lumière sur le bord haut-gauche, ombre sur le bord bas-droit
  const edge = (dx, dy, col) => { const e = layer(); e.drawImage(mask.canvas, 0, 0); e.globalCompositeOperation = 'destination-out'; e.drawImage(mask.canvas, dx, dy); e.globalCompositeOperation = 'source-in'; e.fillStyle = col; e.fillRect(0, 0, W, H); face.drawImage(e.canvas, 0, 0); }; edge(-9, -11, 'rgba(16,70,150,.5)'); edge(8, 9, 'rgba(255,255,255,.75)');
  // assemblage : ombre portée, tranche en relief, contour, face
  out.clearRect(0, 0, W, H); out.save(); out.filter = 'blur(16px)'; out.globalAlpha = .5; const sh = layer(); solid(sh, '#04102e', .16, 0, D + 22); out.drawImage(sh.canvas, 0, 0); out.restore();
  const side = layer(); solid(side, '#0a2a5c', .15, 0, D); solid(side, '#0a2a5c', .15, 0, 0); for (let i = D; i >= 1; i--) solid(side, i > D * .55 ? '#1b5da8' : '#3b93d8', .058, 0, i); out.drawImage(side.canvas, 0, 0); out.drawImage(face.canvas, 0, 0);
  // neige posée sur le haut des lettres : le bord supérieur du masque, épaissi et bosselé
  const sn = layer(); sn.drawImage(mask.canvas, 0, 0); sn.globalCompositeOperation = 'destination-out'; sn.drawImage(mask.canvas, 0, tall ? 27 : 23); sn.globalCompositeOperation = 'source-in'; sn.fillStyle = '#fff'; sn.fillRect(0, 0, W, H); const fat = layer(true); fat.filter = 'blur(5px)'; fat.drawImage(sn.canvas, 0, -4); fat.filter = 'none'; const d = fat.getImageData(0, 0, W, H), a = d.data; for (let i = 3; i < a.length; i += 4) a[i] = Math.max(0, Math.min(255, (a[i] - 96) * 7)); fat.putImageData(d, 0, 0);
  const cap = layer(); cap.drawImage(fat.canvas, 0, 4); cap.globalCompositeOperation = 'source-in'; cap.fillStyle = '#9cc4ee'; cap.fillRect(0, 0, W, H); out.drawImage(cap.canvas, 0, 3); cap.globalCompositeOperation = 'copy'; cap.drawImage(fat.canvas, 0, 0); cap.globalCompositeOperation = 'source-in'; cap.fillStyle = '#ffffff'; cap.fillRect(0, 0, W, H); out.drawImage(cap.canvas, 0, -2);
}
