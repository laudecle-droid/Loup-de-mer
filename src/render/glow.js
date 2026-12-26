// Halos lumineux : le dégradé est calculé une seule fois par couleur, puis collé à la bonne taille. En refaire des dizaines à chaque image ralentissait les téléphones.
const S = new Map(), N = 96;
export function glow(c, x, y, r, col, a) {
  let s = S.get(col); if (!s) { s = document.createElement('canvas'); s.width = s.height = N; const g = s.getContext('2d'), q = g.createRadialGradient(N / 2, N / 2, 0, N / 2, N / 2, N / 2); q.addColorStop(0, `rgba(${col},1)`); q.addColorStop(1, `rgba(${col},0)`); g.fillStyle = q; g.fillRect(0, 0, N, N); s.addEventListener('contextrestored', () => S.delete(col)); S.set(col, s); }
  if (a <= 0 || r <= 0) return; const was = c.globalAlpha; c.globalAlpha = was * Math.min(1, a); c.drawImage(s, x - r, y - r, 2 * r, 2 * r); c.globalAlpha = was;
}
if (typeof document !== 'undefined') document.addEventListener('visibilitychange', () => { if (!document.hidden) S.clear(); });   // Android peut les vider en arrière-plan
