#!/usr/bin/env python3
"""Saison, comme un joueur : le site contre la vraie base (PostgreSQL local). Compte créé, pass proposé et pris, paliers, tenue, coffre,
boutique, partie habillée, podium, salon en ligne où l'ami voit la tenue et la danse. Captures dans /tmp/ldm-saison/. Usage : python3 tools/season_ui_test.py"""
import asyncio, os, subprocess, sys, time
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, HERE)
import accounts_test as A
from _lib import CHROME, salon_host, salon_join, salon_set, serve
OUT = '/tmp/ldm-saison/'; os.makedirs(OUT, exist_ok=True); check = A.check
async def main():
    from playwright.async_api import async_playwright
    srv, url = serve(); url += '?net=local'; A.fresh_db(); t = '/tmp/ldm_3-saisons.sql'; open(t, 'w').write(open(os.path.join(HERE, '../supabase/3-saisons.sql')).read()); os.chmod(t, 0o644); A.psql(t); t = '/tmp/ldm_4-defis.sql'; open(t, 'w').write(open(os.path.join(HERE, '../supabase/4-defis.sql')).read()); os.chmod(t, 0o644); A.psql(t)
    fs = subprocess.Popen(['python3', os.path.join(HERE, 'supa/fake_server.py'), '8790', 'ldm_test']); time.sleep(.8); errs = []
    try:
        A.sql("update public.seasons set starts_on = public.ldm_today() - 3, ends_on = public.ldm_today() + 30;")
        async with async_playwright() as p:
            b = await (p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else p.chromium.launch())
            I = await A.page(b, url, errs, 'invité'); await I.wait_for_timeout(500)
            await I.click('#tabs [data-go=scrLocker]'); await I.wait_for_timeout(300); check('avec un compte' in await I.inner_text('#lkBox'), 'invité : le casier demande un compte')
            await I.evaluate("() => { const L = __ldm; Object.assign(L.settings, { mode: 'loup', map: 'epave', players: 3, bots: 2, format: 'single' }); L.startGame(); }"); await I.wait_for_timeout(500)
            check(await I.evaluate("async () => { const m = await import('./src/cosmetics/looks.js'); return m.LOOKS.length === 3 && m.LOOKS.every(l => !Object.keys(l.fit).length); }"), 'invité et bots : personnage de base'); await I.screenshot(path=OUT + '1-base.png')
            r = await I.evaluate("""async () => { const L = __ldm, { ITEMS } = await import('./src/cosmetics/catalog.js'), { dressGame } = await import('./src/cosmetics/looks.js'), all = Object.values(ITEMS), bad = [];
              const outfit = n => { const o = {}; for (const s of new Set(all.map(i => i.slot))) { const l = all.filter(i => i.slot === s); o[s] = l[n % l.length].id; } return o; }; let n = 0;
              for (const m of Object.values(L.MODES)) for (let k = 0; k < 4; k++) { try { Object.assign(L.settings, { mode: m.id, players: 4, bots: 0, format: 'single' }); L.startGame(); dressGame([0, 1, 2, 3].map(() => outfit(n++))); L.G.cd = 0; for (let q = 0; q < 30; q++) { L.G.players.forEach(p => { p.vx = 100; }); L.step(1 / 60); if (q % 6 === 0) await new Promise(requestAnimationFrame); } } catch (e) { bad.push(m.id + ' : ' + e.message); } }
              return [n, bad]; }"""); check(r[0] >= 85 and not r[1], f'{r[0]} tenues complètes dans tous les modes {r[1][:3]}')
            P = await A.page(b, url, errs, 'Clem'); F = await P.context.new_page(); F.on('pageerror', lambda e: errs.append(f'Ami: {e}'))   # même navigateur : le réseau local relie les onglets ; ouvert avant la connexion, l'ami reste invité
            await F.goto(url + '&mk=ami'); await F.wait_for_function("__ldm.ACC.state === 'ready'"); await P.bring_to_front(); await A.signup(P, 'clem@x.fr', 'Clem'); await P.wait_for_timeout(800); await P.click('#modal .mX'); await P.wait_for_timeout(1500)
            check(await P.is_visible('.offer') and '100 coraux' in await P.inner_text('.offer'), 'le pass est proposé à la création du compte'); await P.screenshot(path=OUT + '2-offre.png')
            await P.click('[data-of=yes]'); await P.wait_for_timeout(1300); check('Palier 1' in await P.inner_text('#rvTxt'), 'palier 1 : il s’ouvre tout seul'); await P.screenshot(path=OUT + '2b-palier.png')
            for _ in range(40):
                if await P.is_hidden('#reveal'): break
                await P.click('[data-rv=next],[data-rv=skip]'); await P.wait_for_timeout(120)
            check(await P.is_visible('#scrPass') and await P.inner_text('#coN') == '0', 'pass pris : 0 corail, page du pass')
            uid = A.sql("select id from public.profiles where pseudo = 'Clem';")['data']; A.sql(f"insert into public.points (user_id, day, mode, pts) values ('{uid}', public.ldm_today(), 'loup', 1100);")
            await P.click('#tabs [data-go=scrLocker]'); await P.wait_for_timeout(500); check('(7 en tout)' in await P.inner_text('.lkN') and not await P.locator('.cd.lock').count(), 'casier : les 7 cadeaux du palier 1 (perso des cartes et 6 couleurs), rien d’autre'); await P.screenshot(path=OUT + '3-vide.png')
            await P.click('#tabs [data-go=scrPass]'); await P.wait_for_timeout(700); await P.click('[data-claim=all]'); await P.wait_for_timeout(6000); check(await P.is_visible('#reveal'), 'cadeaux montrés un par un'); await P.screenshot(path=OUT + '4-cadeau.png')
            n = 0
            while n < 60:
                if not await P.is_visible('#reveal'):
                    await P.wait_for_timeout(900)
                    if not await P.is_visible('#reveal'): break
                n += 1; q = P.locator('[data-rv=open]')
                if await q.count(): await q.click(); await P.wait_for_timeout(3200)
                else:
                    w = P.locator('[data-rv=wear]'); name = await P.inner_text('#rvTxt h2')
                    if name in ('Bonnet de Noël', 'Pull de Noël', 'Neige', 'Flocons') and await w.count(): await w.click(); await P.wait_for_timeout(450)
                    else: await P.click('[data-rv=next]'); await P.wait_for_timeout(120)
            w = A.sql(f"select worn::text from public.wallets where user_id = '{uid}';")['data']; check(all(k in w for k in ('a-bonnet', 'h-noel', 'b-neige', 't-flocon')), f'{n} écrans, quatre équipés : {w}')
            check(A.sql(f"select count(*) from public.pass_claims where user_id = '{uid}';")['data'] == '10', 'dix paliers récupérés à 1100 points')
            await P.screenshot(path=OUT + '4b-pass.png'); check(not errs, f'aucune erreur jusqu’ici {errs[:2]}')
            await P.click('#tabs [data-go=scrLocker]', timeout=5000); await P.wait_for_timeout(500); await P.click('[data-slot=color]'); await P.click('[data-wear=k-vert]'); await P.click('[data-save]'); await P.wait_for_timeout(500); await P.click('[data-slot=body]'); await P.click('.grid [data-wear=""]'); await P.click('.lkMod [data-wear=s-poisson]'); await P.click('[data-keep="1"]'); await P.wait_for_timeout(500); await P.click('[data-wear=h-noel]'); await P.wait_for_timeout(200)
            check('s-poisson' in A.sql(f"select sets::text from public.wallets where user_id = '{uid}';")['data'] and 'h-noel' in A.sql(f"select worn::text from public.wallets where user_id = '{uid}';")['data'], 'tenue préenregistrée sans changer celle portée'); await P.screenshot(path=OUT + '5-casier.png')
            A.sql(f"update public.wallets set coral = 60 where user_id = '{uid}';"); await P.click('#tabs [data-go=scrShop]'); await P.wait_for_timeout(700); q = P.locator('[data-buy=s-epices]'); await q.click(); check(await P.is_hidden('#reveal'), 'achat : une confirmation est demandée'); await q.click(); await P.wait_for_timeout(900)
            check('Pain' in await P.inner_text('#rvTxt h2') and await P.inner_text('#coN') == '10', 'achat à 50 coraux, il en reste 10'); await P.click('[data-rv=next]'); await P.wait_for_timeout(300); check('Obtenu' in await P.inner_text('.shop'), 'bouton « Obtenu »'); await P.screenshot(path=OUT + '6-boutique.png')
            # en ligne : l'ami voit la tenue et la danse, au salon et en partie
            await P.click('#tabs [data-go=scrOnline]'); await F.bring_to_front(); code = await salon_host(F, 'Ami'); await salon_join(P, 'Clem', code); await P.wait_for_timeout(1500); await P.click('#tabs [data-go=scrOnline]')
            check((await F.evaluate("__ldm.NET.lobby[1] && __ldm.NET.lobby[1].worn && __ldm.NET.lobby[1].worn.head")) == 'a-bonnet', 'salon : la tenue de Clem arrive chez son ami, lue sur le serveur'); await P.evaluate("document.getElementById('btnDance').click()"); await F.wait_for_timeout(500); await F.screenshot(path=OUT + '7-salon.png')
            await salon_set(F, mode='loup', map='favelas', bots=1, format='single'); await F.click('#btnReady'); await P.click('#btnReady'); await F.wait_for_timeout(5200)
            J = "async () => { const m = await import('./src/cosmetics/looks.js'); return JSON.stringify([m.LOOKS.map(l => l.fit), __ldm.G.players.map(p => p.color)]); }"; x, y = await F.evaluate(J), await P.evaluate(J)
            check(x == y and 'h-noel' in x and '#34c759' in x, f'partie en ligne : mêmes tenues et couleurs des deux côtés {x[:150]}'); await F.screenshot(path=OUT + '8-partie.png')
            await F.evaluate("__ldm.G.time = 0.05"); await F.wait_for_timeout(5200); check(await F.is_visible('#endCv') and await P.is_visible('#endCv'), 'podium à la fin de la partie, des deux côtés'); await P.screenshot(path=OUT + '9-podium.png')
            await b.close()
    finally: fs.terminate(); srv.shutdown()
    print('erreurs de page :', errs[:6]); print('Saison, côté joueur : tout est bon.' if not A.bad and not errs else f'{A.bad} échec(s)'); sys.exit(1 if A.bad or errs else 0)
asyncio.run(main())
