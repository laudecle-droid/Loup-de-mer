"""Test de bout en bout des comptes : le site + un faux Supabase qui exécute tout sur un PostgreSQL local
portant le vrai script supabase/1-schema.sql (base « ldm_test », recréée à chaque fois).
Inscription, pseudo interdit, points d'une partie, anti-triche, ligue, un seul appareil, administration,
suspension et réexamen, pseudos interdits, réglages. Captures dans /tmp/ldm-comptes/.
Usage : python3 tools/accounts_test.py   (il faut PostgreSQL : psql et le compte système postgres)"""
import asyncio, json, os, re, sys, subprocess, time, urllib.request
HERE = os.path.dirname(os.path.abspath(__file__)); ROOT = os.path.dirname(HERE)
sys.path.insert(0, HERE)
from _lib import serve, CHROME
OUT = '/tmp/ldm-comptes/'; os.makedirs(OUT, exist_ok=True)
LIB = re.search(r"SUPA_LIB = '([^']+)'", open(os.path.join(ROOT, 'src/account/config.js')).read()).group(1)
MOCK = open(os.path.join(HERE, 'supa/mock-supabase.js')).read()
CFG = open(os.path.join(ROOT, 'src/account/config.js')).read()
CFG = re.sub(r"SUPA_URL = '[^']*'", "SUPA_URL = 'http://fake.supabase.co'", re.sub(r"SUPA_KEY = '[^']*'", "SUPA_KEY = 'cle'", CFG))
def psql(f, db='ldm_test'):
    subprocess.run(['su', 'postgres', '-c', f'psql -X -q -v ON_ERROR_STOP=1 -d {db} -f {f}'], check=True, capture_output=True)
def fresh_db():
    if subprocess.run(['pg_isready', '-q']).returncode != 0:   # serveur arrêté : on le démarre (Debian, Ubuntu)
        subprocess.run("pg_lsclusters -h | while read v c rest; do pg_ctlcluster $v $c start; done; sleep 2", shell=True, capture_output=True)
    subprocess.run(['su', 'postgres', '-c', 'dropdb --if-exists ldm_test; createdb ldm_test'], check=True, capture_output=True)
    for f in ['supa/emul.sql', '../supabase/1-schema.sql']:
        t = '/tmp/ldm_' + os.path.basename(f); open(t, 'w').write(open(os.path.join(HERE, f)).read()); os.chmod(t, 0o644); psql(t)
def sql(s):
    r = urllib.request.urlopen(urllib.request.Request('http://127.0.0.1:8790/sql', data=json.dumps({'sql': s}).encode(), headers={'Content-Type': 'application/json'}))
    return json.loads(r.read())
bad = 0
def aged(pg):   # la partie a « duré » : le ticket ouvert au départ est vieilli de 3 minutes côté serveur
    return pg.evaluate("async () => await __ldm.G.tk")
def check(ok, what):
    global bad; bad += not ok; print(('OK ' if ok else 'ERR'), what, flush=True)

async def page(b, url, errs, name, vp=(1100, 680), close=True):
    ctx = await b.new_context(viewport={'width': vp[0], 'height': vp[1]}, service_workers='block')
    await ctx.route('**/src/account/config.js*', lambda r: r.fulfill(body=CFG, content_type='text/javascript'))
    await ctx.route(LIB, lambda r: r.fulfill(body=MOCK, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'}))
    pg = await ctx.new_page()
    pg.on('pageerror', lambda e: errs.append(f'{name}: {e}'))
    pg.on('console', lambda m: m.type == 'error' and errs.append(f'{name} console: {m.text}'))
    await pg.goto(url); await pg.wait_for_function("__ldm.ACC.state === 'ready'", timeout=15000)
    await pg.wait_for_timeout(300)
    # remplissage automatique du navigateur : fausses frappes sans touche (e.code vide), fenêtre ouverte ou non
    await pg.evaluate("() => { for (const t of ['keydown', 'keyup']) { dispatchEvent(new KeyboardEvent(t, {})); dispatchEvent(new Event(t)); } }")
    if close and await pg.is_visible('#modal .welcome'): await pg.click('#wGuest')   # accueil de la première visite
    await pg.evaluate("() => { for (const t of ['keydown', 'keyup']) { dispatchEvent(new KeyboardEvent(t, {})); dispatchEvent(new Event(t)); } }")
    return pg

async def signup(pg, email, pseudo):
    await pg.click('#btnAcc'); await pg.click('#modal .seg button[data-t=signup]')
    await pg.fill('#aMail', email); await pg.fill('#aPw', 'motdepasse1'); await pg.fill('#aPs', pseudo); await pg.check('#aTerms')
    await pg.click('#aGo'); await pg.wait_for_timeout(1500)

async def main():
    from playwright.async_api import async_playwright
    srv, url = serve(); url += '?net=local'   # jeu en ligne sans Internet (salon de l'accueil)
    fresh_db()
    fs = subprocess.Popen(['python3', os.path.join(HERE, 'supa/fake_server.py'), '8790', 'ldm_test']); time.sleep(0.8)
    errs = []
    try:
        async with async_playwright() as p:
            b = await (p.chromium.launch(executable_path=CHROME, args=['--no-sandbox']) if CHROME else p.chromium.launch())
            # première visite : l'accueil propose compte ou invité ; en invité, une partie ne rapporte rien
            G0 = await page(b, url, errs, 'G', close=False)
            check(await G0.is_visible('#modal .welcome'), 'accueil de la première visite')
            await G0.screenshot(path=OUT + '0-accueil.png')
            await G0.click('#wGuest'); await G0.wait_for_timeout(200)
            check('Se connecter' in await G0.inner_text('#btnAcc'), 'invité : bouton « ' + await G0.inner_text('#btnAcc') + ' »')
            await G0.evaluate("""() => { const L = __ldm; Object.assign(L.settings, { mode: 'zone', players: 2, bots: 1, botLevel: 'avance', format: 'single' }); L.startGame();
              L.G.cd = 0; L.step(1/120); L.G.elapsed = 90; L.endGame('Fin !'); }""")
            await G0.wait_for_timeout(3000)
            check('invité' in await G0.inner_text('#endPts'), 'fin de partie en invité : ' + await G0.inner_text('#endPts'))
            await G0.reload(); await G0.wait_for_function("__ldm.ACC.state === 'ready'"); await G0.wait_for_timeout(400)
            check(not await G0.is_visible('#modal .welcome'), 'accueil pas reproposé à l’invité')
            # retour d'un lien (confirmation d'e-mail ou Google) : ?code= dans l'adresse, nettoyée sans erreur
            L0 = await page(b, url + '&code=abc123', errs, 'L', close=False)
            check('Lien ouvert' in (await L0.inner_text('#modal') if await L0.is_visible('#modal') else '') and 'code=' not in L0.url, 'retour d’un lien : adresse nettoyée, invitation à se connecter')
            A = await page(b, url, errs, 'A')
            await A.click('#btnAcc'); await A.wait_for_timeout(300); await A.screenshot(path=OUT + '1-connexion.png')
            await A.click('#modal .seg button[data-t=signup]'); await A.wait_for_timeout(200); await A.screenshot(path=OUT + '2-inscription.png')
            await A.click('#modal .mX')
            # pseudo interdit puis bon pseudo
            await signup(A, 'clement@exemple.fr', 'C0nnard')
            check('pas autorisé' in await A.inner_text('#aMsg'), 'pseudo interdit refusé : ' + await A.inner_text('#aMsg'))
            await A.fill('#aPs', 'Clément'); await A.click('#aGo'); await A.wait_for_timeout(2000)
            check('Clément' in await A.inner_text('#btnAcc'), 'connecté : bouton « ' + await A.inner_text('#btnAcc') + ' »')
            await A.wait_for_selector('#pPrivL:not([hidden])'); await A.check('#pPriv'); await A.wait_for_timeout(600)
            check(sql("select private from public.profiles where pseudo = 'Clément';")['data'] == 't', 'compte privé activé depuis la fiche')
            await A.screenshot(path=OUT + '3-fiche.png')
            await A.uncheck('#pPriv'); await A.wait_for_timeout(500)
            await A.evaluate("document.querySelector('#modal .mX') && document.querySelector('#modal .mX').click()")
            await A.wait_for_timeout(1200)
            check(await A.is_visible('#scrOnline') and await A.evaluate("__ldm.NET.role === 'host' && __ldm.NET.lobby[0].name === 'Clément'"), 'connecté : l’accueil est son salon, ouvert à son nom')
            await A.screenshot(path=OUT + '3b-salon-accueil.png')
            check('Lancer' in await A.inner_text('#btnReady') and 'Clément' in await A.inner_text('#onLocal'), 'salon sans ami : « Lancer la partie », J1 au nom du compte')
            # une partie : 2 min, contre 3 bots impossibles, gagnée
            await A.evaluate("""() => { const L = __ldm; Object.assign(L.settings, { mode: 'loup', map: 'favelas', players: 4, bots: 3, botLevel: 'impossible', format: 'single' }); L.startGame();
              L.G.cd = 0; L.step(1/120); }""")
            tk = await aged(A); check(bool(tk), 'ticket de partie ouvert par le serveur')
            sql("update public.tickets set started_at = started_at - interval '3 minutes';")
            await A.evaluate("""() => { const L = __ldm; L.G.elapsed = 125; L.G.wolf = L.G.players[1]; L.G.players[0].tags = 2; L.G.players[0].wolfTime = 0; for (const p of L.G.players.slice(1)) p.wolfTime = 30; L.endGame('Fin !'); }""")
            await A.wait_for_timeout(3000)
            pts = await A.inner_text('#endPts')
            # (2 touches × 2 + 5 pas loup + 10 le moins longtemps) × 1 (bots Impossible) × 1,2 (4 joueurs) = 22,8
            check('+22,8' in pts and '2 touches' in pts and 'pas loup' in pts and '4 joueurs' in pts, 'points de fin de partie détaillés : ' + pts)
            await A.screenshot(path=OUT + '4-fin.png')
            # deuxième partie tout de suite : refusée (anti-triche)
            await A.evaluate("""() => { const L = __ldm; L.startGame(); L.G.cd = 0; L.step(1/120); L.G.elapsed = 125; L.endGame('Fin !'); }""")
            await A.wait_for_timeout(3000)
            check('trop courte' in await A.inner_text('#endPts') and 'de ligue' not in await A.inner_text('#endPts'), 'partie relancée aussitôt : ' + await A.inner_text('#endPts'))
            # ligues
            await A.evaluate("__ldm.settings.demo = false"); await A.click('#btnMenu'); await A.wait_for_timeout(300)
            await A.click('#btnLeague'); await A.wait_for_timeout(1200)
            check('Clément' in await A.inner_text('#lgBox'), 'Clément dans la ligue de la semaine')
            await A.screenshot(path=OUT + '5-ligue.png')
            await A.click('#lgBox .seg button[data-p=month]'); await A.wait_for_timeout(800)
            await A.click('#tabs [data-go=scrOnline]')
            # Clément devient administrateur
            sql("update public.profiles set role = 'admin' where pseudo = 'Clément';")
            await A.reload(); await A.wait_for_function("__ldm.ACC.state === 'ready' && __ldm.ACC.prof", timeout=15000)
            await A.click('#btnAcc'); await A.wait_for_timeout(800)
            check(await A.is_visible('#pAdm'), 'bouton Administration visible')
            await A.screenshot(path=OUT + '6-fiche-admin.png')
            await A.click('#pAdm'); await A.wait_for_timeout(1500); await A.screenshot(path=OUT + '7-admin-stats.png')
            # deux autres joueurs : Léa (B), puis Léa se connecte sur un autre appareil (C)
            B = await page(b, url, errs, 'B')
            await signup(B, 'lea@exemple.fr', 'Léa')
            check('Léa' in await B.inner_text('#btnAcc'), 'Léa connectée sur B')
            C = await page(b, url, errs, 'C')
            await C.click('#btnAcc'); await C.fill('#aMail', 'lea@exemple.fr'); await C.fill('#aPw', 'motdepasse1'); await C.click('#aGo'); await C.wait_for_timeout(1500)
            check('Léa' in await C.inner_text('#btnAcc'), 'Léa connectée sur C')
            await B.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await B.wait_for_timeout(1200)
            note = await B.inner_text('#modal') if await B.is_visible('#modal') else ''
            check('autre appareil' in note and 'Se connecter' in await B.inner_text('#btnAcc'), 'B déconnecté (un seul appareil)')
            await B.screenshot(path=OUT + '8-deconnecte.png')
            # même écran : Léa (connectée sur C) prend un code et rejoint la place J2 chez Clément (A)
            if not await C.is_visible('#pSeat'): await C.click('#btnAcc'); await C.wait_for_timeout(600)
            await C.click('#pSeat'); await C.wait_for_timeout(1200)
            code = (await C.inner_text('.bigCode')).replace(' ', '')
            check(len(code) == 6 and code.isdigit(), 'code de place affiché sur le téléphone : ' + code)
            await C.screenshot(path=OUT + '8b-code.png'); await C.click('#modal .mX')
            await A.click('#btnAdBack'); await A.wait_for_timeout(300)
            await A.evaluate("() => { Object.assign(__ldm.settings, { mode: 'zone', bots: 1, botLevel: 'avance', format: 'single', localExtra: ['', ''] }); __ldm.salonChanged(); }")   # 3 joueurs sur cet écran + 1 bot
            await A.wait_for_timeout(500)
            check('ton compte' in await A.inner_text('#onLocal'), 'J1 = le compte de l’écran')
            await A.click('#dkPl .dk'); await A.click('[data-seat="1"]'); await A.fill('#stI', '000000'); await A.click('#stF button'); await A.wait_for_timeout(800)
            check('inconnu' in await A.inner_text('#stM'), 'mauvais code refusé')
            await A.fill('#stI', code); await A.click('#stF button'); await A.wait_for_timeout(1000)
            check('Léa' in await A.inner_text('#onLocal'), 'Léa a rejoint la place J2')
            await A.screenshot(path=OUT + '8c-places.png')
            sql("update public.tickets set started_at = started_at - interval '1 hour';")
            await A.evaluate("""() => { const L = __ldm; L.startGame(); L.G.cd = 0; L.step(1/120); }""")
            await aged(A); sql("update public.tickets set started_at = started_at - interval '3 minutes';")
            check(sql("select count(*) from public.ticket_players where how = 'seat';")['data'] == '1', 'Léa inscrite sur le ticket par l’écran (place J2)')
            await A.evaluate("""() => { const L = __ldm; L.G.elapsed = 100; L.endGame('Fin !'); }""")
            await A.wait_for_timeout(3500)
            ep = await A.inner_text('#endPts')
            check('Clément' in ep and 'Léa' in ep, 'points pour Clément et Léa : ' + ep)
            check('Léa' in await A.inner_text('#ranks'), 'Léa nommée dans le classement de fin')
            check(float(sql("select coalesce(sum(pts),0) from public.points p join public.profiles f on f.id = p.user_id where f.pseudo = 'Léa';")['data']) > 0, 'points de Léa sur son compte')
            await A.click('#btnMenu'); await A.wait_for_timeout(300)
            await A.click('#btnAcc'); await A.wait_for_timeout(600); await A.click('#pAdm'); await A.wait_for_timeout(1200)
            # l'admin suspend Léa
            await A.click('#adTabs button[data-t=users]'); await A.wait_for_timeout(1200)
            await A.screenshot(path=OUT + '9-admin-joueurs.png')
            await A.click('#adList .adU:has-text("Léa")'); await A.wait_for_timeout(1200)
            await A.fill('#mdM', 'Pseudo trompeur et points suspects.'); await A.select_option('#mdC', 'cheat')
            await A.click('[data-a=ban]'); await A.click('[data-a=ban]'); await A.wait_for_timeout(1200)
            await A.screenshot(path=OUT + '10-admin-joueur.png')
            await C.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await C.wait_for_timeout(1500)
            check(await C.is_visible('#banScr'), 'écran de suspension chez Léa')
            await C.fill('#apT', 'Je n’ai pas triché, je jouais avec mon frère sur le même écran.'); await C.click('#apF button[type=submit]'); await C.wait_for_timeout(1200)
            check('en cours d’examen' in await C.inner_text('#banScr'), 'demande de réexamen envoyée')
            await C.screenshot(path=OUT + '11-suspendu.png')
            await A.click('#adTabs button[data-t=appeals]'); await A.wait_for_timeout(1000)
            await A.screenshot(path=OUT + '12-admin-reexamen.png')
            await A.fill('textarea[id^=apR]', 'D’accord, la suspension est levée.'); await A.click('[data-a=ayes]'); await A.wait_for_timeout(1000)
            await C.evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await C.wait_for_timeout(1500)
            check(not await C.is_visible('#banScr'), 'suspension levée chez Léa')
            # pseudos interdits
            await A.click('#adTabs button[data-t=words]'); await A.wait_for_timeout(1000)
            await A.fill('#wW', 'lea'); await A.check('#wE'); await A.click('[data-a=addWord]'); await A.wait_for_timeout(1200)
            check('Léa' in await A.inner_text('#adBox'), 'pseudo existant signalé après ajout du mot')
            await A.screenshot(path=OUT + '13-admin-mots.png')
            await A.click('#adTabs button[data-t=league]'); await A.wait_for_timeout(1000)
            await A.fill('#lsDay', '250'); await A.fill('#lsR_loup_touch', '4'); await A.click('[data-a=saveLeague]'); await A.wait_for_timeout(1000)
            check(sql('select daily_cap from public.league_settings;')['data'] == '250' and sql("select public.ldm_bar()->>'loup_touch';")['data'] == '4', 'réglages des ligues et barème enregistrés')
            check(sql("select count(*) from public.games where user_id is null and mode = 'zone';")['data'] == '1', 'partie d’invité comptée (anonyme) dans les statistiques')
            await A.screenshot(path=OUT + '14-admin-ligues.png')
            await A.click('#adTabs button[data-t=stats]'); await A.wait_for_timeout(1500)
            check('Loup' in await A.inner_text('#adBox'), 'statistiques par mode')
            await A.screenshot(path=OUT + '7-admin-stats.png', full_page=True)
            # jeu en ligne : le pseudo du compte remplace le nom
            await A.click('#btnAdBack'); await A.wait_for_timeout(300)
            if await A.is_visible('#btnOnline'): await A.click('#btnOnline'); await A.wait_for_timeout(1200)   # « ‹ Mon salon »
            check(await A.is_visible('#scrOnline') and await A.evaluate("__ldm.NET.lobby[0] && __ldm.NET.lobby[0].name === 'Clément'"), 'retour au salon, au nom du compte')
            # Léa (sur C), connectée aussi : son accueil est son propre salon, avec « Rejoindre un ami »
            await C.evaluate("document.querySelector('#modal .mX') && document.querySelector('#modal .mX').click()")
            await C.wait_for_timeout(800)
            check(await C.is_visible('#scrOnline') and await C.is_visible('#btnFriends') and await C.evaluate("__ldm.NET.role === 'host'"), 'accueil de Léa : son salon')
            await C.screenshot(path=OUT + '16-salon-lea.png')
            # en ligne avec deux comptes (deux onglets du même navigateur) : points vérifiés pour les deux
            ctx2 = await b.new_context(viewport={'width': 1100, 'height': 680}, service_workers='block')
            await ctx2.route('**/src/account/config.js*', lambda r: r.fulfill(body=CFG, content_type='text/javascript'))
            await ctx2.route(LIB, lambda r: r.fulfill(body=MOCK, content_type='text/javascript', headers={'Access-Control-Allow-Origin': '*'}))
            O = {}
            # les deux onglets ouverts avant les connexions : chacun garde son propre salon (sinon le 2e reprendrait celui du 1er)
            for k in ('a', 'c'):
                pg = await ctx2.new_page(); pg.on('pageerror', lambda e, k=k: errs.append(f'O{k}: {e}'))
                await pg.goto(url + '&mk=' + k); await pg.wait_for_function("__ldm.ACC.state === 'ready'", timeout=15000)
                if await pg.is_visible('#modal .welcome'): await pg.click('#wGuest')
                O[k] = pg
            for k, mail in (('a', 'clement@exemple.fr'), ('c', 'lea@exemple.fr')):
                pg = O[k]
                if not await pg.is_visible('#aMail'): await pg.click('#btnAcc'); await pg.wait_for_timeout(300)
                await pg.fill('#aMail', mail); await pg.fill('#aPw', 'motdepasse1'); await pg.click('#aGo'); await pg.wait_for_timeout(1800)
                await pg.evaluate("document.querySelector('#modal .mX') && document.querySelector('#modal .mX').click()"); await pg.wait_for_timeout(800)
            # amis : Léa demande Clément (sans l'accent), il accepte ; chacun voit l'autre en ligne, puis Clément l'invite
            c, a = O['c'], O['a']
            await c.click('#btnFriends'); await c.fill('#frPseudo', 'personne'); await c.click('#frAdd button'); await c.wait_for_timeout(700)
            check('Aucun joueur' in await c.inner_text('#frMsg'), 'amis : pseudo inconnu signalé')
            await c.fill('#frPseudo', 'clement'); await c.click('#frAdd button'); await c.wait_for_timeout(700)
            check('envoyée' in await c.inner_text('#frMsg'), 'amis : demande envoyée')
            await a.click('#btnFriends'); await a.wait_for_timeout(900)
            check('te demande en ami' in await a.inner_text('#frBox') and await a.is_visible('#frBadge'), 'amis : demande reçue, pastille sur l’onglet')
            await a.screenshot(path=OUT + '21-demande.png')
            await a.click('[data-f=yes]'); await a.wait_for_timeout(900)
            check('Dans un salon' in await a.inner_text('#frBox'), 'amis : Léa en ligne, dans son salon')
            await a.screenshot(path=OUT + '22-amis.png')
            await a.click('[data-f=invite]'); await a.wait_for_timeout(900)
            check('Invitation envoyée' in await a.inner_text('#frMsg'), 'amis : invitation envoyée')
            await c.click('#tabs [data-go=scrOnline]'); await c.click('#btnFriends'); await c.wait_for_timeout(900)
            check(await c.is_visible('.toast') and 'invite' in await c.inner_text('.toast'), 'amis : invitation reçue')
            await c.screenshot(path=OUT + '23-invitation.png')
            await c.click('.toast .big'); await c.wait_for_timeout(1500)
            check(await c.evaluate("__ldm.NET.role") == 'client' and await c.is_visible('#btnReady'), 'amis : « Rejoindre » mène dans le salon de Clément')
            await c.click('#btnLeave'); await c.wait_for_timeout(1500)
            code = await a.inner_text('#onCodeShow'); await a.click('#tabs [data-go=scrOnline]'); await c.click('#btnFriends')
            await O['c'].fill('#onCode', code); await O['c'].click('#btnJoin'); await O['c'].wait_for_timeout(1200)
            for k in ('a', 'c'): await O[k].evaluate("() => { __ldm.settings.localExtra = []; __ldm.salonChanged(); }")
            await O['a'].evaluate("() => { Object.assign(__ldm.settings, { mode: 'zone', bots: 0, format: 'single' }); __ldm.salonChanged(); }"); await O['a'].wait_for_timeout(300)
            sql("update public.tickets set started_at = started_at - interval '1 hour';")
            await O['a'].click('#btnReady'); await O['c'].click('#btnReady'); await O['a'].wait_for_timeout(3800)
            await O['a'].evaluate("__ldm.G.cd = 0.01"); await O['a'].wait_for_timeout(1500)
            check(bool(await aged(O['a'])) and bool(await O['c'].evaluate("async () => __ldm.G && __ldm.G.tk && await __ldm.G.tk")), 'en ligne : ticket de l’hôte, l’invité inscrit')
            sql("update public.tickets set started_at = started_at - interval '3 minutes';")
            await O['a'].evaluate("__ldm.G.elapsed = 150; __ldm.G.players[1].hp = 2; __ldm.endGame('Fin !')"); await O['a'].wait_for_timeout(5000)
            pa, pc = await O['a'].inner_text('#endPts'), await O['c'].inner_text('#endPts')
            check('point' in pa and 'dernier debout' in pa and 'point' in pc and 'annulée' not in pc, f'points en ligne : hôte « {pa} » · invité « {pc} »')
            check(sql("select count(*) from public.ticket_players where detail->>'verified' = 'true';")['data'] == '2', 'partie vérifiée par le serveur (2 comptes, 2 appareils)')
            await O['c'].screenshot(path=OUT + '17-fin-en-ligne.png')
            # suggestion depuis Paramètres, traitée par l'admin : notification chez Léa
            await O['c'].click('#btnAgain'); await O['c'].wait_for_timeout(500); await O['c'].evaluate("document.getElementById('btnCfg').click()"); await O['c'].wait_for_timeout(300); await O['c'].click('#btnSugg'); await O['c'].wait_for_timeout(300)
            await O['c'].fill('#sgT', 'Une carte de Noël pour le Dropper, ce serait top !'); await O['c'].click('#sgF button[type=submit]'); await O['c'].wait_for_timeout(1000)
            check('Merci' in await O['c'].inner_text('#modal'), 'suggestion envoyée depuis Paramètres')
            await O['c'].screenshot(path=OUT + '18-suggestion.png')
            await O['c'].evaluate("document.querySelector('#modal .mX') && document.querySelector('#modal .mX').click()")
            await O['a'].evaluate("__ldm.openAdmin && __ldm.openAdmin()"); await O['a'].wait_for_timeout(800)
            if not await O['a'].is_visible('#scrAdmin'):
                await O['a'].click('#btnMenu'); await O['a'].wait_for_timeout(300); await O['a'].click('#btnAcc'); await O['a'].wait_for_timeout(600); await O['a'].click('#pAdm'); await O['a'].wait_for_timeout(1000)
            await O['a'].click('#adTabs button[data-t=sugg]'); await O['a'].wait_for_timeout(1000)
            check('Dropper' in await O['a'].inner_text('#adBox'), 'l’admin voit la suggestion')
            await O['a'].fill('textarea[id^=sgR]', 'Bonne idée : elle arrive avec le Dropper neige !'); await O['a'].click('[data-a=sdone]'); await O['a'].wait_for_timeout(1000)
            await O['a'].screenshot(path=OUT + '19-admin-suggestions.png')
            await O['c'].evaluate("document.dispatchEvent(new Event('visibilitychange'))"); await O['c'].wait_for_timeout(1500)
            check(await O['c'].is_visible('#notif') and 'Dropper neige' in await O['c'].inner_text('#notif'), 'notification « suggestion traitée » chez Léa')
            await O['c'].screenshot(path=OUT + '20-notification.png')
            await O['c'].click('#notif button'); await O['c'].wait_for_timeout(800)
            check(not await O['c'].is_visible('#notif') and sql("select count(*) from public.suggestions where seen_at is not null;")['data'] == '1', 'notification fermée et marquée vue')
            # téléphone
            P = await page(b, url, errs, 'P', (740, 360))
            await P.click('#btnAcc'); await P.wait_for_timeout(300); await P.screenshot(path=OUT + '15-telephone.png')
            await b.close()
    finally:
        fs.terminate(); srv.shutdown()
    print('erreurs de page :', errs[:8])
    print('Tout est bon.' if not bad and not errs else f'{bad} échec(s)')
    sys.exit(1 if bad or errs else 0)
if __name__ == "__main__": asyncio.run(main())
