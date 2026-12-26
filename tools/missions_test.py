#!/usr/bin/env python3
"""Déneigeuse, seul : chaque mission se termine, une seule à la fois, un seul objet perdu à la fois, une vraie pause entre deux, et tout endroit possible se déterre.
Usage : python3 tools/missions_test.py [--shots]"""
import asyncio, sys, os
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page
KIT = """()=>{const L=__ldm,G=()=>L.G;
 window.WALK=(x,y,n,e=22)=>{const p=G().players[0];p.x=x-13;p.y=y-30;p.vy=p.vx=0;let d=1;p.ctrl={kind:'t',sample:()=>({dir:d,jump:false,dive:false})};for(let i=0;i<n;i++){if(p.x>x-13+e)d=-1;if(p.x<x-13-e)d=1;L.step(1/120)}};
 window.AT=h=>{const s=G().map.snow[h.s],x=s.x1+(h.i+.5)*(s.x2-s.x1)/s.n;return[x,s.y1+(s.y2-s.y1)*(x-s.x1)/(s.x2-s.x1)-4]};
 window.JUMP=(x,k)=>{const p=G().players[0];p.x=x-13;p.y=G().map.L(k)-30;p.vy=p.vx=0;let n=0;p.ctrl={kind:'t',sample:()=>({dir:0,jump:n++>20&&n%120<30,dive:false})};for(let i=0;i<360&&G().mis;i++)L.step(1/120)};
 window.PLAY=()=>{const g=G(),m=g.map,k=g.mis.k;let n=0,many=0;while(g.mis&&n++<60){many=Math.max(many,g.hid.filter(h=>!h.m).length);const h=g.hid.find(h=>h.m),B=g.players[0].bag.length,D={sapin:[735,0],noel:[735,0],traces:[735,0],bonhomme:[1350,0],oiseaux:[575,2],lettre:[338,0],coupure:[1245,0],chat:[1095,1]}[k];if(B&&(!h||k==='coupure'))WALK(D[0],m.L(D[1])-2,200);else if(h)WALK(...AT(h),170);else if(k==='chat'&&g.w.cat===1)WALK(g.w.catX,m.L(4.6),200);else if(k==='cerf')JUMP(502,3);else if(k==='voiture'){WALK(215,m.L(0)-2,420,95);WALK(215,m.L(1)-2,260,45)}else if(k==='porte'){WALK(922,m.L(0)-2,420,75);WALK(920,m.L(2)-2,300,62)}else for(let i=0;i<60;i++)L.step(1/120)}return[g.mis===null,many]}}"""
async def main():
    bad = []; shots = '--shots' in sys.argv
    async with game_page((1100, 560)) as pg:
        await pg.evaluate("()=>{Object.assign(__ldm.settings,{bots:0,localExtra:[],mode:'deneige'});__ldm.salonChanged()}"); await pg.wait_for_timeout(300)
        await pg.click('#btnReady'); await pg.wait_for_timeout(300); await pg.evaluate(KIT); await pg.evaluate("()=>{__ldm.G.cd=.01;for(let i=0;i<60;i++)__ldm.step(1/120)}")
        seen = []
        for i in range(11):
            k, wait = await pg.evaluate("()=>{const G=__ldm.G;G.turn=0;let n=0;while(!G.mis&&n++<20000)__ldm.step(1/120);return[G.mis&&G.mis.k,Math.round(n/120)]}")
            if shots:
                await pg.evaluate("()=>{for(let i=0;i<120;i++)__ldm.step(1/120)}"); await pg.wait_for_timeout(300); await pg.screenshot(path=f'/tmp/n_{k}_1.png'); await pg.evaluate("()=>{for(let i=0;i<420;i++)__ldm.step(1/120)}"); await pg.wait_for_timeout(700); await pg.screenshot(path=f'/tmp/n_{k}_2.png')
            ok, many = await pg.evaluate("PLAY()"); 
            if shots: await pg.wait_for_timeout(500); await pg.screenshot(path=f'/tmp/n_{k}_3.png')
            ok = ok and many <= 1 and (not i or wait >= 34); seen.append(k); print('OK ' if ok else 'ERR', k, f'· pause avant : {wait} s'); ok or bad.append(k)
        if len(set(seen[:9])) != 9: bad.append('les neuf missions ne passent pas toutes avant de recommencer')
        r = await pg.evaluate("()=>{const G=__ldm.G,out=[];for(const k of[0,1,2,3,4,5,7]){const s=G.map.snow[k];for(let i=3;i<s.n-3;i++){const h={o:'graines',s:k,i};G.fly=[];G.mis={k:'cerf',n:0,of:99,st:0,t:0};G.players[0].bag=[];h.m=1;G.hid=[h];for(let j=-3;j<=3;j++)G.sn[k][i+j]=20-G.fall;let n=0;while(G.hid.includes(h)&&n++<4)WALK(...AT(h),170);if(G.hid.includes(h))out.push([k,i])}}return out}"); print('endroits impossibles :', r)
        if r: bad.append('endroit impossible')
        bad += pg.errors
    print('Tout est bon.' if not bad else bad); sys.exit(bool(bad))
asyncio.run(main())
