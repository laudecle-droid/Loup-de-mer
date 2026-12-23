-- =====================================================================
-- Loup de mer — comptes, ligues, modération et statistiques (Supabase)
-- À coller tel quel dans Supabase → SQL Editor → New query → Run.
-- On peut le relancer sans rien casser (il ne supprime aucune donnée).
-- Ensuite : 2-admin.sql (te nommer administrateur), une seule fois.
-- =====================================================================

-- ---------------------------------------------------------------------
-- 1. Outils : dates (heure de Paris) et pseudos
-- ---------------------------------------------------------------------
create or replace function public.ldm_today() returns date language sql stable
as $$ select (now() at time zone 'Europe/Paris')::date $$;

-- minuscules, sans accents, chiffres « à la triche » remis en lettres (c0nn4rd → connard)
create or replace function public.ldm_letters(t text) returns text language sql immutable
as $$ select translate(lower(coalesce(t, '')),
  '0134578@$€!|àáâãäåāçćčèéêëēėęìíîïīñńòóôõöøōùúûüūýÿžźżœæß',
  'oieastbaseiiaaaaaaaccceeeeeeeiiiiinnooooooouuuuuyyzzzoas') $$;
-- forme comparable : lettres seules, lettres répétées réduites (connnnard → conard)
create or replace function public.ldm_norm(t text) returns text language sql immutable
as $$ select regexp_replace(regexp_replace(public.ldm_letters(t), '[^a-z]', '', 'g'), '(.)\1+', '\1', 'g') $$;
-- les mots d'un pseudo, de deux façons (chiffres lus comme des lettres, ou comme des séparateurs) : « Admin123 » contient « admin »
create or replace function public.ldm_tokens(t text) returns setof text language sql immutable
as $$
  select distinct regexp_replace(w, '(.)\1+', '\1', 'g') from (
    select regexp_split_to_table(regexp_replace(public.ldm_letters(t), '[^a-z]+', ' ', 'g'), ' ') w
    union all
    select regexp_split_to_table(regexp_replace(public.ldm_letters(regexp_replace(coalesce(t, ''), '[0-9]', ' ', 'g')), '[^a-z]+', ' ', 'g'), ' ')) x
  where w <> ''
$$;
-- forme pour l'unicité : « Clément », « clement » et « Clé-ment » sont le même pseudo
create or replace function public.ldm_key(t text) returns text language sql immutable
as $$ select regexp_replace(translate(lower(coalesce(t, '')),
  'àáâãäåāçćčèéêëēėęìíîïīñńòóôõöøōùúûüūýÿžźżœæß',
  'aaaaaaaccceeeeeeeiiiiinnooooooouuuuuyyzzzoas'), '[^a-z0-9]', '', 'g') $$;

-- ---------------------------------------------------------------------
-- 2. Tables
-- ---------------------------------------------------------------------
create table if not exists public.profiles (
  id          uuid primary key references auth.users(id) on delete cascade,
  pseudo      text not null,
  role        text not null default 'player' check (role in ('player', 'admin')),
  in_league   boolean not null default true,      -- le joueur apparaît dans les classements
  league_ban  boolean not null default false,     -- écarté des ligues par l'administrateur
  terms_v     int not null default 0,             -- version des conditions acceptée
  terms_at    timestamptz,
  created_at  timestamptz not null default now(),
  last_seen   timestamptz not null default now(),
  last_game   timestamptz,                        -- dernière partie comptée (anti-triche)
  session_id  text,                               -- le seul appareil connecté
  session_at  timestamptz,
  banned      boolean not null default false,
  ban_code    text, ban_note text, banned_at timestamptz
);
create unique index if not exists profiles_pseudo_key on public.profiles (public.ldm_key(pseudo));

-- pseudos interdits : « exact » = le mot seul (pour les mots courts qui se cachent dans d'autres : « con » dans « bacon »)
create table if not exists public.banned_pseudos (
  word   text primary key,
  exact  boolean not null default false,
  note   text,
  added_at timestamptz not null default now()
);

-- points de ligue : un total par joueur, par jour (heure de Paris) et par mode
create table if not exists public.points (
  user_id uuid not null references public.profiles(id) on delete cascade,
  day     date not null,
  mode    text not null,
  pts     numeric not null default 0,
  games   int not null default 0,
  wins    int not null default 0,
  primary key (user_id, day, mode)
);
create index if not exists points_day on public.points (day);

-- parties jouées (statistiques du site ; sans données personnelles pour les joueurs sans compte)
create table if not exists public.games (
  id        bigserial primary key,
  at        timestamptz not null default now(),
  user_id   uuid references public.profiles(id) on delete set null,
  mode      text not null,
  map       text,
  online    boolean not null default false,
  humans    int not null default 1,
  bots      int not null default 0,
  bot_level text,
  seconds   int not null default 0,
  format    text,
  extra     jsonb not null default '{}'
);
create index if not exists games_at on public.games (at);

create table if not exists public.visits (day date primary key, n int not null default 0);

-- réglages des ligues, modifiables par l'administrateur
create table if not exists public.league_settings (
  id         int primary key default 1 check (id = 1),
  daily_cap  int not null default 300,     -- points maximum par jour et par joueur (tous modes)
  game_cap   int not null default 40,      -- points maximum pour une partie
  min_seconds int not null default 30,     -- une partie plus courte ne rapporte rien
  human_w    numeric not null default 1,   -- poids d'un adversaire humain
  bot_w      jsonb not null default '{"debutant":0.25,"intermediaire":0.5,"avance":0.8,"impossible":1}',
  mode_mult  jsonb not null default '{"loup":1,"drapeau":1,"epervier":1,"zone":1,"dropper":1,"parcours":1}',
  updated_at timestamptz not null default now()
);
insert into public.league_settings (id) values (1) on conflict do nothing;

-- modération
create table if not exists public.warnings (
  id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  code text not null, msg text not null, at timestamptz not null default now(), seen_at timestamptz
);
create table if not exists public.appeals (
  id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade,
  msg text not null, at timestamptz not null default now(),
  status text not null default 'pending' check (status in ('pending', 'accepted', 'refused')),
  reply text, decided_at timestamptz
);
-- plusieurs joueurs sur le même écran : chacun rejoint sa place (J2, J3…) avec un code donné par son propre appareil
create table if not exists public.seat_codes (code text primary key, user_id uuid not null references public.profiles(id) on delete cascade, expires_at timestamptz not null);
create table if not exists public.seats (
  token uuid primary key default gen_random_uuid(),
  user_id uuid not null references public.profiles(id) on delete cascade,
  owner uuid references public.profiles(id) on delete set null,   -- le compte de l'écran de jeu (s'il y en a un)
  created_at timestamptz not null default now(), expires_at timestamptz not null
);
create table if not exists public.seat_fails (id bigserial primary key, at timestamptz not null default now());
create table if not exists public.login_log (id bigserial primary key, user_id uuid references public.profiles(id) on delete cascade, at timestamptz not null default now());
create table if not exists public.admin_log (id bigserial primary key, at timestamptz not null default now(), admin uuid, target uuid, action text not null, detail jsonb);

-- ---------------------------------------------------------------------
-- 3. Qui est administrateur, pseudos autorisés
-- ---------------------------------------------------------------------
create or replace function public.is_admin() returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles where id = auth.uid() and role = 'admin') $$;

create or replace function public.ldm_forbidden(p text) returns boolean language sql stable security definer set search_path = public
as $$
  select exists (
    select 1 from public.banned_pseudos b
    where (not b.exact and length(public.ldm_norm(b.word)) > 0 and position(public.ldm_norm(b.word) in public.ldm_norm(p)) > 0)
       or (b.exact and (public.ldm_norm(p) = public.ldm_norm(b.word)
            or exists (select 1 from public.ldm_tokens(p) w where w = public.ldm_norm(b.word)))))
$$;

-- 'ok' | 'format' | 'forbidden' | 'taken' (sert aussi de test de connexion au serveur)
create or replace function public.pseudo_check(p text) returns text language plpgsql stable security definer set search_path = public
as $$
declare q text := btrim(regexp_replace(coalesce(p, ''), '\s+', ' ', 'g'));
begin
  if q !~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9_. -]{3,13}$' or public.ldm_key(q) = '' then return 'format'; end if;
  if q ~* '^joueur[0-9a-f]{6}$' then return 'forbidden'; end if;   -- réservé aux comptes sans pseudo choisi
  if public.ldm_forbidden(q) and not public.is_admin() then return 'forbidden'; end if;   -- l'administrateur peut prendre « admin » dans son pseudo
  if exists (select 1 from public.profiles where public.ldm_key(pseudo) = public.ldm_key(q) and id is distinct from auth.uid()) then return 'taken'; end if;
  return 'ok';
end $$;

-- contrôle à chaque création ou changement de pseudo (même si quelqu'un passe à côté du site)
create or replace function public.ldm_profiles_guard() returns trigger language plpgsql security definer set search_path = public
as $$
begin
  new.pseudo := btrim(regexp_replace(coalesce(new.pseudo, ''), '\s+', ' ', 'g'));
  if tg_op = 'UPDATE' and new.pseudo = old.pseudo then return new; end if;
  if new.pseudo ~ '^joueur[0-9a-f]{6}$' then return new; end if;      -- pseudo provisoire donné par le serveur
  if new.pseudo !~ '^[A-Za-zÀ-ÖØ-öø-ÿ0-9_. -]{3,13}$' then raise exception 'pseudo invalide : 3 à 13 caractères (lettres, chiffres, espace, _ . -)'; end if;
  if new.role <> 'admin' and public.ldm_forbidden(new.pseudo) then raise exception 'pseudo interdit'; end if;
  if tg_op = 'UPDATE' and old.banned and not public.is_admin() then raise exception 'compte suspendu'; end if;
  return new;
end $$;
drop trigger if exists profiles_guard on public.profiles;
create trigger profiles_guard before insert or update of pseudo on public.profiles for each row execute function public.ldm_profiles_guard();

-- un compte vient d'être créé (e-mail ou Google) : sa fiche de joueur
create or replace function public.ldm_new_user() returns trigger language plpgsql security definer set search_path = public
as $$
declare
  m jsonb := coalesce(new.raw_user_meta_data, '{}');
  want text := m->>'pseudo';
  ps text;
begin
  if want is not null and public.pseudo_check(want) = 'ok' then ps := btrim(regexp_replace(want, '\s+', ' ', 'g'));
  else ps := 'joueur' || substr(md5(new.id::text || clock_timestamp()::text), 1, 6); end if;
  insert into public.profiles (id, pseudo, in_league, terms_v, terms_at)
  values (new.id, ps, coalesce((m->>'in_league')::boolean, true),
          coalesce((m->>'terms_v')::int, 0), case when (m->>'terms_v') is not null then now() end)
  on conflict (id) do nothing;
  return new;
end $$;
drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created after insert on auth.users for each row execute function public.ldm_new_user();

-- ---------------------------------------------------------------------
-- 4. Droits : chacun ne voit que ce qui le concerne, l'administrateur voit tout
-- ---------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.banned_pseudos enable row level security;
alter table public.points enable row level security;
alter table public.games enable row level security;
alter table public.visits enable row level security;
alter table public.league_settings enable row level security;
alter table public.warnings enable row level security;
alter table public.appeals enable row level security;
alter table public.login_log enable row level security;
alter table public.admin_log enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_edit on public.profiles;
create policy profiles_edit on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- le joueur ne peut changer que son pseudo et sa participation aux ligues (ni son rôle, ni un bannissement…)
revoke insert, update, delete on public.profiles from anon, authenticated;
grant update (pseudo, in_league) on public.profiles to authenticated;

drop policy if exists points_read on public.points;
create policy points_read on public.points for select using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete on public.points from anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['banned_pseudos', 'games', 'visits', 'league_settings', 'warnings', 'appeals', 'login_log', 'admin_log', 'seat_codes', 'seats', 'seat_fails'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- 5. Session : un seul appareil connecté à la fois
-- ---------------------------------------------------------------------
-- à la connexion : cet appareil devient le seul ; l'autre sera déconnecté à sa prochaine vérification
create or replace function public.claim_session() returns void language plpgsql security definer set search_path = public
as $$
begin
  if auth.uid() is null then return; end if;
  update public.profiles set session_id = auth.jwt()->>'session_id', session_at = now(), last_seen = now() where id = auth.uid();
  -- une ligne au plus par minute (sinon des appels répétés rempliraient le journal)
  if not exists (select 1 from public.login_log where user_id = auth.uid() and at > now() - interval '1 minute') then
    insert into public.login_log (user_id) values (auth.uid());
  end if;
  delete from public.login_log where at < now() - interval '120 days';
end $$;
-- 'ok' (c'est bien cet appareil) | 'other' (un autre appareil a pris la place) | 'none' (pas encore réclamé)
create or replace function public.session_state() returns text language plpgsql security definer set search_path = public
as $$
declare s text;
begin
  if auth.uid() is null then return 'none'; end if;
  select session_id into s from public.profiles where id = auth.uid();
  if s is null then return 'none'; end if;
  if s <> coalesce(auth.jwt()->>'session_id', '') then return 'other'; end if;
  update public.profiles set last_seen = now() where id = auth.uid() and last_seen < now() - interval '5 minutes';
  return 'ok';
end $$;

create or replace function public.accept_terms(v int) returns void language sql security definer set search_path = public
as $$ update public.profiles set terms_v = greatest(terms_v, v), terms_at = now() where id = auth.uid() $$;

-- supprimer son compte (et tout ce qui va avec)
create or replace function public.delete_my_account() returns void language plpgsql security definer set search_path = public, auth
as $$ begin if auth.uid() is not null then delete from auth.users where id = auth.uid(); end if; end $$;

-- ---------------------------------------------------------------------
-- 6. Fin de partie : statistiques du site et points de ligue (calculés ici, pas sur l'appareil)
-- ---------------------------------------------------------------------
-- p : { mode, map, online, humans, bots, level, seconds, format, place, n, win, log, extra }
create or replace function public.finish_game(p jsonb) returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid();
  s public.league_settings;
  pr public.profiles;
  md text := p->>'mode';
  hum int := least(6, greatest(1, coalesce((p->>'humans')::int, 1)));
  bt int := least(5, greatest(0, coalesce((p->>'bots')::int, 0)));
  sec int := least(3600, greatest(0, coalesce((p->>'seconds')::int, 0)));
  n int := least(6, greatest(1, coalesce((p->>'n')::int, hum + bt)));
  place int := least(n, greatest(1, coalesce((p->>'place')::int, n)));
  won boolean := coalesce((p->>'win')::boolean, false);
  lvl text := coalesce(p->>'level', 'intermediaire');
  ex jsonb := '{}';
  strength numeric; perf numeric; pts numeric := 0; today_pts numeric; mult numeric; why text := 'ok';
  seated boolean := false;
begin
  if md is null or md !~ '^[a-z]{2,12}$' then return jsonb_build_object('pts', 0, 'why', 'mode'); end if;
  select * into s from public.league_settings where id = 1;
  -- statistiques : la partie est notée une fois (par l'hôte en ligne), sans données personnelles
  if coalesce((p->>'log')::boolean, true)
     and (uid is null or not exists (select 1 from public.games where user_id = uid and at > now() - interval '15 seconds'))
     and (select count(*) from public.games where at > now() - interval '1 hour') < 5000 then
    select coalesce(jsonb_object_agg(k, v), '{}') into ex
      from (select k, v from jsonb_each(case when jsonb_typeof(p->'extra') = 'object' then p->'extra' else '{}' end) as e(k, v)
            where jsonb_typeof(v) = 'number' and k ~ '^[a-z_]{1,16}$' limit 8) x;
    insert into public.games (user_id, mode, map, online, humans, bots, bot_level, seconds, format, extra)
    values (uid, md, left(p->>'map', 20), coalesce((p->>'online')::boolean, false), hum, bt, case when bt > 0 then left(lvl, 16) end, sec, left(p->>'format', 12), ex);
  end if;
  -- joueur d'une place de l'écran partagé (J2, J3…) : ses points vont sur son compte
  if p ? 'seat' then
    uid := null;
    if (p->>'seat') ~ '^[0-9a-f-]{36}$' then select x.user_id into uid from public.seats x where x.token = (p->>'seat')::uuid and x.expires_at > now(); end if;
    if uid is null then return jsonb_build_object('pts', 0, 'why', 'seat'); end if;
    seated := true;
  end if;
  if uid is null then return jsonb_build_object('pts', 0, 'why', 'anon'); end if;
  select * into pr from public.profiles where id = uid;
  if pr.id is null then return jsonb_build_object('pts', 0, 'why', 'anon'); end if;
  if pr.banned then return jsonb_build_object('pts', 0, 'why', 'banned'); end if;
  if not seated and pr.session_id is not null and pr.session_id <> coalesce(auth.jwt()->>'session_id', '') then return jsonb_build_object('pts', 0, 'why', 'other'); end if;
  if sec < s.min_seconds or n < 2 then return jsonb_build_object('pts', 0, 'why', 'short'); end if;
  -- anti-triche : on ne peut pas avoir joué plus longtemps que le temps écoulé depuis la partie précédente
  if pr.last_game is not null and extract(epoch from now() - pr.last_game) < sec * 0.85 then return jsonb_build_object('pts', 0, 'why', 'fast'); end if;
  -- adversaires : un humain compte plein, un bot selon son niveau
  strength := (hum - 1) * s.human_w + bt * coalesce((s.bot_w->>lvl)::numeric, 0.5);
  perf := case when won then 1 else (n - place)::numeric / (n - 1) end;
  mult := coalesce((s.mode_mult->>md)::numeric, 1);
  pts := round(least(s.game_cap, least(sec, 360) / 60.0 * 1.5 + perf * 12 * (0.5 + strength)) * mult, 1);
  select coalesce(sum(x.pts), 0) into today_pts from public.points x where x.user_id = uid and x.day = public.ldm_today();
  if today_pts + pts > s.daily_cap then pts := greatest(0, s.daily_cap - today_pts); why := 'cap'; end if;
  if mult = 0 then why := 'off'; end if;
  insert into public.points as t (user_id, day, mode, pts, games, wins) values (uid, public.ldm_today(), md, pts, 1, case when won then 1 else 0 end)
  on conflict (user_id, day, mode) do update set pts = t.pts + excluded.pts, games = t.games + 1, wins = t.wins + excluded.wins;
  update public.profiles set last_game = now(), last_seen = now() where id = uid;
  return jsonb_build_object('pts', pts, 'why', why, 'today', today_pts + pts, 'cap', s.daily_cap, 'pseudo', pr.pseudo);
end $$;

-- sur son téléphone : un code à 6 chiffres, valable 10 minutes, pour rejoindre une place sur l'écran d'un autre
create or replace function public.seat_code() returns jsonb language plpgsql security definer set search_path = public
as $$
declare c text; e timestamptz := now() + interval '10 minutes';
begin
  if auth.uid() is null then raise exception 'connecte-toi d''abord'; end if;
  if exists (select 1 from public.profiles where id = auth.uid() and banned) then raise exception 'compte suspendu'; end if;
  delete from public.seat_codes where user_id = auth.uid() or expires_at < now();
  loop
    c := lpad(floor(random() * 1000000)::int::text, 6, '0');
    exit when not exists (select 1 from public.seat_codes where code = c);
  end loop;
  insert into public.seat_codes (code, user_id, expires_at) values (c, auth.uid(), e);
  return jsonb_build_object('code', c, 'expires_at', e);
end $$;
-- sur l'écran de jeu : le code tapé à une place → un jeton pour cette place (12 h) ; { error } si le code ne va pas
create or replace function public.seat_join(p_code text) returns jsonb language plpgsql security definer set search_path = public
as $$
declare r public.seat_codes; t uuid; ps text;
begin
  -- contre ceux qui essaieraient tous les codes : 30 erreurs par minute au plus, pour tout le site
  if (select count(*) from public.seat_fails where at > now() - interval '1 minute') >= 30 then return jsonb_build_object('error', 'busy'); end if;
  delete from public.seat_codes where expires_at < now();
  select * into r from public.seat_codes where code = btrim(coalesce(p_code, ''));
  if r.code is null then
    insert into public.seat_fails default values;
    delete from public.seat_fails where at < now() - interval '1 hour';
    return jsonb_build_object('error', 'code');
  end if;
  delete from public.seat_codes where code = r.code;
  delete from public.seats where expires_at < now();
  insert into public.seats (user_id, owner, expires_at) values (r.user_id, auth.uid(), now() + interval '12 hours') returning token into t;
  select pseudo into ps from public.profiles where id = r.user_id;
  return jsonb_build_object('token', t, 'pseudo', ps, 'same', r.user_id = auth.uid());
end $$;
create or replace function public.seat_leave(p_token uuid) returns void language sql security definer set search_path = public
as $$ delete from public.seats where token = p_token $$;

create or replace function public.log_visit() returns void language sql security definer set search_path = public
as $$ insert into public.visits as v (day, n) values (public.ldm_today(), 1) on conflict (day) do update set n = v.n + 1 $$;

-- ---------------------------------------------------------------------
-- 7. Ligues : semaine (lundi → dimanche) et mois, heure de Paris
-- ---------------------------------------------------------------------
create or replace function public.ldm_period(p_period text, p_offset int)
returns table (d_from date, d_to date, ends_at timestamptz) language plpgsql stable
as $$
declare t date := public.ldm_today();
begin
  if p_period = 'month' then
    d_from := (date_trunc('month', t) + make_interval(months => p_offset))::date;
    d_to := ((d_from + interval '1 month')::date - 1);
  else
    d_from := date_trunc('week', t)::date + 7 * p_offset;
    d_to := d_from + 6;
  end if;
  ends_at := ((d_to + 1)::timestamp at time zone 'Europe/Paris');
  return next;
end $$;

-- classement : les 100 premiers (et toi si tu es plus loin) ; p_mode null = tous les modes
create or replace function public.league_board(p_period text default 'week', p_offset int default 0, p_mode text default null)
returns jsonb language sql stable security definer set search_path = public
as $$
  with b as (select * from public.ldm_period(p_period, p_offset)),
  s as (select x.user_id, sum(x.pts) pts, sum(x.games) games, sum(x.wins) wins
        from public.points x, b where x.day between b.d_from and b.d_to and (p_mode is null or x.mode = p_mode) group by x.user_id),
  r as (select s.*, pr.pseudo, rank() over (order by s.pts desc, s.wins desc) rk,
               row_number() over (order by s.pts desc, s.wins desc, pr.pseudo) rn
        from s join public.profiles pr on pr.id = s.user_id
        where pr.in_league and not pr.league_ban and not pr.banned and s.pts > 0)
  select jsonb_build_object('from', b.d_from, 'to', b.d_to, 'ends_at', b.ends_at, 'players', (select count(*) from r),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'pseudo', pseudo, 'pts', round(pts, 1), 'games', games, 'wins', wins,
                      'me', user_id = auth.uid(), 'uid', case when public.is_admin() then user_id end) order by rn)
                      from r where rn <= 100 or user_id = auth.uid()), '[]'::jsonb))
  from b
$$;

-- mon résumé : rang de la semaine et du mois, totaux par mode
create or replace function public.my_summary() returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'week', (select x from jsonb_array_elements(public.league_board('week', 0, null)->'rows') x where (x->>'me')::boolean limit 1),
    'month', (select x from jsonb_array_elements(public.league_board('month', 0, null)->'rows') x where (x->>'me')::boolean limit 1),
    'today', (select coalesce(sum(pts), 0) from public.points where user_id = auth.uid() and day = public.ldm_today()),
    'cap', (select daily_cap from public.league_settings where id = 1),
    'modes', (select coalesce(jsonb_object_agg(mode, jsonb_build_object('pts', round(pts, 1), 'games', games, 'wins', wins)), '{}')
              from (select mode, sum(pts) pts, sum(games) games, sum(wins) wins from public.points where user_id = auth.uid() group by mode) m))
$$;

-- ---------------------------------------------------------------------
-- 8. Modération : avertissements, bannissements, demandes de réexamen
-- ---------------------------------------------------------------------
create or replace function public.my_status() returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'banned', pr.banned, 'code', pr.ban_code, 'note', pr.ban_note, 'at', pr.banned_at,
    'appeal', (select jsonb_build_object('id', a.id, 'status', a.status, 'reply', a.reply, 'at', a.at, 'decided_at', a.decided_at)
               from public.appeals a where a.user_id = pr.id order by a.at desc limit 1),
    'warnings', coalesce((select jsonb_agg(jsonb_build_object('id', w.id, 'code', w.code, 'msg', w.msg, 'at', w.at) order by w.at)
               from public.warnings w where w.user_id = pr.id and w.seen_at is null), '[]'::jsonb),
    'warn_total', (select count(*) from public.warnings w where w.user_id = pr.id))
  from public.profiles pr where pr.id = auth.uid()
$$;
create or replace function public.ack_warning(wid bigint) returns void language sql security definer set search_path = public
as $$ update public.warnings set seen_at = now() where id = wid and user_id = auth.uid() and seen_at is null $$;
create or replace function public.submit_appeal(msg text) returns void language plpgsql security definer set search_path = public
as $$
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and banned) then raise exception 'ton compte n''est pas suspendu'; end if;
  if length(btrim(coalesce(msg, ''))) < 20 then raise exception 'écris au moins 20 caractères'; end if;
  if exists (select 1 from public.appeals where user_id = auth.uid() and status = 'pending') then raise exception 'une demande est déjà en cours d''examen'; end if;
  if (select count(*) from public.appeals where user_id = auth.uid()) >= 3 then raise exception 'nombre maximum de demandes atteint'; end if;
  insert into public.appeals (user_id, msg) values (auth.uid(), left(btrim(msg), 1500));
end $$;

create or replace function public.ldm_need_admin() returns void language plpgsql stable security definer set search_path = public
as $$ begin if not public.is_admin() then raise exception 'réservé à l''administrateur'; end if; end $$;
create or replace function public.ldm_log(target uuid, action text, detail jsonb) returns void language sql security definer set search_path = public
as $$ insert into public.admin_log (admin, target, action, detail) values (auth.uid(), target, action, detail) $$;

create or replace function public.admin_warn(target uuid, code text, msg text) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  insert into public.warnings (user_id, code, msg) values (target, code, left(msg, 1000));
  perform public.ldm_log(target, 'warn', jsonb_build_object('code', code, 'msg', msg)); end $$;
create or replace function public.admin_ban(target uuid, code text, note text) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  if target = auth.uid() then raise exception 'tu ne peux pas te bannir toi-même'; end if;
  update public.profiles set banned = true, ban_code = code, ban_note = left(note, 1000), banned_at = now() where id = target;
  perform public.ldm_log(target, 'ban', jsonb_build_object('code', code, 'note', note)); end $$;
create or replace function public.admin_unban(target uuid) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  update public.profiles set banned = false, ban_code = null, ban_note = null, banned_at = null where id = target;
  perform public.ldm_log(target, 'unban', null); end $$;
create or replace function public.admin_decide_appeal(aid bigint, accept boolean, reply text) returns void language plpgsql security definer set search_path = public
as $$ declare u uuid; begin perform public.ldm_need_admin();
  update public.appeals set status = case when accept then 'accepted' else 'refused' end, reply = left(admin_decide_appeal.reply, 1000), decided_at = now()
   where id = aid and status = 'pending' returning user_id into u;
  if u is null then raise exception 'demande introuvable ou déjà traitée'; end if;
  if accept then update public.profiles set banned = false, ban_code = null, ban_note = null, banned_at = null where id = u; end if;
  perform public.ldm_log(u, 'appeal', jsonb_build_object('accept', accept, 'reply', reply)); end $$;

-- pseudo : l'administrateur peut en imposer un nouveau, ou le remettre à zéro (le joueur devra en choisir un autre)
create or replace function public.admin_reset_pseudo(target uuid) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  update public.profiles set pseudo = 'joueur' || substr(md5(target::text || clock_timestamp()::text), 1, 6) where id = target;
  perform public.ldm_log(target, 'reset_pseudo', null); end $$;
create or replace function public.admin_set_pseudo(target uuid, p text) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  if exists (select 1 from public.profiles where public.ldm_key(pseudo) = public.ldm_key(p) and id <> target) then raise exception 'pseudo déjà pris'; end if;
  update public.profiles set pseudo = p where id = target;
  perform public.ldm_log(target, 'set_pseudo', jsonb_build_object('pseudo', p)); end $$;

-- ligues : écarter ou réintégrer un joueur, corriger ses points (le jour même, dans un mode)
create or replace function public.admin_league(target uuid, allowed boolean) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  update public.profiles set league_ban = not allowed where id = target;
  perform public.ldm_log(target, 'league', jsonb_build_object('allowed', allowed)); end $$;
create or replace function public.admin_adjust_points(target uuid, md text, delta numeric, note text) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  insert into public.points as t (user_id, day, mode, pts) values (target, public.ldm_today(), md, greatest(0, delta))
  on conflict (user_id, day, mode) do update set pts = greatest(0, t.pts + delta);
  perform public.ldm_log(target, 'points', jsonb_build_object('mode', md, 'delta', delta, 'note', note)); end $$;
-- efface tous les points d'une période (par exemple ceux d'un tricheur)
create or replace function public.admin_clear_points(target uuid, p_period text, p_offset int) returns void language plpgsql security definer set search_path = public
as $$ declare b record; begin perform public.ldm_need_admin();
  select * into b from public.ldm_period(p_period, p_offset);
  delete from public.points where user_id = target and day between b.d_from and b.d_to;
  perform public.ldm_log(target, 'clear_points', jsonb_build_object('period', p_period, 'offset', p_offset)); end $$;

create or replace function public.admin_settings(p jsonb) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  update public.league_settings set
    daily_cap = greatest(0, coalesce((p->>'daily_cap')::int, daily_cap)),
    game_cap = greatest(0, coalesce((p->>'game_cap')::int, game_cap)),
    min_seconds = greatest(0, coalesce((p->>'min_seconds')::int, min_seconds)),
    human_w = greatest(0, coalesce((p->>'human_w')::numeric, human_w)),
    bot_w = coalesce(p->'bot_w', bot_w), mode_mult = coalesce(p->'mode_mult', mode_mult), updated_at = now()
  where id = 1;
  perform public.ldm_log(null, 'settings', p); end $$;

-- comptes, avec leur e-mail et leur manière de se connecter (lu dans auth.users, invisible pour les joueurs)
create or replace function public.admin_users() returns jsonb language plpgsql stable security definer set search_path = public, auth
as $$ begin perform public.ldm_need_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', pr.id, 'pseudo', pr.pseudo, 'email', u.email,
      'provider', coalesce(u.raw_app_meta_data->>'provider', 'email'), 'role', pr.role, 'in_league', pr.in_league, 'league_ban', pr.league_ban,
      'banned', pr.banned, 'created_at', pr.created_at, 'last_seen', pr.last_seen, 'confirmed', u.email_confirmed_at is not null,
      'week', (select round(coalesce(sum(x.pts), 0), 1) from public.points x, public.ldm_period('week', 0) b where x.user_id = pr.id and x.day between b.d_from and b.d_to),
      'games', (select coalesce(sum(x.games), 0) from public.points x where x.user_id = pr.id),
      'warns', (select count(*) from public.warnings w where w.user_id = pr.id)) order by pr.last_seen desc)
    from public.profiles pr join auth.users u on u.id = pr.id), '[]'::jsonb);
end $$;
create or replace function public.admin_user(target uuid) returns jsonb language plpgsql stable security definer set search_path = public, auth
as $$ begin perform public.ldm_need_admin();
  return (select jsonb_build_object('profile', to_jsonb(pr) - 'session_id', 'email', u.email, 'provider', coalesce(u.raw_app_meta_data->>'provider', 'email'),
    'modes', (select coalesce(jsonb_object_agg(mode, jsonb_build_object('pts', round(pts, 1), 'games', games, 'wins', wins)), '{}')
              from (select mode, sum(pts) pts, sum(games) games, sum(wins) wins from public.points where user_id = pr.id group by mode) m),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', day, 'pts', round(pts, 1), 'games', games) order by day desc), '[]')
             from (select day, sum(pts) pts, sum(games) games from public.points where user_id = pr.id and day > public.ldm_today() - 30 group by day) d),
    'warnings', (select coalesce(jsonb_agg(to_jsonb(w) order by w.at desc), '[]') from public.warnings w where w.user_id = pr.id),
    'appeals', (select coalesce(jsonb_agg(to_jsonb(a) order by a.at desc), '[]') from public.appeals a where a.user_id = pr.id),
    'logins', (select coalesce(jsonb_agg(l.at order by l.at desc), '[]') from (select at from public.login_log where user_id = pr.id order by at desc limit 15) l),
    'log', (select coalesce(jsonb_agg(jsonb_build_object('at', g.at, 'action', g.action, 'detail', g.detail) order by g.at desc), '[]')
            from (select al.* from public.admin_log al where al.target = pr.id order by al.at desc limit 20) g))
    from public.profiles pr join auth.users u on u.id = pr.id where pr.id = admin_user.target);
end $$;
-- pseudos déjà pris qui tombent sous la liste des mots interdits (après un ajout à la liste)
create or replace function public.admin_flagged() returns jsonb language plpgsql stable security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', id, 'pseudo', pseudo)) from public.profiles where role <> 'admin' and public.ldm_forbidden(pseudo)), '[]'::jsonb);
end $$;
create or replace function public.admin_appeals() returns jsonb language plpgsql stable security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  return coalesce((select jsonb_agg(jsonb_build_object('id', a.id, 'user_id', a.user_id, 'pseudo', pr.pseudo, 'msg', a.msg, 'at', a.at,
      'code', pr.ban_code, 'note', pr.ban_note) order by a.at)
    from public.appeals a join public.profiles pr on pr.id = a.user_id where a.status = 'pending'), '[]'::jsonb);
end $$;

-- ---------------------------------------------------------------------
-- 9. Statistiques du site (onglet administrateur), sur les p_days derniers jours
-- ---------------------------------------------------------------------
create or replace function public.site_stats(p_days int default 30) returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare d0 date := public.ldm_today() - greatest(1, p_days) + 1; t0 timestamptz;
begin
  perform public.ldm_need_admin();
  t0 := (d0::timestamp at time zone 'Europe/Paris');
  return jsonb_build_object(
    'days', p_days,
    'accounts', (select count(*) from public.profiles),
    'banned', (select count(*) from public.profiles where banned),
    'in_league', (select count(*) from public.profiles where in_league and not league_ban and not banned),
    'active', jsonb_build_object('d1', (select count(*) from public.profiles where last_seen > now() - interval '1 day'),
                                 'd7', (select count(*) from public.profiles where last_seen > now() - interval '7 days'),
                                 'd30', (select count(*) from public.profiles where last_seen > now() - interval '30 days')),
    'new_by_day', (select coalesce(jsonb_object_agg(d, n), '{}') from (select (created_at at time zone 'Europe/Paris')::date d, count(*) n from public.profiles where created_at >= t0 group by 1) x),
    'visits_by_day', (select coalesce(jsonb_object_agg(day, n), '{}') from public.visits where day >= d0),
    'games_by_day', (select coalesce(jsonb_object_agg(d, n), '{}') from (select (at at time zone 'Europe/Paris')::date d, count(*) n from public.games where at >= t0 group by 1) x),
    'games', (select count(*) from public.games where at >= t0),
    'hours', (select coalesce(jsonb_object_agg(h, n), '{}') from (select extract(hour from at at time zone 'Europe/Paris')::int h, count(*) n from public.games where at >= t0 group by 1) x),
    'week_players', (select count(distinct user_id) from public.points x, public.ldm_period('week', 0) b where x.day between b.d_from and b.d_to),
    'modes', (select coalesce(jsonb_object_agg(mode, st), '{}') from (
      select g.mode, jsonb_build_object(
        'games', count(*), 'seconds', round(avg(g.seconds)), 'online', round(100.0 * avg(case when g.online then 1 else 0 end)),
        'humans', round(avg(g.humans), 2), 'bots', round(avg(g.bots), 2), 'with_bots', round(100.0 * avg(case when g.bots > 0 then 1 else 0 end)),
        'accounts', count(distinct g.user_id),
        'maps', (select coalesce(jsonb_object_agg(coalesce(map, '?'), n), '{}') from (select map, count(*) n from public.games where mode = g.mode and at >= t0 group by map) m),
        'levels', (select coalesce(jsonb_object_agg(bot_level, n), '{}') from (select bot_level, count(*) n from public.games where mode = g.mode and at >= t0 and bot_level is not null group by bot_level) l),
        'formats', (select coalesce(jsonb_object_agg(coalesce(format, 'single'), n), '{}') from (select format, count(*) n from public.games where mode = g.mode and at >= t0 group by format) f),
        'extra', (select coalesce(jsonb_object_agg(k, a), '{}') from (select e.k, round(avg((e.v)::text::numeric), 2) a from public.games gg, jsonb_each(gg.extra) e(k, v)
                   where gg.mode = g.mode and gg.at >= t0 and jsonb_typeof(e.v) = 'number' group by e.k) xx),
        'points', (select round(coalesce(sum(pts), 0)) from public.points where mode = g.mode and day >= d0)) st
      from public.games g where g.at >= t0 group by g.mode) z));
end $$;

-- les fonctions d'administration ne sont pas appelables sans compte
do $$ declare f text; begin
  foreach f in array array['admin_warn(uuid,text,text)', 'admin_ban(uuid,text,text)', 'admin_unban(uuid)', 'admin_decide_appeal(bigint,boolean,text)',
    'admin_reset_pseudo(uuid)', 'admin_set_pseudo(uuid,text)', 'admin_league(uuid,boolean)', 'admin_adjust_points(uuid,text,numeric,text)',
    'admin_clear_points(uuid,text,int)', 'admin_settings(jsonb)', 'admin_users()', 'admin_user(uuid)', 'admin_flagged()', 'admin_appeals()',
    'site_stats(int)', 'delete_my_account()', 'seat_code()', 'claim_session()', 'accept_terms(int)', 'ack_warning(bigint)', 'submit_appeal(text)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- outils internes : appelés seulement par les fonctions ci-dessus
  revoke execute on function public.ldm_log(uuid, text, jsonb) from public, anon, authenticated;
  revoke execute on function public.ldm_need_admin() from public, anon, authenticated;
  revoke execute on function public.ldm_new_user() from public, anon, authenticated;
  revoke execute on function public.ldm_profiles_guard() from public, anon, authenticated;
end $$;

-- ---------------------------------------------------------------------
-- 10. Liste de départ des pseudos interdits (à compléter dans l'onglet administrateur)
-- ---------------------------------------------------------------------
insert into public.banned_pseudos (word, exact, note) values
  -- injures et vulgarités
  ('connard', false, 'injure'), ('connasse', false, 'injure'), ('con', true, 'injure'), ('cons', true, 'injure'),
  ('salope', false, 'injure'), ('salaud', false, 'injure'), ('encule', false, 'injure'), ('batard', false, 'injure'),
  ('pute', true, 'injure'), ('putes', true, 'injure'), ('putain', false, 'vulgarité'), ('pétasse', false, 'injure'), ('poufiasse', false, 'injure'),
  ('merde', false, 'vulgarité'), ('chier', true, 'vulgarité'), ('bite', true, 'vulgarité'), ('bites', true, 'vulgarité'), ('couille', false, 'vulgarité'),
  ('chatte', true, 'vulgarité'), ('nique', true, 'vulgarité'), ('niquer', false, 'vulgarité'), ('ntm', true, 'injure'), ('fdp', true, 'injure'),
  ('tg', true, 'injure'), ('ta gueule', false, 'injure'), ('tagueule', false, 'injure'), ('abruti', false, 'injure'), ('débile', true, 'injure'),
  ('mongol', true, 'injure'), ('gogol', true, 'injure'), ('attardé', true, 'injure'), ('sous merde', false, 'injure'), ('baltringue', false, 'injure'),
  ('branleur', false, 'vulgarité'), ('branlette', false, 'vulgarité'), ('suceur', false, 'vulgarité'), ('suce', true, 'vulgarité'),
  ('sexe', true, 'vulgarité'), ('porno', false, 'vulgarité'), ('cul', true, 'vulgarité'), ('teub', true, 'vulgarité'), ('zizi', true, 'vulgarité'),
  ('fuck', false, 'vulgarité'), ('fucker', false, 'vulgarité'), ('shit', true, 'vulgarité'), ('bitch', false, 'injure'), ('asshole', false, 'injure'),
  ('cunt', true, 'injure'), ('dick', true, 'vulgarité'), ('pussy', false, 'vulgarité'), ('whore', false, 'injure'), ('slut', true, 'injure'),
  ('motherfucker', false, 'injure'), ('wanker', false, 'injure'), ('penis', true, 'vulgarité'), ('vagin', true, 'vulgarité'),
  -- propos haineux ou discriminatoires
  ('pd', true, 'haine'), ('pede', true, 'haine'), ('pédé', true, 'haine'), ('tapette', false, 'haine'), ('tarlouze', false, 'haine'),
  ('gouine', false, 'haine'), ('negre', false, 'haine'), ('negro', true, 'haine'), ('bougnoule', false, 'haine'), ('youpin', false, 'haine'),
  ('feuj', true, 'haine'), ('bicot', false, 'haine'), ('chintok', false, 'haine'), ('niakoué', false, 'haine'), ('nigger', false, 'haine'),
  ('nigga', false, 'haine'), ('faggot', false, 'haine'), ('retard', true, 'haine'), ('nazi', true, 'haine'), ('nazis', true, 'haine'),
  ('neonazi', false, 'haine'), ('heil', true, 'haine'), ('sieg heil', false, 'haine'), ('kkk', true, 'haine'),
  ('raciste', false, 'haine'), ('terroriste', false, 'haine'), ('jihad', false, 'haine'), ('djihad', false, 'haine'), ('daech', false, 'haine'),
  ('viol', true, 'crime'), ('violeur', false, 'crime'), ('rape', true, 'crime'), ('pedophile', false, 'crime'), ('pédophile', false, 'crime'), ('pedo', true, 'crime'),
  -- personnalités liées à des crimes graves
  ('hitler', false, 'personnalité criminelle'), ('adolf', true, 'personnalité criminelle'), ('mussolini', false, 'personnalité criminelle'),
  ('staline', false, 'personnalité criminelle'), ('stalin', true, 'personnalité criminelle'), ('pol pot', false, 'personnalité criminelle'),
  ('ben laden', false, 'personnalité criminelle'), ('benladen', false, 'personnalité criminelle'), ('himmler', false, 'personnalité criminelle'),
  ('goebbels', false, 'personnalité criminelle'), ('eichmann', false, 'personnalité criminelle'), ('mengele', false, 'personnalité criminelle'),
  ('breivik', false, 'personnalité criminelle'), ('dutroux', false, 'personnalité criminelle'), ('fourniret', false, 'personnalité criminelle'),
  ('merah', true, 'personnalité criminelle'), ('epstein', false, 'personnalité criminelle'),
  -- usurpation : se faire passer pour l'administrateur ou le jeu
  ('admin', true, 'usurpation'), ('admins', true, 'usurpation'), ('administrateur', false, 'usurpation'), ('moderateur', false, 'usurpation'), ('modérateur', false, 'usurpation'),
  ('modo', true, 'usurpation'), ('staff', true, 'usurpation'), ('support', true, 'usurpation'), ('officiel', false, 'usurpation'),
  ('loup de mer', false, 'usurpation'), ('loupdemer', false, 'usurpation'), ('bot', true, 'usurpation'), ('bots', true, 'usurpation')
on conflict (word) do nothing;
