#!/usr/bin/env python3
"""Revoir une partie : enregistrée en jouant, relue à l'identique, avancée et retour en arrière, poids du film. Usage : python3 tools/film_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t, flush=True)
async def main():
    async with game_page((1000, 600)) as pg:
        for mode, mp, n in (('loup', 'favelas', 4), ('drapeau', 'drapeau', 3), ('epervier', 'epervier', 4), ('zone', 'zone', 4), ('dropper', 'dropper', 3), ('parcours', 'parcours', 2)):
            await pg.evaluate("([mode,map,n]) => { const L = __ldm; Object.assign(L.settings, { mode, map, players: n, bots: n - 1, botLevel: 'avance', format: 'single', demo: false }); L.startGame(); }", [mode, mp, n]); await pg.wait_for_timeout(8200)
            pos = await pg.evaluate("() => { const G = __ldm.G; G.players[0].name = 'Moi'; window.__fin = [G.simT, G.players.map(p => [Math.round(p.x), Math.round(p.y)])]; __ldm.endGame('Fini'); return window.__fin; }"); await pg.wait_for_timeout(2600)
            f = await pg.evaluate("async () => { const d = await new Promise(ok => { const r = indexedDB.open('ldm-films', 1); r.onsuccess = () => ok(r.result); }); const q = s => new Promise(ok => { const r = s; r.onsuccess = () => ok(r.result); }); const a = await q(d.transaction('info').objectStore('info').getAll()), x = a.sort((u, v) => v.at - u.at)[0]; const b = x && await q(d.transaction('film').objectStore('film').get(x.id)); d.close(); return x && [x, b.size]; }")
            if not f: ok(False, f'{mode} : aucun film'); continue
            await pg.evaluate("async id => (await import('./src/ui/replay.js')).watchFilm(id)", f[0]['id']); await pg.wait_for_timeout(1500)
            a = await pg.evaluate("() => [document.body.classList.contains('ingame'), !document.querySelector('#rpBar').hidden, __ldm.G && __ldm.G.players.length, document.querySelector('#watchBar').hidden]")
            r = await pg.evaluate("async t => { const a = document.querySelector('#rpAt'); a.value = 1000; a.dispatchEvent(new Event('input')); await new Promise(o => setTimeout(o, 300)); return __ldm.G.players.map(p => [Math.round(p.x), Math.round(p.y)]); }", 1)
            await pg.evaluate("() => { const a = document.querySelector('#rpAt'); a.value = 300; a.dispatchEvent(new Event('input')); }"); await pg.wait_for_timeout(500); m = await pg.inner_text('#rpT')
            gap = max(max(abs(p[0] - q[0]), abs(p[1] - q[1])) for p, q in zip(pos[1], r)); ok(a == [True, True, n, True] and gap < 90, f'{mode} : relue ({m}), écart final {gap} px, {f[1] // 1024} ko pour 8 s')
            if mode == 'loup': await pg.screenshot(path='/tmp/film_lecture.png')
            await pg.click('#rpQuit'); await pg.wait_for_timeout(500); ok(await pg.evaluate("() => document.querySelector('#rpBar').hidden && !__ldm.G && !__ldm.NET.watch"), f'{mode} : on en sort proprement')
        ok(not pg.errors, f'aucune erreur {pg.errors[:3]}')
    sys.exit(bool(bad))
asyncio.run(main())
