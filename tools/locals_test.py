# En ligne, plusieurs joueurs sur un même appareil : 2 chez l'hôte (flèches, QZD) + 2 chez l'invité.
# Vérifie que chacun bouge de son côté et que l'invité voit la même chose que l'hôte.
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import serve, CHROME
async def main():
    global bad
    bad = 0
    from playwright.async_api import async_playwright
    srv, url = serve(); url += '?net=local&lag=60'
    errs = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else await p.chromium.launch()
        ctx = await b.new_context(viewport={'width': 1100, 'height': 680})
        H, C = await ctx.new_page(), await ctx.new_page()
        for n, pg in (('H', H), ('C', C)): pg.on('pageerror', lambda e, n=n: errs.append(f'{n}: {e}'))
        await H.goto(url); await C.goto(url); await H.wait_for_timeout(500)
        await H.click('#btnOnline'); await H.fill('#onName', 'Clement'); await H.click('#btnHost'); await H.wait_for_timeout(300)
        code = await H.inner_text('#onCodeShow')
        await C.click('#btnOnline'); await C.fill('#onName', 'Tom'); await C.fill('#onCode', code); await C.click('#btnJoin'); await C.wait_for_timeout(600)
        await H.select_option('#onMode', 'zone'); await H.wait_for_timeout(200)
        await H.click('#btnAddLocal'); await H.wait_for_timeout(300)
        await H.fill('[data-name="1"]', 'Lea'); await H.press('[data-name="1"]', 'Enter'); await H.wait_for_timeout(300)
        await C.click('#btnAddLocal'); await C.wait_for_timeout(500)
        print('salon hôte :', await H.evaluate("__ldm.NET.lobby.map(l => [l.name, ...(l.extra||[])].join('+')).join(' | ')"))
        await H.click('#btnReady'); await C.click('#btnReady'); await C.wait_for_timeout(3700)
        print('partie :', await H.evaluate("!!(__ldm.G && __ldm.G.net)"), '· joueurs', await H.evaluate("__ldm.G.players.map(p => p.name + (p.bot ? '(bot)' : '') + ':' + (p.ctrl && p.ctrl.kind)).join(', ')"))
        print('invité, mes joueurs :', await C.evaluate("JSON.stringify(__ldm.NET.mine)"))
        await H.evaluate("__ldm.G.cd = 0.05"); await C.wait_for_timeout(1200)
        pos = "__ldm.G.players.map(p => Math.round(p.x))"
        before_h = await H.evaluate(pos)
        # chaque joueur dans une direction : hôte J1 flèche droite, hôte J2 Q (gauche) ; invité J1 flèche droite, invité J2 D (droite)
        await H.bring_to_front()
        await H.keyboard.down('ArrowRight'); await H.keyboard.down('KeyA'); await H.wait_for_timeout(500); await H.keyboard.up('ArrowRight'); await H.keyboard.up('KeyA')
        await C.bring_to_front()
        await C.keyboard.down('ArrowLeft'); await C.keyboard.down('KeyD'); await C.wait_for_timeout(500); await C.keyboard.up('ArrowLeft'); await C.keyboard.up('KeyD')
        await C.wait_for_timeout(1200)
        after_h, after_c = await H.evaluate(pos), await C.evaluate(pos)
        names = await H.evaluate("__ldm.G.players.map(p => p.name)")
        want = [1, -1, -1, 1]   # sens attendu pour chacun
        for i, nm in enumerate(names):
            d, gap = after_h[i] - before_h[i], abs(after_h[i] - after_c[i])
            ok = d * want[i] > 40 and gap < 24
            bad += not ok
            print(f"{'OK ' if ok else 'ÉCHEC'} {nm:8s} déplacement {d:+5d} px · écart hôte/invité {gap} px")
        # fin de partie : « Prêt ! » sur les résultats, la suivante part sans repasser par le salon
        seed1 = await H.evaluate("__ldm.G.seed")
        await H.evaluate("__ldm.endGame('Fin !')"); await H.wait_for_timeout(2500)
        await C.click('#btnEndReady'); await H.click('#btnEndReady'); await H.wait_for_timeout(4200)
        again = await H.evaluate("!!__ldm.G && __ldm.G.state !== 'over' && __ldm.G.seed !== %d" % seed1) and await C.evaluate("!!__ldm.G && __ldm.G.state !== 'over'")
        bad += not again
        print(('OK ' if again else 'ÉCHEC'), 'rejouer depuis l’écran de fin quand tout le monde est prêt')
        await b.close()
    srv.shutdown()
    print('erreurs de page :', errs[:5])
    if bad or errs: sys.exit(1)
    print('Joueurs locaux en ligne : tout est bon.')
asyncio.run(main())
