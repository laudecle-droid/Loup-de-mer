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
        await salon_join(C, 'Invité', await salon_host(H, 'Hôte')); await salon_set(H, mode='loup', bots=1, botLevel='avance', format='tournament')
        for k in range(1, 4):
            await H.click('#btnReady'); await C.click('#btnReady'); await C.wait_for_timeout(5200)
            md = [await x.evaluate('__ldm.settings.mode') for x in (H, C)]; ok(md == [['loup', 'drapeau', 'zone'][k - 1]] * 2, f'manche {k} : même mode des deux côtés {md}')
            await H.evaluate("() => { __ldm.G.time = 0.05; }"); await C.wait_for_timeout(3200)
            t = [await x.evaluate("() => { const T = __tour(); return T && [T.round, T.pts.slice(0, 3), T.names, !!T.id, document.querySelector('#scrEnd').classList.contains('podLay'), document.querySelector('.screen.on').id]; }") for x in (H, C)]
            ok(t[0] == t[1] and t[0][0] == k and t[0][3] and t[0][4] and t[0][5] == 'scrEnd', f'manche {k} : même classement et podium des deux côtés {t[0][:3]}')
            if k < 3:
                nx = ['Drapeau', 'Zone'][k - 1]; await H.click(f'#nextBox [data-next={nx.lower()}]'); await H.wait_for_timeout(300); nx == 'Drapeau' and await H.click('.nxMaps [data-m=drapeau]'); await C.wait_for_timeout(500); v = await C.inner_text('#nextBox'); ok(nx in v and (nx != 'Drapeau' or 'Château' in v) and await C.locator('#nextBox button').count() == 0, f'l’invité voit le choix du chef : {v!r}'); k == 1 and await C.screenshot(path='/tmp/tour_choix.png')
                await H.click('#btnAgain'); await C.click('#btnAgain'); await C.wait_for_timeout(700)
                s = [await x.inner_text('#tourCard') for x in (H, C)]
                ok(all(f'{k} manche' in v and 'Hôte' in v and 'Invité' in v for v in s) and 'Terminer' in s[0] and 'Terminer' not in s[1], f'salon : points en vue, seul le chef peut terminer {s[0][:60]!r}')
        await H.click('#nextBox [data-end]'); await C.wait_for_timeout(900)
        ids = [await x.evaluate("document.querySelector('.screen.on').id") for x in (H, C)]; ok(ids == ['scrPodium'] * 2, f'terminé par le chef : podium chez les deux {ids}'); await C.screenshot(path='/tmp/tour_invite.png')
        if await H.is_visible('#podSkip'): await H.click('#podSkip')
        await H.wait_for_timeout(600); await H.click('#btnPodAgain'); await H.wait_for_timeout(400); ok(await H.is_hidden('#tourCard'), 'tournoi fini : plus rien au salon')
        ok(not errs, f'aucune erreur {errs[:2] or ""}'); await b.close()
    srv.shutdown(); sys.exit(1 if bad else 0)

asyncio.run(main())
