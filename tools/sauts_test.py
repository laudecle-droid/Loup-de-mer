#!/usr/bin/env python3
"""Drapeau : les sauts importants se réussissent-ils sans précision ? Départs, élans et moments de freinage au hasard, comme un joueur au doigt.
Un saut sous un plafond ou une fente trop étroite tombe vite sous le seuil. Usage : python3 tools/sauts_test.py"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page
JS=r"""async([map,cases])=>{const L=__ldm;Object.assign(L.settings,{localExtra:[],mode:'drapeau',map,players:2,bots:0,duration:120,demo:false,seed:3,format:'single'});L.startGame();const G=L.G,F=G.map.FLOOR;G.cd=0;for(let i=0;i<200&&G.state!=='play';i++)L.step(1/120);const {dynSim}=await import('./src/bots/local.js'),p=G.players[0],out=[];
for(const [nom,x1,x2,k,d,tx1,tx2,ty1,ty2] of cases){let ok=0,n=0,ko={};for(let i=0;i<12;i++){const x=x1+(x2-x1)*i/11;for(const v of [120,240])for(const t of [.35,.45,.55,-1]){Object.assign(p,{x:x*100-13,y:F-k*100-28,vx:v*d,mvx:v*d,vy:0,kbVx:0,onGround:true,coyote:.1,launchT:0,frozenT:0,ground:null,iceT:0});const r=dynSim(p,{xs:x*100,dA:0,pl:[d,1,t,0]},2);n++;const X=r.x/100,Y=(F-r.y)/100;if(r.ground&&X>=tx1-.15&&X<=tx2+.15&&Y>=ty1&&Y<=ty2)ok++;else{const q=X.toFixed(1)+'@'+Y.toFixed(1);ko[q]=(ko[q]||0)+1}}}
out.push([nom,Math.round(100*ok/n),Object.entries(ko).sort((a,b)=>b[1]-a[1]).slice(0,4).map(e=>e.join('×')).join(' ')])}return out}"""
C={'drapeau':[['milieu -> longue plateforme',4.2,4.7,4,-1,.75,4,4.9,5.1],['drapeau -> plateforme du milieu',5.65,6.2,4,-1,1.5,4.75,3.9,4.1],['milieu -> drapeau',4.2,4.7,4,1,5.5,8,3.9,4.1],['par le passage, vers le crochet',3.4,4.1,5,-1,.75,3.2,5.9,6.1],['par le passage, vers la droite',3.4,4.1,5,1,4.25,6.5,5,6.1],['crochet -> étagère du haut',2.0,3.1,6,1,3,4.75,6.9,7.1]],
'neige':[['bout de la courbe -> pente',9.8,9.98,5.95,-1,8.25,9.3,6.7,7.6],['demi-étage -> sommet',7.6,8.2,7.5,1,9.25,12.25,7.9,8.1],['toit -> rebord',1.2,2,5,-1,0,1,5.9,6.1],['rebord -> couloir',.4,.95,6,1,1.7,5,6.9,7.1]]}
async def main():
  bad = 0
  async with game_page() as pg:
    for m in C:
      for n, v, d in await pg.evaluate(JS, [m, C[m]]): bad += v < 60; print('OK   ' if v >= 60 else 'ÉCHEC', m, n, v, '%', d)
  sys.exit(bool(bad))
asyncio.run(main())
