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
ok(r['pts'] == 12.6 and int(sql(f"select sec from public.tickets where id = {F.q(tk)}")) < 200, f"Zone gagnée contre 3 bots Impossible = (10 + 5) × 1,2 × 0,7 = 12,6 (reçu {r['pts']}), durée mesurée malgré 50 min annoncées")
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
# Alice : 2 touches, loup à la fin, 150 s en loup ; Bob : 1 touche, 90 s en loup
rk = [[0, 2, 0, 2, 1, 1500], [1, 1, 1, 1, 0, 900]]
w, _ = rpc('confirm_game', {'tk': tk, 'r': rk}, B); ok(w['why'] == 'wait', 'invité : attend la fin chez l’hôte')
age(tk, 240)
r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': rk}}, A)
w, _ = rpc('confirm_game', {'tk': tk, 'r': rk}, B)
ok(r['pts'] == 0.0 and w['pts'] == 17.0 and w['detail']['verified'], f"Loup en ligne : Alice = 2 × 2 = 4, moins 4 de malus (loup trop longtemps) = 0, Bob = 2 + 5 + 10 = 17 (reçu {r['pts']} / {w['pts']}), partie vérifiée")
# contestation : l'hôte se donne la victoire alors que Bob a reçu l'inverse
F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
tk = start(A, online=True, humans=2, bots=0, mode='loup'); rpc('join_game', {'tk': tk, 'slot': 1}, B); age(tk, 240)
before = float(sql(f"select coalesce(sum(pts),0) from public.points where user_id = {F.q(A['sub'])}"))
r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1, 2, 0, 100], [1, 2, 0, 0, 1, 900]]}}, A)
w, _ = rpc('confirm_game', {'tk': tk, 'r': [[0, 2, 0, 0, 1, 900], [1, 1, 1, 2, 0, 100]]}, B)
after = float(sql(f"select coalesce(sum(pts),0) from public.points where user_id = {F.q(A['sub'])}"))
ok(r['pts'] > 0 and w['why'] == 'dispute' and after == before, f"hôte qui ment sur le classement : points annulés après contrôle (+{r['pts']} puis retirés)")
ok(sql("select count(*) from public.admin_log where action = 'dispute'") == '1', 'contestation signalée à l’administrateur')
# hôte qui gonfle ses touches : l'invité a reçu les vrais chiffres
F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
tk = start(A, online=True, humans=2, bots=0, mode='loup'); rpc('join_game', {'tk': tk, 'slot': 1}, B); age(tk, 240)
r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1, 40, 0, 100], [1, 2, 0, 1, 1, 2300]]}}, A)
w, _ = rpc('confirm_game', {'tk': tk, 'r': [[0, 1, 1, 2, 0, 100], [1, 2, 0, 1, 1, 2300]]}, B)
ok(r['pts'] > 0 and w['why'] == 'dispute', 'hôte qui gonfle ses touches : partie annulée')
# Épervier éclair : tout le monde attrapé en quelques secondes, la partie compte ; à peine ouverte, non
for t, pts in ((6, True), (2, False)):
    F.run("update public.tickets set started_at = started_at - interval '20 seconds';"); tk = start(A, mode='epervier', map='nuages'); age(tk, t)
    r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1, 3, 1, 1], [1, 2, 0, 0, 0, 0], [2, 3, 0, 0, 0, 0], [3, 4, 0, 0, 0, 0]], 'seconds': t}}, A)
    ok((float(r['pts']) > 0) == pts and (pts or r['why'] == 'short'), f"Épervier : trois prises en {t} s = {r['pts']} ({r['why']})")
# barème de Clément, mode par mode (ldm_score) : [[clé, nombre, points]…]
def sc(mode, rows, slot, n=None, sec=120):
    q = f"with r as (select public.ldm_rows({F.q(json.dumps(rows))}::jsonb) j) select coalesce(sum((e->>2)::numeric), 0) from r, jsonb_array_elements(public.ldm_score({F.q(mode)}, j, (select x from jsonb_array_elements(j) x where (x->>0)::int = {slot}), {n or len(rows)}, {sec}, public.ldm_bar())) e"
    return float(sql(q))
L = [[0, 1, 1, 3, 0, 200], [1, 2, 0, 1, 0, 500], [2, 3, 0, 0, 1, 500]]
ok([sc('loup', L, k) for k in range(3)] == [21.0, 10.5, 0.0], f"Loup : {[sc('loup', L, k) for k in range(3)]} = 3×2+5+10, 2+5+5−1,5 (10 s de trop), 0")
E = [[0, 2, 0, 2, 1, 1], [1, 1, 1, 0, 0, 0], [2, 3, 0, 0, 0, 0]]; E3 = [[0, 3, 0, 1, 1, 3], [1, 1, 1, 0, 0, 2], [2, 2, 0, 5, 0, 2]]; EF = [[0, 2, 0, 0, 1, 0], [1, 1, 1, 0, 0, 3]]
ok(sc('epervier', E, 0) == 8 and sc('epervier', E3, 0) == 4, f"Épervier du début : 2 prises en 1 manche = 4 + 4, 1 prise en 3 manches = 2 + 2 ({sc('epervier', E, 0)}, {sc('epervier', E3, 0)})")
ok(sc('epervier', E3, 2) == 11.8 and sc('epervier', EF, 1) == 13.3 and sc('epervier', EF, 0) == 0, f"oiseaux : 2 nids = 5,3 et 2,5 de place, 3 nids = 8,3 et 5 de place ; attrapé puis épervier, ses prises comptent (2 au plus à trois joueurs) : + 4 ({sc('epervier', E3, 2)}, {sc('epervier', EF, 1)})")
D = [[0, 1, 1, 41, 0, 0], [1, 2, 0, 30, 1, 0]]
ok([sc('drapeau', D, 0), sc('drapeau', D, 1)] == [15.3, 12.5], f"Drapeau : 41 ÷ 4 + 5, 30 ÷ 4 + 5 ({sc('drapeau', D, 0)}, {sc('drapeau', D, 1)})")
ok(sc('drapeau', [[0, 1, 1, 9999, 0, 0], [1, 2, 0, 0, 0, 0]], 0, sec=60) == 20, 'score impossible (9999 en 60 s) : ramené à la durée')
ok(sc('loup', [[0, 1, 1, 9999, 0, 10], [1, 2, 0, 0, 1, 500]], 0, sec=20) == 21, 'touches impossibles : une toutes les 8 s au plus (3 au moins)')
R6 = [[3, 1, 1, 4, 0, 130], [0, 2, 0, 3, 0, 200], [2, 3, 0, 4, 0, 220], [4, 4, 0, 3, 1, 250], [5, 5, 0, 5, 0, 350], [1, 6, 0, 8, 0, 630]]
ok([sc('loup', R6, k, sec=180) for k in (3, 0, 2, 4, 5, 1)] == [23, 19, 19, 10, 16.5, 10.5], 'Loup, la partie de Clément : 1:03 en loup coûte 10,5 points, le dernier ne marque plus le plus')
N3 = [[0, 1, 1, 2700, 0, 0], [1, 2, 0, 1500, 0, 0], [2, 3, 0, 99999, 0, 0]]; ok([sc('deneige', N3, k, sec=180) for k in range(3)] == [24.5, 15.5, 23] and sc('deneige', [[0, 1, 1, 900, 0, 0]], 0, sec=60) == 9.5 and sc('deneige', [[0, 1, 1, 900, 0, 0]], 0, sec=20) == 2, 'Déneigeuse : 5 + 5 par tonne + place ; kilos impossibles ramenés à 20 par seconde ; partie abandonnée, pas les 5')
DR = [[0, 1, 1, 1], [1, 2, 0, 1], [2, 3, 0, 0]]; ok([sc('dropper', DR, k) for k in range(3)] == [23, 9.5, 0] and sc('dropper', [[0, 1, 1, 1]], 0) == 5, 'Dropper : 18 au premier + 5 au fond, puis 4,5 + 5 ; seul, pas de bonus de place')
P = lambda cat, sec: [sc('parcours', [[0, 1 if cat else 2, int(cat), 0, 0, sec], [1, 2 if cat else 1, int(not cat), 0, 1, sec]], k, sec=sec) for k in (0, 1)]   # 0 : le chat, 1 : la souris
ok([P(True, s) for s in (4, 12, 33, 300)] == [[10, 0], [8, 2], [6, 4], [6, 4]], f'Parcours : le chat perd 1 point toutes les 5 s (6 au moins), la souris prise en gagne 1 (4 au plus) {[P(True, s) for s in (4, 12, 33, 300)]}')
ok(P(False, 40) == [4, 10], 'Parcours : perle rapportée, 10 pour la souris, 4 pour le chat qui a poursuivi 40 s')
# Déneigeuse contre des bots : la place compte selon leur niveau, et les ajouter ne multiplie rien
def neige(level, bots):
    F.run("update public.tickets set started_at = started_at - interval '20 seconds';"); tk = start(C, mode='deneige', map='cour', bots=bots, humans=1, level=level); age(tk, 60)
    return rpc('finish_game', {'p': {'ticket': tk, 'seconds': 60, 'rows': [[0, 1, 1, 900, 0, 0]] + [[i, i + 1, 0, 500, 0, 0] for i in range(1, bots + 1)]}}, C)[0]
w = [neige('debutant', 0), neige('debutant', 5), neige('impossible', 1)]; ok(w[0]['pts'] == 9.5 and 9.5 < w[1]['pts'] < 12.5 and w[1]['pts'] < w[2]['pts'] < 17, f"Déneigeuse : seul 9,5, contre cinq Débutants {w[1]['pts']}, contre un Impossible {w[2]['pts']}")
# records du Dropper : temps possible et cohérent avec l'horloge du serveur
def drop(c, real, cent):
    F.run("update public.tickets set started_at = started_at - interval '20 seconds';"); tk = start(c, mode='dropper', map='dropper', bots=0, humans=1); age(tk, real); rpc('finish_game', {'p': {'ticket': tk, 'seconds': real, 'rows': [[0, 1, 1, 1, 0, cent]]}}, c)
F.run("update public.league_settings set hour_games = 999, solo_cap = 9999, daily_cap = 9999;")
drop(A, 40, 3950); drop(B, 60, 100); drop(B, 60, 1300); drop(B, 60, 9000); a, _ = rpc('map_records', {'p_map': 'dropper'}, A); b, _ = rpc('map_records', {'p_map': 'dropper'}, B); ok(a['mine'] == 3950 and a['me'] and b['mine'] is None and b['top'] == 3950, f'record : temps impossible, trop court pour la durée ou trop long refusés {a} {b}')
drop(B, 33, 3300); drop(A, 50, 5000); a, _ = rpc('map_records', {'p_map': 'dropper'}, A); ok(a['mine'] == 3950 and a['top'] == 3300 and a['who'] and not a['me'], 'record battu par un autre ; un temps moins bon ne remplace pas le sien'); z, _ = rpc('map_records', {'p_map': 'dropper'}, None); ok(z['top'] == 3300 and z['mine'] is None, 'sans compte : seulement le record de tous')
# tournoi : bonus à la dernière manche seulement, classement refait par le serveur
def tournoi(of, wins, c=A, skip=None):
    tid, r = str(uuid.uuid4()), None
    for k in range(1, of + 1):
        if k == skip: continue
        F.run("update public.tickets set started_at = started_at - interval '20 seconds';")
        tk = start(c, mode='parcours', bots=1, tour=tid, tour_n=k, tour_of=of); age(tk, 60)
        w = k <= wins; r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1 if w else 2, int(w)], [1, 2 if w else 1, int(not w)]]}}, c)
        if k < of and r['detail']['tour'] != []: return 'bonus trop tôt'
    return [x[2] for x in r['detail']['tour']] if r else None
F.run("update public.league_settings set hour_games = 999, solo_cap = 9999, daily_cap = 9999;")
ok(tournoi(3, 3) == [5, 10], 'tournoi de 3 manches gagné : +5 et +10'); ok(tournoi(3, 1) == [5], 'tournoi perdu : +5 seulement')
ok(tournoi(5, 5) == [5, 12] and tournoi(7, 7) == [5, 15], 'multiplicateur : × 1,2 en 5 manches, × 1,5 en 7')
ok(tournoi(3, 3, skip=2) == [], 'manche manquante : pas de bonus')
# tournoi ouvert, plusieurs modes : le bonus ne vient qu'à la fin (close_tour), une fois, et le serveur refait tout
def melange(L, c=A):
    tid = str(uuid.uuid4())
    for k, (md, rows) in enumerate(L, 1):
        F.run("update public.tickets set started_at = started_at - interval '20 seconds';"); tk = start(c, mode=md, bots=1, tour=tid, tour_n=k); age(tk, 60); r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': rows}}, c)
        if r['detail']['tour'] != []: return 'bonus trop tôt', tid
    b, _ = rpc('close_tour', {'p_tour': tid}, c); return [x[2] for x in b.get('tour', [])] if 'error' not in b else b['error'], tid
g = lambda *v: [[0, 1, 1, *v], [1, 2, 0, 0, 0, 0]]; zo = ['zone', g(0, 0, 0)]; eg = ['loup', [[0, 1, 0, 0, 0, 0], [1, 1, 0, 0, 0, 0]]]; pe = ['loup', [[1, 1, 1, 1, 0, 0], [0, 2, 0, 0, 0, 0]]]
tot = lambda c: float(F.run(f"select coalesce(sum(pts), 0) from public.points where user_id = '{c['sub']}';")[0][0])
b, tid = melange([['loup', g(1, 0, 0)], ['drapeau', g(20, 1, 0)], ['deneige', g(300, 0, 0)]]); ok(b == [5, 10], f'tournoi Loup, Drapeau, Déneigeuse : bonus à la fin {b}')
p0 = tot(A); e, _ = rpc('close_tour', {'p_tour': tid}, A); f, _ = rpc('close_tour', {'p_tour': tid}, B); ok(e['error'] == 'done' and f['error'] == 'unknown' and tot(A) == p0, 'une seule fois, et seulement par celui qui l’a ouvert')
ok(melange([zo, eg, pe])[0] == [5], 'tournoi mélangé : l’équilibre entre les modes compte (Zone 10,5 et non 15)'); ok(melange([zo, zo])[0] == 'short', 'moins de trois manches : pas de bonus')
b, _ = melange([['dropper', g(1, 0, 1500)]] * 11); ok(b == [5, 15], f'onze manches : possible, bonus de 7 manches et plus {b}')
r, e = rpc('close_tour', {'p_tour': tid}, None); ok(bool(e) or 'error' in (r or {}), 'sans compte : refusé')
F.run("update public.league_settings set hour_games = 20;")
rl, _ = rpc('league_rules', {}, A); ok('daily_cap' not in rl and rl['bar']['loup_touch'] == 2, 'les plafonds ne sont pas envoyés aux joueurs')
# compte privé : classé, mais pseudo jamais envoyé aux autres (ni à un visiteur) ; lui et l'admin le voient
r, _ = rpc('set_private', {'p_on': True}, B); bd = lambda c: rpc('league_board', {'p_period': 'week', 'p_offset': 0, 'p_mode': None}, c)[0]['rows']
ok(r in (True, 't') and 'Bob' not in json.dumps(bd(A)) and any(x['private'] and x['pseudo'] is None for x in bd(A)), 'compte privé : son pseudo n’est pas envoyé aux autres joueurs')
ok('Bob' not in json.dumps(bd(None)) and any(x['me'] and x['pseudo'] == 'Bob' for x in bd(B)), 'compte privé : caché aux visiteurs, visible pour lui')
F.run(f"update public.profiles set role = 'admin' where id = {F.q(C['sub'])};"); ok('Bob' in json.dumps(bd(C)), 'compte privé : l’admin garde le pseudo sous les yeux'); F.run(f"update public.profiles set role = 'player' where id = {F.q(C['sub'])};")
r, _ = rpc('set_private', {'p_on': False}, B); ok(r in (False, 'f') and 'Bob' in json.dumps(bd(A)), 'compte de nouveau public'); r, e = rpc('set_private', {'p_on': True}, None); ok(e is not None or r is None, 'compte privé : rien sans être connecté')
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
S1 = user('solo@x.fr', 'Solo'); tk = start(S1, mode='dropper', map='dropper', bots=0); age(tk, 60); r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1, 1, 0, 0]], 'seconds': 60}}, S1); ok(float(r['pts']) == 1 and sql(f"select wins from public.points where user_id = {F.q(S1['sub'])}") == '0', f"Dropper en solo : 1 point, pas compté comme victoire ({r['pts']})")
F.run("update public.tickets set started_at = started_at - interval '20 seconds';"); tk = start(S1, mode='zone', bots=0); age(tk, 60); r, _ = rpc('finish_game', {'p': {'ticket': tk, 'rows': [[0, 1, 1, 1, 0, 0]], 'seconds': 60}}, S1); ok(float(r['pts']) == 0, 'autre mode en solo : rien')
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
