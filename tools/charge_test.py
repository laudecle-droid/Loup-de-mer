"""L'écran de chargement : quand il s'efface, le menu est prêt (toutes les vignettes dessinées, « La partie » s'ouvre avec sa carte), même sur un appareil lent ; et sans réseau il laisse entrer.
Usage : python3 tools/charge_test.py"""
import asyncio, sys, time
from _lib import serve, CHROME
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox'])
        for nom, vite, first in (('normal', 1, 0), ('lent', 6, 0), ('première visite', 1, 1)):
            x = await b.new_context(viewport={'width': 851, 'height': 362}, device_scale_factor=2.75, has_touch=True, is_mobile=True); pg = await x.new_page(); errs = []; pg.on('pageerror', lambda e: errs.append(str(e)))
            if not first: await pg.add_init_script("localStorage.setItem('ldm-trailer-s1','1');localStorage.setItem('ldm-trailer-1','1')")
            cd = await x.new_cdp_session(pg); await cd.send('Emulation.setCPUThrottlingRate', {'rate': vite}); t = time.time(); await pg.goto(url + '?net=local&intro=1', wait_until='commit'); await pg.wait_for_function('window.__ldm', timeout=60000)
            if first and await pg.evaluate("!!document.getElementById('load')"):
                await pg.wait_for_selector('#loadGo:not([hidden]), body:not(:has(#load))', state='attached', timeout=30000)
                if await pg.is_visible('#loadSkip'): await pg.click('#loadSkip')
            await pg.wait_for_function("!document.getElementById('load') || document.getElementById('load').classList.contains('out')", timeout=30000); d = time.time() - t
            r = await pg.evaluate("import('./src/ui/menu.js').then(m=>Object.keys(__ldm.MAP_BUILDERS).every(k=>!!m.thumbs[k]))"); ok(r, f'{nom} : toutes les images des cartes sont prêtes ({d:.1f} s)')
            await pg.evaluate("()=>{Object.assign(__ldm.settings,{bots:0,localExtra:[],mode:'deneige',snowT:0});__ldm.salonChanged()}"); await pg.wait_for_timeout(700)
            v = await pg.evaluate("()=>new Promise(f=>{document.getElementById('btnParty').click();requestAnimationFrame(()=>setTimeout(()=>{const c=document.getElementById('mapCv');f([c.width,...c.getContext('2d').getImageData(c.width>>1,c.height>>1,1,1).data])},0))})"); ok(v[0] > 300 and v[-1] == 255, f'{nom} : la carte est là dès la première image {v}'); ok(not errs, f'{nom} : aucune erreur {errs[:2]}'); await x.close()
        await b.close()
    srv.shutdown(); print('Chargement :', 'tout est bon' if not bad else f'{bad} défaut(s)'); sys.exit(bool(bad))
asyncio.run(main())
