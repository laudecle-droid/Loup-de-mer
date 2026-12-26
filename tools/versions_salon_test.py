"""Salon en ligne et versions différentes : l'invité en retard recharge et entre ; l'hôte en retard est prévenu, recharge, et son salon rouvre avec le même code.
Usage : python3 tools/versions_salon_test.py"""
import asyncio, re, sys, os
from _lib import serve, CHROME, ROOT, salon_host
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
CFG = open(os.path.join(ROOT, 'src/core/config.js'), encoding='utf-8').read(); HTML = open(os.path.join(ROOT, 'index.html'), encoding='utf-8').read(); NOW = re.search(r"VERSION = '([^']+)'", CFG)[1]
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve(); url += '?net=local'
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding'])
        async def page(x, ver, errs):   # un appareil dont le jeu a la version ver[0] ; la changer = la mise à jour arrive au prochain chargement
            pg = await x.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
            async def cfg(r): await r.fulfill(body=CFG.replace(f"'{NOW}'", f"'{ver[0]}'"), content_type='text/javascript')
            async def htm(r): await r.fulfill(body=HTML.replace(f'content="{NOW}"', f'content="{ver[0]}"'), content_type='text/html')
            await pg.route('**/src/core/config.js', cfg); await pg.route(re.compile(r'/index\.html(\?.*)?$'), htm); await pg.goto(url); await pg.wait_for_function('window.__ldm'); await pg.wait_for_timeout(500); return pg
        async def join(C, code): await C.click('#btnFriends'); await C.fill('#onCode', code); await C.click('#btnJoin'); await C.wait_for_selector('#vGo', timeout=8000); return await C.inner_text('#modal')
        # l'invité est en retard
        x = await b.new_context(viewport={'width': 1000, 'height': 520}); errs = []; H = await page(x, [NOW], errs); old = ['28.1']; C = await page(x, old, errs); code = await salon_host(H, 'Hôte')
        t = await join(C, code); await C.screenshot(path='/tmp/ver1.png'); ok(NOW in t and '28.1' in t and 'Recharger et rejoindre' in t, 'invité en retard : la fenêtre lui propose de recharger')
        old[0] = NOW; await C.click('#vGo'); await C.wait_for_function(f"window.__ldm&&__ldm.NET.role==='client'&&__ldm.NET.code==='{code}'&&__ldm.NET.lobby.length===2", timeout=20000); ok(await H.evaluate('__ldm.NET.lobby.length') == 2, 'rechargé : il est dans le salon tout seul')
        # il recharge, mais la mise à jour n'est pas encore arrivée : pas de boucle
        old[0] = '28.1'; await C.evaluate("sessionStorage.clear();localStorage.removeItem('x')"); await C.close(); await H.wait_for_timeout(500); C = await page(x, old, errs); await join(C, code); await C.click('#vGo'); await C.wait_for_timeout(1500); await C.wait_for_selector('#vGo', timeout=15000); t = await C.inner_text('#modal'); ok('arrive encore' in t, 'mise à jour pas encore arrivée : on le dit, sans tourner en boucle')
        await x.close()
        # l'hôte est en retard
        x = await b.new_context(viewport={'width': 1000, 'height': 520}); old = ['28.1']; H = await page(x, old, errs); C = await page(x, [NOW], errs); code = await salon_host(H, 'Hôte'); old[0] = NOW
        t = await join(C, code); await C.screenshot(path='/tmp/ver2.png'); ok('Ton ami doit' in t and 'Réessayer' in t, 'hôte en retard : l’invité sait que ce n’est pas à lui de recharger')
        await H.wait_for_selector('.toast button.big', timeout=6000); await H.screenshot(path='/tmp/ver3.png'); t = await H.inner_text('.toast'); ok('pas à jour' in t, 'l’hôte est prévenu'); await H.click('.toast button.big')
        await H.wait_for_timeout(1000); await H.wait_for_function(f"window.__ldm&&__ldm.NET.role==='host'&&__ldm.NET.code==='{code}'", timeout=20000); await H.wait_for_timeout(500); await C.click('#vGo'); await C.wait_for_function(f"__ldm.NET.code==='{code}'&&__ldm.NET.lobby.length===2", timeout=12000); ok(True, 'salon rouvert avec le même code, l’invité entre')
        ok(not errs, f'aucune erreur {errs[:2]}'); await b.close()
    srv.shutdown(); print('Versions et salons :', 'tout est bon' if not bad else f'{bad} défaut(s)'); sys.exit(bool(bad))
asyncio.run(main())
