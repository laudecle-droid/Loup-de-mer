#!/usr/bin/env python3
"""Repères au doigt : masqués par défaut, affichés pour qui les active, gardés à la visite suivante, posés aux limites des zones."""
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
        await start(g, url); await play(g); ok(await g.evaluate(SHOWN) == [], 'masqués par défaut')
        await start(g, url); await g.evaluate("document.getElementById('btnCfg').click()"); await g.wait_for_timeout(500); await g.evaluate("document.getElementById('chGuides').scrollIntoView({block:'center'})"); await g.wait_for_timeout(200); await g.screenshot(path='/tmp/rep0.png')
        await g.tap('#chGuides [data-v="1"]'); await g.wait_for_timeout(600); await start(g, url); await play(g)
        r = await g.evaluate(SHOWN); ok([q[0] for q in r] == [22, 51] and all(0 <= q[1] < 20 for q in r), f'affichés après une nouvelle visite, aux limites des zones {r}'); await g.screenshot(path='/tmp/rep1.png')
        await b.close()
    sys.exit(bool(bad))
asyncio.run(main())
