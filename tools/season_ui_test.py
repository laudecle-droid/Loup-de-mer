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
            A.sql(f"update public.wallets set coral = 60 where user_id = '{uid}';"); await P.click('#tabs [data-go=scrShop]'); await P.wait_for_timeout(700); await P.screenshot(path=OUT + '6-boutique.png'); await P.click('[data-see=s-epices]'); await P.wait_for_timeout(700); await P.screenshot(path=OUT + '6b-fiche.png'); q = P.locator('[data-rv=buy]'); await q.click(); check('Confirmer' in await q.inner_text() and await P.inner_text('#coN') == '60', 'achat : une confirmation est demandée'); await q.click(); await P.wait_for_timeout(900)
            check('Pain' in await P.inner_text('#rvTxt h2') and await P.inner_text('#coN') == '10', 'achat à 50 coraux, il en reste 10'); await P.click('[data-rv=next]'); await P.wait_for_timeout(300); check('Obtenu' in await P.inner_text('[data-see=s-epices]'), 'case « Obtenu »')
            # en ligne : l'ami voit la tenue et la danse, au salon et en partie
            await P.evaluate("document.querySelector(\"#noelJ\")?.remove()"); await P.click('#tabs [data-go=scrOnline]'); await F.bring_to_front(); code = await salon_host(F, 'Ami'); await salon_join(P, 'Clem', code); await P.wait_for_timeout(1500); await P.click('#tabs [data-go=scrOnline]')
            check((await F.evaluate("__ldm.NET.lobby[1] && __ldm.NET.lobby[1].worn && __ldm.NET.lobby[1].worn.head")) == 'a-bonnet', 'salon : la tenue de Clem arrive chez son ami, lue sur le serveur'); await P.evaluate("document.getElementById('btnDance').click()"); await F.wait_for_timeout(500); await F.screenshot(path=OUT + '7-salon.png')
            await salon_set(F, mode='loup', map='favelas', bots=1, format='single'); await F.click('#btnReady'); await P.click('#btnReady'); await F.wait_for_timeout(5200)
            J = "async () => { const m = await import('./src/cosmetics/looks.js'); return JSON.stringify([m.LOOKS.map(l => l.fit), __ldm.G.players.map(p => p.color)]); }"; x, y = await F.evaluate(J), await P.evaluate(J)
            check(x == y and 'h-noel' in x and '#34c759' in x, f'partie en ligne : mêmes tenues et couleurs des deux côtés {x[:150]}'); await F.screenshot(path=OUT + '8-partie.png')
            await F.evaluate("__ldm.G.time = 0.05"); await F.wait_for_timeout(5200); check(await F.is_visible('#endCv') and await P.is_visible('#endCv'), 'podium à la fin de la partie, des deux côtés'); await P.screenshot(path=OUT + '9-podium.png')
            # seul au salon : défi de la semaine qui se remplit en fin de partie, record du Dropper, mot personnalisé, Noël
            await F.close(); await P.evaluate("import('./src/net/session.js').then(m => m.leave && m.leave())"); await P.evaluate('sessionStorage.clear()'); await P.goto(url); await P.wait_for_function("__ldm.ACC.state === 'ready'"); await P.wait_for_timeout(2500)
            w = await P.evaluate("async () => (await import('./src/account/season.js')).SEA.week.list.map(q => [q.kind, q.mode, q.have])"); md = next(q[1] for q in w if q[0] == 'wins'); h0 = next(q[2] for q in w if q[0] == 'wins')
            async def joue(mode, js, age):
                await P.evaluate("m => { const L = __ldm; Object.assign(L.settings, { mode: m, players: m === 'dropper' ? 1 : 2, bots: m === 'dropper' ? 0 : 1, format: 'single', botLevel: 'avance', map: L.MODES[m].maps[0], localExtra: [] }); L.startGame(); if (!L.G) throw new Error(JSON.stringify([m, L.NET.role, L.settings.players])); L.G.cd = 0; }", mode); await P.wait_for_timeout(900)
                A.sql(f"update public.tickets set started_at = started_at - interval '{age} seconds' where done_at is null;"); await P.evaluate("js => { const G = __ldm.G; (new Function('G', js))(G); __ldm.endGame('Fin'); }", js); await P.wait_for_timeout(4200)
            await joue(md, "G.elapsed = 100; G.wolf = G.players[1]; G.players[0].wolfTime = 1; G.players[1].wolfTime = 90; G.players[1].hawk = true;", 100); t = await P.inner_text('.qEnd') if await P.locator('.qEnd').count() else ''; check(f'{h0 + 1} / 3' in t, f'fin de partie : le défi se remplit sous les yeux ({md}, {t!r})'); await P.screenshot(path=OUT + '10-defi.png')
            await joue('dropper', "G.elapsed = 34; const p = G.players[0]; p.finished = 33.4; G.finishOrder.push(p);", 33); t = await P.inner_text('#endPts'); check('33,4 s' in t and 'Record de tous les comptes' in t, f'record du Dropper {t!r}'); await P.screenshot(path=OUT + '11-record.png')
            await P.evaluate("__ldm.startGame()"); await P.wait_for_timeout(700); await P.screenshot(path=OUT + '12-dropper.png'); await P.goto(url); await P.wait_for_timeout(2500); await P.evaluate("__ldm.settings.mode = 'dropper'; __ldm.salonChanged()"); await P.wait_for_timeout(500); check('Record 33,4 s' in await P.inner_text('#recLine'), 'record montré au salon'); await P.screenshot(path=OUT + '13-salon.png')
            # un ami m'offre quelque chose, avec un mot à lui
            A.sql(f"insert into public.gifts (from_id, to_id, item, note, msg) values (null, '{uid}', 'a-ski', 1, 'Pour nos parties de luge 🎿'); insert into public.inventory (user_id, item, src) values ('{uid}', 'a-ski', 'gift') on conflict do nothing;"); await P.goto(url); await P.wait_for_selector('[data-rv=unwrap]', timeout=20000)
            await P.wait_for_timeout(700); await P.screenshot(path=OUT + '14-cadeau.png'); await P.wait_for_timeout(1500); await P.screenshot(path=OUT + '15-cadeau.png'); await P.click('[data-rv=unwrap]'); await P.wait_for_timeout(600); await P.screenshot(path=OUT + '16-cadeau.png'); await P.wait_for_timeout(2000); check('luge' in await P.inner_text('#rvTxt') and 'Masque de ski' in await P.inner_text('#rvTxt h2'), 'cadeau reçu : il s’ouvre, avec le mot de l’ami'); await P.screenshot(path=OUT + '17-cadeau.png'); await P.click('[data-rv=next]')
            A.sql("create or replace function public.ldm_today() returns date language sql stable as $$ select date '2026-12-25' $$;"); A.sql("update public.seasons set starts_on = date '2026-12-20', ends_on = date '2027-01-20';"); await P.goto(url); await P.wait_for_selector('.njGift:not([hidden])', timeout=20000); bx = await P.locator('.njGift').bounding_box(); await P.mouse.move(bx['x'] + bx['width'] / 2, bx['y'] + bx['height'] / 2); await P.mouse.down(); await P.wait_for_selector('.njEnd:not([hidden])', timeout=9000); await P.mouse.up(); await P.wait_for_timeout(500)
            check('Clem' in await P.inner_text('.njEnd h1') and A.sql(f"select rank from public.chests where src = 'noel' and user_id = '{uid}';")['data'] == '3', 'matin de Noël : un coffre bathypélagique'); await P.click('.njEnd button'); await P.wait_for_timeout(700); check('bathypélagique' in await P.inner_text('#rvTxt') and await P.locator('[data-rv=open]').count() == 1, 'le coffre s’ouvre dans la foulée')
            await P.goto(url); await P.wait_for_timeout(6000); check(not await P.locator('#noelJ').count(), 'une seule fois par compte')
            # coin du feu, historique, boutique, récap de fin de saison
            await P.evaluate("document.querySelectorAll('#noelJ').forEach(e => e.remove())"); await P.click('#btnFire'); await P.wait_for_timeout(1500); check('0 point' in await P.inner_text('#feuBar'), 'coin du feu : compteur du jour')
            A.sql("update public.fires set next_at = now() - interval '1 second';"); await P.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await P.wait_for_timeout(1300); await P.screenshot(path=OUT + '20-feu.png'); await P.wait_for_timeout(2600); check('0 point' not in await P.inner_text('#feuBar') or A.sql('select coalesce(sum(coral), 0) from public.fires').strip() != '0', f"un lot sort du feu : {await P.inner_text('#feuBar')!r}"); await P.click('#feuBack'); await P.wait_for_timeout(1500)
            await P.click('#btnLeague'); await P.wait_for_timeout(1500); t = await P.inner_text('#histBox'); check('Dropper' in t and '+' in t and 'Revoir' in t, 'historique : parties, points et films'); await P.screenshot(path=OUT + '21-ligue.png'); await P.locator('#histBox').screenshot(path=OUT + '21b-historique.png')
            await P.click('#tabs [data-go=scrShop]'); await P.wait_for_timeout(900); check(await P.is_visible('.pkH'), 'boutique : le pack en tête'); await P.screenshot(path=OUT + '22-boutique.png'); vs = P.viewport_size; await P.set_viewport_size({'width': 390, 'height': 844}); await P.wait_for_timeout(700); await P.screenshot(path=OUT + '22b-boutique.png'); await P.set_viewport_size(vs)
            for i, n in enumerate(('Marin', 'Doudou1', 'Poulette', 'Loupiot')): A.sql(f"insert into auth.users (id, email, raw_user_meta_data) values (gen_random_uuid(), 'r{i}@x.fr', jsonb_build_object('pseudo', '{n}', 'in_league', true)); insert into public.points (user_id, day, mode, pts, games, wins) select id, public.ldm_today(), 'loup', {900 - i * 170}, 20, 9 from public.profiles where pseudo = '{n}' on conflict do nothing;")
            await P.click('#btnLeague'); await P.wait_for_timeout(1200); await P.screenshot(path=OUT + '21-ligue.png'); await P.click('[data-recap]'); await P.wait_for_selector('#scrRecap.on'); await P.click('#rcSkip'); await P.wait_for_timeout(1500); t = await P.inner_text('#rcBox'); check('en cours' in t and 'Marin' in t, 'ligues : la saison jusqu’ici'); await P.screenshot(path=OUT + '22b-saison.png'); await P.click('#rcBox [data-me]'); await P.wait_for_timeout(600); await P.click('#rcBox [data-out]'); await P.wait_for_timeout(900); check(await P.is_visible('#scrLeague'), 'puis retour aux ligues')
            await P.goto(url + '&recap'); await P.wait_for_timeout(9000); await P.screenshot(path=OUT + '23-recap.png'); await P.click('#rcSkip'); await P.wait_for_timeout(1500); await P.screenshot(path=OUT + '24-recap.png'); check('Marin' in await P.inner_text('#rcBox'), 'fin de saison : podium de la ligue'); await P.click('#rcBox [data-me]'); await P.wait_for_timeout(2200); await P.screenshot(path=OUT + '25-recap.png'); check('points gagnés' in await P.inner_text('#rcBox'), 'fin de saison : ta saison en chiffres')
            await b.close()
    finally: fs.terminate(); srv.shutdown()
    print('erreurs de page :', errs[:6]); print('Saison, côté joueur : tout est bon.' if not A.bad and not errs else f'{A.bad} échec(s)'); sys.exit(1 if A.bad or errs else 0)
asyncio.run(main())
