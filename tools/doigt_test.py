"""Au doigt, après une partie : la fin, le carnet et la pause défilent (les zones invisibles du jeu ne mangent plus le geste).
Usage : python3 tools/doigt_test.py"""
import asyncio, sys
from _lib import serve, CHROME
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
async def main():
    from playwright.async_api import async_playwright
    srv,url=serve()
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox']); x=await b.new_context(viewport={'width':852,'height':393},has_touch=True,is_mobile=True); pg=await x.new_page()
        pg.on('pageerror',lambda e:print('ERR',e)); await pg.goto(url+'?net=local'); await pg.wait_for_function('window.__ldm'); await pg.wait_for_timeout(700)
        cd=await x.new_cdp_session(pg)
        async def swipe(X,y0,y1):
            await cd.send('Input.dispatchTouchEvent',{'type':'touchStart','touchPoints':[{'x':X,'y':y0}]})
            for i in range(1,11): await cd.send('Input.dispatchTouchEvent',{'type':'touchMove','touchPoints':[{'x':X,'y':y0+(y1-y0)*i/10}]}); await pg.wait_for_timeout(16)
            await cd.send('Input.dispatchTouchEvent',{'type':'touchEnd','touchPoints':[]}); await pg.wait_for_timeout(500)
        await pg.evaluate("()=>{Object.assign(__ldm.settings,{bots:0,localExtra:[],mode:'deneige',snowT:0});__ldm.settings.devices[0]='touch';__ldm.salonChanged()}")
        await pg.tap('#btnReady'); await pg.wait_for_timeout(400); await pg.evaluate("__ldm.G.cd=0"); await pg.wait_for_timeout(400)
        await swipe(600,200,190)
        await pg.evaluate("""async()=>{const m=await import('./src/modes/deneige-missions.js'),G=__ldm.G,p=G.players[0];p.kg+=412;G.w.done=2;for(const o of ['couronne','moufle','cle','tasse','globe','ours','patin','etoile']){G.sn[1][20]=-G.fall;G.hid.push({o,s:1,i:20,m:0});m.dig(p,1,20,20)}}"""); await pg.wait_for_timeout(300)
        y0 = await pg.evaluate("__ldm.G.players[0].jumpBuf"); await cd.send('Input.dispatchTouchEvent', {'type': 'touchStart', 'touchPoints': [{'x': 700, 'y': 220}]}); await pg.wait_for_timeout(30); ok(await pg.evaluate("__ldm.G.players[0].vy < 0 || __ldm.G.players[0].jumpBuf > 0"), 'en jeu : le doigt fait toujours sauter'); await cd.send('Input.dispatchTouchEvent', {'type': 'touchEnd', 'touchPoints': []})
        await pg.tap('#btnPause'); await pg.wait_for_timeout(300); ok(await pg.is_visible('#btnPzCarnet'), 'pause : bouton du carnet'); await pg.tap('#btnPzCarnet'); await pg.wait_for_timeout(500)
        top = "s => [...document.querySelectorAll(s)].reduce((a, e) => Math.max(a, e.scrollTop), 0)"; await swipe(426, 300, 120); v = await pg.evaluate(top, '#modal, #modal *'); ok(v > 60, f'carnet : il défile ({v:.0f} px)')
        await pg.evaluate("document.querySelector('#modal .mX').click()"); await pg.wait_for_timeout(300); await pg.tap('#btnQuit'); await pg.wait_for_timeout(2600)
        ok(await pg.evaluate("(()=>{const a=document.querySelector('[data-carnet]').getBoundingClientRect(),b=document.querySelector('.endFoot').getBoundingClientRect();return a.bottom<b.top+12})()"), 'fin : le bouton du carnet se voit sans défiler')
        await swipe(650, 300, 120); v = await pg.evaluate(top, '#scrEnd .endCol'); ok(v > 60, f'fin de balade : elle défile ({v:.0f} px)')
        await b.close()
    print('Au doigt :', 'tout est bon' if not bad else f'{bad} défaut(s)'); sys.exit(bool(bad))
asyncio.run(main())
