#!/usr/bin/env python3
"""Déneigeuse, objets exclusifs : le vrai jeu contre la vraie base (PostgreSQL local). Trouvailles et missions envoyées, objet gagné, montré et porté,
fève du 6 janvier, et base pas encore mise à jour (les points continuent). Usage : python3 tools/exclu_test.py"""
import asyncio, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import accounts_test as A
from _lib import CHROME, serve
check = A.check
FIND = """async l=>{const m=await import('./src/modes/deneige-missions.js'),G=__ldm.G,p=G.players[0];for(const o of l){G.sn[1][20]=-G.fall;G.hid.push({o,s:1,i:20,m:0});m.dig(p,1,20,20)}}"""
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve(); url += '?net=local'; A.fresh_db()
    for f in ('3-saisons', '4-defis'):
        t = f'/tmp/ldm_{f}.sql'; open(t, 'w').write(open(os.path.join(HERE, f'../supabase/{f}.sql')).read()); os.chmod(t, 0o644); A.psql(t)
    fs = subprocess.Popen(['python3', os.path.join(HERE, 'supa/fake_server.py'), '8790', 'ldm_test']); time.sleep(.8); errs = []
    async def balade(P):
        await P.evaluate("()=>{Object.assign(__ldm.settings,{mode:'deneige',bots:0,localExtra:[],snowT:0,format:'single'});__ldm.salonChanged();__ldm.startGame();__ldm.G.cd=0}"); await P.wait_for_timeout(900)
    async def fin(P): await P.evaluate("__ldm.endGame('Fin')"); await P.wait_for_timeout(3200)
    try:
        A.sql("update public.seasons set starts_on = public.ldm_today() - 3, ends_on = public.ldm_today() + 60;")
        async with async_playwright() as p:
            b = await p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']); P = await A.page(b, url, errs, 'Clem'); await A.signup(P, 'clem@x.fr', 'Clem'); await P.wait_for_timeout(800)
            if await P.locator('#modal .mX').count(): await P.click('#modal .mX')
            await P.wait_for_timeout(1300)
            if await P.locator('[data-of=no]').count(): await P.click('[data-of=no]')
            await P.evaluate("document.querySelector('#modal .mX')?.click()"); uid = A.sql("select id from public.profiles where pseudo = 'Clem';")['data']; row = lambda q: A.sql(f"select {q} from public.snowbooks where user_id = '{uid}';")['data']
            await balade(P); A.sql(f'''update public.snowbooks set secs = 900, kg = 9900, mis = 9, finds = '{{"sucre":1,"pomme":1,"bouton":1,"tasse":1,"cle":1,"patin":1,"montre":1}}' where user_id = '{uid}';'''); A.sql(f"update public.shovels set beat = now() - interval '60 seconds' where user_id = '{uid}';")
            await P.evaluate(FIND, ['moufle', 'globe', 'ours']); await P.evaluate("()=>{const G=__ldm.G;G.players[0].kg+=300;G.w.done++}"); await P.wait_for_timeout(300); await fin(P)
            check(row('mis') == '10' and row('(select count(*) from jsonb_object_keys(finds))') == '10' and float(row('kg')) >= 10000, 'trouvailles, mission et kilos arrivent sur le serveur')
            check(sorted((A.sql(f"select string_agg(item, ',') from public.inventory where user_id = '{uid}' and src = 'snow';")['data'] or '').split(',')) == ['a-vent', 'a-yeti', 't-givre'], 'trois objets exclusifs gagnés')
            check(await P.is_visible('#reveal') and ('Traînée' in await P.inner_text('#rvTxt') or 'Écharpe' in await P.inner_text('#rvTxt') or 'yéti' in await P.inner_text('#rvTxt')), 'montrés à la fin de la balade'); await P.screenshot(path='/tmp/ex1.png')
            for _ in range(12):
                if await P.is_hidden('#reveal'): break
                await P.evaluate("()=>{const x=document.querySelector('[data-rv=next],[data-rv=skip]');x&&x.click()}"); await P.wait_for_timeout(350)
            await P.click('#endBag [data-carnet]'); await P.wait_for_timeout(400); t = await P.inner_text('#modal'); check(t.count('✓ Dans ton casier') == 3 and '10 objets sur 20' in t, 'carnet : ce que le serveur sait est revenu, trois objets cochés'); await P.screenshot(path='/tmp/ex2.png'); await P.evaluate("document.querySelector('#modal .mX').click()")
            # pelle dorée : au casier, puis en main
            A.sql(f"insert into public.inventory (user_id, item, src) values ('{uid}', 'l-or', 'snow');"); await P.click('#btnMenu'); await P.wait_for_timeout(500); await P.evaluate("async()=>{const s=await import('./src/account/season.js');await s.loadSeason()}"); await P.click('#tabs [data-go=scrLocker]'); await P.wait_for_timeout(500); await P.click('[data-slot=pelle]'); await P.click('[data-wear=l-or]'); await P.click('[data-save]'); await P.wait_for_timeout(600); await P.screenshot(path='/tmp/ex3.png')
            check('l-or' in A.sql(f"select worn::text from public.wallets where user_id = '{uid}';")['data'], 'pelle dorée portée'); await P.click('#tabs [data-go=scrOnline]'); await balade(P); await P.wait_for_timeout(3500); check(await P.evaluate("async()=>{const m=await import('./src/cosmetics/looks.js');return m.LOOKS[0].worn.pelle}") == 'l-or', 'et en main dans la cour'); await P.screenshot(path='/tmp/ex4.png'); await fin(P); await P.evaluate("document.querySelector('#btnMenu').click()")
            # la fève
            A.sql("create or replace function public.ldm_today() returns date language sql stable as $$ select date '2027-01-07' $$;"); await P.evaluate("()=>{const D=Date;const off=new D(2027,0,7,12).getTime()-D.now();window.Date=class extends D{constructor(...a){a.length?super(...a):super(D.now()+off)}static now(){return D.now()+off}}}")
            await balade(P); await P.evaluate("()=>{for(let i=0;i<120*22;i++)__ldm.step(1/120)}"); check(await P.evaluate("__ldm.G.hid.filter(h=>h.o==='feve').length") == 1, 'fève cachée dans la cour le 7 janvier')
            A.sql(f"update public.shovels set beat = now() - interval '60 seconds' where user_id = '{uid}';"); await P.evaluate("async()=>{const m=await import('./src/modes/deneige-missions.js'),G=__ldm.G,h=G.hid.find(h=>h.o==='feve');for(let j=-2;j<3;j++)G.sn[h.s][h.i+j]=-G.fall;m.dig(G.players[0],h.s,h.i,h.i)}"); await P.wait_for_timeout(300); await P.screenshot(path='/tmp/ex5.png'); await fin(P)
            check(A.sql(f"select count(*) from public.inventory where user_id = '{uid}' and item = 'a-rois';")['data'] == '1', 'couronne des rois gagnée')
            for _ in range(8): await P.evaluate("()=>{const x=document.querySelector('[data-rv=next],[data-rv=skip]');x&&x.click()}"); await P.wait_for_timeout(250)
            # base pas encore à jour : l'ancienne fonction
            await P.evaluate("document.querySelector('#btnMenu').click()"); A.sql("drop function public.snow_dig(numeric, text[], int, int);"); A.sql("create function public.snow_dig(p_kg numeric) returns jsonb language sql security definer as $$ select jsonb_build_object('p', 1.5, 'today', 3, 'cap', 120) $$;"); A.sql("grant execute on function public.snow_dig(numeric) to authenticated;")
            await balade(P); await P.evaluate("__ldm.G.players[0].kg+=150"); await P.wait_for_timeout(200); await fin(P); check('de ligue' in await P.inner_text('#endPts'), 'base pas encore à jour : les points de la balade continuent')
            errs[:] = [e for e in errs if '404' not in e and '400' not in e]; check(not errs, f'aucune erreur {errs[:3]}'); await b.close()
    finally: fs.terminate(); srv.shutdown()
    print('Objets exclusifs :', 'tout est bon' if not A.bad else f'{A.bad} défaut(s)'); sys.exit(1 if A.bad else 0)
if __name__ == '__main__': asyncio.run(main())
