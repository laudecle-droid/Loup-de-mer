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
            check('Invité' in await G0.inner_text('#btnAcc'), 'invité : bouton « ' + await G0.inner_text('#btnAcc') + ' »')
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
            await A.screenshot(path=OUT + '3-fiche.png')
            await A.evaluate("document.querySelector('#modal .mX') && document.querySelector('#modal .mX').click()")
            await A.wait_for_timeout(1200)
            check(await A.is_visible('#scrOnline.home') and await A.evaluate("__ldm.NET.role === 'host' && __ldm.NET.lobby[0].name === 'Clément'"), 'connecté : l’accueil est son salon, ouvert à son nom')
            await A.screenshot(path=OUT + '3b-salon-accueil.png')
            await A.click('#btnLocal'); await A.wait_for_timeout(400)
            check(await A.is_visible('#scrMenu') and await A.evaluate("__ldm.NET.role === null"), '« Jouer sur cet écran » : menu habituel')
            # une partie : 2 min, contre 3 bots impossibles, gagnée
            await A.evaluate("""() => { const L = __ldm; Object.assign(L.settings, { mode: 'loup', map: 'favelas', players: 4, bots: 3, botLevel: 'impossible', format: 'single' }); L.startGame();
              L.G.cd = 0; L.step(1/120); L.G.elapsed = 125; L.G.players[0].wolfTime = 0; for (const p of L.G.players.slice(1)) p.wolfTime = 30; L.endGame('Fin !'); }""")
            await A.wait_for_timeout(3000)
            pts = await A.inner_text('#endPts')
            check('+40' in pts, 'points de fin de partie : ' + pts)
            await A.screenshot(path=OUT + '4-fin.png')
            # deuxième partie tout de suite : refusée (anti-triche)
            await A.evaluate("""() => { const L = __ldm; L.startGame(); L.G.cd = 0; L.step(1/120); L.G.elapsed = 125; L.endGame('Fin !'); }""")
            await A.wait_for_timeout(3000)
            check('rapprochées' in await A.inner_text('#endPts') and 'de ligue' not in await A.inner_text('#endPts'), 'partie trop rapprochée : ' + await A.inner_text('#endPts'))
            # ligues
            await A.evaluate("__ldm.settings.demo = false"); await A.click('#btnMenu'); await A.wait_for_timeout(300)
            await A.click('#btnLeague'); await A.wait_for_timeout(1200)
            check('Clément' in await A.inner_text('#lgBox'), 'Clément dans la ligue de la semaine')
            await A.screenshot(path=OUT + '5-ligue.png')
            await A.click('#lgBox .seg button[data-p=month]'); await A.wait_for_timeout(800)
            await A.click('#btnLgBack')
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
            if await A.is_visible('#btnLocal'): await A.click('#btnLocal'); await A.wait_for_timeout(300)
            await A.evaluate("Object.assign(__ldm.settings, { mode: 'zone', players: 3, bots: 1, botLevel: 'avance', format: 'single' })")
            await A.click('#btnNext'); await A.wait_for_timeout(500)
            check('ton compte' in await A.inner_text('#cards'), 'J1 = le compte de l’écran')
            await A.click('[data-seat="1"]'); await A.fill('#stI', '000000'); await A.click('#stF button'); await A.wait_for_timeout(800)
            check('inconnu' in await A.inner_text('#stM'), 'mauvais code refusé')
            await A.fill('#stI', code); await A.click('#stF button'); await A.wait_for_timeout(1000)
            check('Léa' in await A.inner_text('#cards'), 'Léa a rejoint la place J2')
            await A.screenshot(path=OUT + '8c-places.png')
            sql("update public.profiles set last_game = now() - interval '1 hour';")
            await A.evaluate("""() => { const L = __ldm; L.startGame(); L.G.cd = 0; L.step(1/120); L.G.elapsed = 100; L.endGame('Fin !'); }""")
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
            await A.fill('#lsDay', '250'); await A.click('[data-a=saveLeague]'); await A.wait_for_timeout(1000)
            check(sql('select daily_cap from public.league_settings;')['data'] == '250', 'réglages des ligues enregistrés')
            check(sql("select count(*) from public.games where user_id is null and mode = 'zone';")['data'] == '1', 'partie d’invité comptée (anonyme) dans les statistiques')
            await A.screenshot(path=OUT + '14-admin-ligues.png')
            await A.click('#adTabs button[data-t=stats]'); await A.wait_for_timeout(1500)
            check('Loup' in await A.inner_text('#adBox'), 'statistiques par mode')
            await A.screenshot(path=OUT + '7-admin-stats.png', full_page=True)
            # jeu en ligne : le pseudo du compte remplace le nom
            await A.click('#btnAdBack'); await A.wait_for_timeout(300)
            if await A.is_visible('#btnOnline'): await A.click('#btnOnline'); await A.wait_for_timeout(1200)   # « ‹ Mon salon »
            check(await A.is_visible('#scrOnline.home') and await A.evaluate("__ldm.NET.lobby[0] && __ldm.NET.lobby[0].name === 'Clément'"), 'retour au salon, au nom du compte')
            # Léa (sur C), connectée aussi : son accueil est son propre salon, avec « Rejoindre un ami »
            await C.evaluate("document.querySelector('#modal .mX') && document.querySelector('#modal .mX').click()")
            await C.wait_for_timeout(800)
            check(await C.is_visible('#scrOnline.home') and await C.is_visible('#onCode2'), 'accueil de Léa : son salon')
            await C.screenshot(path=OUT + '16-salon-lea.png')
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
