#!/usr/bin/env python3
"""Repères au doigt : affichés par défaut, posés aux vraies limites des zones, sans trou entre elles ; masqués pour qui le choisit, et gardés ainsi."""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import serve, CHROME
bad = 0
def ok(c, m):
    global bad; bad += not c; print('OK  ' if c else 'ÉCHEC', m)
SHOWN = "() => [...document.querySelectorAll('#touchPad i')].filter(i => i.offsetWidth).map(i => { const r = i.getBoundingClientRect(); return [Math.round((r.left + r.width / 2) / innerWidth * 100), innerHeight - r.bottom] })"
async def start(g, url):
    await g.goto(url + '?net=local'); await g.wait_for_function('window.__ldm'); await g.wait_for_timeout(2500)
async def play(g):
    await g.evaluate("()=>{const L=__ldm;Object.assign(L.settings,{localExtra:[],mode:'loup',map:'favelas',players:2,bots:1,demo:false,seed:3,duration:120,format:'single'});L.startGame()}"); await g.wait_for_timeout(5500)
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); x = await b.new_context(viewport={'width': 851, 'height': 393}, has_touch=True, is_mobile=True, device_scale_factor=2); g = await x.new_page()
        await start(g, url); await play(g); r = await g.evaluate(SHOWN); ok([q[0] for q in r] == [22, 51] and all(0 <= q[1] < 20 for q in r), f'affichés par défaut {r}'); await g.screenshot(path='/tmp/rep1.png')
        c = await x.new_cdp_session(g)
        async def tap(f):   # ce que fait vraiment le perso
            await g.evaluate("()=>{const G=__ldm.G;G.players.forEach(p=>{p.immuneT=99});window.__v=0;const p=G.players[0];clearInterval(window.__i);window.__i=setInterval(()=>{__v=Math.min(__v,p.vy)},4)}")
            await c.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 851 * f, 'y': 275, 'id': 1}]}); await g.wait_for_timeout(120)
            z = await g.evaluate("async()=>{const {touch}=await import('./src/input/touch.js');return touch.left?'gauche':touch.right?'droite':__v<-200?'saut':'rien'}")
            await c.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []}); await g.wait_for_timeout(1100); return z
        got = [await tap(f) for f in (.03, .21, .23, .47, .50, .52, .55, .97)]; ok(got == ['gauche'] * 2 + ['droite'] * 3 + ['saut'] * 3, f'chaque côté des repères fait ce qu\'il faut {got}')
        # ailleurs qu'en jeu : rien ; et ils reviennent à la partie suivante
        for name, js, want in (('en pause', "import('./src/game/game.js').then(m=>m.pause())", 0), ('au retour du jeu', "import('./src/game/game.js').then(m=>m.resume())", 2), ('à la fin', "__ldm.G.time=.01", 0), ("à l'accueil", "document.getElementById('btnMenu').click()", 0)):
            await g.evaluate('()=>{' + js + '}'); await g.wait_for_timeout(4500 if name == 'à la fin' else 1000); n = len(await g.evaluate(SHOWN)); ok(n == want, f'{name} : {n} repère(s)')
        await g.screenshot(path='/tmp/rep2.png'); await play(g); ok(len(await g.evaluate(SHOWN)) == 2, 'de retour à la partie suivante')
        await start(g, url); await g.evaluate("document.getElementById('btnCfg').click()"); await g.wait_for_timeout(500); await g.evaluate("document.getElementById('chGuides').scrollIntoView({block:'center'})"); await g.wait_for_timeout(200); await g.screenshot(path='/tmp/rep0.png')
        await g.tap('#chGuides [data-v="0"]'); await g.wait_for_timeout(600); await start(g, url); await play(g); ok(await g.evaluate(SHOWN) == [], 'masqués pour qui le choisit, même après une nouvelle visite')
        await b.close()
    sys.exit(bool(bad))
asyncio.run(main())
