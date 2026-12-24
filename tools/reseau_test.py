#!/usr/bin/env python3
"""Le serveur de mise en relation (PeerJS) a des ratés : le salon doit s'ouvrir quand même, sans alerte.
Faux PeerJS : les N premiers essais échouent. Usage : python3 tools/reseau_test.py"""
import asyncio, sys
from _lib import serve, CHROME
FAKE = """let left = __N__; window.__peers = 0; window.__re = 0;
export class Peer { constructor(id) { window.__peers++; this.h = {}; this.id = id; this.disconnected = false; this.destroyed = false; window.__last = this;
  setTimeout(() => { if (left > 0) { left--; this.emit('error', { type: '__T__' }); } else this.emit('open', id); }, 30); }
  on(k, f) { (this.h[k] = this.h[k] || []).push(f); } emit(k, v) { (this.h[k] || []).forEach(f => f(v)); }
  reconnect() { window.__re++; this.emit('disconnected'); } destroy() { this.destroyed = true; } connect() { return { on() {}, close() {} }; } }"""
bad = 0
def ok(c, t):
    global bad; print('OK ' if c else 'ÉCHEC', t); bad += not c
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve()
    async with async_playwright() as p:
        b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox', '--disable-features=WebRtcHideLocalIpsWithMdns'])
        async def page(n, kind):
            pg = await b.new_page(); pg.errs = []; pg.on('pageerror', lambda e: pg.errs.append(str(e)))
            await pg.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=FAKE.replace('__N__', str(n)).replace('__T__', kind)))
            await pg.goto(url); await pg.wait_for_timeout(600); return pg
        S = "import('./src/net/session.js')"
        g = await page(2, 'network'); r = await g.evaluate(f"async()=>{{const s=await {S};return [await s.hostRoom('Clem'),s.NET.role,window.__peers]}}")
        ok(r == [True, 'host', 3] and not g.errs, f'deux ratés puis ça marche : salon ouvert au 3e essai {r}')
        await g.evaluate("()=>{window.__last.disconnected=true;window.__last.emit('disconnected')}"); await g.wait_for_timeout(4000); n = await g.evaluate('window.__re')
        ok(2 <= n <= 4, f'serveur perdu : réinscription espacée, pas en boucle ({n} essais en 4 s)')
        g = await page(99, 'network'); r = await g.evaluate(f"async()=>{{const s=await {S};const p=s.hostRoom('Clem');await new Promise(o=>setTimeout(o,300));await s.leave(true);return [await p,s.NET.role]}}")
        ok(r == [False, None], f'parti pendant l’ouverture : aucun salon fantôme {r}')
        g = await page(99, 'server-error'); await g.click('#btnFriends'); await g.click('#btnHost'); await g.wait_for_timeout(6500); t = await g.evaluate("document.body.innerText")
        ok('Ta connexion va bien' in t, 'demande explicite et serveur en panne : message clair')
        # serveur public en panne pour les deux : le secours (faux Supabase : un BroadcastChannel) relie vraiment les deux navigateurs
        SB = """async () => { const { ACC } = await import('./src/account/account.js'); ACC.sb = Object.assign(ACC.sb || {}, { rpc: async () => ({ data: null, error: null }), removeChannel(c) { c.bc.close(); },
          channel(n) { const bc = new BroadcastChannel(n); return { bc, on(a, b, f) { bc.onmessage = e => f({ payload: e.data }); return this; }, subscribe(f) { setTimeout(() => f('SUBSCRIBED'), 20); return this; }, send(m) { try { bc.postMessage(m.payload); } catch (e) { /* fermé */ } } }; } }); }"""
        ctx = await b.new_context(); P = []
        for _ in range(2):
            pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e, q=pg: q.errs.append(str(e)))
            await pg.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=FAKE.replace('__N__', '99').replace('__T__', 'network')))
            await pg.goto(url); await pg.wait_for_timeout(500); await pg.evaluate(SB); P.append(pg)
        H, C = P; code = await H.evaluate(f"async()=>{{const s=await {S};return await s.hostRoom('Hôte')&&s.NET.code}}"); print(await H.evaluate(f"async()=>{{const {{ACC}}=await import('./src/account/account.js');const s=await {S};return [ACC.on,!!ACC.sb,!!(ACC.sb&&ACC.sb.channel),s.NET.status]}}")) if not code else 0; ok(bool(code), f'PeerJS en panne : salon ouvert par le secours {code}')
        r = await C.evaluate(f"async c=>{{const s=await {S};const o=await s.joinRoom(c,'Invité');await new Promise(k=>setTimeout(k,900));return [o,s.NET.role,s.NET.lobby.map(l=>l.name),s.NET.status]}}", code); ok(r[:3] == [True, 'client', ['Hôte', 'Invité']], f'l’invité rejoint par le secours {r}')
        await C.evaluate(f"async()=>(await {S}).leave()"); await H.wait_for_timeout(1500); r = await H.evaluate(f"async()=>(await {S}).NET.lobby.map(l=>l.name)"); ok(r == ['Hôte'], f'il part : l’hôte le voit {r}')
        r = await C.evaluate(f"async()=>{{const s=await {S};return [await s.joinRoom('ZZZZZ','Invité'),s.NET.status]}}"); ok(r[0] is False, f'code inconnu : {r[1]}'); ok(not H.errs and not C.errs, f'aucune erreur {(H.errs + C.errs)[:2]}')
        await b.close(); srv.shutdown()
    print('Réseau : tout est bon.' if not bad else f'{bad} échec(s)'); sys.exit(bool(bad))
asyncio.run(main())
