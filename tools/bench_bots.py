#!/usr/bin/env python3
"""Banc d'essai des bots : parties entières jouées uniquement par des bots, mode par mode.
Sert à vérifier qu'aucun bot ne reste figé et que chaque mode se termine normalement.

Usage : python3 tools/bench_bots.py
"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page

JS = r"""([mode, map, n, lvl, secs]) => { const L = __ldm; Object.assign(L.settings, { mode, map, players: n, bots: n, botLevel: lvl, duration: 120, demo: true }); L.startGame(); L.settings.demo = false; const G = L.G;
  const track = G.players.map(p => ({ x: p.x, y: p.y, moved: 0 })); let t = 0;
  for (let i = 0; i < secs * 120 && G.state !== 'over'; i++) { L.step(1 / 120); t += 1 / 120;
    if (i % 60 === 0) G.players.forEach((p, k) => { track[k].moved += Math.hypot(p.x - track[k].x, p.y - track[k].y); track[k].x = p.x; track[k].y = p.y; }); }
  return { state: G.state, t: Math.round(t), moved: track.map(k => Math.round(k.moved / 100)),
           detail: G.players.map(p => p.score ?? p.tags ?? p.hp ?? p.falls ?? '') }; }"""

CASES = [('loup', 'epave', 3, 'avance', 40), ('loup', 'favelas', 2, 'intermediaire', 40), ('epervier', 'epervier', 3, 'avance', 40),
         ('drapeau', 'drapeau', 3, 'avance', 40), ('parcours', 'parcours', 2, 'avance', 60), ('zone', 'zone', 3, 'avance', 60),
         ('dropper', 'dropper', 3, 'avance', 60), ('dropper', 'dropper', 2, 'debutant', 60)]

async def main():
    bad = 0
    async with game_page() as pg:
        await pg.evaluate("__ldm.settings.devices = ['kb','kb','kb','kb']")
        for c in CASES:
            r = await pg.evaluate(JS, list(c))
            frozen = [i + 1 for i, m in enumerate(r['moved']) if m < 3]
            bad += bool(frozen)
            print(f"{c[0]:9s} {c[3]:13s} fin={r['state']:9s} {r['t']:3d}s  déplacement/joueur={r['moved']}  {('FIGÉS : J' + ','.join(map(str, frozen))) if frozen else ''}")
        if pg.errors: print('ERREURS :', pg.errors[:5]); bad += 1
    sys.exit(1 if bad else 0)

asyncio.run(main())
