#!/usr/bin/env python3
"""Saison : coraux, pass, boutique, coffres et tenues, directement contre la base (vrais scripts SQL sur PostgreSQL local). Usage : python3 tools/season_test.py"""
import os, sys, json, uuid, subprocess
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, 'supa'))
import fake_server as F
F.DB = 'ldm_t5'; S = f'{HERE}/../supabase'
subprocess.run(f"cp {HERE}/supa/emul.sql /tmp/e5.sql; cp {S}/1-schema.sql /tmp/s5.sql; cp {S}/3-saisons.sql /tmp/t5.sql; chmod 644 /tmp/?5.sql; su postgres -c 'dropdb --if-exists ldm_t5; createdb ldm_t5; for f in e s t t; do psql -X -q -v ON_ERROR_STOP=1 -d ldm_t5 -f /tmp/${{f}}5.sql >/dev/null || exit 1; done'", shell=True, check=True)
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
# tables fermées, saison finie, compte suspendu
for t in ('wallets', 'inventory', 'chests', 'pass_claims'):
    _, e = F.run(f"insert into public.{t} default values;", A, 'authenticated'); ok(bool(e) and 'permission denied' in str(e), f'écriture directe dans {t} : refusée')
F.run("update public.seasons set ends_on = public.ldm_today() - 1;")
ok(rpc(A, 'buy_item', p_id='t-miettes')['error'] == 'closed' and rpc(A, 'my_season')['season']['over'], 'saison finie : plus d’achats'); pts(B, 4300, 'public.ldm_today() - 2'); ok('gift' in rpc(B, 'claim_level', p_n=35), 'pendant 7 jours, on réclame encore ses paliers')
F.run("update public.seasons set ends_on = public.ldm_today() - 9;"); m = rpc(A, 'my_season'); ok(m['season'] is None and 's-epices' in m['items'], 'saison passée : les objets restent')
F.run(f"update public.profiles set banned = true where id = {F.q(A['sub'])};"); ok(rpc(A, 'my_season')['error'] == 'banned', 'compte suspendu : refusé')
print('Saison : tout est bon.' if not bad else f'{bad} échec(s)'); sys.exit(1 if bad else 0)
