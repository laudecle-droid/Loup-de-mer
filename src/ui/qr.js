// Générateur de QR codes (mode octet, correction M, versions 1 à 15 : jusqu'à ~200 caractères).
// Aucun service extérieur : le code est calculé dans la page, à partir de l'adresse en cours.

// [codes de correction par bloc, blocs groupe 1, octets par bloc g1, blocs groupe 2, octets par bloc g2] — niveau M
const BLOCKS = [null,
  [10, 1, 16, 0, 0], [16, 1, 28, 0, 0], [26, 1, 44, 0, 0], [18, 2, 32, 0, 0], [24, 2, 43, 0, 0],
  [16, 4, 27, 0, 0], [18, 4, 31, 0, 0], [22, 2, 38, 2, 39], [22, 3, 36, 2, 37], [26, 4, 43, 1, 44],
  [30, 1, 50, 4, 51], [22, 6, 36, 2, 37], [22, 8, 37, 1, 38], [24, 4, 40, 5, 41], [24, 5, 41, 5, 42]];
const ALIGN = [null, [], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50],
  [6, 30, 54], [6, 32, 58], [6, 34, 62], [6, 26, 46, 66], [6, 26, 48, 70]];

// corps de Galois GF(256), polynôme 0x11D
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 256) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const mul = (a, b) => a && b ? EXP[LOG[a] + LOG[b]] : 0;
function rsGenerator(n) {
  let g = [1];
  for (let i = 0; i < n; i++) { const ng = new Array(g.length + 1).fill(0); for (let j = 0; j < g.length; j++) { ng[j] ^= g[j]; ng[j + 1] ^= mul(g[j], EXP[i]); } g = ng; }
  return g;
}
function rsRemainder(data, n) {
  const g = rsGenerator(n), r = new Array(n).fill(0);
  for (const d of data) { const f = d ^ r.shift(); r.push(0); if (f) for (let j = 0; j < n; j++) r[j] ^= mul(g[j + 1], f); }
  return r;
}

function encodeData(bytes, v) {
  const [ec, b1, d1, b2, d2] = BLOCKS[v], total = b1 * d1 + b2 * d2;
  const bits = [];
  const put = (val, len) => { for (let i = len - 1; i >= 0; i--) bits.push((val >> i) & 1); };
  put(4, 4); put(bytes.length, v < 10 ? 8 : 16); for (const b of bytes) put(b, 8);
  put(0, Math.min(4, total * 8 - bits.length)); while (bits.length % 8) bits.push(0);
  const cw = []; for (let i = 0; i < bits.length; i += 8) cw.push(bits.slice(i, i + 8).reduce((a, b) => a * 2 + b, 0));
  for (let p = 0; cw.length < total; p++) cw.push(p % 2 ? 0x11 : 0xec);
  // blocs, codes de correction, puis entrelacement
  const blocks = []; let k = 0;
  for (let i = 0; i < b1 + b2; i++) { const n = i < b1 ? d1 : d2; blocks.push(cw.slice(k, k + n)); k += n; }
  const ecs = blocks.map(b => rsRemainder(b, ec)), out = [];
  for (let i = 0; i < Math.max(d1, d2); i++) for (const b of blocks) if (i < b.length) out.push(b[i]);
  for (let i = 0; i < ec; i++) for (const e of ecs) out.push(e[i]);
  return out;
}
function bch(value, poly, polyBits) { let v = value << (polyBits - 1); for (let i = 31 - Math.clz32(v); i >= polyBits - 1; i--) if ((v >> i) & 1) v ^= poly << (i - polyBits + 1); return (value << (polyBits - 1)) | v; }

export function qrMatrix(text) {
  const bytes = Array.from(new TextEncoder().encode(text));
  let v = 1; while (v <= 15 && BLOCKS[v][1] * BLOCKS[v][2] + BLOCKS[v][3] * BLOCKS[v][4] < bytes.length + (v < 10 ? 2 : 3)) v++;
  if (v > 15) throw new Error('Texte trop long pour le QR code');
  const n = 17 + 4 * v, M = [...Array(n)].map(() => new Array(n).fill(0)), F = [...Array(n)].map(() => new Array(n).fill(false));
  const set = (r, c, val) => { M[r][c] = val ? 1 : 0; F[r][c] = true; };
  // repères des coins, séparateurs
  for (const [r0, c0] of [[0, 0], [0, n - 7], [n - 7, 0]])
    for (let r = -1; r <= 7; r++) for (let c = -1; c <= 7; c++) {
      const rr = r0 + r, cc = c0 + c; if (rr < 0 || cc < 0 || rr >= n || cc >= n) continue;
      const on = r >= 0 && r <= 6 && c >= 0 && c <= 6 && (r === 0 || r === 6 || c === 0 || c === 6 || (r >= 2 && r <= 4 && c >= 2 && c <= 4));
      set(rr, cc, on);
    }
  // lignes de synchronisation
  for (let i = 8; i < n - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); }
  // motifs d'alignement
  const A = ALIGN[v];
  for (const r of A) for (const c of A) {
    if ((r === 6 && c === 6) || (r === 6 && c === A[A.length - 1]) || (r === A[A.length - 1] && c === 6)) continue;
    for (let y = -2; y <= 2; y++) for (let x = -2; x <= 2; x++) set(r + y, c + x, Math.max(Math.abs(x), Math.abs(y)) !== 1);
  }
  // zones réservées : format (et version à partir de 7), module sombre
  for (let i = 0; i < 9; i++) { if (!F[8][i]) set(8, i, 0); if (!F[i][8]) set(i, 8, 0); }
  for (let i = 0; i < 8; i++) { set(8, n - 1 - i, 0); set(n - 1 - i, 8, 0); }
  set(n - 8, 8, 1);
  if (v >= 7) { const vb = bch(v, 0x1f25, 13); for (let i = 0; i < 18; i++) { const bit = (vb >> i) & 1, a = Math.floor(i / 3), b = n - 11 + (i % 3); set(a, b, bit); set(b, a, bit); } }
  // données en zigzag
  const data = encodeData(bytes, v), bits = []; for (const d of data) for (let i = 7; i >= 0; i--) bits.push((d >> i) & 1);
  let bi = 0;
  for (let right = n - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let vert = 0; vert < n; vert++) for (let j = 0; j < 2; j++) {
      const c = right - j, upward = ((right + 1) & 2) === 0, r = upward ? n - 1 - vert : vert;
      if (F[r][c]) continue;
      M[r][c] = bi < bits.length ? bits[bi] : 0; bi++;
    }
  }
  // masque : celui qui donne le moins de pénalités
  const MASKS = [(r, c) => (r + c) % 2 === 0, r => r % 2 === 0, (r, c) => c % 3 === 0, (r, c) => (r + c) % 3 === 0,
    (r, c) => (Math.floor(r / 2) + Math.floor(c / 3)) % 2 === 0, (r, c) => (r * c) % 2 + (r * c) % 3 === 0,
    (r, c) => ((r * c) % 2 + (r * c) % 3) % 2 === 0, (r, c) => ((r + c) % 2 + (r * c) % 3) % 2 === 0];
  const withMask = m => {
    const X = M.map(row => row.slice());
    for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (!F[r][c] && MASKS[m](r, c)) X[r][c] ^= 1;
    const fb = bch((0 << 3) | m, 0x537, 11) ^ 0x5412;   // niveau M = 00, puis le numéro du masque
    const bit = i => (fb >> i) & 1;
    for (let i = 0; i <= 5; i++) X[i][8] = bit(i);   // première copie, autour du repère haut-gauche
    X[7][8] = bit(6); X[8][8] = bit(7); X[8][7] = bit(8);
    for (let i = 9; i < 15; i++) X[8][14 - i] = bit(i);
    for (let i = 0; i < 8; i++) X[8][n - 1 - i] = bit(i);   // seconde copie : haut-droite et bas-gauche
    for (let i = 8; i < 15; i++) X[n - 15 + i][8] = bit(i);
    X[n - 8][8] = 1;
    return X;
  };
  const penalty = X => {
    let p = 0;
    for (let pass = 0; pass < 2; pass++) for (let a = 0; a < n; a++) {
      let run = 1;
      for (let b = 1; b < n; b++) {
        const cur = pass ? X[b][a] : X[a][b], prev = pass ? X[b - 1][a] : X[a][b - 1];
        if (cur === prev) { run++; if (b === n - 1 && run >= 5) p += run - 2; } else { if (run >= 5) p += run - 2; run = 1; }
      }
    }
    for (let r = 0; r < n - 1; r++) for (let c = 0; c < n - 1; c++) { const s = X[r][c] + X[r + 1][c] + X[r][c + 1] + X[r + 1][c + 1]; if (s === 0 || s === 4) p += 3; }
    const pat = [1, 0, 1, 1, 1, 0, 1, 0, 0, 0, 0], tap = pat.slice().reverse();
    for (let r = 0; r < n; r++) for (let c = 0; c <= n - 11; c++) for (const P of [pat, tap]) {
      if (P.every((v2, k) => X[r][c + k] === v2)) p += 40;
      if (P.every((v2, k) => X[c + k][r] === v2)) p += 40;
    }
    let dark = 0; for (const row of X) for (const x of row) dark += x;
    p += Math.floor(Math.abs(dark * 100 / (n * n) - 50) / 5) * 10;
    return p;
  };
  let best = null, bp = Infinity;
  for (let m = 0; m < 8; m++) { const X = withMask(m), p = penalty(X); if (p < bp) { bp = p; best = X; } }
  return best;
}
// image SVG (carrés noirs sur fond blanc, marge de 4 modules)
export function qrSvg(text) {
  const X = qrMatrix(text), n = X.length, q = 4; let d = '';
  for (let r = 0; r < n; r++) for (let c = 0; c < n; c++) if (X[r][c]) d += `M${c + q} ${r + q}h1v1h-1z`;
  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 ${n + 2 * q} ${n + 2 * q}" shape-rendering="crispEdges"><rect width="100%" height="100%" fill="#fff"/><path d="${d}" fill="#000"/></svg>`;
}
// image PNG (adresse data:) à télécharger
export function qrPng(text, scale = 12) {
  const X = qrMatrix(text), n = X.length, q = 4, c = document.createElement('canvas');
  c.width = c.height = (n + 2 * q) * scale;
  const g = c.getContext('2d'); g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height); g.fillStyle = '#000';
  for (let r = 0; r < n; r++) for (let k = 0; k < n; k++) if (X[r][k]) g.fillRect((k + q) * scale, (r + q) * scale, scale, scale);
  return c.toDataURL('image/png');
}
