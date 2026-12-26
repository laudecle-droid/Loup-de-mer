#!/usr/bin/env python3
"""Barème : le jeu (src/account/points.js) et le serveur (ldm_score) donnent-ils exactement les mêmes points ? 1200 parties au hasard.
Usage : python3 tools/points_test.py"""
import json, os, random, subprocess, sys
HERE = os.path.dirname(os.path.abspath(__file__)); sys.path.insert(0, os.path.join(HERE, 'supa'))
import fake_server as F
F.DB = 'ldm_t7'; S = f'{HERE}/../supabase'
subprocess.run(f"cp {HERE}/supa/emul.sql /tmp/e7.sql; cp {S}/1-schema.sql /tmp/s7.sql; chmod 644 /tmp/?7.sql; su postgres -c 'dropdb --if-exists ldm_t7; createdb ldm_t7; psql -q -v ON_ERROR_STOP=1 -d ldm_t7 -f /tmp/e7.sql -f /tmp/s7.sql'", shell=True, check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
random.seed(4); cas = []
for i in range(1200):
    md = ['loup', 'epervier', 'drapeau', 'zone', 'dropper', 'parcours', 'deneige'][i % 7]; n = 2 if md == 'parcours' else random.randint(1 if md in ('dropper', 'deneige') else 2, 6); sec = random.randint(8, 200); rows = []
    for k, s in enumerate(random.sample(range(n), n)):
        w = int(k == 0); st = {'loup': [random.randint(0, 9), 0, random.randint(0, 900)], 'epervier': [random.randint(0, 5), int(k == 1), random.randint(0, 5)], 'drapeau': [random.randint(0, 90), int(k == 0), 0], 'zone': [random.randint(0, 12), 0, 0], 'dropper': [int(random.random() < .8), 0, random.randint(1500, 9000)], 'deneige': [random.randint(0, 5000), random.randint(0, 9), 0], 'parcours': [0, int(k == i // 7 % 2), max(0, sec - random.randint(0, 25))]}[md]
        rows.append([s, k + 1, w] + st)
    if md == 'loup': rows[-1][4] = 1
    cas.append([md, sorted(rows), rows[random.randrange(n)], sec])
json.dump(cas, open('/tmp/pts7.json', 'w'))
js = json.loads(subprocess.check_output(['node', '--input-type=module', '-e', f"import {{ score }} from '{HERE}/../src/account/points.js'; import fs from 'fs'; console.log(JSON.stringify(JSON.parse(fs.readFileSync('/tmp/pts7.json')).map(c => score(...c))));"]))
q = f"select json_agg(public.ldm_score(c->>0, c->1, c->2, jsonb_array_length(c->1), (c->>3)::int, public.ldm_bar()) order by i) from jsonb_array_elements({F.q(json.dumps(cas))}::jsonb) with ordinality x(c, i)"
db = json.loads(F.run(q)[0]); nz = lambda l: [[a, float(b), float(c)] for a, b, c in l]
bad = [(c, a, b) for c, a, b in zip(cas, js, db) if nz(a) != nz(b)]
print('OK  1200 parties : mêmes points dans le jeu et sur le serveur' if not bad else f'ÉCHEC {len(bad)} écarts, par exemple {bad[0]}'); sys.exit(bool(bad))
