#!/usr/bin/env python3
"""Tournoi en ligne entre deux appareils : même classement chez l'hôte et l'invité, podium après chaque manche,
manche et points au salon, podium final. Usage : python3 tools/tour_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import CHROME, salon_host, salon_join, salon_set, serve

async def main():
    from playwright.async_api import async_playwright
    bad = 0
    def ok(c, t):
        nonlocal bad
        bad += not c; print(('OK  ' if c else 'ERR ') + t)
    srv, url = serve(); url += '?net=local&lag=60'
    async with async_playwright() as p:
        b = await (p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else p.chromium.launch())
        ctx = await b.new_context(viewport={'width': 1000, 'height': 560}); H, C = await ctx.new_page(), await ctx.new_page(); errs = []
        for x in (H, C): x.on('pageerror', lambda e: errs.append(str(e)))
        await H.goto(url); await C.goto(url); await H.wait_for_timeout(500)
        await salon_join(C, 'Invité', await salon_host(H, 'Hôte')); await salon_set(H, mode='loup', bots=1, botLevel='avance', format='tournament', progAt=0, prog=[dict(mode=m, map=c, duration=60, epRound=30, snowT=0, n=1) for m, c in (('loup', 'epave'), ('drapeau', 'neige'), ('zone', 'zone'))])   # trois modes à la suite
        for k in range(1, 4):
            await H.click('#btnReady'); await C.click('#btnReady'); await C.wait_for_timeout(5200)
            await H.evaluate("() => { __ldm.G.time = 0.05; }"); await C.wait_for_timeout(3200)
            t = [await x.evaluate("() => { const T = __tour(); return T && [T.round, T.pts.slice(0, 3), T.names, !!T.id, document.querySelector('#scrEnd').classList.contains('podLay'), document.querySelector('.screen.on').id]; }") for x in (H, C)]
            ok(t[0] == t[1] and t[0][0] == k and t[0][3] and t[0][4] and t[0][5] == 'scrEnd', f'manche {k} : même classement et podium des deux côtés {t[0][:3]}')
            md = [await x.evaluate('__ldm.settings.mode') for x in (H, C)]; ok(md == [['loup', 'drapeau', 'zone'][k - 1]] * 2, f'manche {k} : même mode des deux côtés {md}')
            if k < 3:
                await H.click('#btnAgain'); await C.click('#btnAgain'); await C.wait_for_timeout(700)
                s = [await x.inner_text('#tourCard') for x in (H, C)]
                ok(all(f'Manche {k + 1} sur 3' in v and 'Hôte' in v and 'Invité' in v for v in s) and 'Arrêter' in s[0] and 'Arrêter' not in s[1], f'salon : manche {k + 1} et points en vue, seul le chef peut arrêter')
        await C.screenshot(path='/tmp/tour_invite.png'); await H.click('#btnAgain'); await C.click('#btnAgain'); await C.wait_for_timeout(500)
        ids = [await x.evaluate("document.querySelector('.screen.on').id") for x in (H, C)]; ok(ids == ['scrPodium'] * 2, f'podium final chez les deux {ids}')
        await H.click('#btnPodAgain'); await H.wait_for_timeout(400); ok(await H.is_hidden('#tourCard'), 'tournoi fini : plus rien au salon')
        ok(not errs, f'aucune erreur {errs[:2] or ""}'); await b.close()
    srv.shutdown(); sys.exit(1 if bad else 0)

asyncio.run(main())
