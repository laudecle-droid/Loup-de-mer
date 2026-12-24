#!/usr/bin/env python3
"""Spectateur : regarder un ami qui joue seul contre des bots, puis en ligne à deux ; suivre la partie sans y toucher,
enchaîner sur la suivante, rejoindre pour jouer. Usage : python3 tools/watch_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import CHROME, salon_host, salon_join, salon_set, serve
POS = "() => __ldm.G && __ldm.G.players.map(p => [Math.round(p.x), Math.round(p.y)])"
SCR = "document.querySelector('.screen.on') && document.querySelector('.screen.on').id"

async def until(p, scr):   # la fin peut tarder sur une machine chargée
    for _ in range(24):
        await p.wait_for_timeout(500)
        if await p.evaluate(SCR) == scr: break
    await p.wait_for_timeout(400)

async def main():
    from playwright.async_api import async_playwright
    bad = 0
    def ok(c, t):
        nonlocal bad
        bad += not c; print(('OK  ' if c else 'ERR ') + t)
    srv, url = serve(); url += '?net=local&lag=60'
    async with async_playwright() as p:
        b = await (p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else p.chromium.launch())
        ctx = await b.new_context(viewport={'width': 833, 'height': 385}); H, W, C = [await ctx.new_page() for _ in range(3)]; errs = []
        for x in (H, W, C): x.on('pageerror', lambda e: errs.append(str(e)))
        for x in (H, W, C): await x.goto(url)
        await H.wait_for_timeout(500); code = await salon_host(H, 'Léa')
        await W.evaluate("() => { Object.assign(__ldm.settings, { mode: 'zone', bots: 1, netName: 'Clément' }); __ldm.salonChanged(); }")
        watch = lambda: W.evaluate("async c => (await import('/src/ui/watch.js')).watchCode(c, 'Léa')", code)
        async def close(t):   # le spectateur voit la même chose, à un petit retard près
            await W.wait_for_timeout(900); a = await H.evaluate(POS); await W.wait_for_timeout(160); w = await W.evaluate(POS)
            d = max(abs(i[0] - j[0]) + abs(i[1] - j[1]) for i, j in zip(a, w)) if a and w and len(a) == len(w) else 9999; ok(d < 170, f'{t} : mêmes positions (écart {d} px)')
        # chez Léa, seule contre des bots, partie déjà commencée
        for mode, mp in (('loup', 'epave'), ('drapeau', 'drapeau'), ('epervier', 'epervier'), ('dropper', 'fosse')):
            await salon_set(H, mode=mode, map=mp, bots=3, format='single'); await H.click('#btnReady'); await H.wait_for_timeout(4200)
            await watch(); await W.wait_for_timeout(900)
            ok(await W.evaluate("__ldm.G && __ldm.settings.mode") == mode and await W.is_visible('#watchBar') and not await H.evaluate("!!__ldm.G.net"), f'{mode} : partie locale de Léa vue en direct')
            if mode == 'loup':
                ok(await H.is_visible('#eyes') and '1' in await H.inner_text('#eyes'), 'Léa voit qu’elle a un spectateur'); await W.screenshot(path='/tmp/w_live.png')
                n = await H.evaluate("__ldm.G.players.length"); await W.keyboard.press('ArrowRight'); ok(n == 4, 'le spectateur ne prend pas de place (4 joueurs)')
            await close(mode)
            if mode == 'loup':
                await H.evaluate("__ldm.G.time = 0.05"); await until(W, 'scrEnd')
                ok(await W.evaluate(SCR) == 'scrEnd' and 'regardais' in await W.inner_text('#endPts') and await W.is_hidden('#btnEndReady'), 'fin de partie affichée au spectateur'); await W.screenshot(path='/tmp/w_end.png')
                await H.click('#btnAgain'); await W.wait_for_timeout(1500); ok(await W.evaluate(SCR) is None and await W.is_visible('#watchBar'), 'la partie suivante s’enchaîne toute seule')
            await H.evaluate("() => { document.getElementById('btnPause').click(); document.getElementById('btnQuit').click(); }"); await W.wait_for_timeout(500)
            ok(await W.evaluate(SCR) == 'scrWatch', f'{mode} : Léa quitte, le spectateur attend la suite'); await W.bring_to_front(); await W.wait_for_timeout(350); await W.screenshot(path='/tmp/w_wait.png'); await H.bring_to_front()
            await W.click('#watchStop'); await W.wait_for_timeout(500)
        ok(await W.evaluate("[__ldm.settings.mode, __ldm.settings.bots].join()") == 'zone,1' and await W.evaluate(SCR) == 'scrOnline', 'en partant, il retrouve son salon et ses réglages')
        # connexion lente : l'écran le dit, et toucher à autre chose ne l'annule pas en silence ; code inconnu : la raison et « Réessayer »
        V = await ctx.new_page(); V.on('pageerror', lambda e: errs.append(str(e))); await V.goto(url.replace('lag=60', 'lag=500')); await V.wait_for_timeout(500)
        await salon_set(H, mode='loup', map='neige', bots=2, format='single'); await H.click('#btnReady'); await H.wait_for_timeout(1500)
        await V.evaluate("c => { import('/src/ui/watch.js').then(m => m.watchCode(c, 'Léa')); }", code); await V.wait_for_timeout(300); ok('Connexion' in await V.inner_text('#scrWatch') and await V.is_visible('#watchSpin'), 'connexion en cours : dit à l’écran')
        await V.evaluate("import('/src/ui/online.js').then(m => m.enterHome())"); await V.wait_for_timeout(3500); ok(await V.evaluate("!!__ldm.G && __ldm.NET.watch") and await V.is_visible('#watchBar'), 'connexion lente : la partie arrive quand même')
        await V.click('#watchQuit'); await V.wait_for_timeout(500); await V.evaluate("import('/src/ui/watch.js').then(m => m.watchCode('ZZZZZ', 'Zoé'))"); await V.wait_for_timeout(3500); ok(await V.is_visible('#watchRetry') and 'Aucun salon' in await V.inner_text('#watchSt'), 'échec : la raison et « Réessayer »'); await V.screenshot(path='/tmp/w_ko.png'); await V.click('#watchStop'); await V.close()
        await H.evaluate("() => { document.getElementById('btnPause').click(); document.getElementById('btnQuit').click(); }"); await H.wait_for_timeout(500)
        # partie en ligne à deux, spectateur branché avant le départ
        await salon_join(C, 'Tom', code); await salon_set(H, mode='loup', map='neige', bots=1); await watch(); await W.wait_for_timeout(300)
        await H.click('#btnReady'); await C.click('#btnReady'); await W.wait_for_timeout(6500)
        ok(await W.evaluate("__ldm.G && __ldm.G.players.map(p => p.name).join()") == 'Léa,Tom,Bot 1' and await C.is_visible('#eyes'), 'partie en ligne à deux : vue dès le départ, l’invité voit l’œil')
        await close('en ligne'); ok(await H.evaluate("__ldm.NET.lobby.length") == 2, 'salon : toujours 2 joueurs')
        # il quitte brusquement, revient, puis passe joueur
        await W.click('#watchQuit'); await H.wait_for_timeout(600); ok(await H.evaluate("__ldm.NET.specs.length") == 0 and await H.is_hidden('#eyes'), 'spectateur parti : plus d’œil')
        await watch(); await W.wait_for_timeout(700); await H.evaluate("__ldm.G.time = 0.05"); await until(W, 'scrEnd'); await W.click('#btnAgain'); await W.wait_for_timeout(900)
        ok(await H.evaluate("__ldm.NET.lobby.map(l => l.name).join()") == 'Léa,Tom,Clément' and await H.evaluate("__ldm.NET.specs.length") == 0, 'il rejoint pour jouer : il a sa place au salon')
        ok(not errs, f'aucune erreur {errs[:3] or ""}'); await b.close()
    srv.shutdown(); sys.exit(1 if bad else 0)

asyncio.run(main())
