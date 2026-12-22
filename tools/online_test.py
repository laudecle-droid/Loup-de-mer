#!/usr/bin/env python3
"""Test du jeu en ligne sans Internet : deux onglets du même navigateur (transport « local »).
Pour chaque mode : l'hôte crée le salon, l'invité rejoint, la partie tourne, l'invité court et saute ;
on vérifie que sa position prédite rejoint celle de l'hôte, puis la fin de partie et le retour au salon.
Le lancement passe par « Prêt » (les deux joueurs). À la fin : l'invité recharge sa page, dans le salon
puis en pleine partie, et doit retrouver sa place.

Usage : python3 tools/online_test.py [retard_ms]     (par défaut 60 ms dans chaque sens)
"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import serve, CHROME

async def main():
    from playwright.async_api import async_playwright
    lag = sys.argv[1] if len(sys.argv) > 1 else '60'
    srv, url = serve(); url += f'?net=local&lag={lag}'
    bad = 0
    async with async_playwright() as p:
        b = await (p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else p.chromium.launch())
        ctx = await b.new_context(viewport={'width': 1000, 'height': 600})
        H, C = await ctx.new_page(), await ctx.new_page()
        errs = []
        for n, pg in (('hôte', H), ('invité', C)):
            pg.on('pageerror', lambda e, n=n: errs.append(f'{n} : {e}'))
            pg.on('console', lambda m, n=n: m.type == 'error' and errs.append(f'{n} : {m.text}'))
        await H.goto(url); await C.goto(url); await H.wait_for_timeout(500)
        await H.click('#btnOnline'); await H.fill('#onName', 'Hôte'); await H.click('#btnHost'); await H.wait_for_timeout(300)
        code = await H.inner_text('#onCodeShow')
        await C.click('#btnOnline'); await C.fill('#onName', 'Invité'); await C.fill('#onCode', code); await C.click('#btnJoin'); await C.wait_for_timeout(600)
        modes = await H.evaluate("[...document.querySelectorAll('#onMode option')].map(o => o.value)")
        combos = []
        for mode in modes:   # chaque carte de chaque mode
            await H.select_option('#onMode', mode); await H.wait_for_timeout(100)
            mps = await H.evaluate("[...document.querySelectorAll('#onMap option')].map(o => o.value)")
            combos += [(mode, mp) for mp in mps] if len(mps) > 1 else [(mode, None)]
        for mode, mp in combos:
            errs.clear()
            await H.select_option('#onMode', mode); await H.wait_for_timeout(100)
            if mp: await H.select_option('#onMap', mp)
            if await H.is_enabled('#onBots'): await H.select_option('#onBots', '0')
            await H.wait_for_timeout(200)
            await H.click('#btnReady'); await C.click('#btnReady'); await C.wait_for_timeout(3600)   # tous prêts : compte à rebours de 3 s
            await H.evaluate("__ldm.G.cd = 0.05"); await C.wait_for_timeout(1200)
            await H.evaluate("__ldm.G.players.forEach(p => p.frozenT = 0)")
            await C.bring_to_front()
            await C.keyboard.down('ArrowRight'); await C.wait_for_timeout(400); await C.keyboard.press('ArrowUp'); await C.wait_for_timeout(300); await C.keyboard.up('ArrowRight')
            await C.wait_for_timeout(1000)
            me = await C.evaluate("__ldm.NET.you")
            hx, cx = await H.evaluate(f"__ldm.G.players[{me}].x"), await C.evaluate(f"__ldm.G.players[{me}].x")
            await H.evaluate("__ldm.endGame('Fin du test')"); await C.wait_for_timeout(2200)
            scr = await C.evaluate("document.querySelector('.screen.on') ? document.querySelector('.screen.on').id : null")
            ok = abs(hx - cx) < 2 and scr == 'scrEnd' and not errs
            bad += not ok
            print(f"{'OK ' if ok else 'ERR'} {mode:9s} {mp or '':9s} écart invité/hôte {abs(hx - cx):.1f} px · écran invité {scr} · ping {await C.evaluate('__ldm.NET.ping')} ms")
            for e in errs[:4]: print('    ' + e)
            await H.click('#btnAgain'); await C.click('#btnAgain'); await H.wait_for_timeout(400)   # chacun revient au salon
        # page de l'invité rechargée dans le salon : il revient tout seul, à sa place
        await C.reload(); await C.wait_for_timeout(1500)
        n = await H.evaluate("__ldm.NET.lobby.filter(l => !l.away).length")
        scr = await C.evaluate("document.querySelector('.screen.on').id")
        ok = n == 2 and scr == 'scrOnline'; bad += not ok
        print(f"{'OK ' if ok else 'ERR'} rechargement dans le salon : {n} joueurs, écran {scr}")
        # puis en pleine partie : un bot le remplace le temps de revenir, puis il reprend son personnage
        await H.select_option('#onMode', 'loup'); await H.wait_for_timeout(100); await H.select_option('#onBots', '0'); await H.wait_for_timeout(200)
        await H.click('#btnReady'); await C.click('#btnReady'); await C.wait_for_timeout(3600)
        await H.evaluate("__ldm.G.cd = 0.05"); await C.wait_for_timeout(800)
        me = await C.evaluate("__ldm.NET.you")
        await C.reload(); await C.wait_for_timeout(2500)
        st = await C.evaluate("!!(__ldm.G && __ldm.G.net)")
        hb = await H.evaluate(f"!!__ldm.G.players[{me}].bot")
        ok = st and not hb; bad += not ok
        print(f"{'OK ' if ok else 'ERR'} rechargement en partie : invité {'en partie' if st else 'hors partie'}, {'encore un bot' if hb else 'il a repris sa place'}")
        await b.close()
    srv.shutdown()
    sys.exit(1 if bad else 0)

asyncio.run(main())
