#!/usr/bin/env python3
"""Six joueurs en ligne, un par page, dans les six modes : tous au même endroit chez tout le monde, sans erreur ; poids du réseau de l'hôte.
Usage : python3 tools/six_test.py [retard_ms]   (90 ms dans chaque sens par défaut)"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import serve, CHROME, salon_host, salon_join, salon_set
async def main():
    from playwright.async_api import async_playwright
    lag = sys.argv[1] if len(sys.argv) > 1 else '90'; srv, url = serve(); url += f'?net=local&lag={lag}'; bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-background-timer-throttling', '--disable-renderer-backgrounding', '--disable-backgrounding-occluded-windows'])
        ctx = await b.new_context(viewport={'width': 480, 'height': 270}); P = [await ctx.new_page() for _ in range(6)]; errs = []
        for i, g in enumerate(P):
            g.on('pageerror', lambda e, i=i: errs.append(f'joueur {i + 1} : {e}')); g.on('console', lambda m, i=i: m.type == 'error' and errs.append(f'joueur {i + 1} : {m.text}')); await g.goto(url)
        H = P[0]; await H.wait_for_timeout(500); code = await salon_host(H, 'Hôte')
        for i, g in enumerate(P[1:]): await salon_join(g, f'Ami {i + 1}', code)
        await H.evaluate("() => { const L = __ldm.NET.link, f = L.broadcast.bind(L), s = L.send.bind(L); window.OCT = 0; const n = m => m instanceof ArrayBuffer ? m.byteLength : ArrayBuffer.isView(m) ? m.byteLength : JSON.stringify(m).length; L.broadcast = m => { OCT += 5 * n(m); f(m); }; L.send = (to, m) => { OCT += n(m); s(to, m); }; }")
        for mode, cap in await H.evaluate("Object.values(__ldm.MODES).map(m => [m.id, m.players.max])"):
            errs.clear(); n = min(6, cap)
            await salon_set(H, mode=mode, bots=0, format='single'); await H.wait_for_timeout(300)
            if n < 6: print(f'OK  {mode:9s} se joue à {n} au plus : lancement', '· message :', await H.evaluate("[...document.querySelectorAll('#scrOnline *')].map(e => e.children.length ? '' : e.textContent).find(t => /au plus/.test(t)) || 'aucun'")); continue
            await H.wait_for_timeout(700)
            for g in P: await g.click('#btnReady')
            
            try: await H.wait_for_function('__ldm.G && __ldm.G.net && __ldm.G.state !== "over"', timeout=20000)
            except Exception: bad += 1; print('ERR', mode, 'pas lancé :', await H.evaluate("JSON.stringify([__ldm.NET.lobby.map(l => [l.name, l.ready, l.where]), __ldm.NET.go, document.querySelector('#btnReady').innerText])"), [await g.evaluate("document.querySelector('.screen.on').id + ' ' + document.querySelector('#btnReady').innerText") for g in P]); continue
            await H.wait_for_timeout(400); await H.evaluate("__ldm.G.cd = .05"); await H.wait_for_timeout(700); await H.evaluate("() => { __ldm.G.players.forEach(p => p.frozenT = 0); OCT = 0; }")
            for g in P: await g.evaluate("() => { const k = t => dispatchEvent(new KeyboardEvent(t, { code: 'ArrowRight', key: 'ArrowRight', bubbles: true })); k('keydown'); setTimeout(() => k('keyup'), 900); }")
            await H.wait_for_timeout(1000); oct_ = await H.evaluate('OCT'); await H.wait_for_timeout(1300)
            for _ in range(3):   # un personnage encore en chute donne un écart passager : un vrai décalage, lui, reste
                pos = [await g.evaluate("__ldm.G.players.map(p => [Math.round(p.x), Math.round(p.y), !!p.out])") for g in P]
                gap = max(abs(q[i][0] - pos[0][i][0]) + abs(q[i][1] - pos[0][i][1]) for q in pos for i in range(6) if not pos[0][i][2] and not q[i][2]) if len(pos[0]) == 6 else 999
                if gap < 40: break
                await H.wait_for_timeout(900)
            moving = mode in ('dropper',)
            st = await H.evaluate("__ldm.G.state"); await H.evaluate("__ldm.endGame('Fin du test')"); await H.wait_for_timeout(2000)
            scr = [await g.evaluate("document.querySelector('.screen.on') ? document.querySelector('.screen.on').id : null") for g in P]; ok = (gap < 40 or moving or st != 'play') and set(scr) == {'scrEnd'} and not errs; bad += not ok
            print(f"{'OK ' if ok else 'ERR'} {mode:9s} plus grand écart entre deux écrans {gap} px{' (chute libre : non jugé)' if moving else ''} · hôte envoie {oct_ / 1000:.0f} ko/s · écrans {set(scr)}")
            for e in errs[:4]: print('    ' + e)
            for g in P: await g.click('#btnAgain')
            await H.wait_for_timeout(400)
        await b.close()
    srv.shutdown(); print('Tout est bon.' if not bad else f'{bad} échec(s)'); sys.exit(bool(bad))
asyncio.run(main())
