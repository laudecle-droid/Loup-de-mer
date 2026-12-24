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
        when 'days' then count(distinct p.day) filter (where p.games > 0) when 'allwins' then sum(p.wins) else floor(sum(p.pts) filter (where p.mode <> 'defi')) end, 0)::int from public.points p where p.user_id = uid and p.day between w and w + 6 $$;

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
