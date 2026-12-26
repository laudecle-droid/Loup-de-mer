"""Favelas : le grenier (triangle sous le toit de gauche) est un cul-de-sac. Aucun bot n'y reste coincé, où que se tienne le joueur.
Usage : python3 tools/grenier_test.py"""
import asyncio, sys
from _lib import game_page
JS = """([mode,lvl,hx,hk,seeds,role])=>{const L=__ldm,U=100;let inT=0,tot=0,runs=[],ex=[];
 for(let sd=1;sd<=seeds;sd++){Object.assign(L.settings,{mode,map:'favelas',players:4,bots:3,botLevel:lvl,duration:120,demo:true,seed:sd*17,format:'single'});L.startGame();L.settings.demo=false;const G=L.G,me=G.players[0],m=G.map,cnt={};me.ctrl={kind:'t',sample:()=>({dir:0,jump:false})};
  for(let i=0;i<60*120&&G.state!=='over';i++){if(hx!==null){me.x=hx*U-13;me.y=m.L(hk)-28;me.vy=0;me.immuneT=role?99:me.immuneT}L.step(1/120);if(G.state!=='play'||i%12)continue;
   for(const p of G.players)if(p.bot){tot++;const x=(p.x+13)/U,h=(m.FLOOR-p.y-28)/U,roof=2-(x-.75)/2.5;const t=x>.72&&x<3.3&&h>.9&&h+.28<roof+.05;if(t){inT++;cnt[p.id]=(cnt[p.id]||0)+1;if(cnt[p.id]===40&&ex.length<4)ex.push([sd,p.id,+x.toFixed(2),+h.toFixed(2),p.bot.why,p.bot.goal&&p.bot.goal.q?[+(p.bot.goal.q.x/U).toFixed(1),+((m.FLOOR-p.bot.goal.q.y-28)/U).toFixed(1)]:p.bot.goal&&Object.keys(p.bot.goal),p===G.wolf])}else{if(cnt[p.id]>30)runs.push(cnt[p.id]/10);cnt[p.id]=0}}}
  for(const k in cnt)if(cnt[k]>30)runs.push(cnt[k]/10)}
 return [Math.round(inT/tot*1000)/10,runs.length,runs.sort((a,b)=>b-a).slice(0,4)]}"""
async def main():
    bad = 0
    async with game_page() as pg:
        for mode, lvl in (('loup', 'intermediaire'), ('loup', 'avance'), ('loup', 'impossible'), ('drapeau', 'impossible')):
            for s in ((None, 0), (1.6, 0), (2.6, 1.26), (4.6, 2.5)):
                r = await pg.evaluate(JS, [mode, lvl, s[0], s[1], 3, 0]); ko = max(r[2] or [0]) > 9; bad += ko   # (figé 3 s après avoir été touché, plus le temps de sortir)
                print('ÉCHEC' if ko else 'OK   ', mode, lvl, 'joueur en', s, f'· dans le grenier {r[0]} % du temps, plus long séjour {max(r[2] or [0])} s', flush=True)
        bad += bool(pg.errors); print(pg.errors[:2])
    sys.exit(bool(bad))
asyncio.run(main())
