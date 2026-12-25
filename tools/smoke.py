#!/usr/bin/env python3
"""Test de fumée : lance chaque mode depuis le menu, joue quelques secondes avec des bots,
va jusqu'à l'écran des résultats, et signale toute erreur JavaScript.

Usage : python3 tools/smoke.py            (lance son propre serveur local)
        python3 tools/smoke.py --shots    (garde des captures dans tools/out/)
Nécessite Playwright (python) et Chrome/Chromium.
"""
import asyncio, os, sys, threading, http.server, functools, socketserver, json

ROOT = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
OUT = os.path.join(ROOT, 'tools', 'out')
CHROME = next((p for p in ['/usr/bin/google-chrome', '/usr/bin/chromium', '/usr/bin/chromium-browser'] if os.path.exists(p)), None)

def serve():
    class Quiet(http.server.SimpleHTTPRequestHandler):
        def log_message(self, *a): pass
    h = functools.partial(Quiet, directory=ROOT)
    srv = socketserver.TCPServer(('127.0.0.1', 0), h); threading.Thread(target=srv.serve_forever, daemon=True).start()
    return srv, f'http://127.0.0.1:{srv.server_address[1]}/index.html'

async def main():
    from playwright.async_api import async_playwright
    shots = '--shots' in sys.argv
    if shots: os.makedirs(OUT, exist_ok=True)
    srv, url = serve()
    fails = []
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else await p.chromium.launch()
        pg = await b.new_page(viewport={'width': 1100, 'height': 640})
        errs = []
        pg.on('pageerror', lambda e: errs.append(str(e)))
        pg.on('console', lambda m: m.type == 'error' and 'ERR_TUNNEL' not in m.text and errs.append(m.text))
        await pg.goto(url); await pg.wait_for_timeout(600)
        await pg.evaluate("localStorage.clear()")
        modes = await pg.evaluate("[...document.querySelectorAll('#chMode button')].map(b => b.dataset.v)")
        for mode in modes:
            errs.clear()
            await pg.click('#btnParty'); await pg.click(f'#chMode button[data-v="{mode}"]'); await pg.click('#shCfg [data-shut]')
            await pg.evaluate("document.querySelector('#chBots button[data-v=\"1\"]').click()")
            await pg.wait_for_timeout(200)
            if shots: await pg.screenshot(path=os.path.join(OUT, f'salon_{mode}.png'))
            await pg.evaluate("document.getElementById('btnReady').click()")   # « Lancer la partie », depuis le salon
            await pg.wait_for_timeout(300)
            # on fait jouer le joueur 1 par un bot aussi, puis on avance le temps vite
            info = await pg.evaluate("""() => { const L = __ldm, G = L.G; G.cd = 0.01;
                for (let i = 0; i < 120 * 12; i++) L.step(1 / 120);
                return { state: G.state, t: Math.round(G.elapsed), players: G.players.length, ctrl: G.players.map(p => p.ctrl && p.ctrl.kind) }; }""")
            await pg.wait_for_timeout(200)
            if shots: await pg.screenshot(path=os.path.join(OUT, f'game_{mode}.png'))
            await pg.evaluate("() => { const G = __ldm.G; if (G.state !== 'over') __ldm.endGame('Fin du test'); }")   # termine la partie
            await pg.wait_for_timeout(1800)
            scr = await pg.evaluate("document.querySelector('.screen.on') ? document.querySelector('.screen.on').id : null")
            ok = not errs
            print(f"{'OK ' if ok else 'ERR'} {mode:9s} {json.dumps(info)} écran final : {scr}")
            if not ok: fails.append((mode, errs[:5])); print('    ' + '\n    '.join(errs[:5]))
            await pg.evaluate("document.getElementById('btnMenu').click()"); await pg.wait_for_timeout(200)
        await b.close()
    srv.shutdown()
    if fails: print(f'\n{len(fails)} mode(s) en erreur'); sys.exit(1)
    print('\nTout est bon.')

asyncio.run(main())
