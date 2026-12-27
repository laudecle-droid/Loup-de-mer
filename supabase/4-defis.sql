-- =====================================================================
-- Loup de mer — défis de la semaine et cadeaux entre amis (Supabase)
-- À coller tel quel dans Supabase → SQL Editor → New query → Run, après 1-schema.sql et 3-saisons.sql.
-- Peut être relancé sans rien effacer.
-- =====================================================================
create table if not exists public.quest_claims (user_id uuid not null references public.profiles(id) on delete cascade, week date not null, n int not null check (n between 1 and 4), at timestamptz not null default now(), primary key (user_id, week, n));
create table if not exists public.gifts (id bigserial primary key, from_id uuid references public.profiles(id) on delete set null, to_id uuid not null references public.profiles(id) on delete cascade, item text not null references public.items(id),
  note int not null default 1, at timestamptz not null default now(), seen_at timestamptz, unique (to_id, item));
alter table public.gifts add column if not exists msg text;   -- le mot écrit par celui qui offre (sinon « note » : un mot tout fait)
-- Noël : un cadeau par compte, le 25 décembre seulement
create table if not exists public.noel_claims (user_id uuid not null references public.profiles(id) on delete cascade, year int not null, at timestamptz not null default now(), primary key (user_id, year));
create index if not exists gifts_from on public.gifts (from_id, at);
do $$ declare t text; begin foreach t in array array['quest_claims', 'gifts', 'noel_claims'] loop execute format('alter table public.%I enable row level security', t); execute format('revoke all on public.%I from anon, authenticated', t); end loop; end $$;

-- la tenue des joueurs du classement (écran Ligues), par pseudo. Compte privé : rien n'est donné.
create or replace function public.league_looks(p_period text default 'week', p_offset int default 0, p_mode text default null) returns jsonb language sql stable security definer set search_path = public
as $$
  with b as (select * from public.ldm_period(p_period, p_offset)),
  s as (select x.user_id, sum(x.pts) pts from public.points x, b where x.day between b.d_from and b.d_to and (p_mode is null or x.mode = p_mode) group by x.user_id having sum(x.pts) > 0)
  select coalesce(jsonb_object_agg(q.pseudo, q.worn), '{}') from (
    select pr.pseudo, w.worn from s join public.profiles pr on pr.id = s.user_id join public.wallets w on w.user_id = s.user_id
    where pr.in_league and not pr.league_ban and not pr.banned and not pr.private order by s.pts desc limit 110) q
$$;
revoke execute on function public.league_looks(text, int, text) from public;
grant execute on function public.league_looks(text, int, text) to anon, authenticated;

create or replace function public.ldm_week() returns date language sql stable as $$ select date_trunc('week', public.ldm_today())::date $$;
-- les trois défis d'une semaine, les mêmes pour tout le monde : gagner dans un mode, jouer à un autre (points de ligue), puis un défi vraiment dur (coraux).
-- Les trois réussis : un coffre. Ils tournent tout seuls.
drop function if exists public.ldm_quests(date);
create function public.ldm_quests(w date) returns table (n int, kind text, mode text, goal int, pts int, coral int) language sql immutable
as $$ with k as (select (w - date '2026-12-21') / 7 as i, array['loup', 'epervier', 'drapeau', 'parcours', 'zone', 'dropper'] as m)
      select 1, 'wins', m[1 + ((i % 6 + 6) % 6)], 3, 40, 0 from k
      union all select 2, 'games', m[1 + (((i + 3) % 6 + 6) % 6)], 6, 30, 0 from k
      union all select 3, (array['winmodes', 'pts', 'days', 'allwins'])[1 + ((i % 4 + 4) % 4)], null, (array[5, 1500, 6, 20])[1 + ((i % 4 + 4) % 4)], 0, 5 from k $$;
-- où en est un joueur, d'après ses points de la semaine (table remplie par le serveur à chaque partie valable)
create or replace function public.ldm_quest_have(uid uuid, w date, k text, md text) returns int language sql stable security definer set search_path = public
as $$ select coalesce(case k when 'wins' then sum(p.wins) filter (where p.mode = md) when 'games' then sum(p.games) filter (where p.mode = md) when 'winmodes' then count(distinct p.mode) filter (where p.wins > 0)
        when 'days' then count(distinct p.day) filter (where p.games > 0) when 'allwins' then sum(p.wins) else floor(sum(p.pts) filter (where p.mode not in ('defi', 'feu'))) end, 0)::int from public.points p where p.user_id = uid and p.day between w and w + 6 $$;

-- est-ce le 25 décembre, à l'heure de Paris ?
create or replace function public.ldm_noel() returns boolean language sql stable as $$ select to_char(public.ldm_today(), 'MM-DD') = '12-25' $$;

create or replace function public.my_quests() returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); w date := public.ldm_week();
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  return jsonb_build_object('ends_at', ((w + 7)::timestamp at time zone 'Europe/Paris'),
    'list', (select jsonb_agg(jsonb_build_object('n', q.n, 'kind', q.kind, 'mode', q.mode, 'goal', q.goal, 'pts', q.pts, 'coral', q.coral, 'have', least(q.goal, public.ldm_quest_have(uid, w, q.kind, q.mode)),
      'got', exists (select 1 from public.quest_claims c where c.user_id = uid and c.week = w and c.n = q.n)) order by q.n) from public.ldm_quests(w) q),
    'chest', exists (select 1 from public.quest_claims c where c.user_id = uid and c.week = w and c.n = 4),
    'gifts', (select coalesce(jsonb_agg(jsonb_build_object('id', x.id, 'i', x.item, 'note', x.note, 'msg', x.msg, 'from', p.pseudo) order by x.id), '[]') from public.gifts x left join public.profiles p on p.id = x.from_id where x.to_id = uid and x.seen_at is null),
    'noel', public.ldm_noel() and not exists (select 1 from public.noel_claims c where c.user_id = uid and c.year = extract(year from public.ldm_today())));
end $$;
-- le cadeau au pied du sapin : un coffre bathypélagique
create or replace function public.claim_noel() returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); s record; r jsonb;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  if not public.ldm_noel() then return jsonb_build_object('error', 'noel'); end if;
  select * into s from public.ldm_season(); if s.id is null then return jsonb_build_object('error', 'closed'); end if;
  perform public.ldm_wallet(uid);
  insert into public.noel_claims (user_id, year) values (uid, extract(year from public.ldm_today())) on conflict do nothing; if not found then return jsonb_build_object('error', 'owned'); end if;
  r := public.ldm_give(uid, s.id, '[{"b": 3}]', 'noel', null);
  return jsonb_build_object('gift', r);
end $$;

-- récupérer un défi (1 à 3), ou le coffre des trois défis réussis (4)
create or replace function public.claim_quest(p_n int) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); w date := public.ldm_week(); q record; s record; r jsonb;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  select * into s from public.ldm_season(); if s.id is null then return jsonb_build_object('error', 'closed'); end if;
  perform public.ldm_wallet(uid);
  if p_n = 4 then
    if (select count(*) from public.quest_claims where user_id = uid and week = w and n <= 3) < 3 then return jsonb_build_object('error', 'quest'); end if;
    r := '[{"b": 2}]';
  else
    select * into q from public.ldm_quests(w) z where z.n = p_n; if q.n is null then return jsonb_build_object('error', 'unknown'); end if;
    if public.ldm_quest_have(uid, w, q.kind, q.mode) < q.goal then return jsonb_build_object('error', 'quest'); end if;
    r := case when q.coral > 0 then jsonb_build_array(jsonb_build_object('c', q.coral)) else '[]'::jsonb end;
  end if;
  insert into public.quest_claims (user_id, week, n) values (uid, w, p_n) on conflict do nothing; if not found then return jsonb_build_object('error', 'owned'); end if;
  -- les points de ligue comptent aussi pour le pass ; rangés à part (mode « defi »), ils ne faussent pas les classements par mode
  if p_n < 4 then if q.pts > 0 then insert into public.points as x (user_id, day, mode, pts) values (uid, public.ldm_today(), 'defi', q.pts) on conflict (user_id, day, mode) do update set pts = x.pts + excluded.pts; end if; end if;
  r := public.ldm_give(uid, s.id, r, 'quest', p_n::text);
  return jsonb_build_object('gift', r, 'coral', (select coral from public.wallets where user_id = uid));
end $$;

-- Les défis du jour : trois petits, les mêmes pour tous, qui changent à minuit (heure de Paris). Jouer, gagner dans un mode, puis varier ou marquer.
-- Les trois réussis : 1 corail de plus. Mêmes règles que ceux de la semaine : le serveur compte d'après les parties valables, jamais d'après l'appareil.
create table if not exists public.day_claims (user_id uuid not null references public.profiles(id) on delete cascade, day date not null, n int not null check (n between 1 and 4), at timestamptz not null default now(), primary key (user_id, day, n));
alter table public.day_claims enable row level security; revoke all on public.day_claims from anon, authenticated;
create or replace function public.ldm_dailies(d date) returns table (n int, kind text, mode text, goal int, pts int, coral int) language sql immutable
as $$ with k as (select ((d - date '2026-12-21') % 60 + 60) % 60 as i, array['drapeau', 'loup', 'zone', 'epervier', 'dropper', 'parcours'] as m)
      select 1, 'allgames', null::text, 3, 10, 0 from k
      union all select 2, 'wins', m[1 + i % 6], 1, 15, 0 from k
      union all select 3, (array['modes', 'pts', 'games', 'allwins', 'pts'])[1 + i % 5], case when i % 5 = 2 then m[1 + (i + 3) % 6] end, (array[3, 60, 3, 3, 100])[1 + i % 5], 15, 0 from k $$;
create or replace function public.ldm_daily_have(uid uuid, d date, k text, md text) returns int language sql stable security definer set search_path = public
as $$ select coalesce(case k when 'allgames' then sum(p.games) when 'wins' then sum(p.wins) filter (where p.mode = md) when 'games' then sum(p.games) filter (where p.mode = md)
        when 'modes' then count(distinct p.mode) filter (where p.games > 0) when 'allwins' then sum(p.wins) else floor(sum(p.pts) filter (where p.mode not in ('defi', 'feu'))) end, 0)::int from public.points p where p.user_id = uid and p.day = d $$;
create or replace function public.my_dailies() returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); d date := public.ldm_today();
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  return jsonb_build_object('ends_at', ((d + 1)::timestamp at time zone 'Europe/Paris'),
    'list', (select jsonb_agg(jsonb_build_object('n', q.n, 'kind', q.kind, 'mode', q.mode, 'goal', q.goal, 'pts', q.pts, 'coral', q.coral, 'have', least(q.goal, public.ldm_daily_have(uid, d, q.kind, q.mode)),
      'got', exists (select 1 from public.day_claims c where c.user_id = uid and c.day = d and c.n = q.n)) order by q.n) from public.ldm_dailies(d) q),
    'chest', exists (select 1 from public.day_claims c where c.user_id = uid and c.day = d and c.n = 4));
end $$;
-- récupérer un défi du jour (1 à 3), ou le corail des trois réussis (4)
create or replace function public.claim_daily(p_n int) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); d date := public.ldm_today(); q record; s record; r jsonb := '[]';
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  select * into s from public.ldm_season(); if s.id is null or s.over then return jsonb_build_object('error', 'closed'); end if;
  perform public.ldm_wallet(uid);
  if p_n = 4 then
    if (select count(*) from public.day_claims where user_id = uid and day = d and n <= 3) < 3 then return jsonb_build_object('error', 'quest'); end if;
    r := '[{"c": 1}]';
  else
    select * into q from public.ldm_dailies(d) z where z.n = p_n; if q.n is null then return jsonb_build_object('error', 'unknown'); end if;
    if public.ldm_daily_have(uid, d, q.kind, q.mode) < q.goal then return jsonb_build_object('error', 'quest'); end if;
  end if;
  insert into public.day_claims (user_id, day, n) values (uid, d, p_n) on conflict do nothing; if not found then return jsonb_build_object('error', 'owned'); end if;
  if p_n < 4 then insert into public.points as x (user_id, day, mode, pts) values (uid, d, 'defi', q.pts) on conflict (user_id, day, mode) do update set pts = x.pts + excluded.pts; end if;
  r := public.ldm_give(uid, s.id, r, 'daily', p_n::text);
  return jsonb_build_object('gift', r, 'coral', (select coral from public.wallets where user_id = uid));
end $$;
do $$ declare f text; begin
  foreach f in array array['my_dailies()', 'claim_daily(int)'] loop execute format('revoke execute on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f); end loop;
  foreach f in array array['ldm_dailies(date)', 'ldm_daily_have(uuid,date,text,text)'] loop execute format('revoke execute on function public.%s from public, anon, authenticated', f); end loop;
end $$;

-- mêmes mots interdits que les pseudos, sauf ceux qui servent seulement contre l'usurpation (« loup de mer », « bot »…)
create or replace function public.ldm_rude(p text) returns boolean language sql stable security definer set search_path = public
as $$ select exists (select 1 from public.banned_pseudos b where b.note is distinct from 'usurpation' and case when b.exact then exists (select 1 from public.ldm_tokens(p) w where w = public.ldm_norm(b.word)) else length(public.ldm_norm(b.word)) > 0 and position(public.ldm_norm(b.word) in public.ldm_norm(p)) > 0 end) $$;

-- offrir un objet de la boutique à un ami. Contre les comptes jetables (100 coraux de bienvenue chacun) : il faut avoir vraiment joué, et 3 cadeaux par jour au plus.
drop function if exists public.gift_item(uuid, text, int);
create or replace function public.gift_item(p_to uuid, p_id text, p_note int, p_msg text default null) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); s record; it public.items; c int; w text := nullif(btrim(regexp_replace(coalesce(p_msg, ''), '[[:cntrl:][:space:]]+', ' ', 'g')), '');
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  if p_to is null or p_to = uid or not public.ldm_friends(uid, p_to) or public.ldm_gate(p_to) = 'banned' then return jsonb_build_object('error', 'friend'); end if;
  if coalesce((select sum(pts) from public.points where user_id = uid), 0) < 300 then return jsonb_build_object('error', 'young'); end if;
  select * into s from public.ldm_season(); if s.id is null or s.over then return jsonb_build_object('error', 'closed'); end if;
  select * into it from public.items where id = p_id and season = s.id and src = 'shop' and price is not null; if it.id is null then return jsonb_build_object('error', 'unknown'); end if;
  -- mot personnalisé : 60 caractères, sans insulte (mêmes mots interdits que les pseudos) ni adresse
  if length(w) > 60 then return jsonb_build_object('error', 'long'); end if;
  if w is not null and (public.ldm_rude(w) or w ~* '(https?:|www\.|[a-z0-9]\.(com|fr|net|org|gg|io|me)\y)' or regexp_replace(w, '[ .-]', '', 'g') ~ '[0-9]{8,}') then return jsonb_build_object('error', 'mot'); end if;
  perform public.ldm_wallet(uid); perform public.ldm_wallet(p_to); perform 1 from public.wallets where user_id = uid for update;
  if (select count(*) from public.gifts where from_id = uid and at > now() - interval '1 day') >= 3 then return jsonb_build_object('error', 'many'); end if;
  if exists (select 1 from public.inventory where user_id = p_to and item = it.id) then return jsonb_build_object('error', 'has'); end if;
  c := public.ldm_coral(uid, -it.price, 'gift', it.id); if c is null then return jsonb_build_object('error', 'coral'); end if;
  insert into public.inventory (user_id, item, src) values (p_to, it.id, 'gift');
  insert into public.gifts (from_id, to_id, item, note, msg) values (uid, p_to, it.id, greatest(1, least(4, coalesce(p_note, 1))), w);
  return jsonb_build_object('coral', c);
end $$;
create or replace function public.ack_gifts() returns void language sql security definer set search_path = public as $$ update public.gifts set seen_at = now() where to_id = auth.uid() and seen_at is null $$;

do $$ declare f text; begin
  foreach f in array array['my_quests()', 'claim_quest(int)', 'gift_item(uuid,text,int,text)', 'ack_gifts()', 'claim_noel()'] loop execute format('revoke execute on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f); end loop;
  foreach f in array array['ldm_quest_have(uuid,date,text,text)', 'ldm_quests(date)', 'ldm_week()', 'ldm_noel()', 'ldm_rude(text)'] loop execute format('revoke execute on function public.%s from public, anon, authenticated', f); end loop;
end $$;
select 'Défis et cadeaux : prêts' as resultat;

-- ---------------------------------------------------------------------
-- Le coin du feu : rester au chaud rapporte de temps en temps 1, 2 ou 3 points, très rarement 1 corail. 120 points par jour au plus.
-- Le serveur tire l'instant et le lot : le jeu dit seulement « je suis là » chaque minute. Absent plus de 100 s, l'attente recommence.
-- Des points toutes les 1 à 2 minutes : le plafond demande un peu plus de deux heures. Plusieurs onglets ne rapportent pas plus (une ligne par compte).
-- ---------------------------------------------------------------------
create table if not exists public.fires (user_id uuid primary key references public.profiles(id) on delete cascade, day date not null, pts int not null default 0, coral int not null default 0, beat timestamptz not null default now(), next_at timestamptz not null);
alter table public.fires enable row level security; revoke all on public.fires from anon, authenticated;
create or replace function public.ldm_fire_wait() returns interval language sql volatile as $$ select make_interval(secs => 60 + random() * 60) $$;
create or replace function public.fire_sit() returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); f public.fires; d date := public.ldm_today(); x float := random(); p int := 0; k int := 0; cap constant int := 120;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  -- première fois de la journée : le premier point vient vite, dans la minute et demie
  insert into public.fires (user_id, day, next_at) values (uid, d, now() + make_interval(secs => 60 + random() * 30)) on conflict do nothing;
  select * into f from public.fires where user_id = uid for update;
  if f.day <> d then f.day := d; f.pts := 0; f.coral := 0; f.next_at := now() + make_interval(secs => 60 + random() * 30); f.beat := now(); end if;
  if now() - f.beat > interval '100 seconds' then f.next_at := now() + public.ldm_fire_wait(); end if;
  f.beat := now();
  if now() >= f.next_at and f.pts < cap then
    if x < .01 and f.coral = 0 and exists (select 1 from public.ldm_season() s where not s.over) then
      k := 1; f.coral := 1; perform public.ldm_wallet(uid); perform public.ldm_coral(uid, 1, 'feu', null);
    else
      p := least(cap - f.pts, case when x < .72 then 1 when x < .93 then 2 else 3 end); f.pts := f.pts + p;
      insert into public.points as q (user_id, day, mode, pts) values (uid, d, 'feu', p) on conflict (user_id, day, mode) do update set pts = q.pts + excluded.pts;
    end if;
    f.next_at := now() + public.ldm_fire_wait();
  end if;
  update public.fires set day = f.day, pts = f.pts, coral = f.coral, beat = f.beat, next_at = f.next_at where user_id = uid;
  return jsonb_build_object('p', p, 'c', k, 'today', f.pts, 'cap', cap, 'full', f.pts >= cap, 'wait', greatest(2, least(60, ceil(extract(epoch from f.next_at - now())))));
end $$;
revoke execute on function public.fire_sit() from public, anon; grant execute on function public.fire_sit() to authenticated; revoke execute on function public.ldm_fire_wait() from public, anon, authenticated;

-- ---------------------------------------------------------------------
-- Déneigeuse : un pour cent de ce qu'on pellette (100 kg = 1 point ; un objet perdu en vaut 1 à 5). 120 points par jour au plus.
-- Le jeu annonce des kilos ; le serveur ne garde que ce qu'on peut pelleter dans le temps écoulé depuis la dernière annonce (9 kg par
-- seconde, 60 s au plus), mesuré par lui. Mentir sur les kilos ne rapporte donc rien de plus que pelleter sans arrêt.
-- ---------------------------------------------------------------------
create table if not exists public.shovels (user_id uuid primary key references public.profiles(id) on delete cascade, day date not null, pts numeric not null default 0, beat timestamptz not null default now());
alter table public.shovels enable row level security; revoke all on public.shovels from anon, authenticated;
-- Ce que chacun a fait en balade, pour ses objets exclusifs. secs : temps de pelle mesuré ici. Les trouvailles et les missions sont
-- annoncées par le jeu : on n'en croit pas plus que ce que ce temps permet (une trouvaille par 45 s, une mission par 40 s, avec un peu d'avance).
create table if not exists public.snowbooks (user_id uuid primary key references public.profiles(id) on delete cascade, kg numeric not null default 0, secs numeric not null default 0,
  mis int not null default 0, cut int not null default 0, finds jsonb not null default '{}', coral date);
alter table public.snowbooks enable row level security; revoke all on public.snowbooks from anon, authenticated;
drop function if exists public.snow_dig(numeric);
create or replace function public.snow_dig(p_kg numeric, p_found text[] default '{}', p_mis int default 0, p_cut int default 0) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); f public.shovels; b public.snowbooks; d date := public.ldm_today(); p numeric := 0; cap constant int := 120; e numeric; kg numeric; o text; k int := 0; m int; n int; se int; got jsonb := '[]'; r record;
  known constant text[] := array['moufle','sucre','pomme','biscuit','bouton','noisette','clochette','chaussette','boule','tasse','cle','patin','montre','avion','globe','ours','renne','lanterne','couronne','etoile'];
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  insert into public.shovels (user_id, day) values (uid, d) on conflict do nothing;
  insert into public.snowbooks (user_id) values (uid) on conflict do nothing;
  select * into f from public.shovels where user_id = uid for update;
  select * into b from public.snowbooks where user_id = uid;
  if f.day <> d then f.day := d; f.pts := 0; end if;
  e := least(60, greatest(0, extract(epoch from now() - f.beat)));
  kg := least(greatest(coalesce(p_kg, 0), 0), 9 * e); if kg = 'NaN' then kg := 0; end if;
  p := greatest(0, least(cap - f.pts, round(kg / 100, 2)));
  if p > 0 then insert into public.points as q (user_id, day, mode, pts) values (uid, d, 'deneige', p) on conflict (user_id, day, mode) do update set pts = q.pts + excluded.pts; end if;
  update public.shovels set day = f.day, pts = f.pts + p, beat = now() where user_id = uid;
  -- le carnet
  b.kg := b.kg + kg; if kg >= 20 then b.secs := b.secs + e; end if;
  foreach o in array coalesce(p_found, '{}') loop
    if b.finds ? o or (select count(*) from jsonb_object_keys(b.finds)) >= 3 + b.secs / 45 then continue; end if;
    if o = any(known) or (o = 'feve' and d between date '2027-01-06' and date '2027-01-10') then b.finds := b.finds || jsonb_build_object(o, 1); end if;
  end loop;
  m := greatest(0, least(coalesce(p_mis, 0), 1 + floor(b.secs / 40)::int - b.mis)); n := greatest(0, least(coalesce(p_cut, 0), m)); b.mis := b.mis + m; b.cut := b.cut + n;
  -- un corail, très rarement, un par jour au plus ; et les objets exclusifs, tant que la saison dure
  select id into se from public.ldm_season() s where not s.over;
  if se is not null then
    if kg >= 60 and b.coral is distinct from d and random() < .03 then k := 1; b.coral := d; perform public.ldm_wallet(uid); perform public.ldm_coral(uid, 1, 'neige', null); end if;
    select count(*) into n from jsonb_object_keys(b.finds) x where x <> 'feve';
    for r in select * from (values ('t-givre', b.kg >= 10000), ('a-vent', b.mis >= 10), ('p-lanterne', b.cut >= 2), ('a-yeti', n >= 10), ('l-or', n >= 15), ('a-rois', b.finds ? 'feve')) v(item, won) where won loop
      insert into public.inventory (user_id, item, src) values (uid, r.item, 'snow') on conflict do nothing; if found then got := got || jsonb_build_array(jsonb_build_object('i', r.item)); end if;
    end loop;
  end if;
  update public.snowbooks set kg = b.kg, secs = b.secs, mis = b.mis, cut = b.cut, finds = b.finds, coral = b.coral where user_id = uid;
  return jsonb_build_object('p', p, 'today', f.pts + p, 'cap', cap, 'c', k, 'g', got, 'm', m, 'book', jsonb_build_object('kg', round(b.kg), 'mis', b.mis, 'cut', b.cut, 'finds', (select coalesce(jsonb_agg(x), '[]') from jsonb_object_keys(b.finds) x)));
end $$;
revoke execute on function public.snow_dig(numeric, text[], int, int) from public, anon; grant execute on function public.snow_dig(numeric, text[], int, int) to authenticated;

-- ---------------------------------------------------------------------
-- Fin de saison : le podium de la ligue sur toute la saison, et le récap du joueur. Sans argument : la dernière saison terminée.
-- p_now : la saison en cours, telle qu'elle est aujourd'hui (aperçu).
-- ---------------------------------------------------------------------
create or replace function public.season_recap(p_now boolean default false) returns jsonb language sql stable security definer set search_path = public
as $$
  with s as (select * from public.seasons where case when p_now then starts_on <= public.ldm_today() else ends_on < public.ldm_today() end order by starts_on desc limit 1),
  a as (select x.user_id, sum(x.pts) pts, sum(x.games) games, sum(x.wins) wins from public.points x, s where x.day between s.starts_on and s.ends_on group by x.user_id having sum(x.pts) > 0),
  r as (select a.*, pr.pseudo, pr.private, row_number() over (order by a.pts desc, a.wins desc, md5(a.user_id::text)) rk from a join public.profiles pr on pr.id = a.user_id where pr.in_league and not pr.league_ban and not pr.banned),
  me as (select * from a where user_id = auth.uid())
  select case when not exists (select 1 from s) then null else (select jsonb_build_object('id', s.id, 'name', s.name, 'from', s.starts_on, 'to', s.ends_on, 'players', (select count(*) from r),
    'top', (select coalesce(jsonb_agg(jsonb_build_object('pseudo', case when r.private and r.user_id is distinct from auth.uid() then null else r.pseudo end, 'pts', round(r.pts, 1), 'me', r.user_id = auth.uid(),
        'worn', case when r.private and r.user_id is distinct from auth.uid() then null else (select w.worn from public.wallets w where w.user_id = r.user_id) end) order by r.rk), '[]') from r where r.rk <= 6),
    'me', (select jsonb_build_object('pts', round(me.pts, 1), 'games', me.games, 'wins', me.wins, 'rank', (select rk from r where r.user_id = me.user_id),
        'days', (select count(distinct day) from public.points x where x.user_id = me.user_id and x.games > 0 and x.day between s.starts_on and s.ends_on),
        'modes', (select coalesce(jsonb_agg(jsonb_build_object('mode', q.mode, 'pts', round(q.pts, 1), 'games', q.games, 'wins', q.wins) order by q.pts desc), '[]') from (select mode, sum(pts) pts, sum(games) games, sum(wins) wins from public.points x where x.user_id = me.user_id and x.day between s.starts_on and s.ends_on group by mode) q),
        'best', (select jsonb_build_object('day', q.day, 'pts', round(q.pts, 1)) from (select day, sum(pts) pts from public.points x where x.user_id = me.user_id and x.day between s.starts_on and s.ends_on group by day order by 2 desc limit 1) q),
        'items', (select count(*) from public.inventory i where i.user_id = me.user_id and i.at::date between s.starts_on and s.ends_on),
        'chests', (select count(*) from public.chests c where c.user_id = me.user_id and c.season = s.id and c.opened_at is not null),
        'quests', (select count(*) from public.quest_claims c where c.user_id = me.user_id and c.n < 4 and c.week between s.starts_on - 6 and s.ends_on)) from me)) from s) end $$;
revoke execute on function public.season_recap(boolean) from public; grant execute on function public.season_recap(boolean) to anon, authenticated;
