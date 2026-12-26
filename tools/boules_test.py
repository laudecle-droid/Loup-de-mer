"""Boules de neige de la Déneigeuse : clavier, bouton tactile, effet sur celui qui est touché, riposte des bots, balade sans bots, et en ligne.
Usage : python3 tools/boules_test.py"""
import asyncio, sys
from _lib import *
from _lib import serve, CHROME
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
FACE = "()=>{const G=__ldm.G,[a,b]=G.players;a.x=700;b.x=765;for(const p of [a,b]){p.y=G.map.L(0)-28;p.vx=p.mvx=p.vy=0}a.face=1;return b.x}"
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); errs = []
        ctx = await b.new_context(viewport={'width': 852, 'height': 393}, has_touch=True, is_mobile=True); pg = await ctx.new_page(); pg.on('pageerror', lambda e: errs.append(str(e)))
        await pg.goto(url + '?net=local'); await pg.wait_for_function("window.__ldm"); await pg.wait_for_timeout(700)
        S = "o=>{Object.assign(__ldm.settings,{mode:'deneige',localExtra:[],format:'single',...o});__ldm.salonChanged()}"
        await pg.evaluate(S, {'snowT': 0, 'bots': 3}); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("__ldm.settings.bots") == 0 and await pg.is_hidden('#dkBots'), 'balade : aucun bot, et pas de compteur')
        await pg.evaluate(S, {'snowT': 60, 'bots': 1}); await pg.wait_for_timeout(200)
        ok(await pg.evaluate("__ldm.settings.bots") == 1 and await pg.is_visible('#dkBots'), 'une minute : bots possibles, compteur visible')
        await pg.evaluate("__ldm.settings.devices[0]='touch'"); await pg.click('#btnReady'); await pg.wait_for_timeout(300); await pg.evaluate("__ldm.G.cd=0"); await pg.wait_for_timeout(1300)
        ok(await pg.is_visible('#btnThrow'), 'bouton visible au doigt'); r = await (await pg.query_selector('#btnThrow')).bounding_box(); q = await (await pg.query_selector('#btnPause')).bounding_box()
        ok(r['width'] >= 60 and r['y'] + r['height'] <= q['y'] and r['x'] + r['width'] <= 852, f"bouton assez grand, sans toucher la pause ({r['width']:.0f} px)")
        await pg.evaluate("()=>{__ldm.G.players[1].bot.lvl={...__ldm.G.players[1].bot.lvl}}"); x0 = await pg.evaluate(FACE); await pg.tap('#btnThrow'); await pg.wait_for_timeout(120); await pg.screenshot(path='/tmp/boule.png'); await pg.wait_for_timeout(500)
        g = await pg.evaluate("()=>{const G=__ldm.G,b=G.players[1];return [G.nbN,G.nbHit,b.nbSafe>0,b.kbVx]}"); ok(g[0] in (1, 2) and g[1] >= 1 and g[2] and not g[3], f'un toucher, une boule, le bot est figé un instant sans être poussé {g}'); await pg.screenshot(path='/tmp/boule2.png')
        for _ in range(4): await pg.tap('#btnThrow')
        await pg.wait_for_timeout(200); n = await pg.evaluate("__ldm.G.nbN"); ok(n <= 3, f'pas de rafale ({n} lancers)')
        k = await pg.evaluate("()=>{const L=__ldm,G=L.G,[a,b]=G.players;if(b.bot.mad===0)return 1;let n=0;for(let i=0;i<120*20&&!n;i++){a.x=700;a.y=G.map.L(0)-28;a.vy=0;if(b.x<600||b.x>900)b.x=820;L.step(1/120);if(b.bot.mad===0)n=i+1}return n}"); ok(k > 0, f'le bot touché riposte, une seule fois ({k / 120:.1f} s)')
        await ctx.close()
        # en ligne : l'invité lance, l'hôte calcule, les deux voient
        ctx = await b.new_context(viewport={'width': 1100, 'height': 600}); H = await ctx.new_page(); C = await ctx.new_page()
        for z in (H, C): z.on('pageerror', lambda e: errs.append(str(e))); await z.goto(url + '?net=local'); await z.wait_for_function("window.__ldm"); await z.wait_for_timeout(500)
        await H.bring_to_front(); await salon_join(C, 'Invité', await salon_host(H, 'Hôte')); await salon_set(H, mode='deneige', bots=0, format='single', snowT=120)
        await H.click('#btnReady'); await C.click('#btnReady'); await H.wait_for_timeout(8500)
        await C.bring_to_front(); await C.keyboard.press('ArrowDown'); await C.wait_for_timeout(900)
        h, c = await H.evaluate("[__ldm.G.state,__ldm.G.nbN]"), await C.evaluate("[__ldm.G.state,__ldm.G.nbN]"); ok(h == ['play', 1] and c == ['play', 1], f'en ligne : la boule de l’invité part chez l’hôte et revient chez lui {h} {c}')
        # plus on garde le bouton, plus la boule part loin ; en ligne, la force arrive bien chez l'hôte
        async def far(ms):
            await C.evaluate("()=>{__ldm.G.players[1].face=1}"); await C.wait_for_timeout(900); await C.keyboard.down('ArrowDown'); await C.wait_for_timeout(ms); w = H.wait_for_function("()=>{const b=__ldm.G.nb[0];return b?Math.abs(b.vx):0}", polling=5, timeout=4000); n0 = await H.evaluate("__ldm.G.nbN"); await C.keyboard.up('ArrowDown'); v = await (await w).json_value(); return round(v), await H.evaluate("__ldm.G.nbN") - n0
        v = [await far(40), await far(550), await far(1300)]; ok(v[0][0] == 470 and 600 < v[1][0] < 800 and v[2][0] == 920 and all(q[1] == 1 for q in v), f'lancer chargé : vitesse de départ, une boule par lancer {v}')
        n0 = await H.evaluate("__ldm.G.nbN"); await C.keyboard.down('ArrowDown'); await C.wait_for_timeout(500); await C.evaluate("dispatchEvent(new Event('blur'))"); await C.wait_for_timeout(600); await C.keyboard.up('ArrowDown'); ok(await H.evaluate("__ldm.G.nbN") == n0, 'fenêtre quittée en chargeant : rien ne part')
        ok(not errs, f'aucune erreur {errs[:2]}'); await b.close()
    print('Boules de neige :', 'tout est bon' if not bad else f'{bad} défaut(s)'); sys.exit(bool(bad))
asyncio.run(main())
