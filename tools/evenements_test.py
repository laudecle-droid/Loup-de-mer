"""Déneigeuse : les onze événements arrivent, finissent, et la neige revient à sa hauteur ; mission laissée de côté ; fin de balade et carnet.
Usage : python3 tools/evenements_test.py"""
import asyncio, sys
from _lib import game_page
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
RUN = """async ([k, act]) => { const m = await import('./src/modes/deneige-events.js'), b = await import('./src/modes/deneige-missions.js'), L = __ldm; L.startGame(); const G = L.G, p = G.players[0], step = n => { for (let i = 0; i < n; i++) L.step(1 / 120); };
  G.cd = 0; step(10); G.misT = 1e6; G.lostT = 1e6; const still = { kind: 't', sample: () => ({ dir: 0, jump: false }) }; p.ctrl = still; p.x = 760; p.y = G.map.L(0) - 28; const kg0 = p.kg, x0 = p.x; let top = 0, froze = 0, fx = 0;
  m.startEvent(k); for (let i = 0; i < 120 * 50 && G.ev; i++) { step(1); if (i % 20 === 0) top = Math.max(top, ...G.map.snow.map((s, j) => Math.max(...G.sn[j].map(v => (v + G.fall) / s.cap > G.capK ? G.capK : (v + G.fall) / s.cap)))); froze = Math.max(froze, p.frozenT); if (p.fox > 0) fx = 1;
    if (act && G.ev && G.ev.l) for (const o of G.ev.l) if (o.on) { const s = G.map.snow[o.s]; if (k === 'etoiles' && G.ev.t > o.at + .9) { p.x = b.colX(s, o.i) - 13; p.y = b.baseY(s, p.x + 13) - 29; break; } if (k === 'bonshommes' && m.manUp(o, G.ev) > .95) { if (Math.abs(p.x - o.x) > 75 || Math.abs(p.y + 28 - b.baseY(s, o.x)) > 30) { p.x = Math.max(s.x1 + 2, o.x - 60); p.y = b.baseY(s, o.x) - 29; } p.ctrl = { kind: 't', sample: () => ({ dir: 1, jump: false }) }; break; } } }
  const r = { fin: !G.ev, top: Math.round(top * 10) / 10, kg: Math.round(p.kg - kg0), froze: +froze.toFixed(2), fox: fx, perdu: G.hid.length, bouge: k === 'boule' ? Math.round(Math.abs(p.x - x0)) : 0 }; p.ctrl = still; G.misT = 1e6; step(120 * 130); r.cap = G.capK; return r; }"""
async def main():
    async with game_page((1100, 560)) as pg:
        await pg.evaluate("()=>{Object.assign(__ldm.settings,{bots:0,localExtra:[],mode:'deneige',snowT:0});__ldm.salonChanged()}")
        for k in ('toit', 'chasse', 'renard', 'boule', 'etoiles', 'tempete', 'aurore', 'noel', 'yeti', 'bonshommes'):
            r = await pg.evaluate(RUN, [k, 1]); c = r['fin'] and r['cap'] == 1
            if k in ('toit', 'boule'): c = c and r['top'] >= 2.3
            if k in ('tempete', 'yeti'): c = c and r['top'] >= 1.6
            if k == 'boule': c = c and r['froze'] > .8 and r['bouge'] < 2      # touché : figé, jamais poussé
            if k == 'renard': c = c and r['fox']
            if k == 'yeti': c = c and r['perdu'] == 1
            if k == 'etoiles': c = c and r['kg'] >= 240
            if k == 'bonshommes': c = c and r['kg'] >= 136
            ok(c, f'{k} {r}')
        r = await pg.evaluate("""async () => { const L = __ldm; L.startGame(); const G = L.G; G.cd = 0; G.turn = 0; G.players[0].ctrl = { kind: 't', sample: () => ({ dir: 0, jump: false }) }; const step = n => { for (let i = 0; i < n; i++) L.step(1 / 120); }; let n = 0; while (!G.mis && n++ < 9000) step(1); const k = G.mis.k; n = 0; while (G.mis && n++ < 40000) step(1); const quit = n / 120; n = 0; while (!G.ev && !G.mis && n++ < 9000) step(1); return [k, Math.round(quit), !!G.ev || !!(G.mis && G.mis.k === 'coupure'), Math.round(n / 120), G.todo.includes(k)]; }""")
        ok(115 <= r[1] <= 125 and r[2] and r[3] < 20 and r[4], f'mission laissée de côté : effacée à {r[1]} s, un événement {r[3]} s après, et elle reviendra')
        # fin de balade
        await pg.evaluate("()=>{__ldm.startGame();__ldm.G.cd=0}"); await pg.wait_for_timeout(500)
        await pg.evaluate("""async()=>{const m=await import('./src/modes/deneige-missions.js'),G=__ldm.G,p=G.players[0];p.kg+=412;G.w.done=2;for(const o of ['couronne','moufle','cle','moufle']){G.sn[1][20]=-G.fall;G.hid.push({o,s:1,i:20,m:0});m.dig(p,1,20,20)}}"""); await pg.wait_for_timeout(400)
        await pg.click('#btnPause'); await pg.wait_for_timeout(300); await pg.click('#btnQuit'); await pg.wait_for_timeout(2300); t = await pg.inner_text('#endBag')
        ok('412 kg' in t.replace('\u202f', ' ') and '2 réussies' in t and '4 sous la neige' in t and t.count('Nouveau !') == 3 and '3 / 20' in t, 'fin de balade : kilos de la session, missions, objets, trois nouveaux dans le carnet ' + repr(t[:200]))
        await pg.click('#endBag [data-carnet]'); await pg.wait_for_timeout(300); c = await pg.evaluate("[document.querySelectorAll('.cn li').length,document.querySelectorAll('.cn li.no').length]"); ok(c == [20, 17], f'carnet : vingt cases, trois remplies {c}'); await pg.evaluate("document.querySelector('#modal .mX').click()")
        await pg.click('#btnMenu'); await pg.wait_for_timeout(500); await pg.evaluate("()=>{__ldm.settings.mode='deneige';__ldm.salonChanged()}"); await pg.click('#btnParty'); await pg.wait_for_timeout(300); v = await pg.is_visible('#btnCarnet'); await pg.evaluate("()=>{__ldm.settings.mode='loup';__ldm.salonChanged()}"); await pg.wait_for_timeout(300)
        ok(v and not await pg.is_visible('#btnCarnet'), 'bouton du carnet : dans les réglages de la Déneigeuse seulement')
        ok(not pg.errors, f'aucune erreur {pg.errors[:2]}')
    print('Événements :', 'tout est bon' if not bad else f'{bad} défaut(s)'); sys.exit(bool(bad))
asyncio.run(main())
