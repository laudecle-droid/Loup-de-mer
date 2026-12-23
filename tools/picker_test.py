#!/usr/bin/env python3
"""Choix de la carte : glisser au doigt et à la souris, élan, suivi de la souris, clic. Usage : python3 tools/picker_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import CHROME, serve
# la vue bouge-t-elle ? on compare l'image de la fenêtre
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
            cx, cy = q[0] + q[2] / 2, q[1] + q[3] / 2; a = await pg.evaluate(IMG); await pg.screenshot(path=f'/tmp/p_{n[:3]}_1.png')
            if touch:
                cdp = await ctx.new_cdp_session(pg); ev = lambda t, x, y: cdp.send('Input.dispatchTouchEvent', {'type': t, 'touchPoints': [] if t == 'touchEnd' else [{'x': x, 'y': y}]})
                await ev('touchStart', cx, cy)
                for i in range(12): await ev('touchMove', cx + i * 2, cy + i * 9); await pg.wait_for_timeout(12)
                await ev('touchEnd', 0, 0)
            else:
                await pg.mouse.move(cx, cy); await pg.mouse.down()
                for i in range(12): await pg.mouse.move(cx + i * 2, cy + i * 12); await pg.wait_for_timeout(12)
                await pg.mouse.up()
            b1 = await pg.evaluate(IMG); await pg.wait_for_timeout(120); b2 = await pg.evaluate(IMG); await pg.wait_for_timeout(1500); c1 = await pg.evaluate(IMG); await pg.wait_for_timeout(200)
            ok(a != b1, f'{n} : on fait glisser le plan'); ok(b1 != b2 and c1 == await pg.evaluate(IMG), f'{n} : il garde son élan puis s’arrête'); await pg.screenshot(path=f'/tmp/p_{n[:3]}_2.png')
            ok(await pg.evaluate("__ldm.settings.map") == 'epave', f'{n} : glisser ne change pas la carte'); ok(await pg.evaluate("getSelection().toString()") == '', f'{n} : rien n’est sélectionné')
            if not touch:
                await pg.mouse.move(cx, cy - 20); s = await pg.evaluate(IMG); await pg.mouse.move(cx + 20, cy + q[3] * .45, steps=10); await pg.wait_for_timeout(500); ok(s != await pg.evaluate(IMG), 'ordinateur : la vue suit la souris sans cliquer')
                await pg.mouse.move(cx, cy - q[3] * .48, steps=15); await pg.wait_for_timeout(500); await pg.mouse.click(cx, cy - q[3] * .3)
            else: await pg.touchscreen.tap(cx, q[1] + q[3] * .25)
            await pg.wait_for_timeout(700); m = await pg.evaluate("__ldm.settings.map"); ok(m != 'epave', f'{n} : un appui choisit la carte ({m})'); await pg.screenshot(path=f'/tmp/p_{n[:3]}_3.png')
            for mode in ('epervier', 'drapeau', 'parcours', 'zone', 'dropper'): await pg.click(f'#chMode [data-v={mode}]'); await pg.wait_for_timeout(350); await pg.screenshot(path=f'/tmp/p_{n[:3]}_{mode}.png')
            ok(not errs, f'{n} : aucune erreur {errs[:2] or ""}'); await ctx.close()
        await b.close()
    srv.shutdown(); sys.exit(1 if bad else 0)

asyncio.run(main())
