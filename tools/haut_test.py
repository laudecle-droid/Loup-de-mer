#!/usr/bin/env python3
"""Drapeau : un joueur immobile avec le drapeau, posé partout sur la carte. Les bots doivent le rejoindre, sans rester plantés dessous.
Usage : python3 tools/haut_test.py [carte] [niveau]"""
import asyncio, os, sys
sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from _lib import game_page
JS=r"""([map,spots,lvl,seeds,flag])=>{const L=__ldm,out=[];for(const [X,K] of spots){let tt=[],bl=0,tot=0,wh={};for(let sd=1;sd<=seeds;sd++){Object.assign(L.settings,{localExtra:[],mode:'drapeau',map,players:4,bots:3,botLevel:lvl,duration:120,demo:false,seed:sd*17,format:'single'});L.startGame();const G=L.G,me=G.players[0];G.cd=0;me.ctrl={kind:'t',sample:()=>({dir:0,jump:false})};
for(let i=0;i<60&&G.state!=='play';i++)L.step(1/120);const put=()=>{me.x=X*100-13;me.y=G.map.FLOOR-K*100-28-2;me.vx=me.vy=me.mvx=0;me.frozenT=0};put();if(flag){G.flag.carrier=me}
const H=G.players.map(()=>[]);let hit=null;for(let i=0;i<20*120;i++){if(Math.abs(me.x+13-X*100)>30||Math.abs(G.map.FLOOR-me.y-28-K*100)>40)put();L.step(1/120);if(flag&&G.flag.carrier!==me){hit=i/120;break}
if(i%12===0)G.players.forEach((p,k)=>{if(!p.bot)return;const h=H[k];h.push([p.x,p.y]);if(h.length>25)h.shift();if(h.length<25)return;tot++;const s=Math.max(...h.map(q=>q[0]))-Math.min(...h.map(q=>q[0]));if(s<45){bl++;const c=`${(p.x/100+.13).toFixed(1)},${((G.map.FLOOR-p.y-28)/100).toFixed(1)} ${p.bot.why}`;wh[c]=(wh[c]||0)+1}})}tt.push(hit===null?'NON':hit.toFixed(1))}
out.push(`${X}@${K} touché: ${tt.join(' ')} · bloqués ${tot?(100*bl/tot).toFixed(0):0}% ${Object.entries(wh).sort((a,b)=>b[1]-a[1]).slice(0,5).map(e=>e.join('×')).join(' | ')}`)}return out}"""
S={'drapeau':[[8.5,8],[9.4,8],[10.3,8],[11,7.72],[12,7.15],[10.2,7],[11.3,6],[10.75,6.4],[9,6.8],[12.3,5],[1.1,8],[3,6],[4,5],[3.8,7],[13.5,4],[12.95,5.2]],'neige':[[9.5,8],[11,8],[12,8],[15.5,6],[8.7,7.2],[14.1,6.4],[12.2,6.2],[2,7],[7,7.5],[0.2,6],[15.5,4],[2.6,6]]}
async def main():
  bad = 0; maps = sys.argv[1:2] or list(S); lv = sys.argv[2] if len(sys.argv) > 2 else 'avance'
  async with game_page() as pg:
    for m in maps:
      for s in S[m]:
        l = (await pg.evaluate(JS, [m, [s], lv, 3, 1]))[0]; ko = l.count('NON') > 1; bad += ko; print('ÉCHEC' if ko else 'OK   ', m, l, flush=True)
  sys.exit(bool(bad))
asyncio.run(main())
