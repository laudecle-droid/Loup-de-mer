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

-- compte privé (26.2) : classé, mais son pseudo n'est montré à personne dans les ligues
alter table public.profiles add column if not exists private boolean not null default false;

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
-- barème v2 (23.4) : présence, adversaires battus, victoire ; plafonds relevés (une seule fois, l'admin peut ensuite les changer)
alter table public.league_settings add column if not exists guest_w numeric not null default 0.5;      -- poids d'un humain sans compte
alter table public.league_settings add column if not exists minute_pts numeric not null default 1;     -- points par minute jouée
alter table public.league_settings add column if not exists max_minutes int not null default 8;        -- minutes comptées au plus
alter table public.league_settings add column if not exists beat_pts numeric not null default 4;       -- par adversaire battu (× sa force)
alter table public.league_settings add column if not exists win_bonus numeric not null default 6;      -- bonus de victoire (× force moyenne)
alter table public.league_settings add column if not exists solo_cap int not null default 400;         -- par jour, parties non vérifiées (bots, même écran)
alter table public.league_settings add column if not exists hour_games int not null default 20;        -- parties comptées par heure au plus
alter table public.league_settings add column if not exists v int not null default 1;
update public.league_settings set daily_cap = greatest(daily_cap, 1000), game_cap = greatest(game_cap, 60), v = 2 where v < 2;
-- barème v3 (24.1) : plafonds du jour doublés, et une partie gagnée vite (Épervier à deux) compte aussi (une seule fois, l'admin peut ensuite les changer)
update public.league_settings set daily_cap = greatest(daily_cap, 2000), solo_cap = greatest(solo_cap, 800), min_seconds = least(min_seconds, 15), v = 3 where v < 3;
-- barème v4 (26.0, écrit par Clément) : plus de points au temps, chaque mode a ses propres actions. Tout est dans « bar »,
-- modifiable par l'administrateur (les colonnes minute_pts, max_minutes, beat_pts et win_bonus ne servent plus).
alter table public.league_settings add column if not exists bar jsonb not null default '{}';
update public.league_settings set game_cap = greatest(game_cap, 100), v = 4 where v < 4;
-- barème v5 (27.8) : le Parcours a ses propres actions (levier, perle, souris attrapée, victoire) ; l'ancienne valeur enregistrée par l'admin est oubliée une fois
update public.league_settings set bar = bar - 'pa_win', v = 5 where v < 5;
-- barème v6 (28.3) : Loup, la place compte et plus le temps passé en loup ; Parcours, le chat gagne de moins en moins avec le temps, la souris de plus en plus
update public.league_settings set bar = bar - 'pa_win' - 'pa_lever' - 'pa_pearl' - 'pa_catch' - 'loup_time', v = 6 where v < 6;
-- barème v7 (28.8) : Parcours par paliers de 5 s (chat 10, 9, 8… ; souris 1, 2, 3…), Dropper bien plus pour les premiers arrivés, Drapeau × 0,4
update public.league_settings set bar = bar - 'pa_win' - 'pa_min' - 'pa_time' - 'dp_place' - 'dp_first' - 'dp_end', mode_mult = mode_mult || '{"drapeau":0.4}', v = 7 where v < 7;
-- barème v8 (28.11) : Épervier, le nid ne se multiplie plus (10 nids donnaient 340 points) : 1,5 puis 0,5 de plus à chaque nid
update public.league_settings set bar = bar - 'ep_nest' - 'ep_mult', v = 8 where v < 8;
-- plafonds du jour relevés (28.15) : on jouait trop vite au bout des points sans autre joueur en ligne
update public.league_settings set solo_cap = greatest(solo_cap, 2000), daily_cap = greatest(daily_cap, 4000), v = 9 where v < 9;
-- barème v10 (28.21) : Loup, 2 points par touche, et un malus progressif quand on reste loup trop longtemps
update public.league_settings set bar = bar - 'loup_touch' - 'loup_long', v = 10 where v < 10;
-- barème v11 (28.27) : les modes rapportent à peu près autant par minute de jeu (mesuré avec tools/bots/points.mjs) ; la Déneigeuse chronométrée devient un mode comme les autres
update public.league_settings set bar = bar - 'ep_nest' - 'dr_div', mode_mult = mode_mult || '{"drapeau":1,"zone":0.7,"dropper":0.4,"deneige":1}', v = 11 where v < 11;
-- barème v12 (28.29) : équilibre entre les rôles d'un même mode (mesuré avec tools/bots/roles.mjs) : l'épervier du début gagnait trois à cinq fois plus qu'un oiseau, la souris trois fois plus que le chat
update public.league_settings set bar = bar - 'ep_catch' - 'ep_all' - 'ep_inc' - 'ep_place' - 'pa_min' - 'pa_lose', v = 12 where v < 12;
-- barème v13 (28.51) : Zone, des touches dégressives (2, puis 1, puis 0,5) : un très bon joueur y gagnait deux à quatre fois plus qu'ailleurs
update public.league_settings set bar = bar - 'zo_hit' - 'zo_hit2' - 'zo_hit3', v = 13 where v < 13;
create or replace function public.ldm_bar() returns jsonb language sql stable security definer set search_path = public
as $$ select '{"loup_touch":2,"loup_free":5,"loup_place":10,"loup_long":0.5,"ep_catch":2,"ep_all":4,"ep_nest":2.5,"ep_inc":0.25,"ep_place":5,"dr_div":4,"dr_flag":5,"dr_best":5,
  "zo_hit":2,"zo_hit2":1,"zo_hit3":0.5,"zo_place":10,"zo_last":5,"dp_top":18,"dp_end":5,"pa_win":10,"pa_step":5,"pa_min":6,"pa_lose":4,"dn_play":5,"dn_t":5,"dn_place":6,"nb":0.1,"to_win":10,"to_play":5,"to_mult5":1.2,"to_mult7":1.5}'::jsonb
  || coalesce((select bar from public.league_settings where id = 1), '{}') $$;
-- part des points venue de parties non vérifiées (pour leur plafond à part)
alter table public.points add column if not exists solo numeric not null default 0;

-- meilleurs temps du Dropper, par compte et par carte (centièmes de seconde)
create table if not exists public.records (user_id uuid not null references public.profiles(id) on delete cascade, map text not null, best int not null check (best > 0), at timestamptz not null default now(), primary key (user_id, map));
create index if not exists records_best on public.records (map, best);

-- tickets de partie : ouverts par le serveur au début, fermés une seule fois à la fin. La durée est mesurée
-- par le serveur, le mode et les adversaires sont fixés au départ, un compte n'a qu'une partie ouverte à la fois.
create table if not exists public.tickets (
  id uuid primary key default gen_random_uuid(),
  owner uuid references public.profiles(id) on delete cascade,   -- null : écran sans compte (places J2, J3… seulement)
  mode text not null, map text, online boolean not null default false,
  humans int not null default 1, bots int not null default 0, level text,
  started_at timestamptz not null default now(), done_at timestamptz, day date,
  rows jsonb, disputed boolean not null default false
);
-- tournoi : les manches d'un même tournoi portent le même identifiant (numéro de la manche, nombre de manches)
alter table public.tickets add column if not exists tour uuid;
alter table public.tickets add column if not exists tour_n int;
alter table public.tickets add column if not exists tour_of int;
alter table public.tickets add column if not exists sec int;
create index if not exists tickets_tour on public.tickets (tour) where tour is not null;
create index if not exists tickets_owner on public.tickets (owner, started_at);
create table if not exists public.ticket_players (
  ticket uuid not null references public.tickets(id) on delete cascade,
  slot int not null,
  user_id uuid not null references public.profiles(id) on delete cascade,
  how text not null default 'owner' check (how in ('owner', 'join', 'seat')),
  claim jsonb, pts numeric, solo numeric not null default 0, why text, detail jsonb,
  primary key (ticket, slot), unique (ticket, user_id)
);
create index if not exists ticket_players_user on public.ticket_players (user_id);

-- suggestions des joueurs à l'administrateur (depuis Paramètres) ; réponse et notification une fois traitée
create table if not exists public.suggestions (
  id bigserial primary key,
  user_id uuid references public.profiles(id) on delete set null,   -- null : joueur sans compte (pas de notification)
  kind text not null default 'idee' check (kind in ('idee', 'bug', 'carte', 'autre')),
  msg text not null, at timestamptz not null default now(),
  status text not null default 'new' check (status in ('new', 'done')),
  reply text, done_at timestamptz, seen_at timestamptz
);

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
-- amis (25.0) : une ligne par paire (a < b) ; by_id : qui a demandé ; 'no' : refusé (il ne peut pas redemander avant 7 jours)
create table if not exists public.friendships (
  a uuid not null references public.profiles(id) on delete cascade, b uuid not null references public.profiles(id) on delete cascade,
  by_id uuid not null, hidden boolean not null default false, status text not null default 'wait' check (status in ('wait', 'ok', 'no')), at timestamptz not null default now(),
  primary key (a, b), check (a < b));
create index if not exists friendships_b on public.friendships (b);
-- présence : « en ligne » = vu il y a moins d'une minute ; le code du salon n'est montré qu'aux amis
create table if not exists public.presence (user_id uuid primary key references public.profiles(id) on delete cascade, room text, state text not null default 'home', at timestamptz not null default now());
create table if not exists public.invites (from_id uuid not null references public.profiles(id) on delete cascade, to_id uuid not null references public.profiles(id) on delete cascade, room text not null, at timestamptz not null default now(), primary key (from_id, to_id));
create table if not exists public.friend_tries (id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade, at timestamptz not null default now());
create index if not exists friend_tries_u on public.friend_tries (user_id, at);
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
alter table public.seat_codes enable row level security;
alter table public.seats enable row level security;
alter table public.seat_fails enable row level security;
alter table public.friendships enable row level security;
alter table public.presence enable row level security;
alter table public.invites enable row level security;
alter table public.friend_tries enable row level security;
alter table public.tickets enable row level security;
alter table public.ticket_players enable row level security;
alter table public.suggestions enable row level security;
alter table public.records enable row level security;

drop policy if exists profiles_read on public.profiles;
create policy profiles_read on public.profiles for select using (id = auth.uid() or public.is_admin());
drop policy if exists profiles_edit on public.profiles;
create policy profiles_edit on public.profiles for update using (id = auth.uid()) with check (id = auth.uid());
-- le joueur ne peut changer que son pseudo et sa participation aux ligues (ni son rôle, ni un bannissement…)
revoke insert, update, delete, truncate, references, trigger on public.profiles from anon, authenticated;
grant update (pseudo, in_league) on public.profiles to authenticated;

drop policy if exists points_read on public.points;
create policy points_read on public.points for select using (user_id = auth.uid() or public.is_admin());
revoke insert, update, delete, truncate, references, trigger on public.points from anon, authenticated;

do $$ declare t text; begin
  foreach t in array array['banned_pseudos', 'games', 'visits', 'league_settings', 'warnings', 'appeals', 'login_log', 'admin_log', 'seat_codes', 'seats', 'seat_fails', 'tickets', 'ticket_players', 'suggestions', 'friendships', 'presence', 'invites', 'friend_tries', 'records'] loop
    execute format('drop policy if exists admin_all on public.%I', t);
    execute format('create policy admin_all on public.%I for all using (public.is_admin()) with check (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate, references, trigger on public.%I from authenticated', t);   -- tout passe par les fonctions
  end loop;
  -- les pseudos interdits et les réglages restent modifiables par l'admin depuis son onglet (vérifié par admin_all)
  grant insert, update, delete on public.banned_pseudos to authenticated;
  grant update on public.league_settings to authenticated;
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
-- Statistiques d'une partie (sans données personnelles), notée une fois
create or replace function public.ldm_log_game(uid uuid, md text, map text, online boolean, hum int, bt int, lvl text, sec int, fmt text, extra jsonb)
returns void language plpgsql security definer set search_path = public
as $$
declare ex jsonb := '{}';
begin
  if (select count(*) from public.games where at > now() - interval '1 hour') >= 5000 then return; end if;
  if uid is not null and exists (select 1 from public.games where user_id = uid and at > now() - interval '15 seconds') then return; end if;
  select coalesce(jsonb_object_agg(k, v), '{}') into ex
    from (select k, v from jsonb_each(case when jsonb_typeof(extra) = 'object' then extra else '{}' end) as e(k, v)
          where jsonb_typeof(v) = 'number' and k ~ '^[a-z_]{1,16}$' limit 8) x;
  insert into public.games (user_id, mode, map, online, humans, bots, bot_level, seconds, format, extra)
  values (uid, md, left(map, 20), online, least(6, greatest(1, hum)), least(5, greatest(0, bt)), case when bt > 0 then left(lvl, 16) end, least(3600, greatest(0, sec)), left(fmt, 12), ex);
end $$;

-- ce compte peut-il jouer pour des points ? (pas suspendu, et sur l'appareil où il est connecté)
create or replace function public.ldm_player_ok(uid uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.profiles pr where pr.id = uid and not pr.banned
                    and (pr.session_id is null or pr.session_id = coalesce(auth.jwt()->>'session_id', ''))) $$;
-- un compte n'a qu'une partie ouverte : en commencer (ou en rejoindre) une autre abandonne la précédente
create or replace function public.ldm_close_open(uid uuid, keep uuid) returns void language sql security definer set search_path = public
as $$
  update public.tickets set done_at = now() where owner = uid and done_at is null and id <> keep;
  delete from public.ticket_players tp using public.tickets t where tp.ticket = t.id and t.done_at is null and t.id <> keep and tp.user_id = uid;
$$;
-- classement normalisé : [[indice, place, victoire, a, b, c], …] trié. a, b, c : les chiffres du mode (0 s'ils manquent)
--   loup : touches, loup à la fin (0/1), dixièmes de seconde en loup · épervier : prises, épervier du début (0/1), nids rejoints
--   (épervier du début : manche où tout le monde est pris, 0 sinon) · drapeau : score, drapeau à la fin (0/1) · zone : touches · dropper : arrivé (0/1), -, centièmes de seconde · parcours : (inutilisé), souris (0/1)
create or replace function public.ldm_rows(r jsonb) returns jsonb language sql immutable
as $$ select coalesce(jsonb_agg(jsonb_build_array((x->>0)::int, (x->>1)::int, case when (x->>2) in ('1', 'true') then 1 else 0 end,
        case when (x->>3) ~ '^[0-9]{1,5}$' then (x->>3)::int else 0 end, case when (x->>4) ~ '^[0-9]{1,5}$' then (x->>4)::int else 0 end,
        case when (x->>5) ~ '^[0-9]{1,5}$' then (x->>5)::int else 0 end) order by (x->>0)::int), '[]')
      from jsonb_array_elements(case when jsonb_typeof(r) = 'array' then r else '[]' end) x
      where jsonb_typeof(x) = 'array' and (x->>0) ~ '^[0-5]$' and (x->>1) ~ '^[1-6]$' $$;

-- Les points d'un joueur dans une partie, action par action : [[clé, nombre, points], …], avant la force et le nombre de joueurs.
-- Les chiffres viennent du jeu : ils sont bornés par ce qui est possible (durée mesurée par le serveur, nombre d'adversaires).
create or replace function public.ldm_score(md text, v_rows jsonb, r jsonb, n int, sec int, b jsonb) returns jsonb language plpgsql immutable
as $$
declare o jsonb := '[]'; v1 int := (r->>3)::int; v2 int := (r->>4)::int; v3 int := (r->>5)::int; place int := least(n, greatest(1, (r->>1)::int));
  k int; tot numeric; best int; pl numeric := case when n > 1 then (n - place)::numeric / (n - 1) else 0 end;
begin
  if md = 'loup' then
    -- au plus une touche toutes les 8 s (les bots les plus vifs en font 3 par minute) : deux amis qui se passent le loup sans jouer ne gagnent rien de plus
    k := least(v1, greatest(3, sec / 8)); if k > 0 then o := o || jsonb_build_array(jsonb_build_array('loup_touch', k, k * (b->>'loup_touch')::numeric)); end if;
    if v2 = 0 and exists (select 1 from jsonb_array_elements(v_rows) e where (e->>4) = '1') then o := o || jsonb_build_array(jsonb_build_array('loup_free', 1, (b->>'loup_free')::numeric)); end if;
    -- la place au classement (comme à la Zone) : le temps passé en loup ne rapporte rien en lui-même
    if pl > 0 then o := o || jsonb_build_array(jsonb_build_array('loup_place', place, round(pl * (b->>'loup_place')::numeric, 1))); end if;
    -- trop longtemps loup : au-delà de sa part (durée / joueurs), chaque tranche de 5 s coûte un peu plus que la précédente (jamais sous zéro)
    k := least(20, (v3 - sec * 10 / n) / 50);
    if k > 0 then
      select coalesce(sum((e->>2)::numeric), 0) into tot from jsonb_array_elements(o) e; tot := round(least(tot, k * (k + 1) / 2 * (b->>'loup_long')::numeric), 1);
      if tot > 0 then o := o || jsonb_build_array(jsonb_build_array('loup_long', (v3 - sec * 10 / n) / 10, -tot)); end if;
    end if;
  elsif md = 'epervier' then
    -- les prises comptent pour tous les éperviers : celui du début, et les oiseaux attrapés qui chassent à leur tour
    k := least(v1, n - 1); if k > 0 then o := o || jsonb_build_array(jsonb_build_array('ep_catch', k, k * (b->>'ep_catch')::numeric)); end if;
    if v2 = 1 then
      if v3 > 0 then o := o || jsonb_build_array(jsonb_build_array('ep_all', v3, greatest(1, (b->>'ep_all')::numeric + 1 - v3))); end if;
    else
      k := least(v3, 10, sec / 3); tot := 0; for i in 1..k loop tot := tot + (b->>'ep_nest')::numeric + (b->>'ep_inc')::numeric * (i - 1); end loop;
      if k > 0 then o := o || jsonb_build_array(jsonb_build_array('ep_nest', k, round(tot, 1))); end if;
      -- tenir plus longtemps que les autres oiseaux compte aussi
      if pl > 0 then o := o || jsonb_build_array(jsonb_build_array('ep_place', place, round(pl * (b->>'ep_place')::numeric, 1))); end if;
    end if;
  elsif md = 'drapeau' then
    select max((e->>3)::int) into best from jsonb_array_elements(v_rows) e;
    k := least(v1, sec); if k > 0 then o := o || jsonb_build_array(jsonb_build_array('dr_div', k, round(k / greatest(0.1, (b->>'dr_div')::numeric), 1))); end if;
    if v2 = 1 then o := o || jsonb_build_array(jsonb_build_array('dr_flag', 1, (b->>'dr_flag')::numeric)); end if;
    if v1 > 0 and v1 = best then o := o || jsonb_build_array(jsonb_build_array('dr_best', 1, (b->>'dr_best')::numeric)); end if;
  elsif md = 'zone' then
    k := least(v1, sec, 8 * (n - 1)); if k > 0 then o := o || jsonb_build_array(jsonb_build_array('zo_hit', k, round(least(k, 3) * (b->>'zo_hit')::numeric + least(3, greatest(0, k - 3)) * (b->>'zo_hit2')::numeric + greatest(0, k - 6) * (b->>'zo_hit3')::numeric, 1))); end if;
    if pl > 0 then o := o || jsonb_build_array(jsonb_build_array('zo_place', place, round(pl * (b->>'zo_place')::numeric, 1))); end if;
    if (r->>2) = '1' then o := o || jsonb_build_array(jsonb_build_array('zo_last', 1, (b->>'zo_last')::numeric)); end if;
  elsif md = 'dropper' then
    -- le premier au fond prend presque tout, puis de moins en moins : la part de joueurs battus, au carré
    if pl > 0 then o := o || jsonb_build_array(jsonb_build_array('dp_top', place, round(pl * pl * (b->>'dp_top')::numeric, 1))); end if;
    if v1 = 1 then o := o || jsonb_build_array(jsonb_build_array('dp_end', 1, (b->>'dp_end')::numeric)); end if;
  elsif md = 'deneige' then
    -- chronométrée : la partie finie, puis les kilos (v1, au plus 20 par seconde : au-delà, personne n'y arrive), puis la place à plusieurs
    if sec >= 50 then o := o || jsonb_build_array(jsonb_build_array('dn_play', 1, (b->>'dn_play')::numeric)); end if;
    k := least(v1, sec * 20); if k > 0 then o := o || jsonb_build_array(jsonb_build_array('dn_t', k, round(k * (b->>'dn_t')::numeric / 1000, 1))); end if;
    if pl > 0 then o := o || jsonb_build_array(jsonb_build_array('dn_place', place, round(pl * (b->>'dn_place')::numeric, 1))); end if;
  elsif md = 'parcours' then
    -- v2 : souris (1) ou chat (0) ; v3 : secondes jouées, retenues si elles collent à la durée mesurée ici.
    -- Le chat part de 10 et perd 1 point toutes les 5 s, sans descendre sous 6 ; battu, il a 1 point toutes les 10 s (4 au plus).
    -- La souris prise a gagné 1 point toutes les 5 s (4 au plus), et 10 si elle rentre avec la perle.
    if v3 between sec - 15 and sec then k := v3; else k := sec; end if;
    tot := (b->>'pa_win')::numeric; best := floor(k / greatest(1, (b->>'pa_step')::numeric));
    if v2 = 1 and (r->>2) = '1' then o := o || jsonb_build_array(jsonb_build_array('pa_win', 1, tot));
    elsif v2 = 1 then if best > 0 then o := o || jsonb_build_array(jsonb_build_array('pa_hold', k, least((b->>'pa_lose')::numeric, best))); end if;
    elsif (r->>2) = '1' then o := o || jsonb_build_array(jsonb_build_array('pa_catch', k, greatest((b->>'pa_min')::numeric, tot - best)));
    elsif best >= 2 then o := o || jsonb_build_array(jsonb_build_array('pa_beat', k, least((b->>'pa_lose')::numeric, best / 2))); end if;
  end if;
  return o;
end $$;

-- Bonus de tournoi, à la dernière manche seulement : [[clé, nombre de manches, points], …]. Le serveur refait lui-même le
-- classement à partir des manches qu'il a enregistrées (même tournoi, même hôte, toutes jouées et non contestées).
create or replace function public.ldm_tour(t public.tickets, x_slot int, x_user uuid, s public.league_settings, b jsonb) returns jsonb language plpgsql stable security definer set search_path = public
as $$
declare o jsonb; played int; mine int; me numeric; top numeric; k numeric;
begin
  if t.tour is null or t.tour_n is distinct from t.tour_of or t.tour_of < 3 then return '[]'; end if;
  select count(distinct q.tour_n) into played from public.tickets q where q.tour = t.tour and q.owner is not distinct from t.owner and q.tour_of = t.tour_of
    and q.done_at is not null and not q.disputed and q.sec >= least(4, s.min_seconds) and q.started_at > now() - interval '4 hours';
  if played < t.tour_of or exists (select 1 from public.tickets q where q.tour = t.tour and q.tour_n = t.tour_of and q.done_at is not null and q.id <> t.id) then return '[]'; end if;
  -- participation : avoir joué au moins la moitié des manches, dont la dernière
  select count(distinct q.tour_n) into mine from public.tickets q join public.ticket_players tp on tp.ticket = q.id where q.tour = t.tour and q.owner is not distinct from t.owner and tp.user_id = x_user;
  if mine * 2 < t.tour_of then return '[]'; end if;
  o := jsonb_build_array(jsonb_build_array('to_play', t.tour_of, (b->>'to_play')::numeric));
  -- même calcul que le jeu (tourRecord) : la somme des points d'action de chaque manche, dans son mode et avec l'équilibre entre les modes ;
  -- à égalité, le nombre de victoires. Un tournoi peut enchaîner plusieurs modes.
  -- S'il y a au moins deux joueurs, les bots sont hors classement
  with man as (select distinct on (q.tour_n) q.mode as md, q.rows as rk, q.sec as sc from public.tickets q where q.tour = t.tour and q.owner is not distinct from t.owner and q.done_at is not null order by q.tour_n, q.done_at desc),
    cum as (select (e->>0)::int as slot, sum(round((select coalesce(sum((l->>2)::numeric), 0) from jsonb_array_elements(public.ldm_score(md, rk, e, jsonb_array_length(rk), sc, b)) l) * coalesce((s.mode_mult->>md)::numeric, 1), 1)) * 1000 + sum((e->>2)::int) as v
            from man, jsonb_array_elements(rk) e group by 1)
  select max(v) filter (where slot = x_slot), max(v) into me, top from cum where t.humans < 2 or slot < t.humans;
  if me is not null and me = top then
    k := case when t.tour_of < 5 then 1 when t.tour_of < 7 then (b->>'to_mult5')::numeric else (b->>'to_mult7')::numeric end;
    o := o || jsonb_build_array(jsonb_build_array('to_win', t.tour_of, round((b->>'to_win')::numeric * k, 1)));
  end if;
  return o;
end $$;

-- Début de partie : p = { mode, map, online, humans, bots, level, slot, tour, tour_n, tour_of } → identifiant du ticket
create or replace function public.start_game(p jsonb) returns uuid language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); t uuid; md text := p->>'mode';
  hum int := least(6, greatest(1, coalesce((p->>'humans')::int, 1)));
  bt int := least(5, greatest(0, coalesce((p->>'bots')::int, 0)));
begin
  if md is null or md !~ '^[a-z]{2,12}$' or hum + bt > 6 then return null; end if;
  if uid is null then
    if (select count(*) from public.tickets where owner is null and started_at > now() - interval '1 hour') >= 3000 then return null; end if;
  else
    if not public.ldm_player_ok(uid) then return null; end if;
    if exists (select 1 from public.tickets where owner = uid and started_at > now() - interval '8 seconds') then return null; end if;
  end if;
  insert into public.tickets (owner, mode, map, online, humans, bots, level)
  values (uid, md, left(p->>'map', 20), coalesce((p->>'online')::boolean, false), hum, bt, left(coalesce(p->>'level', 'intermediaire'), 16)) returning id into t;
  -- tournoi ouvert : le nombre de manches n'est connu qu'à la fin (close_tour) ; un jeu d'avant la 28.51 l'annonce encore
  if (p->>'tour') ~ '^[0-9a-f]{8}-[0-9a-f-]{27}$' and (p->>'tour_n') ~ '^[1-9][0-9]?$' then
    update public.tickets set tour = (p->>'tour')::uuid, tour_n = (p->>'tour_n')::int, tour_of = case when (p->>'tour_of') ~ '^[3-9]$' then (p->>'tour_of')::int end where id = t;
  end if;
  if uid is not null then
    perform public.ldm_close_open(uid, t);
    insert into public.ticket_players (ticket, slot, user_id, how) values (t, least(5, greatest(0, coalesce((p->>'slot')::int, 0))), uid, 'owner');
  end if;
  delete from public.tickets where done_at is null and started_at < now() - interval '1 day';
  return t;
end $$;

-- En ligne : un invité avec compte s'inscrit sur le ticket de l'hôte (dans les 2 minutes), à sa place dans la partie
create or replace function public.join_game(tk uuid, slot int) returns text language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); t public.tickets;
begin
  if uid is null then return 'anon'; end if;
  select * into t from public.tickets where id = tk;
  if t.done_at is null and exists (select 1 from public.ticket_players x where x.ticket = tk and x.user_id = uid and x.slot = join_game.slot) then return 'ok'; end if;   -- reconnexion
  if t.id is null or not t.online or t.done_at is not null or t.started_at < now() - interval '2 minutes' then return 'closed'; end if;
  if slot is null or slot < 0 or slot >= t.humans then return 'slot'; end if;
  if not public.ldm_player_ok(uid) then return 'refused'; end if;
  if exists (select 1 from public.ticket_players x where x.ticket = tk and (x.user_id = uid or x.slot = join_game.slot)) then return 'taken'; end if;
  perform public.ldm_close_open(uid, tk);
  insert into public.ticket_players (ticket, slot, user_id, how) values (tk, join_game.slot, uid, 'join');
  return 'ok';
end $$;

-- Même écran : un joueur entré à sa place avec son code (J2, J3…) est inscrit par l'écran
create or replace function public.seat_game(tk uuid, slot int, seat uuid) returns text language plpgsql security definer set search_path = public
as $$
declare t public.tickets; u uuid;
begin
  select * into t from public.tickets where id = tk;
  if t.id is null or t.done_at is not null or t.started_at < now() - interval '2 minutes' then return 'closed'; end if;
  if t.owner is distinct from auth.uid() then return 'owner'; end if;
  if slot is null or slot < 0 or slot >= t.humans then return 'slot'; end if;
  select x.user_id into u from public.seats x where x.token = seat and x.expires_at > now() and x.owner is not distinct from auth.uid();
  if u is null then return 'seat'; end if;
  if exists (select 1 from public.profiles where id = u and banned) then return 'refused'; end if;
  if exists (select 1 from public.ticket_players x where x.ticket = tk and (x.user_id = u or x.slot = seat_game.slot)) then return 'taken'; end if;
  perform public.ldm_close_open(u, tk);
  insert into public.ticket_players (ticket, slot, user_id, how) values (tk, seat_game.slot, u, 'seat');
  return 'ok';
end $$;

-- annule les points d'un ticket contesté (classement envoyé par l'hôte différent de celui reçu par un invité)
create or replace function public.ldm_dispute(tk uuid) returns void language plpgsql security definer set search_path = public
as $$
declare t public.tickets; x record;
begin
  select * into t from public.tickets where id = tk for update;
  if t.id is null or t.disputed then return; end if;
  update public.tickets set disputed = true where id = tk;
  for x in select * from public.ticket_players where ticket = tk and coalesce(pts, 0) > 0 loop
    update public.points set pts = greatest(0, pts - x.pts), solo = greatest(0, solo - x.solo) where user_id = x.user_id and day = t.day and mode = t.mode;
  end loop;
  update public.ticket_players set pts = 0, solo = 0, why = 'dispute' where ticket = tk;
  insert into public.admin_log (admin, target, action, detail) values (null, t.owner, 'dispute', jsonb_build_object('ticket', tk, 'mode', t.mode));
end $$;

-- Fin de partie : p = { ticket, rows: [[indice, place, victoire]…], seconds, format, extra, log }
-- Le serveur calcule les points de chaque compte inscrit sur le ticket, d'après le classement de celui qui l'a ouvert.
-- Sans ticket (joueur sans compte), la partie n'est notée que pour les statistiques.
create or replace function public.finish_game(p jsonb) returns jsonb language plpgsql security definer set search_path = public
as $$
declare
  uid uuid := auth.uid(); s public.league_settings; t public.tickets; x record; pr public.profiles;
  v_rows jsonb; r jsonb; v_sec int; n int; acc int; guests int; verified boolean; strength numeric; avg numeric; mult numeric;
  won boolean; bar jsonb := public.ldm_bar(); lines jsonb; trn jsonb; sub numeric; nbk numeric; bonus numeric; v_pts numeric; v_solo numeric; today_pts numeric; today_solo numeric; v_why text;
  out jsonb := '[]'; mine jsonb := null;
begin
  -- joueur sans compte : statistiques seulement
  if not (p ? 'ticket') or coalesce(p->>'ticket', '') !~ '^[0-9a-f-]{36}$' then
    if uid is null and (p->>'mode') ~ '^[a-z]{2,12}$' and coalesce((p->>'log')::boolean, true) then
      perform public.ldm_log_game(null, p->>'mode', p->>'map', coalesce((p->>'online')::boolean, false), coalesce((p->>'humans')::int, 1),
        coalesce((p->>'bots')::int, 0), p->>'level', coalesce((p->>'seconds')::int, 0), p->>'format', p->'extra');
    end if;
    return jsonb_build_object('pts', 0, 'why', case when uid is null then 'anon' else 'old' end);
  end if;
  select * into t from public.tickets where id = (p->>'ticket')::uuid for update;
  if t.id is null then return jsonb_build_object('pts', 0, 'why', 'ticket'); end if;
  if t.owner is distinct from uid then return jsonb_build_object('pts', 0, 'why', 'owner'); end if;
  if t.done_at is not null then return jsonb_build_object('pts', 0, 'why', 'done'); end if;
  select * into s from public.league_settings where id = 1;
  -- durée mesurée par le serveur (au plus celle que l'appareil annonce, compte à rebours compris)
  v_sec := floor(least(extract(epoch from now() - t.started_at), coalesce((p->>'seconds')::numeric, 1e6) + 10));
  v_rows := public.ldm_rows(p->'rows');
  update public.tickets set done_at = now(), day = public.ldm_today(), rows = v_rows, sec = v_sec where id = t.id;
  if coalesce((p->>'log')::boolean, true) then
    perform public.ldm_log_game(uid, t.mode, t.map, t.online, t.humans, t.bots, t.level, v_sec, p->>'format', p->'extra');
  end if;
  if t.started_at < now() - interval '2 hours' then return jsonb_build_object('pts', 0, 'why', 'expired'); end if;
  n := t.humans + t.bots;
  select count(*) into acc from public.ticket_players where ticket = t.id;
  verified := t.online and (select count(*) from public.ticket_players where ticket = t.id and how in ('owner', 'join')) >= 2;
  guests := greatest(0, t.humans - acc);
  mult := coalesce((s.mode_mult->>t.mode)::numeric, 1);
  for x in select * from public.ticket_players where ticket = t.id order by slot loop
    v_why := 'ok'; v_pts := 0; v_solo := 0; lines := '[]'; trn := '[]'; sub := 0; avg := 0; nbk := 1;
    r := (select e from jsonb_array_elements(v_rows) e where (e->>0)::int = x.slot limit 1);
    select * into pr from public.profiles where id = x.user_id;
    if pr.id is null or pr.banned then v_why := 'banned';
    elsif v_sec < (case t.mode when 'parcours' then least(8, s.min_seconds) when 'epervier' then least(4, s.min_seconds) else s.min_seconds end) or (n < 2 and t.mode not in ('dropper', 'deneige')) then v_why := 'short';
    elsif r is null then v_why := 'rows';
    elsif (select count(*) from public.ticket_players tp join public.tickets tt on tt.id = tp.ticket
           where tp.user_id = x.user_id and tt.done_at > now() - interval '1 hour' and coalesce(tp.pts, 0) > 0) >= s.hour_games then v_why := 'hour';
      -- plus de points cette heure-ci, mais la partie compte quand même pour les défis de la semaine
      insert into public.points as q (user_id, day, mode, pts, solo, games, wins) values (x.user_id, public.ldm_today(), t.mode, 0, 0, 1, case when (r->>2) = '1' and n > 1 then 1 else 0 end)
      on conflict (user_id, day, mode) do update set games = q.games + 1, wins = q.wins + excluded.wins;
    else
      won := (r->>2) = '1' and n > 1;
      -- adversaires : un compte compte plein, un humain sans compte à moitié, un bot selon son niveau
      strength := (acc - 1) * s.human_w + guests * s.guest_w + t.bots * coalesce((s.bot_w->>t.level)::numeric, 0.5);
      avg := case when n > 1 then round(strength / (n - 1), 2) else 0.5 end;   -- Dropper en solo : presque rien (1 point en arrivant au fond)
      strength := avg; if t.mode = 'deneige' then avg := 1; end if;   -- on y joue contre la neige : la force des autres ne change que les points de place
      nbk := 1 + greatest(0, (case when t.mode = 'deneige' then t.humans else n end) - 2) * (bar->>'nb')::numeric;   -- plus on est nombreux, plus ça rapporte (Déneigeuse : les bots n'y comptent pas)
      lines := public.ldm_score(t.mode, v_rows, r, n, v_sec, bar);
      if t.mode = 'deneige' and n > 1 then
        select coalesce(jsonb_agg(case when e->>0 = 'dn_place' then jsonb_set(e, '{2}', to_jsonb(round((e->>2)::numeric * strength, 1))) else e end), '[]') into lines from jsonb_array_elements(lines) e;
      end if;
      select coalesce(sum((e->>2)::numeric), 0) into sub from jsonb_array_elements(lines) e;
      trn := public.ldm_tour(t, x.slot, x.user_id, s, bar);
      select coalesce(sum((e->>2)::numeric), 0) into bonus from jsonb_array_elements(trn) e;
      v_pts := round(least(s.game_cap, sub * avg * nbk) * mult + case when mult > 0 then bonus else 0 end, 1);
      select coalesce(sum(q.pts), 0), coalesce(sum(q.solo), 0) into today_pts, today_solo from public.points q where q.user_id = x.user_id and q.day = public.ldm_today();
      if not verified and today_solo + v_pts > s.solo_cap then v_pts := greatest(0, s.solo_cap - today_solo); v_why := 'solo'; end if;
      if today_pts + v_pts > s.daily_cap then v_pts := greatest(0, s.daily_cap - today_pts); v_why := 'cap'; end if;
      if mult = 0 then v_why := 'off'; end if;
      -- Dropper : meilleur temps du compte sur cette carte. Le temps vient du jeu : il doit être possible (12 s au moins pour
      -- tomber jusqu'au fond) et coller à la durée mesurée par le serveur (la course finit au plus 20 s après le premier)
      if t.mode = 'dropper' and (r->>3) = '1' and (r->>5)::int >= 1200 and (r->>5)::int <= (v_sec + 2) * 100 and extract(epoch from now() - t.started_at) - (r->>5)::int / 100.0 < (case when n > 1 then 35 else 15 end) then
        insert into public.records as q (user_id, map, best) values (x.user_id, coalesce(t.map, 'dropper'), (r->>5)::int)
        on conflict (user_id, map) do update set best = excluded.best, at = now() where excluded.best < q.best;
      end if;
      v_solo := case when verified then 0 else v_pts end;
      insert into public.points as q (user_id, day, mode, pts, solo, games, wins) values (x.user_id, public.ldm_today(), t.mode, v_pts, v_solo, 1, case when won then 1 else 0 end)
      on conflict (user_id, day, mode) do update set pts = q.pts + excluded.pts, solo = q.solo + excluded.solo, games = q.games + 1, wins = q.wins + excluded.wins;
      update public.profiles set last_game = now(), last_seen = now() where id = x.user_id;
    end if;
    update public.ticket_players set pts = v_pts, solo = v_solo, why = v_why,
      detail = jsonb_build_object('lines', lines, 'force', avg, 'nb', nbk, 'n', n, 'tour', trn, 'mult', mult, 'verified', verified)
      where ticket = t.id and slot = x.slot;
    out := out || jsonb_build_object('slot', x.slot, 'pseudo', pr.pseudo, 'pts', v_pts, 'why', v_why, 'detail', (select tp.detail from public.ticket_players tp where tp.ticket = t.id and tp.slot = x.slot));
  end loop;
  -- un invité a déjà envoyé le classement qu'il a reçu : s'il diffère, la partie est contestée
  if exists (select 1 from public.ticket_players where ticket = t.id and claim is not null and claim <> v_rows) then perform public.ldm_dispute(t.id); end if;
  select to_jsonb(tp) - 'claim' into mine from public.ticket_players tp where tp.ticket = t.id and tp.user_id = uid;
  return coalesce(mine, '{}'::jsonb) || jsonb_build_object('players', out);
end $$;

-- Tournoi terminé, à la demande de celui qui l'a ouvert : le nombre de manches est fixé, le classement refait ici, et le bonus donné une seule
-- fois à chaque compte (mêmes plafonds qu'une partie). Rien de ce que dit le jeu n'est cru, à part l'identifiant du tournoi.
create or replace function public.close_tour(p_tour uuid) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); s public.league_settings; t public.tickets; x record; nb int; trn jsonb; v numeric; ver boolean; d numeric; so numeric; mine jsonb := '[]';
begin
  if uid is null then return jsonb_build_object('error', 'anon'); end if;
  perform 1 from public.tickets where tour = p_tour and owner = uid for update;
  select * into t from public.tickets where tour = p_tour and owner = uid and done_at is not null order by tour_n desc, done_at desc limit 1;
  if t.id is null or t.started_at < now() - interval '4 hours' then return jsonb_build_object('error', 'unknown'); end if;
  if exists (select 1 from public.tickets where tour = p_tour and tour_of is not null) then return jsonb_build_object('error', 'done'); end if;
  nb := t.tour_n; if nb < 3 then return jsonb_build_object('error', 'short'); end if;
  update public.tickets set tour_of = nb where tour = p_tour and owner = uid; t.tour_of := nb;
  select * into s from public.league_settings where id = 1;
  ver := t.online and (select count(*) from public.ticket_players where ticket = t.id and how in ('owner', 'join')) >= 2;
  for x in select tp.* from public.ticket_players tp join public.profiles pr on pr.id = tp.user_id where tp.ticket = t.id and not pr.banned loop
    trn := public.ldm_tour(t, x.slot, x.user_id, s, public.ldm_bar());
    select coalesce(sum((e->>2)::numeric), 0) into v from jsonb_array_elements(trn) e;
    select coalesce(sum(q.pts), 0), coalesce(sum(q.solo), 0) into d, so from public.points q where q.user_id = x.user_id and q.day = public.ldm_today();
    v := greatest(0, least(v, s.daily_cap - d, case when ver then v else s.solo_cap - so end)); if v = 0 then continue; end if;
    insert into public.points as q (user_id, day, mode, pts, solo) values (x.user_id, public.ldm_today(), t.mode, v, case when ver then 0 else v end)
    on conflict (user_id, day, mode) do update set pts = q.pts + excluded.pts, solo = q.solo + excluded.solo;
    update public.ticket_players set pts = coalesce(pts, 0) + v, solo = coalesce(solo, 0) + case when ver then 0 else v end, detail = coalesce(detail, '{}') || jsonb_build_object('tour', trn) where ticket = t.id and slot = x.slot;
    if x.user_id = uid then mine := trn; end if;
  end loop;
  return jsonb_build_object('tour', mine);
end $$;
revoke execute on function public.close_tour(uuid) from public, anon; grant execute on function public.close_tour(uuid) to authenticated;

-- En ligne, chez l'invité : il envoie le classement reçu de l'hôte (contrôle) et lit ses points quand l'hôte a fini
create or replace function public.confirm_game(tk uuid, r jsonb) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); t public.tickets; me public.ticket_players; rows jsonb := public.ldm_rows(r);
begin
  select * into t from public.tickets where id = tk;
  select * into me from public.ticket_players where ticket = tk and user_id = uid;
  if t.id is null or me.ticket is null then return jsonb_build_object('why', 'none'); end if;
  if me.claim is null and rows <> '[]' then update public.ticket_players set claim = rows where ticket = tk and user_id = uid; end if;
  if t.done_at is not null and t.rows is not null and rows <> '[]' and t.rows <> rows then perform public.ldm_dispute(tk); end if;
  select * into me from public.ticket_players where ticket = tk and user_id = uid;
  if t.done_at is null then return jsonb_build_object('why', 'wait'); end if;
  return to_jsonb(me) - 'claim';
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
  r as (select s.*, case when pr.private and pr.id is distinct from auth.uid() and not public.is_admin() then null else pr.pseudo end as pseudo, pr.private, rank() over (order by s.pts desc, s.wins desc) rk,
               row_number() over (order by s.pts desc, s.wins desc, md5(pr.id::text)) rn
        from s join public.profiles pr on pr.id = s.user_id
        where pr.in_league and not pr.league_ban and not pr.banned and s.pts > 0)
  select jsonb_build_object('from', b.d_from, 'to', b.d_to, 'ends_at', b.ends_at, 'players', (select count(*) from r),
    'rows', coalesce((select jsonb_agg(jsonb_build_object('rank', rk, 'pseudo', pseudo, 'private', private, 'pts', round(pts, 1), 'games', games, 'wins', wins,
                      'me', user_id = auth.uid(), 'uid', case when public.is_admin() then user_id end) order by rn)
                      from r where rn <= 100 or user_id = auth.uid()), '[]'::jsonb))
  from b
$$;

-- mon résumé : rang de la semaine et du mois, totaux par mode
-- le barème, pour l'expliquer aux joueurs (écran Ligues)
-- mon record et celui de tous les comptes sur une carte (compte privé : le temps compte, pas le pseudo)
create or replace function public.map_records(p_map text) returns jsonb language sql stable security definer set search_path = public
as $$ select jsonb_build_object('mine', (select best from public.records where user_id = auth.uid() and map = p_map), 'top', t.best, 'who', t.who, 'me', coalesce(t.user_id = auth.uid(), false))
  from (select 1) z left join lateral (select q.best, q.user_id, case when not p.private then p.pseudo end who from public.records q join public.profiles p on p.id = q.user_id where q.map = p_map and not p.banned order by q.best, q.at limit 1) t on true $$;
grant execute on function public.map_records(text) to anon, authenticated;

create or replace function public.league_rules() returns jsonb language sql stable security definer set search_path = public
as $$ select jsonb_build_object('bar', public.ldm_bar(), 'human_w', s.human_w, 'guest_w', s.guest_w, 'bot_w', s.bot_w, 'mode_mult', s.mode_mult, 'min_seconds', s.min_seconds)
    -- les plafonds ne sont montrés qu'à l'administrateur
    || case when public.is_admin() then jsonb_build_object('daily_cap', s.daily_cap, 'solo_cap', s.solo_cap, 'game_cap', s.game_cap, 'hour_games', s.hour_games) else '{}' end
  from public.league_settings s where id = 1 $$;
create or replace function public.set_private(p_on boolean) returns boolean language sql security definer set search_path = public
as $$ update public.profiles set private = coalesce(p_on, false) where id = auth.uid() returning private $$;
-- mes dernières parties : quand, quel mode, ma place, mes points et leur détail
create or replace function public.my_games(p_n int default 40) returns jsonb language sql stable security definer set search_path = public
as $$ select coalesce(jsonb_agg(jsonb_build_object('id', q.id, 'at', q.done_at, 'mode', q.mode, 'map', q.map, 'sec', q.sec, 'n', q.humans + q.bots, 'bots', q.bots, 'online', q.online, 'tour', case when q.tour is null then null else q.tour_n || coalesce('/' || q.tour_of, '') end,
      'place', (select (e->>1)::int from jsonb_array_elements(coalesce(q.rows, '[]')) e where (e->>0)::int = q.slot limit 1), 'pts', coalesce(q.pts, 0), 'why', q.why, 'detail', q.detail,
      'with', (select coalesce(jsonb_agg(p.pseudo), '[]') from public.ticket_players o join public.profiles p on p.id = o.user_id where o.ticket = q.id and o.user_id <> auth.uid())) order by q.done_at desc), '[]')
  from (select t.*, tp.slot, tp.pts, tp.why, tp.detail from public.ticket_players tp join public.tickets t on t.id = tp.ticket where tp.user_id = auth.uid() and t.done_at is not null and t.rows is not null order by t.done_at desc limit least(100, greatest(1, p_n))) q $$;
revoke execute on function public.my_games(int) from public, anon; grant execute on function public.my_games(int) to authenticated;
create or replace function public.my_summary() returns jsonb language sql stable security definer set search_path = public
as $$
  select jsonb_build_object(
    'private', (select private from public.profiles where id = auth.uid()),
    'week', (select x from jsonb_array_elements(public.league_board('week', 0, null)->'rows') x where (x->>'me')::boolean limit 1),
    'month', (select x from jsonb_array_elements(public.league_board('month', 0, null)->'rows') x where (x->>'me')::boolean limit 1),
    'today', (select coalesce(sum(pts), 0) from public.points where user_id = auth.uid() and day = public.ldm_today()),
    'solo', (select coalesce(sum(solo), 0) from public.points where user_id = auth.uid() and day = public.ldm_today()),
    'modes', (select coalesce(jsonb_object_agg(mode, jsonb_build_object('pts', round(pts, 1), 'games', games, 'wins', wins)), '{}')
              from (select mode, sum(pts) pts, sum(games) games, sum(wins) wins from public.points where user_id = auth.uid() group by mode) m))
$$;

-- ---------------------------------------------------------------------
-- 7 bis. Amis : demandes par pseudo, présence, invitations dans un salon
-- ---------------------------------------------------------------------
create or replace function public.ldm_friends(x uuid, y uuid) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.friendships where a = least(x, y) and b = greatest(x, y) and status = 'ok') $$;
-- demander quelqu'un en ami : 'sent' | 'ok' (il t'avait déjà demandé) | 'already' | 'wait' | 'none' | 'self' | 'full' | 'many'
-- un refus n'est pas dit au demandeur (il voit « envoyée »)
create or replace function public.friend_add(p_pseudo text) returns text language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); t uuid; f public.friendships;
begin
  if uid is null or not public.ldm_player_ok(uid) then raise exception 'connecte-toi d''abord'; end if;
  delete from public.friend_tries where at < now() - interval '1 day';
  if (select count(*) from public.friend_tries where user_id = uid and at > now() - interval '1 hour') >= 20 then return 'many'; end if;
  insert into public.friend_tries (user_id) values (uid);
  select id into t from public.profiles where public.ldm_key(pseudo) = public.ldm_key(btrim(coalesce(p_pseudo, ''))) and not banned;
  if t is null then return 'none'; end if;
  if t = uid then return 'self'; end if;
  select * into f from public.friendships where a = least(uid, t) and b = greatest(uid, t) for update;
  if f.status = 'ok' then return 'already'; end if;
  if (select count(*) from public.friendships where (a = uid or b = uid) and (status = 'ok' or (status = 'wait' and by_id = uid))) >= 100 then return 'full'; end if;
  if f.status = 'wait' then
    if f.by_id = uid then return 'wait'; end if;
    update public.friendships set status = 'ok', at = now() where a = f.a and b = f.b; return 'ok';
  end if;
  if f.status = 'no' and f.by_id = uid and f.at > now() - interval '7 days' then return 'sent'; end if;
  insert into public.friendships (a, b, by_id) values (least(uid, t), greatest(uid, t), uid)
    on conflict (a, b) do update set by_id = excluded.by_id, status = 'wait', hidden = false, at = now();
  return 'sent';
end $$;
create or replace function public.friend_answer(p_id uuid, p_yes boolean) returns void language sql security definer set search_path = public
as $$ update public.friendships set status = case when p_yes then 'ok' else 'no' end, at = now()
      where a = least(auth.uid(), p_id) and b = greatest(auth.uid(), p_id) and status = 'wait' and by_id = p_id and public.ldm_player_ok(auth.uid()) $$;
-- retirer un ami, ou annuler sa propre demande
create or replace function public.friend_remove(p_id uuid) returns void language plpgsql security definer set search_path = public
as $$
begin
  if not public.ldm_player_ok(auth.uid()) then return; end if;
  delete from public.friendships where a = least(auth.uid(), p_id) and b = greatest(auth.uid(), p_id) and (status = 'ok' or (status = 'wait' and by_id = auth.uid()));
  -- demande refusée : on la cache seulement (l'effacer permettrait de redemander tout de suite)
  update public.friendships set hidden = true where a = least(auth.uid(), p_id) and b = greatest(auth.uid(), p_id) and status = 'no' and by_id = auth.uid();
  delete from public.invites where (from_id = auth.uid() and to_id = p_id) or (from_id = p_id and to_id = auth.uid());
end $$;
create or replace function public.friend_invite(p_id uuid, p_room text) returns text language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not public.ldm_player_ok(uid) or not public.ldm_friends(uid, p_id) then return 'no'; end if;
  if coalesce(p_room, '') !~ '^[A-Z0-9]{4,5}$' then return 'no'; end if;
  if exists (select 1 from public.invites where from_id = uid and to_id = p_id and at > now() - interval '15 seconds') then return 'wait'; end if;
  insert into public.invites (from_id, to_id, room) values (uid, p_id, p_room) on conflict (from_id, to_id) do update set room = excluded.room, at = now();
  return 'ok';
end $$;
create or replace function public.friend_invite_ack(p_id uuid) returns void language sql security definer set search_path = public
as $$ delete from public.invites where from_id = p_id and to_id = auth.uid() $$;
-- appelée régulièrement tant que le jeu est ouvert : dit où je suis et rend mes amis, demandes et invitations
create or replace function public.friends_sync(p_room text, p_state text) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid();
begin
  if uid is null or not public.ldm_player_ok(uid) then return null; end if;
  insert into public.presence (user_id, room, state) values (uid, case when p_room ~ '^[A-Z0-9]{4,5}$' then p_room end, case when p_state = 'game' then 'game' when p_state = 'off' then 'off' else 'home' end)
    on conflict (user_id) do update set room = excluded.room, state = excluded.state, at = now();
  delete from public.invites where at < now() - interval '3 minutes';
  return jsonb_build_object(
    'friends', (select coalesce(jsonb_agg(jsonb_build_object('id', pr.id, 'pseudo', pr.pseudo, 'on', o.live, 'state', case when o.live then ps.state end, 'room', case when o.live then ps.room end) order by o.live desc, lower(pr.pseudo)), '[]'::jsonb)
      from public.friendships f join public.profiles pr on pr.id = case when f.a = uid then f.b else f.a end and not pr.banned
      left join public.presence ps on ps.user_id = pr.id
      cross join lateral (select coalesce(ps.at > now() - interval '60 seconds' and ps.state <> 'off', false) live) o
      where (f.a = uid or f.b = uid) and f.status = 'ok'),
    'asks', (select coalesce(jsonb_agg(jsonb_build_object('id', pr.id, 'pseudo', pr.pseudo) order by f.at), '[]'::jsonb)
      from public.friendships f join public.profiles pr on pr.id = f.by_id and not pr.banned where (f.a = uid or f.b = uid) and f.status = 'wait' and f.by_id <> uid),
    'sent', (select coalesce(jsonb_agg(jsonb_build_object('id', pr.id, 'pseudo', pr.pseudo) order by f.at), '[]'::jsonb)
      from public.friendships f join public.profiles pr on pr.id = case when f.a = uid then f.b else f.a end where (f.a = uid or f.b = uid) and f.by_id = uid and not f.hidden
        and (f.status = 'wait' or (f.status = 'no' and f.at > now() - interval '7 days'))),
    'invites', (select coalesce(jsonb_agg(jsonb_build_object('id', pr.id, 'pseudo', pr.pseudo, 'room', i.room) order by i.at desc), '[]'::jsonb)
      from public.invites i join public.profiles pr on pr.id = i.from_id and not pr.banned where i.to_id = uid and public.ldm_friends(uid, i.from_id)));
end $$;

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
    'warn_total', (select count(*) from public.warnings w where w.user_id = pr.id),
    'notes', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'kind', g.kind, 'msg', g.msg, 'reply', g.reply, 'at', g.at, 'done_at', g.done_at) order by g.done_at)
               from public.suggestions g where g.user_id = pr.id and g.status = 'done' and g.seen_at is null), '[]'::jsonb),
    'sugg_new', case when pr.role = 'admin' then (select count(*) from public.suggestions where status = 'new') end)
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

-- suggestions : tout le monde peut en envoyer ; seuls les comptes sont prévenus quand elle est traitée
create or replace function public.submit_suggestion(p_kind text, p_msg text) returns void language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); m text := btrim(coalesce(p_msg, ''));
begin
  if length(m) < 10 then raise exception 'écris au moins 10 caractères'; end if;
  if uid is not null and (select count(*) from public.suggestions where user_id = uid and at > now() - interval '1 day') >= 5 then raise exception 'cinq suggestions par jour au plus : réessaie demain'; end if;
  if uid is null and (select count(*) from public.suggestions where user_id is null and at > now() - interval '1 hour') >= 30 then raise exception 'trop de suggestions en ce moment : réessaie plus tard'; end if;
  if exists (select 1 from public.profiles where id = uid and banned) then raise exception 'ton compte est suspendu'; end if;
  insert into public.suggestions (user_id, kind, msg) values (uid, case when p_kind in ('idee', 'bug', 'carte', 'autre') then p_kind else 'autre' end, left(m, 1500));
end $$;
create or replace function public.my_suggestions() returns jsonb language sql stable security definer set search_path = public
as $$ select coalesce(jsonb_agg(jsonb_build_object('id', id, 'kind', kind, 'msg', msg, 'at', at, 'status', status, 'reply', reply, 'done_at', done_at) order by at desc), '[]'::jsonb)
      from (select * from public.suggestions where user_id = auth.uid() order by at desc limit 20) x $$;
create or replace function public.ack_suggestion(sid bigint) returns void language sql security definer set search_path = public
as $$ update public.suggestions set seen_at = now() where id = sid and user_id = auth.uid() and status = 'done' and seen_at is null $$;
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
    guest_w = greatest(0, coalesce((p->>'guest_w')::numeric, guest_w)),
    solo_cap = greatest(0, coalesce((p->>'solo_cap')::int, solo_cap)),
    hour_games = greatest(1, coalesce((p->>'hour_games')::int, hour_games)),
    bar = case when jsonb_typeof(p->'bar') = 'object' then bar || (select coalesce(jsonb_object_agg(k, greatest(0, v::text::numeric)), '{}') from jsonb_each(p->'bar') as e(k, v) where public.ldm_bar() ? k and jsonb_typeof(v) = 'number') else bar end,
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
create or replace function public.admin_suggestions() returns jsonb language plpgsql stable security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  return jsonb_build_object(
    'new', coalesce((select jsonb_agg(jsonb_build_object('id', g.id, 'pseudo', pr.pseudo, 'account', g.user_id is not null, 'kind', g.kind, 'msg', g.msg, 'at', g.at) order by g.at)
                     from public.suggestions g left join public.profiles pr on pr.id = g.user_id where g.status = 'new'), '[]'::jsonb),
    'done', coalesce((select jsonb_agg(jsonb_build_object('id', d.id, 'pseudo', d.pseudo, 'kind', d.kind, 'msg', d.msg, 'at', d.at, 'reply', d.reply, 'done_at', d.done_at, 'seen', d.seen_at is not null) order by d.done_at desc)
                     from (select g.*, pr.pseudo from public.suggestions g left join public.profiles pr on pr.id = g.user_id where g.status = 'done' order by g.done_at desc limit 40) d), '[]'::jsonb));
end $$;
create or replace function public.admin_suggestion_done(sid bigint, p_reply text) returns void language plpgsql security definer set search_path = public
as $$ begin perform public.ldm_need_admin();
  update public.suggestions set status = 'done', reply = nullif(left(btrim(coalesce(p_reply, '')), 1000), ''), done_at = now() where id = sid and status = 'new';
  perform public.ldm_log((select user_id from public.suggestions where id = sid), 'suggestion', jsonb_build_object('id', sid));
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
    'site_stats(int)', 'delete_my_account()', 'seat_code()', 'claim_session()', 'accept_terms(int)', 'ack_warning(bigint)', 'submit_appeal(text)',
    'join_game(uuid,int)', 'confirm_game(uuid,jsonb)', 'my_suggestions()', 'ack_suggestion(bigint)', 'admin_suggestions()', 'admin_suggestion_done(bigint,text)',
    'friend_add(text)', 'friend_answer(uuid,boolean)', 'friend_remove(uuid)', 'friend_invite(uuid,text)', 'friend_invite_ack(uuid)', 'friends_sync(text,text)', 'set_private(boolean)'] loop
    execute format('revoke execute on function public.%s from public, anon', f);
    execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  -- outils internes : appelés seulement par les fonctions ci-dessus
  revoke execute on function public.ldm_log(uuid, text, jsonb) from public, anon, authenticated;
  revoke execute on function public.ldm_need_admin() from public, anon, authenticated;
  revoke execute on function public.ldm_log_game(uuid, text, text, boolean, int, int, text, int, text, jsonb) from public, anon, authenticated;
  revoke execute on function public.ldm_player_ok(uuid) from public, anon, authenticated;
  revoke execute on function public.ldm_tour(public.tickets, int, uuid, public.league_settings, jsonb) from public, anon, authenticated;
  revoke execute on function public.ldm_friends(uuid, uuid) from public, anon, authenticated;
  revoke execute on function public.ldm_close_open(uuid, uuid) from public, anon, authenticated;
  revoke execute on function public.ldm_dispute(uuid) from public, anon, authenticated;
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
