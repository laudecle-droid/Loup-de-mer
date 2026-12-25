#!/usr/bin/env python3
"""La Déneigeuse en ligne : après avoir pelleté, l'invité voit exactement la même neige et les mêmes kilos que l'hôte ;
l'invité qui s'en va ne casse rien ; « Terminer » mène tout le monde au bilan.
Usage : python3 tools/neige_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import serve, CHROME, salon_host, salon_join, salon_set
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve(); url += '?net=local&lag=60'; bad = []; errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'])
        ctx = await b.new_context(viewport={'width': 800, 'height': 450}); H, C = await ctx.new_page(), await ctx.new_page()
        for n, g in (('hôte', H), ('invité', C)): g.on('pageerror', lambda e, n=n: errs.append(f'{n} : {e}'))
        await H.goto(url); await C.goto(url); await H.wait_for_timeout(500)
        await salon_join(C, 'Invité', await salon_host(H, 'Hôte')); await salon_set(H, mode='deneige', bots=0, format='single')
        async def go():
            await H.click('#btnReady'); await C.click('#btnReady'); await H.wait_for_function('__ldm.G && __ldm.G.net && __ldm.G.state !== "over"', timeout=15000); await H.evaluate("__ldm.G.cd = .05"); await H.wait_for_timeout(700)
        await go()
        for g, k in ((H, 'ArrowRight'), (C, 'ArrowLeft'), (H, 'ArrowLeft'), (C, 'ArrowRight')):
            await g.bring_to_front(); await g.keyboard.down(k); await g.wait_for_timeout(1500); await g.keyboard.up(k)
        await H.wait_for_timeout(1200)
        q = "JSON.stringify([__ldm.G.sn, __ldm.G.players.map(p => Math.round(p.kg * 100) / 100)])"; a, c = await H.evaluate(q), await C.evaluate(q)
        if a != c: bad.append('neige ou kilos différents')
        kg = await H.evaluate("__ldm.G.players.map(p => Math.round(p.kg))"); print('kilos', kg, '· même neige partout' if a == c else '· neige DIFFÉRENTE')
        if min(kg) <= 0: bad.append('un joueur ne ramasse rien')
        await H.bring_to_front(); await H.click('#btnPause'); await H.wait_for_timeout(300); t = await H.inner_text('#btnQuit'); await H.click('#btnQuit'); await C.wait_for_timeout(2600)
        scr = [await g.evaluate("document.querySelector('.screen.on').id") for g in (H, C)]; print('bouton', t, '· écrans', scr)
        if t != 'Terminer' or scr != ['scrEnd'] * 2: bad.append('fin de partie')
        await H.click('#btnAgain'); await C.click('#btnAgain'); await H.wait_for_timeout(500); await go(); await C.close(); await H.wait_for_timeout(2500)
        await H.evaluate("for (let i = 0; i < 6000; i++) __ldm.step(1 / 120)"); print('invité parti :', await H.evaluate("__ldm.G ? __ldm.G.state + ' ' + __ldm.G.players.map(p => p.ctrl && p.ctrl.kind) : 'salon'"))
        await b.close()
    srv.shutdown(); bad += errs; print('Tout est bon.' if not bad else bad); sys.exit(bool(bad))
asyncio.run(main())
