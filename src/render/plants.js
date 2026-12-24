// Un palmier : tronc effilé et annelé, palmes retombantes aux folioles découpées. x, y : le pied ; h : la hauteur.
// o : { trunk, leaf: [ombre, milieu, lumière], lean (-1 à 1), seed, nuts }
export function palmTree(g, x, y, h, o = {}) {
  const [c0, c1, c2] = o.leaf || ['#226845', '#2f8a57', '#5bb06a'], lean = (o.lean ?? .3) * h * .3, X = x + lean, Y = y - h, at = t => { const u = 1 - t; return [u * u * x + 2 * u * t * (x + lean * .15) + t * t * X, u * u * y + 2 * u * t * (y - h * .55) + t * t * Y]; };
  g.save(); g.lineJoin = 'round'; g.lineCap = 'round';
  // tronc : plus large au pied
  const L = [], R = []; for (let i = 0; i <= 12; i++) { const t = i / 12, [a, b] = at(t), w = h * (.04 - .02 * t + .022 * Math.max(0, 1 - t * 5)); L.push([a - w, b]); R.unshift([a + w, b]); }
  g.fillStyle = o.trunk || '#7a4f3c'; g.beginPath(); [...L, ...R].forEach(([a, b], i) => i ? g.lineTo(a, b) : g.moveTo(a, b)); g.closePath(); g.fill();
  if (h > 110) { g.strokeStyle = 'rgba(40,15,20,.28)'; g.lineWidth = Math.max(1, h * .008); for (let i = 1; i < 13; i++) { const [a, b] = at(i / 13.5), w = h * (.036 - .018 * i / 13); g.beginPath(); g.moveTo(a - w, b); g.quadraticCurveTo(a, b + h * .012, a + w, b - h * .004); g.stroke(); } }
  // une palme : nervure en arc, bord du haut lisse, folioles qui pendent dessous
  const frond = (a, l, col, rib) => {
    const ca = Math.cos(a), sa = Math.sin(a), ex = X + ca * l, ey = Y + sa * l * .6 + l * (.16 + .44 * Math.abs(ca)), mx = X + ca * l * .52, my = Y + sa * l * .95 - l * .2, B = t => { const u = 1 - t; return [u * u * X + 2 * u * t * mx + t * t * ex, u * u * Y + 2 * u * t * my + t * t * ey]; }, N = 16, up = [], dn = [];
    for (let i = 0; i <= N; i++) { const t = i / N, [px, py] = B(t), [qx, qy] = B(Math.min(1, t + .02)), [rx, ry] = B(Math.max(0, t - .02)); let nx = -(qy - ry), ny = qx - rx; const n = Math.hypot(nx, ny) || 1; nx /= n; ny /= n; if (ny < 0) { nx = -nx; ny = -ny; }
      const w = l * .17 * Math.sin(Math.PI * Math.min(1, t * .8 + .16)); up.push([px - nx * w * .42, py - ny * w * .42]); const k = i % 2 ? 1.1 : .5, sl = i % 2 ? ca * w * .55 : 0; dn.unshift([px + nx * w * k + sl, py + ny * w * k]); }
    g.fillStyle = col; g.beginPath(); [...up, [ex, ey], ...dn].forEach(([p, q], i) => i ? g.lineTo(p, q) : g.moveTo(p, q)); g.closePath(); g.fill();
    if (rib) { g.strokeStyle = rib; g.lineWidth = Math.max(.8, h * .009); g.beginPath(); g.moveTo(X, Y); g.quadraticCurveTo(mx, my, ex, ey); g.stroke(); }
  };
  const F = [[-1.5, .8, c0], [-1.05, .92, c0], [-2.05, .9, c0], [-.62, 1, c1], [-2.5, .98, c1], [-.16, 1, c1], [-2.98, 1.02, c1], [.3, .84, c2], [-3.42, .86, c2], [-1.28, .74, c2], [-1.86, .72, c2]];
  F.forEach(([a, k, col], i) => frond(a + Math.sin(i * 2.7 + (o.seed || 0)) * .09, h * .47 * k, col, o.rib));
  if (o.nuts) for (const [a, b] of [[-.03, .035], [.03, .04], [0, .06]]) { g.fillStyle = o.nuts; g.beginPath(); g.arc(X + a * h, Y + b * h, h * .026, 0, 7); g.fill(); }
  g.restore();
}
