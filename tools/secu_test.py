#!/usr/bin/env python3
"""Sécurité de la base : droits de chaque fonction et de chaque table, et courses (dix demandes au même instant). Usage : python3 tools/secu_test.py"""
import os, sys, uuid, subprocess
from concurrent.futures import ThreadPoolExecutor
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, 'supa'))
import fake_server as F
F.DB = 'ldm_t7'; S = f'{HERE}/../supabase'
subprocess.run(f"cp {HERE}/supa/emul.sql /tmp/e7.sql; cp {S}/1-schema.sql /tmp/s7.sql; cp {S}/3-saisons.sql /tmp/t7.sql; cp {S}/4-defis.sql /tmp/u7.sql; chmod 644 /tmp/?7.sql; su postgres -c 'dropdb --if-exists ldm_t7; createdb ldm_t7; for f in e s s t t u u; do psql -q -v ON_ERROR_STOP=1 -d ldm_t7 -f /tmp/$f\"7.sql\" >/dev/null 2>/tmp/err7 || cat /tmp/err7; done'", shell=True)
bad = 0
def ok(c, t):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + t)
sql = lambda s: F.run(s)[0]
def user(n):
    d, _ = F.signup({'email': n + '@x.fr', 'password': 'x', 'data': {'pseudo': n, 'in_league': True}}); uid, sid = d['user']['id'], str(uuid.uuid4())
    F.run(f"update public.profiles set pseudo = {F.q(n)}, session_id = {F.q(sid)} where id = {F.q(uid)};"); return {'sub': uid, 'session_id': sid, 'role': 'authenticated'}
rpc = lambda c, fn, **a: F.do_rpc(fn, a, c)
F.run("update public.seasons set starts_on = public.ldm_today() - 5, ends_on = public.ldm_today() + 40;")
A, B = user('Alice'), user('Bob')
U = lambda c: F.q(c['sub'])

# 1. fonctions : aucune fonction interne ouverte ; une fonction à pleins pouvoirs fixe toujours son search_path
fn = lambda w: [x for x in (sql(f"select string_agg(p.oid::regprocedure::text, '|' order by 1) from pg_proc p where pronamespace = 'public'::regnamespace and prorettype <> 'trigger'::regtype and {w};") or '').split('|') if x]
ok(not fn("prosecdef and proconfig is null"), 'pleins pouvoirs : search_path toujours fixé')
lect = {'ldm_bar', 'ldm_forbidden', 'ldm_level', 'ldm_season'}   # simples lectures, sans donnée personnelle
o = [x for x in fn("prosecdef and proname like 'ldm\\_%' and has_function_privilege('authenticated', oid, 'execute')") if x.split('(')[0] not in lect]
ok(not o, f'fonctions internes fermées aux joueurs {o}')
anon = {'finish_game', 'is_admin', 'league_board', 'league_looks', 'league_rules', 'log_visit', 'map_records', 'my_status', 'my_summary', 'pseudo_check', 'season_recap', 'seat_game', 'seat_join', 'seat_leave', 'session_state', 'start_game', 'submit_suggestion', 'worn_by'} | lect
o = [x for x in fn("prosecdef and has_function_privilege('anon', oid, 'execute')") if x.split('(')[0] not in anon]
ok(not o, f'sans compte : seulement les fonctions prévues {o}')
# 2. fonctions de l'admin : refusées à un joueur, quels que soient les arguments
adm = fn("(proname like 'admin\\_%' or proname = 'site_stats')")
o = []
for f in adm:
    name, args = f.split('(')[0], [a for a in f.split('(')[1].rstrip(')').split(',') if a]
    for c in (B, None):
        _, e = F.run(f"select public.{name.replace('public.', '')}({', '.join(f'null::{a}' for a in args)});", c or {}, F.role_of(c))
        if not e or not ('admin' in e or 'permission denied' in e): o.append((name, e))
ok(len(adm) > 12 and not o, f'{len(adm)} fonctions de l’admin refusées à un joueur et à un visiteur {o}')
# 3. tables : rien à lire ni à écrire en direct, sauf sa fiche et ses points
F.run(f"insert into public.points (user_id, day, mode, pts, wins) values ({U(A)}, public.ldm_today(), 'loup', 50, 1);")
tabs = sql("select string_agg(relname, ',' order by relname) from pg_class where relnamespace = 'public'::regnamespace and relkind in ('r', 'p');").split(',')
ok(sql("select count(*) from pg_class where relnamespace = 'public'::regnamespace and relkind = 'r' and not relrowsecurity;") == '0', f'{len(tabs)} tables, toutes protégées ligne par ligne')
o = []
for t in tabs:
    for c in (B, None):
        if t == 'banned_pseudos' and c: continue   # l'admin l'écrit depuis son onglet : la règle par ligne est essayée plus bas
        n, e = F.run(f"select count(*) from public.{t};", c or {}, F.role_of(c)); mine = {'profiles': 1, 'points': 0}.get(t, 0) if c else 0
        if not e and int(n) > mine: o.append((t, 'lu', n))
        for q in (f"insert into public.{t} default values;", f"delete from public.{t};", f"truncate public.{t} cascade;"):
            if not (F.run(q, c or {}, F.role_of(c))[1] or '').count('permission denied'): o.append((t, q[:8], 'visiteur' if not c else 'joueur'))
ok(not [x for x in o if x[1] == 'lu'], f'lecture directe : rien des autres {[x for x in o if x[1] == "lu"]}'); ok(not [x for x in o if x[1] != 'lu'], f'écriture directe refusée partout {[x for x in o if x[1] != "lu"]}')
k = 'select count(*) from public.banned_pseudos'; n0 = sql(k); _, e = F.run("insert into public.banned_pseudos (word) values ('essai');", B, 'authenticated'); F.run('delete from public.banned_pseudos;', B, 'authenticated'); F.run("update public.league_settings set bar = '{}';", B, 'authenticated')
ok('row-level' in (e or '') and sql(k) == n0 and F.run(k, B, 'authenticated')[0] == '0', f'pseudos interdits ({n0}) : ni lus, ni changés par un joueur')
for col, v in (('role', "'admin'"), ('session_id', 'null'), ('private', 'false'), ('id', U(A))): ok(bool(F.run(f"update public.profiles set {col} = {v} where id = {U(B)};", B, 'authenticated')[1]), f'changer sa propre colonne {col} : refusé')
F.run(f"update public.profiles set pseudo = 'Pirate' where id = {U(A)};", B, 'authenticated'); ok(sql(f"select pseudo from public.profiles where id = {U(A)}") == 'Alice', 'changer le pseudo d’un autre : sans effet')
# 4. courses : dix fois la même demande au même instant, une seule doit passer
def rush(c, name, **a):
    with ThreadPoolExecutor(10) as p: r = list(p.map(lambda _: rpc(c, name, **a), range(10)))
    return sum(1 for d, e in r if not e and isinstance(d, dict) and 'error' not in d)
coral = lambda c: int(sql(f"select coral from public.wallets where user_id = {U(c)}"))
rpc(A, 'my_season'); n = rush(A, 'buy_item', p_id='s-epices'); ok(n == 1 and coral(A) == 50, f'achat : {n} passe, il reste {coral(A)} coraux')
C = user('Chloe'); ok(rush(C, 'my_season') == 10 and coral(C) == 100, 'première visite dix fois : 100 coraux une seule fois')
n = rush(C, 'buy_pass'); ok(n == 1 and coral(C) == 0, f'pass : {n} passe'); F.run(f"insert into public.points (user_id, day, mode, pts, wins) values ({U(C)}, public.ldm_today(), 'loup', 400, 1);")
n = rush(C, 'claim_level', p_n=3); ok(n == 1 and coral(C) == 10, f'palier : {n} passe, {coral(C)} coraux')
F.run(f"insert into public.chests (user_id, season, rank, src) values ({U(C)}, 1, 4, 'test');"); cid = int(sql(f"select max(id) from public.chests where user_id = {U(C)}")); n = rush(C, 'open_chest', p_id=cid); ok(n == 1, f'coffre : {n} passe')
F.run(f"update public.wallets set coral = 100 where user_id = {U(C)}; insert into public.friendships (a, b, by_id, status) select least(x, y), greatest(x, y), x, 'ok' from (select {U(C)}::uuid x, {U(B)}::uuid y) z;")
F.run(f"insert into public.points (user_id, day, mode, pts, wins) select u, public.ldm_today() - 1, 'zone', 400, 1 from unnest(array[{U(C)}, {U(A)}]::uuid[]) u;")
r = rpc(C, 'gift_item', p_to=B['sub'], p_id='s-epices', p_note=0); print('     cadeau seul :', str(r)[:120])
if 'error' not in (r[0] or {'error': 1}):
    D = user('Dora'); rpc(D, 'my_season'); F.run(f"insert into public.points (user_id, day, mode, pts, wins) values ({U(D)}, public.ldm_today() - 1, 'zone', 400, 1);"); F.run(f"insert into public.friendships (a, b, by_id, status) select least(x, y), greatest(x, y), x, 'ok' from (select {U(D)}::uuid x, {U(A)}::uuid y) z;"); F.run(f"delete from public.inventory where user_id = {U(A)};")
    n = rush(D, 'gift_item', p_to=A['sub'], p_id='s-epices', p_note=0); ok(n == 1 and coral(D) == 50, f'cadeau : {n} passe, il reste {coral(D)} coraux')
ok(sql("select count(*) from public.wallets where coral < 0") == '0', 'aucun porte-monnaie négatif')
print('Tout est bon.' if not bad else f'{bad} échec(s)'); sys.exit(bool(bad))
