#!/usr/bin/env python3
"""Bots bloqués : part du temps passé à sautiller ou à piétiner au même endroit, carte par carte, et où.
Un « humain » (jamais un bot) se poste à des endroits au hasard : c'est là que les bots restaient coincés sous lui.
Usage : python3 tools/bloque_test.py [carte] [détail]"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page
JS = r"""([mode, map, n, human, lvls, seeds, secs]) => { const L = __ldm; let tot = 0, ko = 0, hop = 0; const where = {};
  let rs = 7; const rnd = () => (rs = (rs * 16807) % 2147483647) / 2147483647;
  for (const lvl of lvls) for (let sd = 1; sd <= seeds; sd++) {
    Object.assign(L.settings, { mode, map, players: n, bots: human ? n - 1 : n, botLevel: lvl, duration: 120, demo: true, seed: sd * 13 + n, format: 'single', epRound: 30 }); L.startGame(); L.settings.demo = false;
    const G = L.G, H = G.players.map(() => []), me = human ? G.players[0] : null; let hd = 0, hj = false, ht = 0;
    if (me) me.ctrl = { kind: 't', sample: () => { const c = { dir: hd, jump: hj }; hj = false; return c; } };
    for (let i = 0; i < secs * 120 && L.G.state !== 'over'; i++) {
      if (me && --ht < 0) { const r = rnd(); hd = r < .45 ? 0 : r < .72 ? 1 : -1; hj = rnd() < .5; ht = 40 + rnd() * (hd ? 90 : 420); }
      L.step(1 / 120); if (G.state !== 'play' || i % 12) continue;
      G.players.forEach((p, k) => { const h = H[k]; if (!p.bot || p.travel || p.out || p.frozenT > 0 || p.safe || p.finished || p.zip || p.fly || (mode === 'epervier' && !p.hawk && !p.leftPocket)) { h.length = 0; return; }
        tot++; h.push([p.x, p.y, p.onGround ? 0 : 1, p.bot.why]); if (h.length > 25) h.shift(); if (h.length < 25) return;
        const s = j => Math.max(...h.map(q => q[j])) - Math.min(...h.map(q => q[j])), air = h.reduce((a, q) => a + q[2], 0);
        if (s(0) < 45 && s(1) < 160) { const go = p.bot.goal, t = go && go.q; if (t && Math.hypot(t.x - p.x, t.y - p.y) < 45) return; ko++; if (air > 5) hop++; const c = `${(p.x / 100).toFixed(1)},${((G.map.FLOOR - p.y - 28) / 100).toFixed(1)} ${p.hawk ? 'chasse ' : ''}${air > 5 ? 'saute' : 'arrêt'} ${p.bot.why}`; where[c] = (where[c] || 0) + 1; } }); } }
  return [ko / tot * 100, hop / tot * 100, Object.entries(where).sort((a, b) => b[1] - a[1]).slice(0, 7)]; }"""
CASES = [('loup', 'favelas'), ('loup', 'epave'), ('loup', 'neige'), ('drapeau', 'drapeau'), ('drapeau', 'neige'), ('drapeau', 'epave'), ('drapeau', 'favelas'), ('epervier', 'epervier'), ('epervier', 'nuages'), ('zone', 'zone'), ('parcours', 'parcours')]
async def main():
    only = sys.argv[1] if len(sys.argv) > 1 else ''; bad = 0
    async with game_page() as pg:
        ok = {k: await pg.evaluate("k => (__ldm.MODES[k].maps)", k) for k in {c[0] for c in CASES}}
        for mode, mp in CASES:
            if only and only not in (mp, mode) or mp not in ok[mode]: continue
            for human in (0, 1):
                n = 2 if mode == 'parcours' else 4
                r = await pg.evaluate(JS, [mode, mp, n, human, ['debutant', 'intermediaire', 'avance', 'impossible'], 4, 60]); bad += r[0] > 6 and mode != 'zone'
                print(f"{'ÉCHEC' if r[0] > 6 and mode != 'zone' else 'OK   '} {mode:9s} {mp:9s} {'avec humain' if human else 'bots seuls '} bloqués {r[0]:5.1f} %, dont en sautant {r[1]:4.1f} %  " + ' | '.join(f'{a} ×{b}' for a, b in r[2]), flush=True)
        if pg.errors: print(pg.errors[:3]); bad += 1
    sys.exit(bool(bad))
if __name__ == '__main__': asyncio.run(main())
