#!/usr/bin/env python3
"""Saison : coraux, pass, boutique, coffres et tenues, directement contre la base (vrais scripts SQL sur PostgreSQL local). Usage : python3 tools/season_test.py"""
import os, sys, json, uuid, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, 'supa'))
import fake_server as F
F.DB = 'ldm_t5'; S = f'{HERE}/../supabase'
subprocess.run(f"cp {HERE}/supa/emul.sql /tmp/e5.sql; cp {S}/1-schema.sql /tmp/s5.sql; cp {S}/3-saisons.sql /tmp/t5.sql; cp {S}/4-defis.sql /tmp/u5.sql; chmod 644 /tmp/?5.sql; su postgres -c 'dropdb --if-exists ldm_t5; createdb ldm_t5; for f in e s t t u u; do psql -X -q -v ON_ERROR_STOP=1 -d ldm_t5 -f /tmp/${{f}}5.sql >/dev/null || exit 1; done'", shell=True, check=True)
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
sql = lambda s: F.run(s)[0]
def user(n):
    d, _ = F.signup({'email': n + '@x.fr', 'password': 'x', 'data': {'pseudo': n, 'in_league': True}}); uid, sid = d['user']['id'], str(uuid.uuid4())
    F.run(f"update public.profiles set pseudo = {F.q(n)}, session_id = {F.q(sid)} where id = {F.q(uid)};"); return {'sub': uid, 'session_id': sid, 'role': 'authenticated'}
rpc = lambda c, fn, **a: F.do_rpc(fn, a, c)[0]
pts = lambda c, n, day='public.ldm_today()': F.run(f"insert into public.points (user_id, day, mode, pts, wins) values ({F.q(c['sub'])}, {day}, 'loup', {n}, 1) on conflict (user_id, day, mode) do update set pts = excluded.pts;")
# la saison est placée autour d'aujourd'hui, pour que le test marche toute l'année
F.run("update public.seasons set starts_on = public.ldm_today() - 40, ends_on = public.ldm_today() + 5;")
A, B, C = user('Alice'), user('Bob'), user('Chloe')
m = rpc(A, 'my_season'); ok(m['coral'] == 100 and m['items'] == [] and m['worn'] == {} and not m['season']['pass'], 'compte neuf : 100 coraux, casier vide, pas de pass')
ok(rpc(A, 'my_season')['coral'] == 100, 'les 100 coraux ne sont offerts qu’une fois')
# achats
ok(rpc(A, 'claim_level', p_n=1)['error'] == 'pass', 'palier réclamé sans le pass : refusé')
r = rpc(A, 'buy_item', p_id='s-epices'); ok(r['coral'] == 50 and r['gift'][0]['i'] == 's-epices', 'achat à 50 : il reste 50')
ok(rpc(A, 'buy_item', p_id='s-epices')['error'] == 'owned', 'même objet deux fois : refusé')
ok(rpc(A, 'buy_item', p_id='a-couronne')['error'] == 'coral' and rpc(A, 'buy_pass')['error'] == 'coral', 'pas assez de coraux : refusé')
for i, t in (('s-bonhomme', 'objet du pass'), ('a-berger', 'objet de coffre'), ('zz', 'objet inconnu')): ok(rpc(A, 'buy_item', p_id=i)['error'] == 'unknown', f'{t} demandé à la boutique : refusé')
ok(sql(f"select coral from public.wallets where user_id = {F.q(A['sub'])}") == '50', 'les refus ne coûtent rien')
# pass et paliers : les points gagnés avant l'achat comptent
pts(B, 250); r = rpc(B, 'buy_pass'); ok(r['coral'] == 0, 'pass à 100 coraux'); ok(rpc(B, 'buy_pass')['error'] == 'owned', 'pass deux fois : refusé')
r = rpc(B, 'claim_level', p_n=1); ok(len(r['gift']) == 9, 'palier 1 : les trois personnages et les six couleurs')
ok(rpc(B, 'claim_level', p_n=2)['gift'][0]['i'] == 'a-bonnet' and rpc(B, 'claim_level', p_n=3)['coral'] == 10, 'points d’avant l’achat comptés : paliers 2 et 3')
ok(rpc(B, 'claim_level', p_n=3)['error'] == 'owned', 'palier réclamé deux fois : refusé'); ok(rpc(B, 'claim_level', p_n=4)['error'] == 'points' and rpc(B, 'claim_level', p_n=0)['error'] == 'unknown', 'palier pas atteint, palier 0 : refusés')
pts(B, 3599); ok(rpc(B, 'claim_level', p_n=30)['error'] == 'points', 'palier 30 à 3599 points : refusé')
pts(B, 4300); got = [rpc(B, 'claim_level', p_n=n) for n in range(4, 36)]; m = rpc(B, 'my_season')
ok(all('gift' in g for g in got[:-1]) and got[-1]['error'] == 'points', 'paliers 4 à 34 donnés à 4300 points (3800, 4000, puis tous les 120), le 35e refusé')
ok(m['coral'] == 110 and len(m['chests']) == 5, f"pass fini : 100 coraux rendus, et 10 des paliers d’après (il en a {m['coral']}), 5 coffres")
# coffres
F.run(f"insert into public.chests (user_id, season, rank, src) select {F.q(B['sub'])}, 1, 4, 'test' from generate_series(1, 40);")
ids = [c['id'] for c in rpc(B, 'my_season')['chests']]; ok(rpc(A, 'open_chest', p_id=ids[0])['error'] == 'unknown', 'coffre d’un autre : refusé')
before, seen, dup, coral = set(rpc(B, 'my_season')['items']), [], [], 0
for i in ids:
    r = rpc(B, 'open_chest', p_id=i)
    for k, e in enumerate(r['loot']):
        if 'c' in e: coral += 1
        elif e['dup']: dup.append((i, k))
        else: seen.append(e['i'])
srcs = set(sql("select string_agg(distinct src, ',') from public.items where id = any('{%s}')" % ','.join(seen)).split(','))
ok(srcs == {'chest'} and len(seen) == len(set(seen)) and not before & set(seen), f'{len(ids)} coffres : {len(seen)} objets tous différents, jamais du pass ni de la boutique, {coral} fois des coraux')
ok(rpc(B, 'open_chest', p_id=ids[0])['error'] == 'owned', 'coffre ouvert deux fois : refusé'); ok(rpc(B, 'swap_loot', p_id=ids[0], p_k=9)['error'] == 'unknown', 'échange d’un élément qui n’existe pas : refusé')
i, k = dup[0]; r = rpc(B, 'swap_loot', p_id=i, p_k=k); ok('loot' in r and not r['loot'].get('dup'), 'doublon échangé'); ok(rpc(B, 'swap_loot', p_id=i, p_k=k)['error'] == 'unknown', 'échangé deux fois : refusé')
# chances annoncées
F.run(f"delete from public.inventory where user_id = {F.q(C['sub'])};"); rpc(C, 'my_season'); F.run(f"insert into public.chests (user_id, season, rank, src) select {F.q(C['sub'])}, 1, 2, 'test' from generate_series(1, 400);")
n = {}
for c in rpc(C, 'my_season')['chests']:
    e = rpc(C, 'open_chest', p_id=c['id'])['loot'][0]; q = 0 if 'c' in e else int(sql(f"select rar from public.items where id = {F.q(e['i'])}")); n[q] = n.get(q, 0) + 1
ok(55 < n[0] < 110 and 100 < n[1] < 190 and n.get(5, 0) < 8, f'400 coffres turquoise : raretés proches des chances annoncées {dict(sorted(n.items()))}')
# tenues
w = rpc(A, 'save_outfit', p_worn={'body': 's-epices', 'head': 'a-couronne', 'face': 's-epices', 'zz': 1}, p_sets=[{'body': 's-epices'}, None, {'head': 'a-berger'}])
ok(w['worn'] == {'body': 's-epices'} and w['sets'] == [{'body': 's-epices'}, None, {}], 'tenue : objets non possédés ou mal placés retirés')
tag = rpc(A, 'my_season')['tag']; ok(rpc(None, 'worn_by', p_tags=[tag])[tag]['body'] == 's-epices' and rpc(None, 'worn_by', p_tags=[str(uuid.uuid4())]) == {}, 'tenue des autres : par étiquette, rien sinon')
# ligue : podium de la semaine passée, une seule fois
for c, v in ((A, 50), (B, 80), (C, 20)): pts(c, v, "date_trunc('week', public.ldm_today())::date - 3")
a0 = {c['sub']: int(sql(f"select coral from public.wallets where user_id = {F.q(c['sub'])}")) for c in (A, B, C)}
F.run("delete from public.league_paid;"); rpc(A, 'my_season'); rpc(B, 'my_season')
wk = [int(sql(f"select coalesce(sum(delta), 0) from public.coral_log where user_id = {F.q(c['sub'])} and why = 'league' and ref like 'week%'")) for c in (B, A, C)]; ok(wk == [5, 4, 3], f'podium de la semaine : 5, 4 et 3 coraux, une seule fois {wk}')
# tenues dans la ligue : par pseudo ; un compte privé n'y est pas
pn = {c['sub']: sql(f"select pseudo from public.profiles where id = {F.q(c['sub'])}") for c in (A, B)}; lk = rpc(None, 'league_looks', p_period='week', p_offset=-1, p_mode=None)
ok(lk[pn[A['sub']]] == {'body': 's-epices'} and pn[B['sub']] in lk, 'ligue : la tenue de chaque joueur classé'); F.run(f"update public.profiles set private = true where id = {F.q(A['sub'])};")
ok(pn[A['sub']] not in rpc(None, 'league_looks', p_period='week', p_offset=-1, p_mode=None), 'ligue : compte privé, ni pseudo ni tenue'); F.run(f"update public.profiles set private = false where id = {F.q(A['sub'])};")
# tables fermées, saison finie, compte suspendu
for t in ('wallets', 'inventory', 'chests', 'pass_claims'):
    _, e = F.run(f"insert into public.{t} default values;", A, 'authenticated'); ok(bool(e) and 'permission denied' in str(e), f'écriture directe dans {t} : refusée')
# défis de la semaine et cadeaux
K, L, N = user('Kim'), user('Lou'), user('Noa'); m = rpc(K, 'my_quests'); ok(len(m['list']) == 3 and all(q['have'] == 0 and not q['got'] for q in m['list']) and not m['chest'], f"trois défis : {[(q['kind'], q['mode'], q['goal']) for q in m['list']]}")
ok(rpc(K, 'claim_quest', p_n=1)['error'] == 'quest' and rpc(K, 'claim_quest', p_n=4)['error'] == 'quest' and rpc(K, 'claim_quest', p_n=9)['error'] == 'unknown', 'défi pas fini, coffre trop tôt, défi inconnu : refusés')
for md in ('loup', 'epervier', 'drapeau', 'parcours', 'zone', 'dropper'): F.run(f"insert into public.points (user_id, day, mode, pts, wins, games) values ({F.q(K['sub'])}, public.ldm_week(), {F.q(md)}, 200, 9, 9);")
F.run(f"insert into public.points (user_id, day, mode, pts, wins, games) select {F.q(K['sub'])}, public.ldm_week() + g, 'loup', 5, 0, 1 from generate_series(1, 6) g;")
c0 = rpc(K, 'my_season')['coral']; t = [rpc(K, 'claim_quest', p_n=n) for n in (1, 2, 3)]; ok(t[2]['coral'] == c0 + 5 and sql(f"select pts::int from public.points where mode = 'defi' and user_id = {F.q(K['sub'])}") == '70', 'trois défis récupérés : 70 points de ligue et 5 coraux pour le plus dur'); ok(rpc(K, 'claim_quest', p_n=2)['error'] == 'owned', 'défi deux fois : refusé')
ok(rpc(K, 'claim_quest', p_n=4)['gift'][0]['b'] == 2 and rpc(K, 'claim_quest', p_n=4)['error'] == 'owned' and len(rpc(K, 'my_season')['chests']) == 1, 'coffre des trois défis, une seule fois')
# les défis du jour
J = user('Jour'); m = rpc(J, 'my_dailies'); ok(len(m['list']) == 3 and all(q['have'] == 0 for q in m['list']), f"trois défis du jour : {[(q['kind'], q['mode'], q['goal']) for q in m['list']]}")
ok(rpc(J, 'claim_daily', p_n=1)['error'] == 'quest' and rpc(J, 'claim_daily', p_n=4)['error'] == 'quest' and rpc(J, 'claim_daily', p_n=9)['error'] == 'unknown', 'défi du jour pas fini, corail trop tôt, défi inconnu : refusés')
F.run(f"insert into public.points (user_id, day, mode, pts, games, wins) select {F.q(J['sub'])}, public.ldm_today() - 1, m, 500, 9, 9 from unnest(array['loup','zone','drapeau','epervier','dropper','parcours']) m;"); ok(all(q['have'] == 0 for q in rpc(J, 'my_dailies')['list']), 'les parties d’hier ne comptent pas')
F.run(f"insert into public.points (user_id, day, mode, pts, games, wins) select {F.q(J['sub'])}, public.ldm_today(), m, 50, 3, 1 from unnest(array['loup','zone','drapeau','epervier','dropper','parcours']) m;"); c0 = rpc(J, 'my_season')['coral']; t = [rpc(J, 'claim_daily', p_n=n) for n in (1, 2, 3, 4)]
ok(all('error' not in x for x in t) and t[3]['coral'] == c0 + 1 and sql(f"select pts::int from public.points where mode = 'defi' and user_id = {F.q(J['sub'])}") == '40', 'trois défis du jour : 40 points de ligue et 1 corail'); ok(rpc(J, 'claim_daily', p_n=2)['error'] == 'owned' and rpc(J, 'claim_daily', p_n=4)['error'] == 'owned' and rpc(J, 'my_dailies')['chest'], 'une seule fois par jour')
al = {json.dumps(F.run(f"select json_agg(q)::text from public.ldm_dailies(date '2026-12-21' + {i}) q;")[0]) for i in range(30)}; ok(len(al) == 30, 'trente jours, trente jeux de défis différents')
_, e = F.run("insert into public.day_claims default values;", J, 'authenticated'); ok(bool(e) and 'permission denied' in str(e), 'écriture directe dans day_claims : refusée')
al = {json.dumps(F.run(f"select json_agg(q)::text from public.ldm_quests(date '2026-12-21' + {7 * i}) q;")[0]) for i in range(12)}; ok(len(al) == 12, 'douze semaines, douze jeux de défis différents')
G = lambda a, b, i, n=1: rpc(a, 'gift_item', p_to=b['sub'], p_id=i, p_note=n)
ok(G(K, L, 'a-ski')['error'] == 'friend', 'cadeau à un inconnu : refusé'); fr = lambda a, b: F.run(f"insert into public.friendships (a, b, by_id, status) values (least({F.q(a['sub'])}::uuid, {F.q(b['sub'])}), greatest({F.q(a['sub'])}::uuid, {F.q(b['sub'])}), {F.q(a['sub'])}, 'ok');"); fr(K, L); fr(K, N)
ok(G(L, K, 'a-ski')['error'] == 'young', 'compte qui n’a pas joué : pas de cadeau (comptes jetables)'); ok(G(K, L, 'a-berger')['error'] == 'unknown' and G(K, K, 'a-ski')['error'] == 'friend', 'objet hors boutique, cadeau à soi-même : refusés')
c0 = rpc(K, 'my_season')['coral']; r = G(K, L, 'a-ski', 3); ok(r['coral'] == c0 - 30, 'cadeau payé par celui qui offre'); m = rpc(L, 'my_quests')['gifts']; ok(m[0]['i'] == 'a-ski' and m[0]['from'] == 'Kim' and m[0]['note'] == 3 and 'a-ski' in rpc(L, 'my_season')['items'], 'l’ami le reçoit, avec le nom et le mot')
rpc(L, 'ack_gifts'); ok(rpc(L, 'my_quests')['gifts'] == [] and G(K, L, 'a-ski')['error'] == 'has', 'vu une fois ; objet déjà possédé : refusé')
F.run(f"update public.wallets set coral = 500 where user_id = {F.q(K['sub'])};")
W = lambda t: rpc(K, 'gift_item', p_to=N['sub'], p_id='a-ski', p_note=1, p_msg=t); ok([W(t).get('error') for t in ('x' * 61, 'gros connard', 'va sur https://truc.fr', 'mon numero 06 12 34 56 78', 'viens truc.com')] == ['long', 'mot', 'mot', 'mot', 'mot'], 'mot personnalisé : trop long, insulte, lien, numéro refusés')
r = W('  Joyeux Noël Noa,\n on se refait un Loup de mer ? 🎄 '); ok('error' not in r and rpc(N, 'my_quests')['gifts'][0]['msg'] == 'Joyeux Noël Noa, on se refait un Loup de mer ? 🎄', f'mot personnalisé reçu {r}')
# Noël : le 25 décembre seulement, une fois par compte
T0 = sql("select pg_get_functiondef('public.ldm_today()'::regprocedure)"); F.run("create or replace function public.ldm_today() returns date language sql stable as $$ select date '2026-12-24' $$;") if sql("select public.ldm_noel()") in ('t', 'true') else None; ok(rpc(N, 'claim_noel')['error'] == 'noel' and rpc(N, 'my_quests')['noel'] is False, 'cadeau de Noël fermé les autres jours')
F.run("create or replace function public.ldm_today() returns date language sql stable as $$ select date '2026-12-25' $$;"); ok(rpc(N, 'my_quests')['noel'] is True and rpc(N, 'claim_noel')['gift'][0]['b'] == 3 and rpc(N, 'claim_noel')['error'] == 'owned' and rpc(N, 'my_quests')['noel'] is False and [c['src'] for c in rpc(N, 'my_season')['chests']] == ['noel'], 'le 25 : un coffre bathypélagique, une seule fois'); F.run(T0 + ';')
G(K, N, 'a-sucre'); ok(G(K, N, 'a-guirlande')['error'] == 'many', 'plus de 3 cadeaux en un jour : refusé')
for t in ('gifts', 'quest_claims'): _, e = F.run(f"insert into public.{t} default values;", K, 'authenticated'); ok(bool(e) and 'permission denied' in str(e), f'écriture directe dans {t} : refusée')
F.run("update public.seasons set ends_on = public.ldm_today() - 1;")
ok(rpc(A, 'buy_item', p_id='t-miettes')['error'] == 'closed' and rpc(A, 'my_season')['season']['over'], 'saison finie : plus d’achats'); pts(B, 4300, 'public.ldm_today() - 2'); ok('gift' in rpc(B, 'claim_level', p_n=35), 'pendant 7 jours, on réclame encore ses paliers')
F.run("update public.seasons set ends_on = public.ldm_today() - 9;"); m = rpc(A, 'my_season'); ok(m['season'] is None and 's-epices' in m['items'], 'saison passée : les objets restent')
F.run(f"update public.profiles set banned = true where id = {F.q(A['sub'])};"); ok(rpc(A, 'my_season')['error'] == 'banned', 'compte suspendu : refusé')
# le coin du feu : un premier point dans la minute et demie, rien en martelant, rien après une absence, 120 par jour au plus
F.run("update public.seasons set starts_on = public.ldm_today() - 40, ends_on = public.ldm_today() + 5;"); W = user('Feu'); r = rpc(W, 'fire_sit'); ok(r['p'] == 0 and r['cap'] == 120 and r['wait'] <= 60, f'coin du feu : on s’assoit {r}')
ok(all(rpc(W, 'fire_sit')['p'] == 0 for _ in range(20)), 'appels à répétition : rien de plus')
late = lambda b='5 seconds': F.run(f"update public.fires set next_at = now() - interval '1 second', beat = now() - interval '{b}' where user_id = {F.q(W['sub'])};")
late(); r = rpc(W, 'fire_sit'); ok(r['p'] in (1, 2, 3) or r['c'] == 1, f'le feu lance un lot {r}'); late('3 minutes'); ok(rpc(W, 'fire_sit')['p'] == 0, 'absent trois minutes : l’attente recommence')
got = [0, 0]
for _ in range(140): late(); r = rpc(W, 'fire_sit'); got[0] += r['p']; got[1] += r['c']
ok(r['today'] == 120 and r['full'] and r['p'] == 0 and got[1] <= 1, f"plafond : {r['today']} points dans la journée, {got[1]} corail"); ok(float(sql(f"select sum(pts) from public.points where user_id = {F.q(W['sub'])} and mode = 'feu'")) == 120, 'les points comptent pour la ligue et le pass')
# la Déneigeuse : un pour cent des kilos, jamais plus que ce qu'on peut pelleter dans le temps, 120 par jour
N = user('Neige'); r = rpc(N, 'snow_dig', p_kg=0); back = lambda n: F.run(f"update public.shovels set beat = now() - interval '{n} seconds' where user_id = {F.q(N['sub'])};")
ok(r['p'] == 0 and r['cap'] == 120, f'Déneigeuse : on commence {r}'); r = rpc(N, 'snow_dig', p_kg=1e9); ok(r['p'] < 1, f'un milliard de kilos en un instant : {r}')
back(30); r = rpc(N, 'snow_dig', p_kg=150); ok(abs(r['p'] - 1.5) < .01, f'150 kg en 30 s : 1,5 point {r}'); back(30); r = rpc(N, 'snow_dig', p_kg=99999); ok(2.6 < r['p'] < 2.9, f'mensonge : plafonné au possible {r}'); back(9999); r = rpc(N, 'snow_dig', p_kg=99999); ok(r['p'] <= 5.4, f'longue absence : une minute au plus {r}'); back(30); ok(rpc(N, 'snow_dig', p_kg=-500)['p'] == 0, 'kilos négatifs : rien')
for _ in range(40): back(60); r = rpc(N, 'snow_dig', p_kg=99999)
ok(r['today'] == 120 and r['p'] == 0, f'plafond du jour {r}'); ok(float(sql(f"select sum(pts) from public.points where user_id = {F.q(N['sub'])} and mode = 'deneige'")) == 120, 'les points de neige comptent pour la ligue')
# objets exclusifs : les conditions, et rien de plus que ce que le temps mesuré permet
M = user('Nivose'); mb = lambda n=60: F.run(f"update public.shovels set beat = now() - interval '{n} seconds' where user_id = {F.q(M['sub'])};"); rpc(M, 'snow_dig', p_kg=0); OB = 'moufle sucre pomme biscuit bouton noisette clochette chaussette boule tasse cle patin montre avion globe ours renne lanterne couronne etoile'.split()
r = rpc(M, 'snow_dig', p_kg=0, p_found=OB, p_mis=99, p_cut=99); ok(len(r['book']['finds']) <= 3 and r['book']['mis'] <= 1 and not r['g'], f"tout annoncer d'un coup : {len(r['book']['finds'])} objets et {r['book']['mis']} mission retenus, rien de gagné")
r = rpc(M, 'snow_dig', p_kg=0, p_found=['feve', 'lingot']); ok('lingot' not in r['book']['finds'] and 'feve' not in r['book']['finds'], 'objet inventé, ou fève hors des dates : refusés')
won, n = [], 0
while n < 60 and len(won) < 5: n += 1; mb(); r = rpc(M, 'snow_dig', p_kg=500, p_found=OB, p_mis=1, p_cut=1); won += [x['i'] for x in r['g']]
ok(sorted(won) == ['a-vent', 'a-yeti', 'l-or', 'p-lanterne', 't-givre'], f'cinq objets exclusifs gagnés en {n} min de pelle : {won}'); ok(n >= 11, 'pas plus vite que le temps ne le permet')
c = F.run(f"select count(*) from public.coral_log where why = 'neige' and user_id = {F.q(M['sub'])}")[0]; ok(int(c) <= 1, f'corail de la neige : un par jour au plus ({c})')
F.run("update public.seasons set ends_on = '2027-01-31';"); F.run("create or replace function public.ldm_today() returns date language sql stable as $$ select date '2027-01-07' $$;"); mb(); r = rpc(M, 'snow_dig', p_kg=300, p_found=['feve']); ok([x['i'] for x in r['g']] == ['a-rois'], f"la fève, le 7 janvier : la couronne des rois {r['g']}"); mb(); r = rpc(M, 'snow_dig', p_kg=300, p_found=['feve']); ok(not r['g'], 'une seule fois')
F.run(T0); F.run("update public.seasons set ends_on = public.ldm_today() + 5;")
# fin de saison : podium et récap
U = user('Una'); pts(U, 300); pts(user('Deux'), 90); r = rpc(U, 'season_recap', p_now=True); ok(r['me']['pts'] >= 300 and r['top'][0]['pts'] >= r['top'][-1]['pts'] and r['me']['rank'] >= 1, f"récap de saison : {r['me']['pts']} points, {r['me']['rank']}e sur {r['players']}"); ok(rpc(U, 'season_recap') is None, 'saison pas finie : rien à montrer')
F.run("update public.seasons set ends_on = public.ldm_today() - 1, starts_on = public.ldm_today() - 60;"); ok(rpc(U, 'season_recap')['name'] == 'Banquise Party', 'saison finie : le récap est prêt')
print('Saison : tout est bon.' if not bad else f'{bad} échec(s)'); sys.exit(1 if bad else 0)
