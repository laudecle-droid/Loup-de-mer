#!/usr/bin/env python3
"""Tournoi à plusieurs modes : composer le programme au doigt, enchaîner les modes, garder les points d'un mode à l'autre, podium et détail.
Usage : python3 tools/programme_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import serve, CHROME
OUT = '/tmp/ldm-prog/'; os.makedirs(OUT, exist_ok=True); bad = 0
def ok(c, t):
    global bad; bad += not c; print('OK   ' if c else 'ÉCHEC', t, flush=True)
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); P = await b.new_page(viewport={'width': 851, 'height': 393}); er = []; P.on('pageerror', lambda e: er.append(str(e)))
        async def go():
            await P.goto(url + '?net=local'); await P.wait_for_function('window.__ldm'); await P.wait_for_timeout(5500)
        await go(); S = lambda: P.evaluate("() => { const s = __ldm.settings; return { mode: s.mode, of: s.bestOf, at: s.progAt, prog: (s.prog || []).map(q => q.mode + q.n).join(' '), players: s.players }; }")
        await P.evaluate("() => { Object.assign(__ldm.settings, { mode: 'loup', bots: 3, botLevel: 'avance', localExtra: [], format: 'single', prog: [] }); __ldm.salonChanged(); }")
        await P.click('#btnParty'); await P.wait_for_timeout(600); C = lambda s: P.locator(s).first.click(); await C('#chFormat [data-v=tournament]'); await P.wait_for_timeout(200)
        s = await S(); ok(s['prog'] == 'loup3', f'tournoi choisi : trois manches du mode en cours {s}')
        await C('[data-add]'); s = await S(); ok(s['prog'].startswith('loup3 ') and s['at'] == 1, f'un mode ajouté et choisi {s}')
        await C('#chMode [data-v=drapeau]'); await C('[data-less="0"]'); s = await S(); ok(s['prog'] == 'loup2 drapeau1' and s['of'] == 3, f'deux Loup, un Drapeau {s}')
        ok(await P.locator('[data-less="0"]').is_disabled(), 'jamais moins de trois manches'); await C('[data-more="1"]'); await C('[data-more="1"]'); s = await S(); ok(s['prog'] == 'loup2 drapeau3', f'Drapeau en trois manches {s}')
        await C('[data-add]'); await C('#chMode [data-v=deneige]'); await P.wait_for_timeout(200); ok(await P.evaluate("__ldm.settings.snowT") == 120 and await P.locator('#chTime [data-v="0"]').is_disabled(), 'la Déneigeuse entre au programme, en course')
        await P.evaluate("document.getElementById('prog').scrollIntoView({ block: 'center' })"); await P.wait_for_timeout(500); await P.screenshot(path=OUT + '1-reglages.png')
        vs = P.viewport_size; await P.set_viewport_size({'width': 393, 'height': 800}); await P.wait_for_timeout(700); await P.evaluate("document.getElementById('prog').scrollIntoView({ block: 'center' })"); await P.wait_for_timeout(400); await P.screenshot(path=OUT + '2-portrait.png'); w = await P.evaluate("[...document.querySelectorAll('#prog *')].filter(e => e.getBoundingClientRect().right > innerWidth + 1).length"); ok(w == 0, 'portrait : rien ne dépasse'); await P.set_viewport_size(vs)
        await go(); s = await S(); ok(s['prog'] == 'loup2 drapeau3 deneige1', f'le programme est gardé d’une visite à l’autre {s}')
        # tous les modes à la suite, à quatre (le Parcours, à deux, est joué à part)
        for n, prog in ((4, ['loup', 'drapeau', 'epervier', 'zone', 'dropper', 'deneige']), (2, ['parcours', 'loup', 'dropper'])):
            await P.evaluate("([n, prog]) => { const L = __ldm, s = L.settings; Object.assign(s, { bots: n - 1, players: n, localExtra: [], format: 'tournament', progAt: 0, prog: prog.map(m => ({ mode: m, map: '', duration: 60, epRound: 30, snowT: 60, n: 1 })) }); Object.assign(s, s.prog[0]); L.salonChanged(); }", [n, prog]); seen, tot = [], None
            await P.evaluate("__ldm.startGame()")
            for k, m in enumerate(prog):
                r = await P.evaluate("() => { const L = __ldm, G = L.G, m = L.settings.mode; for (let i = 0; i < 400 * 120 && G.state !== 'over'; i++) L.step(1 / 120); return [m, G.players.length, G.state]; }"); seen.append(r[0]); await P.wait_for_timeout(2100)
                t = await P.evaluate("() => { const T = __tour(); return { r: T.round, pts: T.pts.slice(0, T.n), last: T.last.slice(0, T.n), log: T.log.length, btn: document.querySelector('#btnAgain').textContent, scr: document.querySelector('.screen.on').id }; }")
                if tot: ok(all(abs(a - x - y) < .06 for a, x, y in zip(t['pts'], tot, t['last'])), f"manche {t['r']} ({m}) : points ajoutés {t['last']} → {t['pts']} · bouton « {t['btn']} »")
                tot = t['pts']; k == 1 and await P.screenshot(path=OUT + '3-manche.png')
                if k == 1:   # retour au salon en plein tournoi : la carte annonce la manche suivante, on repart d'où on en était
                    await P.click('#btnMenu'); await P.wait_for_timeout(1500); ok(await P.evaluate('__ldm.settings.mode') == prog[2] and await P.is_visible('#tourCard'), 'au salon : ' + (await P.inner_text('#tourCard')).replace('\n', ' ')[:90]); await P.screenshot(path=OUT + '4-salon.png'); await P.evaluate("__ldm.startGame()")
                else: await P.click('#btnAgain')
                await P.wait_for_timeout(500)
            ok(seen == prog, f'les modes s’enchaînent dans l’ordre : {seen}'); await P.wait_for_timeout(600); ok(await P.is_visible('#scrPodium'), 'podium final')
            if await P.is_visible('#podSkip'): await P.click('#podSkip')
            await P.wait_for_timeout(800); await P.screenshot(path=OUT + f'5-podium{n}.png'); await P.click('#podMore summary'); await P.wait_for_timeout(300); await P.screenshot(path=OUT + f'6-detail{n}.png'); ok(await P.locator('#podMore tbody tr').count() == len(prog), 'le détail : une ligne par manche'); await P.click('#btnPodMenu'); await P.wait_for_timeout(800)
        ok(not er, f'aucune erreur {er[:2]}'); await b.close()
    sys.exit(bool(bad))
asyncio.run(main())
