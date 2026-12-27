#!/usr/bin/env python3
"""Pièces tournantes (carré du Château, étoile de la Neige) : d'où peut-on sauter dessus, et où mènent-elles ? Avec la vraie physique, à 16 angles.
Écrit src/bots/wheel-data.js. À relancer après gennav.py si la carte change. Usage : python3 tools/genwheel.py"""
import asyncio, json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
from _lib import game_page
JS = r"""async ([mode, map]) => { const L = __ldm; Object.assign(L.settings, { localExtra: [], mode, map, players: 2, bots: 0, duration: 120, demo: false, seed: 3, format: 'single' }); L.startGame(); const G = L.G; G.cd = 0; for (let i = 0; i < 200 && G.state !== 'play'; i++) L.step(1 / 120);
  const { dynSim, LOCAL_PLANS } = await import('./src/bots/local.js'), n = await import('./src/bots/nav.js'), p = G.players[0], g = n.navGraph(n.navNameFor(p)), R = G.rot, N = 16, sym = R.shape === 'star' ? 2 * Math.PI / R.n : Math.PI / 2, w = R.w; if (R.w1) R.w = (R.w0 + R.w1) / 2;
  const put = (x, y) => Object.assign(p, { x: x - 13, y: y - 28, vx: 0, vy: 0, mvx: 0, kbVx: 0, onGround: true, coyote: .1, launchT: 0, frozenT: 0, ground: null }), into = [], out = {};
  g.S.forEach((s, i) => { if (Math.max(s[1] - R.cx, R.cx - s[3]) > 330 || Math.min(s[2], s[4]) > R.cy + 330 || Math.max(s[2], s[4]) < R.cy - 260) return; const pts = [];
    for (let x = s[1] + 12; x <= Math.max(s[1] + 12, s[3] - 12); x += 15) { const y = n.surfY(s, x); let ok = 0; for (let q = 0; q < N; q++) { R.ang = q * sym / N; for (const pl of [...LOCAL_PLANS(1), ...LOCAL_PLANS(-1)]) { put(x, y); const r = dynSim(p, { xs: x, dA: 0, pl }, 2); if (r.ground && r.sup === R) { ok++; break; } } } if (ok > 1) pts.push([ok, x]); }
    if (pts.length) { pts.sort((a, b) => b[0] - a[0]); const top = pts.filter(q => q[0] === pts[0][0]); into.push([i, Math.round(top[top.length >> 1][1]), +(pts[0][0] / N).toFixed(2)]); } });
  for (let q = 0; q < N; q++) for (const off of [-30, 0, 30]) { const A = q * sym / N; R.ang = A; p.x = R.cx + off - 13; p.y = R.cy - 190; Object.assign(p, { vx: 0, vy: 0, mvx: 0, onGround: false, ground: null }); for (let i = 0; i < 90 && !p.onGround; i++) L.step(1 / 120); if (!(p.ground && p.ground.rot)) continue; const seen = new Set();
    for (const pl of [...LOCAL_PLANS(1), ...LOCAL_PLANS(-1)]) { const r = dynSim(p, { xs: p.x + 13, dA: 0, pl }, 2.2); if (!r.ground || r.sup === R) continue; const j = n.surfAt(g, r.x, r.y, false); if (j >= 0) seen.add(j); } for (const j of seen) (out[j] = out[j] || new Set()).add(q); }
  R.w = w; return [n.navNameFor(p), { in: into, out: Object.entries(out).filter(([, s]) => s.size > 1).map(([j, s]) => [+j, +(s.size / N).toFixed(2)]) }]; }"""
async def main():
    D = {}
    async with game_page() as pg:
        for a in (['drapeau', 'drapeau'], ['drapeau', 'neige']):
            k, v = await pg.evaluate(JS, a); D[k] = v; print(k, 'on y saute de', v['in'], '· elle mène à', v['out'])
    open(os.path.join(HERE, '../src/bots/wheel-data.js'), 'w').write('// généré par tools/genwheel.py : in = [surface, x, part des angles où le saut réussit], out = [surface, part des angles]\nexport const WHEEL = ' + json.dumps(D, separators=(',', ':')) + ';\n'); print('écrit : src/bots/wheel-data.js')
asyncio.run(main())
