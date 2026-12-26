#!/usr/bin/env python3
"""Déneigeuse : les événements (tous passent, jamais deux à la fois), la balade gardée d'une visite à l'autre, les trois minutes et leur record.
Usage : python3 tools/balade_test.py"""
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page
# un joueur qui se promène au hasard, avec un saut par appui
BOT = """()=>{const p=__ldm.G.players[0];let d=1,t=0,j=0;p.ctrl={kind:'t',sample(){if(--t<0){t=60+Math.random()*420;d=Math.random()<.5?-1:1}if(p.x<4)d=1;if(p.x>__ldm.G.map.W-34)d=-1;j=j>0?j-1:Math.random()<.012?18:0;return{dir:d,jump:j>0,dive:false}}}}"""
async def main():
    bad = []; ok = lambda t, v: (print('OK ' if v else 'ERR', t), v or bad.append(t))
    async with game_page((900, 420)) as pg:
        async def go(t):
            await pg.evaluate("t=>{Object.assign(__ldm.settings,{bots:0,localExtra:[],mode:'deneige',snowT:t});__ldm.salonChanged()}", t); await pg.wait_for_timeout(250); await pg.click('#btnReady'); await pg.wait_for_timeout(300); await pg.evaluate("()=>{__ldm.G.cd=.01;for(let i=0;i<30;i++)__ldm.step(1/120)}"); await pg.evaluate(BOT)
        async def stop():
            await pg.keyboard.press('Escape'); await pg.wait_for_timeout(150); await pg.click('#btnQuit'); await pg.wait_for_timeout(1900)
        await go(0); seen = []; last = None
        double = 0
        for _ in range(120):   # deux heures
            r = await pg.evaluate("()=>{const G=__ldm.G,out=[];let was='',two=0;const now=()=>G.mis?G.mis.k:G.ev?G.ev.k:'';was=now();for(let i=0;i<7200;i++){__ldm.step(1/120);if(G.mis&&G.mis.t>45&&!G.mis.st)G.mis.t=241;if(G.mis&&G.ev||G.hid.filter(h=>!h.m).length>2)two++;const k=now();if(k&&k!==was)out.push(k);was=k}return[out,two]}"); seen += r[0]; double += r[1]
            await pg.wait_for_timeout(25)
        from collections import Counter; C = Counter(seen); print('2 h :', dict(C))
        ok('toutes les surprises et tous les grands moments passent', all(C[k] for k in ('toit', 'chasse', 'renard', 'tempete', 'coupure', 'aurore', 'noel'))); ok('jamais deux choses à la fois (et deux objets perdus au plus : celui du yéti s’ajoute)', not double); ok('jamais deux fois de suite la même', all(a != b or a == 'noel' for a, b in zip(seen, seen[1:])))
        st = await pg.evaluate("()=>{const G=__ldm.G;return[G.players[0].kg,G.turn,G.w.snow,G.hid.length,G.fly.length]}"); print('état', st); kg = st[0]
        await stop(); t1 = await pg.inner_text('#endSub'); print('bilan :', await pg.inner_text('#winner'), '|', t1); await pg.click('#btnMenu'); await pg.wait_for_timeout(400)
        await pg.reload(); await pg.wait_for_timeout(900); await go(0)
        k2 = await pg.evaluate("[__ldm.G.players[0].kg,__ldm.G.base]"); ok(f'cour gardée après rechargement ({kg:.0f} -> {k2[0]:.0f} kg)', abs(k2[1] - kg) < 40)
        await stop(); ok('« en tout » au bilan', 'en tout' in await pg.inner_text('#endSub')); await pg.click('#btnMenu'); await pg.wait_for_timeout(300)
        recs = []
        for _ in range(2):
            await go(60); await pg.evaluate("()=>{for(let i=0;i<120*61;i++){if(__ldm.G.state!=='play')break;__ldm.step(1/120)}}"); await pg.wait_for_timeout(2100)
            recs.append((await pg.inner_text('#winner'), await pg.inner_text('#endSub'))); await pg.click('#btnMenu'); await pg.wait_for_timeout(300)
        print(recs); ok('trois minutes et record', 'premier record' in recs[0][1] and 'ecord' in recs[1][1])
        await go(0); b = await pg.evaluate('__ldm.G.base'); ok(f'les kilos chronométrés s’ajoutent ({k2[1]:.0f} -> {b:.0f})', b > k2[1] + 300); ok('la balade n’est pas touchée par les trois minutes', await pg.evaluate("__ldm.G.base") >= k2[1]); ok('aucune erreur', not pg.errors); print(pg.errors[:3])
    print('Tout est bon.' if not bad else bad); sys.exit(bool(bad))
asyncio.run(main())
