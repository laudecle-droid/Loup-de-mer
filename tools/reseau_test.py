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
        g = await page(99, 'server-error'); await g.click('#btnFriends'); await g.wait_for_timeout(300); await g.click('#btnHost'); await g.wait_for_timeout(9000); t = await g.evaluate("document.body.innerText")
        ok('Ta connexion va bien' in t, 'demande explicite et serveur en panne : message clair')
        # serveur public en panne pour les deux : le secours (faux Supabase : un BroadcastChannel) relie vraiment les deux navigateurs
        SB = """async () => { const { ACC } = await import('./src/account/account.js'); ACC.sb = Object.assign(ACC.sb || {}, { rpc: async () => ({ data: null, error: null }), removeChannel(c) { c.bc.close(); },
          channel(n) { const bc = new BroadcastChannel(n); return { bc, on(a, b, f) { bc.onmessage = e => { if (window.__pause) return; f({ payload: e.data }); }; return this; }, subscribe(f) { setTimeout(() => f('SUBSCRIBED'), 20); return this; }, send(m) { try { bc.postMessage(m.payload); } catch (e) { /* fermé */ } } }; } }); }"""
        ctx = await b.new_context(); P = []
        for _ in range(2):
            pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e, q=pg: q.errs.append(str(e)))
            await pg.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=FAKE.replace('__N__', '99').replace('__T__', 'network')))
            await pg.goto(url); await pg.wait_for_timeout(500); await pg.evaluate(SB); P.append(pg)
        H, C = P; code = await H.evaluate(f"async()=>{{const s=await {S};return await s.hostRoom('Hôte')&&s.NET.code}}"); print(await H.evaluate(f"async()=>{{const {{ACC}}=await import('./src/account/account.js');const s=await {S};return [ACC.on,!!ACC.sb,!!(ACC.sb&&ACC.sb.channel),s.NET.status]}}")) if not code else 0; ok(bool(code), f'PeerJS en panne : salon ouvert par le secours {code}')
        r = await C.evaluate(f"async c=>{{const s=await {S};const o=await s.joinRoom(c,'Invité');await new Promise(k=>setTimeout(k,900));return [o,s.NET.role,s.NET.lobby.map(l=>l.name),s.NET.status]}}", code); ok(r[:3] == [True, 'client', ['Hôte', 'Invité']], f'l’invité rejoint par le secours {r}')
        await C.evaluate(f"async()=>(await {S}).leave()"); await H.wait_for_timeout(1500); r = await H.evaluate(f"async()=>(await {S}).NET.lobby.map(l=>l.name)"); ok(r == ['Hôte'], f'il part : l’hôte le voit {r}')
        r = await C.evaluate(f"async()=>{{const s=await {S};return [await s.joinRoom('ZZZZZ','Invité'),s.NET.status]}}"); ok(r[0] is False, f'code inconnu : {r[1]}'); ok(not H.errs and not C.errs, f'aucune erreur {(H.errs + C.errs)[:2]}')
        # les deux appareils ne se joignent pas du tout (4G/5G sans relais) : tout passe par le serveur, avec un message sur dix perdu
        DEAF = '''const reg = new BroadcastChannel('faux-peerjs');
export class Peer { constructor(id) { this.h = {}; this.id = id && typeof id === 'string' ? id : 'inv' + Math.random().toString(36).slice(2); this.destroyed = false; window.__last = this;
  reg.addEventListener('message', e => { if (e.data.to !== this.id) return; const c = { peer: e.data.from, open: false, on() {}, close() {}, send() {} }; this.emit('connection', c); }); setTimeout(() => this.emit('open', this.id), 30); }
  on(k, f) { (this.h[k] = this.h[k] || []).push(f); } emit(k, v) { (this.h[k] || []).forEach(f => f(v)); } reconnect() {} destroy() { this.destroyed = true; }
  connect(to) { reg.postMessage({ to, from: this.id }); return { on() {}, close() {} }; } }'''
        SB2 = SB.replace('try { bc.postMessage(m.payload); }', 'window.__n = (window.__n || 0) + 1; if (Math.random() < .1) return; try { bc.postMessage(JSON.parse(JSON.stringify(m.payload))); }')
        # l'hôte quitte la page pour envoyer le code : l'invité frappe dans le vide, puis entre dès que l'hôte revient. PeerJS marche chez l'hôte, pas chez l'invité
        ctx = await b.new_context(); P = []
        for n in (0, 99):
            pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e, q=pg: q.errs.append(str(e)))
            await pg.route('**/cdn.jsdelivr.net/**', lambda r, n=n: r.fulfill(status=200, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=FAKE.replace('__N__', str(n)).replace('__T__', 'network')))
            await pg.goto(url.replace('net=local', 'x=1')); await pg.wait_for_timeout(500); await pg.evaluate(SB); P.append(pg)
        H, C = P; HIDE = "h => { Object.defineProperty(document, 'hidden', { value: h, configurable: true }); document.dispatchEvent(new Event('visibilitychange')); }"
        code = await H.evaluate(f"async()=>{{const s=await {S};return await s.hostRoom('Hôte')&&s.NET.code}}"); await H.wait_for_timeout(2500)
        await H.evaluate(HIDE, True); await H.evaluate('() => { window.__pause = true; }')
        t0 = asyncio.get_event_loop().time(); go = asyncio.ensure_future(C.evaluate(f"async c=>{{const s=await {S};const o=await s.joinRoom(c,'Invité');await new Promise(k=>setTimeout(k,900));return [o,s.NET.role,s.NET.lobby.map(l=>l.name)]}}", code)); await H.wait_for_timeout(9000); await H.evaluate('() => { window.__pause = false; }'); await H.evaluate(HIDE, False)
        r = await go; ok(r == [True, 'client', ['Hôte', 'Invité']], f'PeerJS ne marche que chez l’hôte, et l’hôte revient de WhatsApp : l’invité entre ({asyncio.get_event_loop().time() - t0:.0f} s) {r}'); ok(not H.errs and not C.errs, f'aucune erreur {(H.errs + C.errs)[:2]}'); await ctx.close()
        ctx = await b.new_context(); P = []
        for _ in range(2):
            pg = await ctx.new_page(); pg.errs = []; pg.on('pageerror', lambda e, q=pg: q.errs.append(str(e)))
            await pg.route('**/cdn.jsdelivr.net/**', lambda r: r.fulfill(status=200, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'}, body=DEAF)); await pg.add_init_script('RTCPeerConnection.prototype.setRemoteDescription = async () => { throw new Error("liaison directe impossible"); };')
            await pg.goto(url.replace('net=local', 'x=1')); await pg.wait_for_timeout(500); await pg.evaluate(SB2); P.append(pg)
        H, C = P; code = await H.evaluate(f"async()=>{{const s=await {S};return await s.hostRoom('Clément')&&s.NET.code}}")
        r = await C.evaluate(f"async c=>{{const s=await {S};const t=performance.now(),o=await s.joinRoom(c,'Frère');const d=performance.now()-t;await new Promise(k=>setTimeout(k,2500));return [o,s.NET.role,s.NET.lobby.map(l=>l.name),s.NET.status,Math.round(d/100)/10]}}", code)
        ok(r[:3] == [True, 'client', ['Clément', 'Frère']] and r[4] < 12, f'aucune liaison directe : l’invité entre par le serveur {r}')
        await H.evaluate(f"async()=>{{const s=await {S};const {{settings}}=await import('./src/core/state.js');settings.mode='loup';settings.map='favelas';settings.bots=1;s.hostStart()}}"); await C.wait_for_timeout(6000)
        ST = "import('./src/core/state.js')"; t0 = asyncio.get_event_loop().time(); await H.evaluate('window.__n=0'); await C.evaluate('window.__n=0'); await C.bring_to_front(); a = await H.evaluate(f"async()=>{{const {{G}}=await {ST};return [G.state,G.players[1].x]}}")
        await C.keyboard.down('KeyD'); await C.wait_for_timeout(700); await C.keyboard.up('KeyD'); await C.wait_for_timeout(250); await C.keyboard.down('KeyA'); await C.wait_for_timeout(700); await C.keyboard.up('KeyA'); await C.wait_for_timeout(2500)
        q = f"async()=>{{const s=await {S},{{G}}=await {ST};return {{st:G&&G.state,me:G.players.slice(0,2).map(p=>[Math.round(p.x),Math.round(p.y)]),e:G.elapsed,n:window.__n,hard:s.NET.stats.hard,ping:s.NET.ping,starve:s.NET.stats.starve,merge:s.NET.stats.merge}}}}"
        x, y = await H.evaluate(q), await C.evaluate(q); dur = asyncio.get_event_loop().time() - t0; print('   hôte', x, '\n   invité', y)
        ok(x['st'] == y['st'] == 'play' and abs(x['me'][1][0] - y['me'][1][0]) < 40 and y['ping'] > 0, 'la partie tourne des deux côtés, même position'); ok((x['n'] + y['n']) / dur < 32, f"quota respecté (100 messages, chaque envoi compte double) : {(x['n'] + y['n']) / dur:.0f} envois par seconde")
        await C.evaluate(f"async()=>(await {S}).leave()"); await H.wait_for_timeout(2500); r = await H.evaluate(f"async()=>(await {S}).NET.lobby.map(l=>l.name)"); ok(r == ['Clément'], f'il part : l’hôte le voit {r}'); ok(not H.errs and not C.errs, f'aucune erreur {(H.errs + C.errs)[:2]}')
        await b.close(); srv.shutdown()
    print('Réseau : tout est bon.' if not bad else f'{bad} échec(s)'); sys.exit(bool(bad))
asyncio.run(main())
