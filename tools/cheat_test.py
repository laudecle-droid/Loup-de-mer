# Anti-triche et suggestions, directement contre la base (script réel supabase/1-schema.sql sur PostgreSQL local) :
# on joue le tricheur — fausses durées, faux classements, tickets en double ou volés, tables interdites.
import os, sys, json, uuid, subprocess
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, os.path.join(HERE, 'supa'))
import fake_server as F
F.DB = 'ldm_t3'
subprocess.run(f"cp {HERE}/supa/emul.sql /tmp/e.sql; cp {HERE}/../supabase/1-schema.sql /tmp/s.sql; chmod 644 /tmp/e.sql /tmp/s.sql; su postgres -c 'dropdb --if-exists ldm_t3; createdb ldm_t3; psql -X -q -v ON_ERROR_STOP=1 -d ldm_t3 -f /tmp/e.sql; psql -X -q -v ON_ERROR_STOP=1 -d ldm_t3 -f /tmp/s.sql' >/dev/null 2>&1", shell=True, check=True)
bad = 0
def ok(c, what):
    global bad; bad += not c; print(('OK  ' if c else 'ÉCHEC ') + what)
def user(email, pseudo):
    d, e = F.signup({'email': email, 'password': 'x', 'data': {'pseudo': pseudo, 'in_league': True}})
    uid = d['user']['id']; sid = str(uuid.uuid4())
    F.run(f"update public.profiles set pseudo = {F.q(pseudo)}, session_id = {F.q(sid)} where id = {F.q(uid)};")
    return {'sub': uid, 'session_id': sid, 'role': 'authenticated'}
def rpc(fn, args, c): return F.do_rpc(fn, args, c)
def age(tk, s=180): F.run(f"update public.tickets set started_at = started_at - interval '{s} seconds' where id = {F.q(tk)};")
def sql(s): return F.run(s)[0]

A, B, C = user('a@x.fr', 'Alice'), user('b@x.fr', 'Bob'), user('c@x.fr', 'Chloe')
start = lambda c, **k: rpc('start_game', {'p': dict(dict(mode='zone', map='zone', online=False, humans=1, bots=3, level='impossible', slot=0), **k)}, c)[0]

tk = start(A)
ok(bool(tk), 'ticket ouvert au départ')
r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1], [1, 2, 0], [2, 3, 0], [3, 4, 0]], 'seconds': 180}}, A)
ok(r['why'] == 'short' and r['pts'] == 0, f"fin immédiate en annonçant 3 min : refusée ({r['why']})")
tk = start(A); ok(tk is None, 'nouveau ticket moins de 8 s après : refusé')
F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
tk = start(A); age(tk, 180)
r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1], [1, 2, 0], [2, 3, 0], [3, 4, 0]], 'seconds': 3000}}, A)
ok(r['pts'] == 21.0 and r['detail']['min'] == 3.0, f"victoire 3 min contre 3 bots Impossible = 3 + 12 + 6 = 21 (reçu {r['pts']}, durée {r['detail']['min']} min malgré 50 min annoncées)")
r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1]]}}, A)
ok(r['why'] == 'done', 'même ticket renvoyé une 2e fois : refusé')
r, _ = rpc('finish_game', {'p': {'mode': 'zone', 'humans': 6, 'bots': 0, 'place': 1, 'win': True, 'seconds': 300, 'n': 6}}, A)
ok(r['why'] == 'old' and r['pts'] == 0, 'ancien format sans ticket (faits inventés) : aucun point')
# deux parties en même temps
F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
t1 = start(A); F.run(f"update public.tickets set started_at = started_at - interval '20 seconds' where id = {F.q(t1)};")
t2 = start(A); age(t1, 300); age(t2, 300)
r, _ = rpc('finish_game', {'p': {'ticket': t1, 'rows': [[0, 1, 1]]}}, A)
ok(r['why'] == 'done', 'deux parties en parallèle : la première est abandonnée')
r, _ = rpc('finish_game', {'p': {'ticket': t2, 'rows': [[0, 1, 1]]}}, B)
ok(r['why'] == 'owner', 'fermer le ticket d’un autre : refusé')
r, _ = rpc('finish_game', {'p': {'ticket': t2, 'rows': [[0, 9, 1], [7, 1, 1]]}}, A)
ok(r['why'] == 'rows', f"classement bidon (place 9, joueur 7) : ignoré ({r['why']})")
# en ligne, vérifié
F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
tk = start(A, online=True, humans=2, bots=0, mode='loup')
ok(rpc('join_game', {'tk': tk, 'slot': 0}, B)[0] == 'taken', 'invité sur la place de l’hôte : refusé')
ok(rpc('join_game', {'tk': tk, 'slot': 5}, B)[0] == 'slot', 'invité sur une place inexistante : refusé')
ok(rpc('join_game', {'tk': tk, 'slot': 1}, B)[0] == 'ok', 'invité avec compte inscrit')
ok(rpc('join_game', {'tk': tk, 'slot': 1}, C)[0] == 'taken', 'troisième compte sur la même place : refusé')
rk = [[0, 2, 0], [1, 1, 1]]
w, _ = rpc('confirm_game', {'tk': tk, 'r': rk}, B); ok(w['why'] == 'wait', 'invité : attend la fin chez l’hôte')
age(tk, 240)
r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': rk}}, A)
w, _ = rpc('confirm_game', {'tk': tk, 'r': rk}, B)
ok(r['pts'] == 4.0 and w['pts'] == 14.0 and w['detail']['verified'], f"en ligne : Alice 2e = 4, Bob vainqueur = 4 + 4 + 6 = 14 (reçu {r['pts']} / {w['pts']}), partie vérifiée")
# contestation : l'hôte se donne la victoire alors que Bob a reçu l'inverse
F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
tk = start(A, online=True, humans=2, bots=0, mode='loup'); rpc('join_game', {'tk': tk, 'slot': 1}, B); age(tk, 240)
before = float(sql(f"select coalesce(sum(pts),0) from public.points where user_id = {F.q(A['sub'])}"))
r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1], [1, 2, 0]]}}, A)
w, _ = rpc('confirm_game', {'tk': tk, 'r': [[0, 2, 0], [1, 1, 1]]}, B)
after = float(sql(f"select coalesce(sum(pts),0) from public.points where user_id = {F.q(A['sub'])}"))
ok(r['pts'] > 0 and w['why'] == 'dispute' and after == before, f"hôte qui ment sur le classement : points annulés après contrôle (+{r['pts']} puis retirés)")
ok(sql("select count(*) from public.admin_log where action = 'dispute'") == '1', 'contestation signalée à l’administrateur')
# plafond des parties non vérifiées
F.run("update public.league_settings set solo_cap = 30;")
for k in range(4):
    F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
    tk = start(C); age(tk, 300); r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1]]}}, C)
ok(r['pts'] == 0 and r['why'] == 'solo', f"plafond du jour sans autre joueur en ligne ({r['why']})")
F.run("update public.league_settings set solo_cap = 800, hour_games = 1;")
F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
tk = start(B); age(tk, 300); r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1]]}}, B)
ok(r['why'] == 'hour', f"trop de parties dans l’heure ({r['why']})")
F.run("update public.league_settings set hour_games = 20;")
# autre appareil
other = dict(A, session_id='autre'); F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
ok(start(other) is None, 'compte ouvert sur un autre appareil : pas de ticket')
# tables interdites
for t in ['seats', 'seat_codes', 'tickets', 'ticket_players', 'suggestions', 'points']:
    d, e = F.do_from({'table': t, 'op': 'select', 'eq': []}, B)
    mine = t == 'points'
    ok(e is not None or (d == [] if not mine else all(x['user_id'] == B['sub'] for x in d)), f'lecture de {t} par un joueur : {"ses lignes seulement" if mine else "rien"}')
d, e = F.do_from({'table': 'tickets', 'op': 'insert', 'values': {'mode': 'loup', 'owner': B['sub']}}, B); ok(e is not None, 'écrire un ticket à la main : refusé')
d, e = F.do_from({'table': 'points', 'op': 'insert', 'values': {'user_id': B['sub'], 'day': '2026-12-23', 'mode': 'loup', 'pts': 999}}, B); ok(e is not None, 'écrire des points à la main : refusé')
d, e = F.do_from({'table': 'league_settings', 'op': 'update', 'values': {'daily_cap': 99999}, 'eq': [['id', 1]]}, B); ok(e is not None or d == [], 'changer les plafonds sans être admin : refusé')
ok(rpc('ldm_dispute', {'tk': tk}, B)[1] is not None, 'outil interne (annulation) : inaccessible')
# amis : personne ne voit le salon ni la présence d'un autre sans être son ami
pid = lambda u: u['sub']
add = lambda who, ps: rpc('friend_add', {'p_pseudo': ps}, who)[0]
names = {k: sql(f"select pseudo from public.profiles where id = {F.q(u['sub'])}") for k, u in (('A', A), ('B', B), ('C', C))}
rpc('friends_sync', {'p_room': 'ABCDE', 'p_state': 'home'}, A)
ok(rpc('friends_sync', {'p_room': None, 'p_state': 'home'}, B)[0]['friends'] == [], 'amis : rien n’est montré à un inconnu')
ok(rpc('friend_invite', {'p_id': pid(A), 'p_room': 'ABCDE'}, B)[0] == 'no', 'inviter quelqu’un qui n’est pas ami : refusé')
ok(add(B, names['A']) == 'sent', 'demande d’ami envoyée')
rpc('friend_answer', {'p_id': pid(A), 'p_yes': True}, B); ok(rpc('friends_sync', {'p_room': None, 'p_state': 'home'}, B)[0]['friends'] == [], 'accepter sa propre demande à la place de l’autre : sans effet')
rpc('friend_answer', {'p_id': pid(B), 'p_yes': False}, A); rpc('friend_remove', {'p_id': pid(A)}, B)
ok(add(B, names['A']) == 'sent' and rpc('friends_sync', {'p_room': 'ABCDE', 'p_state': 'home'}, A)[0]['asks'] == [], 'demande refusée : pas de relance pendant 7 jours, sans le dire')
ok(add(A, names['B']) == 'sent', 'celui qui a refusé peut changer d’avis')
rpc('friend_answer', {'p_id': pid(A), 'p_yes': True}, B); f = rpc('friends_sync', {'p_room': None, 'p_state': 'home'}, B)[0]['friends']
ok(len(f) == 1 and f[0]['room'] == 'ABCDE' and set(f[0]) == {'id', 'pseudo', 'on', 'state', 'room'}, 'ami : salon visible, aucune autre donnée')
ok(rpc('friend_invite', {'p_id': pid(A), 'p_room': '<b>x'}, B)[0] == 'no', 'code de salon trafiqué : refusé')
ok([rpc('friend_invite', {'p_id': pid(A), 'p_room': 'ABCDE'}, B)[0] for _ in range(2)] == ['ok', 'wait'], 'invitations en rafale : bloquées')
ok(rpc('friends_sync', {'p_room': None, 'p_state': 'home'}, {})[1] is not None, 'amis : fermé aux visiteurs sans compte')
for _ in range(20): r = add(C, 'inconnu')
ok(add(C, 'inconnu') == 'many', 'recherche de pseudos en rafale : bloquée')
for t in ['friendships', 'presence', 'invites', 'friend_tries']: d, e = F.do_from({'table': t, 'op': 'select', 'eq': []}, B); ok(e is not None or d == [], f'lecture directe de {t} : rien')
open_t = sql("select coalesce(string_agg(c.relname, ','), '') from pg_class c join pg_namespace n on n.oid = c.relnamespace where n.nspname = 'public' and c.relkind = 'r' and not c.relrowsecurity"); ok(open_t == '', f'toutes les tables sont protégées {open_t}')
naked = sql("select coalesce(string_agg(p.proname, ','), '') from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.prosecdef and p.proconfig is null"); ok(naked == '', f'toutes les fonctions sensibles ont un chemin de recherche fixé {naked}')
ok(sql("select string_agg(p.proname, ',' order by 1) from pg_proc p join pg_namespace n on n.oid = p.pronamespace where n.nspname = 'public' and p.proname like 'admin%' and has_function_privilege('anon', p.oid, 'execute')") in ('', None), 'aucune fonction d’administration ouverte sans compte')
# suggestions
ok(rpc('submit_suggestion', {'p_kind': 'idee', 'p_msg': 'court'}, B)[1] is not None, 'suggestion trop courte : refusée')
ok(rpc('submit_suggestion', {'p_kind': 'idee', 'p_msg': 'Ajouter une carte de Noël au Dropper'}, B)[1] is None, 'suggestion envoyée (compte)')
ok(rpc('submit_suggestion', {'p_kind': 'bug', 'p_msg': 'Le saut ne marche pas sur ma manette'}, {})[1] is None, 'suggestion envoyée (sans compte)')
ok(rpc('admin_suggestions', {}, B)[1] is not None, 'liste des suggestions réservée à l’admin')
F.run(f"update public.profiles set role = 'admin' where id = {F.q(A['sub'])};")
L, _ = rpc('admin_suggestions', {}, A); ok(len(L['new']) == 2, 'l’admin voit les 2 suggestions')
sid = [x for x in L['new'] if x['account']][0]['id']
ok(rpc('admin_suggestion_done', {'sid': sid, 'p_reply': 'Bonne idée, c’est prévu !'}, B)[1] is not None, 'traiter : réservé à l’admin')
rpc('admin_suggestion_done', {'sid': sid, 'p_reply': 'Bonne idée, c’est prévu !'}, A)
st, _ = rpc('my_status', {}, B); ok(len(st['notes']) == 1 and st['notes'][0]['reply'].startswith('Bonne'), 'notification chez Bob avec la réponse')
rpc('ack_suggestion', {'sid': sid}, B); st, _ = rpc('my_status', {}, B); ok(st['notes'] == [], 'notification vue : elle ne revient plus')
print('Anti-triche : tout est bon.' if not bad else f'{bad} échec(s)')
sys.exit(1 if bad else 0)
