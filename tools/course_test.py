#!/usr/bin/env python3
"""Déneigeuse, la course (contre la montre) : la neige et les boules de neige, rien d'autre. Ni palier, ni mission, ni événement, ni annonce,
avec des bots comme à plusieurs ; et la balade garde les siens. Usage : python3 tools/course_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page
JS = """([snowT, bots, kg]) => { const L = __ldm; Object.assign(L.settings, { localExtra: [], mode: 'deneige', map: 'cour', players: 1 + bots, bots, botLevel: 'impossible', snowT, demo: false, seed: 5, format: 'single' }); L.startGame();
  const G = L.G, vu = new Set(); G.cd = 0; if (kg) G.players[0].kg = kg;
  for (let i = 0; i < 175 * 120 && G.state !== 'over'; i++) { L.step(1 / 120); if (G.stp) vu.add('palier'); if (G.mis || G.win) vu.add('mission'); if (G.ev) vu.add('événement'); if (G.hid.length) vu.add('objet'); if (G.fete) vu.add('fête'); if (G.note && G.noteT > 0) vu.add('annonce'); if (G.players.some(p => p.got)) vu.add('trouvaille'); }
  return { vu: [...vu], kg: Math.round(G.players.reduce((a, p) => a + p.kg, 0)), sub: G.mode.center().sub, regles: G.mode.rules(), desc: G.mode.desc }; }"""
async def main():
    bad = 0
    async with game_page() as pg:
        for n, a, course in (('course, 3 bots', [180, 3, 0], 1), ('course, seul, déjà 5 tonnes', [180, 0, 5000], 1), ('balade, seul', [0, 0, 0], 0)):
            r = await pg.evaluate(JS, a); ok = (not r['vu'] and 'mission</b>' not in r['regles'] and 'course' in r['desc']) if course else ('mission' in r['vu'] and 'mission' in r['regles'] and 'balade' in r['desc'])
            bad += not ok; print('OK   ' if ok else 'ÉCHEC', n, '·', r['kg'], 'kg · vu :', r['vu'] or 'rien', '· compteur :', repr(r['sub']), flush=True)
        E = "([snowT]) => { const L = __ldm; Object.assign(L.settings, { localExtra: ['Ami'], mode: 'deneige', map: 'cour', players: 2, bots: 0, snowT, demo: false, seed: 5, format: 'single' }); L.startGame(); const G = L.G; G.cd = 0; G.players[0].kg = 40; G.players[1].kg = 60; L.step(1 / 120); L.endGame('Fin'); }"
        for snowT, but in ((0, 'le total du groupe, sans classement'), (60, 'le classement')):
            await pg.evaluate(E, [snowT]); await pg.wait_for_timeout(2500); await pg.screenshot(path=f'/tmp/ldm-fin-{snowT}.png'); t, s, k = await pg.inner_text('#winner'), await pg.inner_text('#endSub'), await pg.is_visible('#ranks')
            ok = (t == 'Belle balade !' and '100 kg de neige à vous deux' in s and not k) if not snowT else ('a le plus pelleté' in t and k); bad += not ok; print('OK   ' if ok else 'ÉCHEC', 'fin :', but, '·', t, '·', s)
        bad += bool(pg.errors); print(pg.errors[:3])
    sys.exit(bool(bad))
asyncio.run(main())
