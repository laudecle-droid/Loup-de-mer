#!/usr/bin/env python3
"""Déneigeuse, seul, sans événements : les sept missions se terminent toutes, les trouvailles entrent dans le carnet, et tout ce qui est enfoui se laisse déterrer.
Usage : python3 tools/missions_test.py"""
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page
KIT = """()=>{const L=__ldm,G=()=>L.G;
 // p marche de long en large sur ±e px autour de (x, y)
 window.WALK=(x,y,n,e=22)=>{const p=G().players[0];p.x=x-13;p.y=y-30;p.vy=p.vx=0;let d=1;p.ctrl={kind:'t',sample:()=>({dir:d,jump:false,dive:false})};for(let i=0;i<n;i++){if(p.x>x-13+e)d=-1;if(p.x<x-13-e)d=1;L.step(1/120)}};
 window.AT=h=>{const s=G().map.snow[h.s],x=s.x1+(h.i+.5)*(s.x2-s.x1)/s.n;return[x,s.y1+(s.y2-s.y1)*(x-s.x1)/(s.x2-s.x1)-4]};
 window.PLAY=()=>{const g=G(),m=g.map,k=g.mis.k;let n=0;while(g.mis&&n++<40){const h=g.hid.find(h=>h.m===1);if(h)WALK(...AT(h),170);else if(k==='lettre'&&g.mis.st)WALK(338,m.L(0)-2,120);else if(k==='chat')WALK(g.w.catX,m.L(4.6),200);else if(k==='voiture'){WALK(215,m.L(0)-2,420,95);WALK(215,m.L(1)-2,260,45)}else if(k==='porte'){WALK(922,m.L(0)-2,420,75);WALK(920,m.L(2)-2,300,62)}else for(let i=0;i<60;i++)L.step(1/120)}return g.mis===null}}"""
async def main():
    bad = []
    async with game_page((900, 420)) as pg:
        await pg.evaluate("()=>{Object.assign(__ldm.settings,{bots:0,localExtra:[],mode:'deneige'});__ldm.salonChanged()}"); await pg.wait_for_timeout(300)
        await pg.click('#btnReady'); await pg.wait_for_timeout(300); await pg.evaluate(KIT); await pg.evaluate("()=>{__ldm.G.cd=.01;__ldm.G.evT=__ldm.G.bigT=1e9;for(let i=0;i<60;i++)__ldm.step(1/120)}")
        seen = []
        for _ in range(9):
            k = await pg.evaluate("()=>{const G=__ldm.G;let n=0;while(!G.mis&&n++<12000)__ldm.step(1/120);return G.mis&&G.mis.k}"); await pg.wait_for_timeout(60)
            ok = k and await pg.evaluate("PLAY()"); seen.append(k); print('OK ' if ok else 'ERR', k); 
            if not ok: bad.append(k)
        if len(set(seen[:7])) != 7: bad.append('les sept missions ne passent pas toutes avant de recommencer')
        n = await pg.evaluate("()=>{const G=__ldm.G;let ok=0,all=0;for(const h of G.hid.slice()){all++;for(let q=0;q<3&&G.hid.includes(h);q++)WALK(...AT(h),240);ok+=!G.hid.includes(h)}return[ok,all]}"); print('objets déterrés', n)
        if n[0] != n[1]: bad.append('objet impossible à déterrer')
        await pg.wait_for_timeout(300); got = await pg.evaluate("[...new Set(__ldm.G.players[0].got)].length")
        await pg.keyboard.press('Escape'); await pg.click('#btnPzCar'); await pg.wait_for_timeout(200); shown = await pg.evaluate("document.querySelectorAll('.bkGrid li:not(.no)').length"); print('carnet', shown, '/', got)
        if shown != got: bad.append('carnet')
        bad += pg.errors
    print('Tout est bon.' if not bad else bad); sys.exit(bool(bad))
asyncio.run(main())
