#!/usr/bin/env python3
"""Messages piégés en ligne : un hôte et un invité malveillants glissent du code dans chaque texte, couleur et nombre envoyés.
Rien ne doit s'exécuter ni planter en face. Usage : python3 tools/attaque_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import serve, CHROME, salon_host, salon_join, salon_set
X = '"><img src=x onerror="window.PIEGE=1">'
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve(); url += '?net=local&lag=5'; bad = 0
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); ctx = await b.new_context(viewport={'width': 1000, 'height': 600}); H, C = await ctx.new_page(), await ctx.new_page(); errs = []
        for n, pg in (('hôte', H), ('invité', C)): pg.on('pageerror', lambda e, n=n: errs.append(f'{n} : {str(e)[:160]}'))
        await H.goto(url); await C.goto(url); await H.wait_for_timeout(500); code = await salon_host(H, '<b>Hôte</b>'); await salon_join(C, '<img src=x onerror=window.PIEGE=1>', code)
        async def look(t):
            nonlocal bad; r = [await g.evaluate("[!!window.PIEGE, document.querySelectorAll('img[src=\"x\"]').length]") for g in (H, C)]; good = r == [[False, 0], [False, 0]] and not errs; bad += not good; print('OK ' if good else 'ERR', t, '' if good else (r, errs[:4])); errs.clear()
        await look('pseudos piégés au salon')
        # l'hôte réécrit tout ce qu'il envoie : chaque texte reçoit la charge, sauf ce qui sert à comprendre le message
        await H.evaluate("""x => { const L = __ldm.NET.link, s = L.send.bind(L), keep = new Set(['t', 'mode', 'map', 'format', 'botLevel', 'id']); window.CIBLE = 'tout';
          const bad = (v, k) => keep.has(k) ? v : typeof v === 'string' ? x + v : Array.isArray(v) ? v.map(e => bad(e, typeof e === 'number' && (k === 'pts' || k === 'wins' || k === 'last') ? 'n' : '')).map((e, i) => (k === 'pts' || k === 'wins') ? x : e) : v && typeof v === 'object' ? Object.fromEntries(Object.entries(v).map(([q, e]) => [q, bad(e, q)])) : v;
          L.send = (to, m) => s(to, m && m.t !== 'snap' && m.t !== 'pong' ? bad(JSON.parse(JSON.stringify(m)), '') : m); const bc = L.broadcast.bind(L); L.broadcast = m => bc(m && m.t === 'end' ? bad(JSON.parse(JSON.stringify(m)), '') : m); }""", X)
        await salon_set(H, mode='zone', bots=1, format='tournament'); await C.wait_for_timeout(700); await look('liste du salon piégée')
        await H.click('#btnReady'); await C.click('#btnReady'); await C.wait_for_timeout(3800); await H.evaluate('__ldm.G.cd = .05'); await C.wait_for_timeout(900)
        print('    partie de l’invité :', await C.evaluate('__ldm.G && __ldm.G.state')); await look('départ piégé : partie lancée')
        await H.evaluate("x => { __ldm.G.players.forEach(p => { p.role = x; }); __ldm.G.banner = { text: x, t: 2 }; }", X); await C.wait_for_timeout(500); await look('état de partie piégé')
        await H.evaluate("x => __ldm.endGame(x)", X); await C.wait_for_timeout(2500); print('    écran de l’invité :', await C.evaluate("document.querySelector('.screen.on').id")); await look('fin de manche et points piégés')
        for g in (H, C):
            if await g.is_visible('#btnAgain'): await g.click('#btnAgain')
        await C.wait_for_timeout(900); print('    fiche du tournoi chez l’invité :', (await C.evaluate("document.querySelector('#tourCard').innerText"))[:110].replace('\n', ' ')); await look('tournoi en cours, au salon')
        # messages sans queue ni tête, des deux côtés
        junk = "l => { for (const m of [null, 0, 'x', [], {}, { t: 'start' }, { t: 'start', settings: { mode: 'rien' }, names: [] }, { t: 'lobby' }, { t: 'snap' }, { t: 'snap', d: null }, { t: 'end' }, { t: 'dance', i: 99 }, { t: 'hello' }, { t: 'extra', names: 5 }, { t: 'tag', tag: {} }, { t: 'cmd' }, { t: 'in' }, { t: 'where' }, { t: '__proto__' }]) try { l(m); } catch (e) { /* envoi refusé */ } }"
        await H.evaluate(f"({junk})(m => __ldm.NET.lobby.forEach(l => l.peer && __ldm.NET.link.send(l.peer, m)))"); await C.wait_for_timeout(500); await look('messages absurdes de l’hôte')
        await C.evaluate(f"({junk})(m => __ldm.NET.link && __ldm.NET.link.send(m))"); await H.wait_for_timeout(500); await look('messages absurdes de l’invité')
        await b.close()
    srv.shutdown(); print('Tout est bon.' if not bad else f'{bad} échec(s)'); sys.exit(bool(bad))
asyncio.run(main())
