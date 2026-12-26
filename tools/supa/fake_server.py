"""Faux Supabase pour les tests : chaque appel du site (rpc, tables, connexion) est exécuté sur le PostgreSQL local
qui porte le vrai script supabase/1-schema.sql, avec le rôle et l'identité du joueur (comme PostgREST)."""
import json, subprocess, uuid, re, sys, random, string
from http.server import BaseHTTPRequestHandler, ThreadingHTTPServer

DB = 'ldm'
PW = {}   # e-mail → mot de passe (faux service d'authentification)

def q(v):
    if v is None: return 'null'
    if isinstance(v, bool): return 'true' if v else 'false'
    if isinstance(v, (int, float)): return repr(v)
    if isinstance(v, (dict, list)): v = json.dumps(v)
    tag = 'q' + ''.join(random.choice(string.ascii_lowercase) for _ in range(8))
    return f'${tag}${v}${tag}$'

def run(sql, claims=None, role=None):
    pre = ''
    if role:
        pre = f"set role {role}; set request.jwt.claims = {q(json.dumps(claims or {}))};\n"
    p = subprocess.run(['su', 'postgres', '-c', f'psql -X -q -At -v ON_ERROR_STOP=1 -d {DB}'], input=pre + sql, capture_output=True, text=True)
    if p.returncode != 0:
        m = re.search(r'ERROR:\s+(.*)', p.stderr)
        return None, (m.group(1) if m else p.stderr.strip())
    return p.stdout.strip(), None

def role_of(claims): return 'authenticated' if claims and claims.get('sub') else 'anon'

def do_rpc(fn, args, claims):
    if not re.match(r'^[a-z_]+$', fn): return None, 'bad fn'
    a = ', '.join(f'{k} => {q('{' + ','.join(v) + '}') if k in ('p_tags', 'p_found') else q(v)}' for k, v in (args or {}).items() if re.match(r'^[a-z_]+$', k))
    out, err = run(f'select public.{fn}({a});', claims, role_of(claims))
    if err: return None, err
    if out == '': return None, None
    try: return json.loads(out), None
    except Exception: return out, None

def do_from(b, claims):
    t = b['table']
    if not re.match(r'^[a-z_]+$', t): return None, 'bad table'
    where = ' and '.join(f'{c} = {q(v)}' for c, v in b.get('eq', [])) or 'true'
    op = b['op']
    if op == 'select':
        cols = b.get('cols') or '*'
        if not re.match(r'^[a-z_,* ]+$', cols): return None, 'bad cols'
        order = ''
        if b.get('order'):
            col, asc = b['order']; order = f' order by {col} {"asc" if asc else "desc"}'
        sql = f'select coalesce(json_agg(x), \'[]\') from (select {cols} from public.{t} where {where}{order}) x;'
    elif op == 'update':
        sets = ', '.join(f'{c} = {q(v)}' for c, v in b['values'].items())
        sql = f'with x as (update public.{t} set {sets} where {where} returning *) select coalesce(json_agg(x), \'[]\') from x;'
    elif op == 'insert':
        v = b['values']; cols = ', '.join(v.keys()); vals = ', '.join(q(x) for x in v.values())
        sql = f'with x as (insert into public.{t} ({cols}) values ({vals}) returning *) select coalesce(json_agg(x), \'[]\') from x;'
    elif op == 'delete':
        sql = f'with x as (delete from public.{t} where {where} returning *) select coalesce(json_agg(x), \'[]\') from x;'
    else: return None, 'bad op'
    out, err = run(sql, claims, role_of(claims))
    if err: return None, err
    return json.loads(out), None

def signup(b):
    email = b['email'].lower()
    out, _ = run(f"select id from auth.users where lower(email) = {q(email)};")
    if out: return None, 'User already registered'
    uid = str(uuid.uuid4()); PW[email] = b['password']
    _, err = run(f"insert into auth.users (id, email, raw_user_meta_data, raw_app_meta_data, email_confirmed_at) values ({q(uid)}, {q(email)}, {q(json.dumps(b.get('data') or {}))}::jsonb, '{{\"provider\":\"email\"}}', now());")
    if err: return None, err
    return {'user': {'id': uid, 'email': email}, 'session_id': str(uuid.uuid4())}, None

def signin(b):
    email = b['email'].lower()
    if PW.get(email) != b['password']: return None, 'Invalid login credentials'
    out, _ = run(f"select id from auth.users where lower(email) = {q(email)};")
    if not out: return None, 'Invalid login credentials'
    return {'user': {'id': out, 'email': email}, 'session_id': str(uuid.uuid4())}, None

class H(BaseHTTPRequestHandler):
    def log_message(self, *a): pass
    def cors(self):
        self.send_header('Access-Control-Allow-Origin', '*'); self.send_header('Access-Control-Allow-Headers', '*'); self.send_header('Access-Control-Allow-Methods', 'POST, OPTIONS')
    def do_OPTIONS(self): self.send_response(204); self.cors(); self.end_headers()
    def do_POST(self):
        b = json.loads(self.rfile.read(int(self.headers.get('Content-Length', 0))) or b'{}')
        claims = b.get('claims') or {}
        p = self.path
        if p.startswith('/rpc/'): data, err = do_rpc(p[5:], b.get('args'), claims)
        elif p == '/from': data, err = do_from(b, claims)
        elif p == '/auth/signup': data, err = signup(b)
        elif p == '/auth/signin': data, err = signin(b)
        elif p == '/sql': data, err = run(b['sql'])   # réservé aux tests (rôle postgres)
        else: data, err = None, 'not found'
        r = json.dumps({'data': data, 'error': {'message': err} if err else None}).encode()
        self.send_response(200); self.cors(); self.send_header('Content-Type', 'application/json'); self.end_headers(); self.wfile.write(r)

if __name__ == '__main__':
    port = int(sys.argv[1]) if len(sys.argv) > 1 else 8790
    if len(sys.argv) > 2: DB = sys.argv[2]
    ThreadingHTTPServer(('127.0.0.1', port), H).serve_forever()
