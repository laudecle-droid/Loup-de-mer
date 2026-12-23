#!/usr/bin/env python3
"""Choix de la carte : le cadre glisse sur les cartes (doigt, souris enfoncée, simple survol) ; clic, retour, clavier. Usage : python3 tools/picker_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import CHROME, serve
# le cadre bouge-t-il ? on compare l'image de la fenêtre
IMG = "() => { const c = document.getElementById('mapCv'), d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data; let h = 0; for (let i = 0; i < d.length; i += 997) h = (h * 31 + d[i]) | 0; return h; }"

async def main():
    from playwright.async_api import async_playwright
    bad = 0
    def ok(c, t):
        nonlocal bad
        bad += not c; print(('OK  ' if c else 'ERR ') + t)
    srv, url = serve(); url += '?net=local'
    async with async_playwright() as p:
        b = await (p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else p.chromium.launch())
        for n, w, h, touch in (('ordinateur', 1366, 650, False), ('téléphone', 833, 385, True)):
            ctx = await b.new_context(viewport={'width': w, 'height': h}, has_touch=touch, is_mobile=touch, device_scale_factor=2 if touch else 1); pg = await ctx.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            await pg.goto(url); await pg.wait_for_timeout(500); await pg.evaluate("() => { Object.assign(__ldm.settings, { mode: 'loup', map: 'epave', bots: 1 }); __ldm.salonChanged(); }")
            await pg.click('#btnParty'); await pg.wait_for_timeout(600); q = await pg.evaluate("() => { const r = document.getElementById('mapCv').getBoundingClientRect(); return [r.x, r.y, r.width, r.height]; }")
            pos = lambda fx, fy: (q[0] + q[2] * fx, q[1] + q[3] * fy); gm = lambda: pg.evaluate("__ldm.settings.map")
            EP, FA, NE = pos(.75, .8), pos(.75, .2), pos(.25, .2); a = await pg.evaluate(IMG); await pg.screenshot(path=f'/tmp/p_{n[:3]}_1.png')
            if touch:
                cdp = await ctx.new_cdp_session(pg); ev = lambda t, x=0, y=0: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y}]})
                down = lambda p: ev('touchStart', *p); move = lambda x, y: ev('touchMove', x, y); up = lambda: ev('touchEnd')
            else:
                async def down(p): await pg.mouse.move(*p); await pg.mouse.down()
                move, up = pg.mouse.move, pg.mouse.up
            await down(EP); im = set()
            for i in range(1, 13): await move(EP[0] + (NE[0] - EP[0]) * i / 12, EP[1] + (NE[1] - EP[1]) * i / 12); await pg.wait_for_timeout(16); im.add(await pg.evaluate(IMG))
            ok(len(im) >= 6, f'{n} : le cadre suit en continu ({len(im)} positions sur 12)'); ok(await gm() == 'epave', f'{n} : rien n’est choisi avant de lâcher'); await pg.screenshot(path=f'/tmp/p_{n[:3]}_2.png')
            await up(); await pg.wait_for_timeout(700); ok(await gm() == 'neige', f'{n} : lâché sur la Neige, la Neige est choisie'); b1 = await pg.evaluate(IMG); await pg.wait_for_timeout(200)
            ok(a != b1 and b1 == await pg.evaluate(IMG), f'{n} : le cadre se pose et ne bouge plus'); ok(await pg.evaluate("getSelection().toString()") == '', f'{n} : rien n’est sélectionné')
            if not touch:
                await pg.mouse.move(*FA, steps=8); await pg.wait_for_timeout(500); ok(await pg.evaluate(IMG) != b1 and await gm() == 'neige', 'ordinateur : le cadre suit la souris sans cliquer')
                await pg.mouse.move(q[0] - 60, q[1]); await pg.wait_for_timeout(700); ok(await pg.evaluate(IMG) == b1, 'ordinateur : souris partie, le cadre revient sur la carte choisie')
                await pg.mouse.click(*FA)
            else: await pg.touchscreen.tap(*FA)
            await pg.wait_for_timeout(700); ok(await gm() == 'favelas', f'{n} : un appui choisit la carte'); await pg.screenshot(path=f'/tmp/p_{n[:3]}_3.png')
            for mode in ('epervier', 'drapeau', 'parcours', 'zone', 'dropper'): await pg.click(f'#chMode [data-v={mode}]'); await pg.wait_for_timeout(350); await pg.screenshot(path=f'/tmp/p_{n[:3]}_{mode}.png')
            ok(not errs, f'{n} : aucune erreur {errs[:2] or ""}'); await ctx.close()
        await b.close()
    srv.shutdown(); sys.exit(1 if bad else 0)

asyncio.run(main())
