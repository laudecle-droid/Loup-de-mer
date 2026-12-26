"""Audit des écrans sur huit formats : rien hors de l'écran, rien de tronqué ni superposé, l'accueil ne défile pas.
Usage : python3 tools/formats_test.py [formats]   (captures dans /tmp/f_<format>_<écran>.png)"""
import asyncio,sys
from _lib import serve,CHROME
F={'a35':(833,385,2.8,1),'petit':(667,375,2,1),'iphone16':(852,393,3,1),'a35app':(892,412,2.6,1),'redmi':(873,393,2.75,1),'petitdeb':(375,667,2,1),'debout':(411,823,2.6,1),'ipad':(1180,820,2,1),'ipadv':(820,1180,2,1),'pc':(1366,650,1,0),'hd':(1920,960,1,0)}
CHK="""()=>{const W=innerWidth,H=innerHeight,bad=[];const s=document.querySelector('.sheet.on')||document.querySelector('.screen.on');if(!s)return ['aucun écran'];const root=[s,document.getElementById('topBar')];
for(const r of root)for(const e of r.querySelectorAll('button,input,h1,h2,b,p,small,span')){if(!e.offsetParent||e.closest('.sr'))continue;const q=e.getBoundingClientRect();if(q.width<1)continue;const sc=e.closest('.page,.shBox');if(q.left<-1||q.right>W+1||(!sc&&(q.top<-1||q.bottom>H+1)))bad.push('hors écran '+e.tagName+' '+(e.id||e.textContent.slice(0,20))+' '+[q.left,q.top,q.right,q.bottom].map(Math.round));if(e.scrollWidth>e.clientWidth+2&&e.clientWidth&&getComputedStyle(e).overflow!=='hidden'&&e.tagName!=='SPAN')bad.push('déborde '+(e.id||e.textContent.slice(0,20)))}
const box=document.querySelector('.sheet.on .shBox')||s;if(box.scrollHeight>box.clientHeight+2)bad.push('défile '+box.scrollHeight+'>'+box.clientHeight);
if(s.id==='scrOnline'){const k=['btnParty','dkPl','btnReady','roomChip','une','btnFire'].map(i=>[i,document.getElementById(i).getBoundingClientRect()]);for(let i=0;i<k.length;i++)for(let j=i+1;j<k.length;j++){const a=k[i][1],b=k[j][1];if(a.width&&b.width&&a.left<b.right-1&&a.right>b.left+1&&a.top<b.bottom-1&&a.bottom>b.top+1)bad.push('recouvre '+k[i][0]+'/'+k[j][0])}}
return bad}"""
async def main():
    from playwright.async_api import async_playwright
    srv,url=serve(); url+='?net=local'
    bad=[]; names=sys.argv[1:] or list(F)
    async with async_playwright() as p:
        b=await p.chromium.launch(executable_path=CHROME,args=['--no-sandbox'])
        for n in names:
            w,h,d,t=F[n]; ctx=await b.new_context(viewport={'width':w,'height':h},device_scale_factor=min(d,2),has_touch=bool(t),is_mobile=bool(t)); pg=await ctx.new_page(); errs=[]; pg.on('pageerror',lambda e:errs.append(str(e)))
            await pg.goto(url); await pg.wait_for_timeout(700)
            await pg.evaluate("()=>{const i=document.getElementById('installBar');if(i)i.hidden=true;Object.assign(__ldm.settings,{mode:'epervier',bots:3,botLevel:'impossible',netName:'Clément_admin',localExtra:['Léa'],format:'tournament'});__ldm.salonChanged()}"); await pg.wait_for_timeout(300)
            async def shot(k):
                r=[x for x in await pg.evaluate(CHK) if not (x.startswith('défile') and (k in ('amis','fin') or h>w))]; bad.extend(r); print('KO' if r else 'OK',n,k,*r); await pg.screenshot(path=f'/tmp/f_{n}_{k}.png')
            await shot('salon')
            await pg.click('#btnParty'); await pg.wait_for_timeout(200); await shot('partie'); await pg.click('#shCfg [data-shut]')
            await pg.click('#dkPl .dk'); await pg.wait_for_timeout(200); await shot('joueurs'); await pg.click('#shLoc [data-shut]')
            await pg.click('#btnFriends'); await pg.wait_for_timeout(200); await pg.wait_for_timeout(300); await shot('amis')
            await pg.click('#tabs [data-go=scrOnline]'); await pg.evaluate("()=>{__ldm.settings.mode='loup';__ldm.settings.bots=3;__ldm.settings.format='single';__ldm.salonChanged()}"); await pg.click('#btnReady'); await pg.wait_for_timeout(300)
            await pg.evaluate("()=>{for(let i=0;i<800;i++)__ldm.step(1/120)}"); await pg.wait_for_timeout(150); await pg.screenshot(path=f'/tmp/f_{n}_jeu.png')
            await pg.evaluate("__ldm.endGame('Fin')"); await pg.wait_for_timeout(1900); await shot('fin')
            if errs: bad.extend(errs); print('KO',n,errs[:3])
            await ctx.close()
        await b.close()
    print('Formats :', f'{len(bad)} défaut(s)' if bad else 'tout est bon'); sys.exit(bool(bad))
asyncio.run(main())
