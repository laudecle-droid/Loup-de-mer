#!/usr/bin/env python3
"""Tournoi ouvert, sur un écran : à la fin d'une manche on touche le mode suivant, les points suivent, on termine quand on veut.
Usage : python3 tools/tournoi_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import serve, CHROME
OUT = '/tmp/ldm-tournoi/'; os.makedirs(OUT, exist_ok=True); bad = 0
def ok(c, t):
    global bad; bad += not c; print('OK   ' if c else 'ÉCHEC', t, flush=True)
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); P = await b.new_page(viewport={'width': 851, 'height': 393}); er = []; P.on('pageerror', lambda e: er.append(str(e)))
        await P.goto(url + '?net=local'); await P.wait_for_function('window.__ldm'); await P.wait_for_timeout(5500)
        for n, L in ((4, ['loup', 'drapeau', 'epervier', 'zone', 'dropper', 'deneige', 'loup', 'loup']), (2, ['parcours', 'zone', 'parcours'])):
            await P.evaluate("([n, m]) => { const L = __ldm; Object.assign(L.settings, { mode: m, bots: n - 1, localExtra: [], format: 'single', duration: 60, epRound: 30, snowT: 0, botLevel: 'avance' }); L.salonChanged(); }", [n, L[0]])
            await P.click('#btnParty'); await P.wait_for_timeout(500); await P.click('#chFormat [data-v=tournament]'); await P.wait_for_timeout(400); n == 4 and await P.screenshot(path=OUT + '1-reglages.png'); await P.evaluate("document.querySelector('#shCfg [data-shut]').click()"); await P.wait_for_timeout(400); await P.click('#btnReady'); tot = [0] * n
            for k, m in enumerate(L):
                await P.wait_for_timeout(300); r = await P.evaluate("() => { const L = __ldm, G = L.G; for (let i = 0; i < 400 * 120 && G.state !== 'over'; i++) { L.step(1 / 120); if (i > 60 * 120 && L.settings.mode === 'parcours') L.endGame('Fin'); } return [L.settings.mode, G.players.length, L.settings.snowT]; }"); await P.wait_for_timeout(2100)
                t = await P.evaluate("() => { const T = __tour(); return { r: T.round, pts: T.pts.slice(0, T.n), last: T.last.slice(0, T.n), btn: document.querySelector('#btnAgain').textContent, modes: [...document.querySelectorAll('[data-next]')].map(e => e.dataset.next) }; }")
                ok(r[0] == m and r[1] == n and t['r'] == k + 1 and all(abs(a - x - y) < .06 for a, x, y in zip(t['pts'], tot, t['last'])), f"manche {k + 1}, {m} à {n} : {t['last']} → {t['pts']}"); tot = t['pts']; k == 0 and ok(('parcours' in t['modes']) == (n == 2) and len(t['modes']) == (7 if n == 2 else 6), f"modes proposés : {t['modes']}")
                if m == 'deneige': ok(r[2] == 120, 'la Déneigeuse se joue en course')
                if k + 1 < len(L):
                    if L[k + 1] != m: await P.click(f'[data-next={L[k + 1]}]')
                    if await P.locator('.nxMaps').is_visible() if await P.locator('.nxMaps').count() else False:   # un mode à plusieurs cartes : on choisit la dernière proposée
                        ids = await P.evaluate("[...document.querySelectorAll('.nxMaps [data-m]')].map(e => e.dataset.m)"); await P.wait_for_timeout(250); await P.screenshot(path=OUT + f'6-carte-{L[k + 1]}.png')
                        await P.click(f'.nxMaps [data-m={ids[-1]}]'); await P.wait_for_timeout(250); ok(await P.evaluate('__ldm.settings.map') == ids[-1] and not await P.locator('.nxMaps').is_visible(), f'carte choisie pour {L[k + 1]} : {ids[-1]} parmi {ids}'); await P.screenshot(path=OUT + '7-apres.png')
                    else: ok(L[k + 1] == m or L[k + 1] not in ('loup', 'drapeau', 'epervier'), f'pas de fenêtre de carte pour {L[k + 1]}')
                    await P.wait_for_timeout(200); k == 1 and await P.screenshot(path=OUT + f'2-suite{n}.png'); b1 = await P.inner_text('#btnAgain')
                    if k == 2:   # retour au salon en plein tournoi : tout y est, on repart d'où on en était
                        await P.click('#btnMenu'); await P.wait_for_timeout(1500); ok(await P.is_visible('#tourCard') and await P.evaluate('__ldm.settings.mode') == L[3], 'au salon : ' + (await P.inner_text('#tourCard')).replace('\n', ' ')[:80]); await P.screenshot(path=OUT + '3-salon.png'); await P.click('#btnReady')
                    else: await P.click('#btnAgain')
            await P.click('[data-end]'); await P.wait_for_timeout(700); ok(await P.is_visible('#scrPodium'), 'terminé : podium')
            if await P.is_visible('#podSkip'): await P.click('#podSkip')
            await P.wait_for_timeout(800); await P.screenshot(path=OUT + f'4-podium{n}.png'); await P.click('#podMore summary'); await P.wait_for_timeout(300); await P.screenshot(path=OUT + f'5-detail{n}.png'); ok(await P.locator('#podMore tbody tr').count() == len(L), 'le détail : une ligne par manche'); await P.click('#btnPodMenu'); await P.wait_for_timeout(1000); ok(await P.is_hidden('#tourCard'), 'au salon : plus de tournoi')
        ok(not er, f'aucune erreur {er[:2]}'); await b.close()
    sys.exit(bool(bad))
asyncio.run(main())
