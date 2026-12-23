// Imitation de supabase-js pour les tests : mêmes appels que la vraie bibliothèque (ceux dont le site se sert),
// envoyés au faux serveur qui les exécute sur PostgreSQL.
const API = 'http://127.0.0.1:8790';
const post = async (path, body) => (await fetch(API + path, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(body) })).json();

export function createClient() {
  const KEY = 'mock-session' + (new URLSearchParams(location.search).get('mk') || '');   // ?mk=… : deux comptes dans deux onglets du même navigateur
  let session = null; try { session = JSON.parse(localStorage.getItem(KEY) || 'null'); } catch (e) { /* rien */ }
  const subs = [];
  const claims = () => session ? { sub: session.user.id, session_id: session.session_id, role: 'authenticated' } : {};
  const emit = ev => subs.forEach(f => f(ev, session));
  const save = () => { if (session) localStorage.setItem(KEY, JSON.stringify(session)); else localStorage.removeItem(KEY); };
  const auth = {
    async getSession() { return { data: { session } }; },
    onAuthStateChange(f) { subs.push(f); return { data: { subscription: { unsubscribe() {} } } }; },
    async signUp({ email, password, options }) {
      const r = await post('/auth/signup', { email, password, data: options && options.data });
      if (r.error) return { data: {}, error: r.error };
      if (window.__mockConfirm) return { data: { user: r.data.user, session: null }, error: null };   // e-mail à confirmer
      session = r.data; save(); setTimeout(() => emit('SIGNED_IN'), 0);
      return { data: { user: r.data.user, session }, error: null };
    },
    async signInWithPassword({ email, password }) {
      const r = await post('/auth/signin', { email, password });
      if (r.error) return { data: {}, error: r.error };
      session = r.data; save(); setTimeout(() => emit('SIGNED_IN'), 0);
      return { data: { session }, error: null };
    },
    async signInWithOAuth() { return { error: { message: 'oauth non simulé' } }; },
    async signOut({ scope } = {}) { if (scope === 'others') return { error: null }; session = null; save(); emit('SIGNED_OUT'); return { error: null }; },
    async resetPasswordForEmail() { return { error: null }; },
    async updateUser() { return { data: {}, error: null }; },
  };
  const rpc = async (fn, args) => { const r = await post('/rpc/' + fn, { args, claims: claims() }); return { data: r.data, error: r.error }; };
  function from(table) {
    const st = { table, op: 'select', eq: [] };
    const b = {
      select(cols) { if (st.op === 'select') st.cols = cols; return b; },
      eq(c, v) { st.eq.push([c, v]); return b; },
      order(c, o) { st.order = [c, !o || o.ascending !== false]; return b; },
      update(v) { st.op = 'update'; st.values = v; return b; },
      insert(v) { st.op = 'insert'; st.values = v; return b; },
      delete() { st.op = 'delete'; return b; },
      single() { st.one = 'single'; return b; },
      maybeSingle() { st.one = 'maybe'; return b; },
      then(ok, ko) {
        return post('/from', Object.assign({}, st, { claims: claims() })).then(r => {
          if (r.error) return { data: null, error: r.error };
          let d = r.data;
          if (st.one) { if (st.one === 'single' && d.length !== 1) return { data: null, error: { message: 'not single' } }; d = d[0] || null; }
          return { data: d, error: null };
        }).then(ok, ko);
      },
    };
    return b;
  }
  return { auth, rpc, from };
}
