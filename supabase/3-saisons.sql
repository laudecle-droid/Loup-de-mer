-- =====================================================================
-- Loup de mer — saisons : coraux, casier, pass, boutique, coffres (Supabase)
-- À coller tel quel dans Supabase → SQL Editor → New query → Run, après 1-schema.sql.
-- On peut le relancer sans rien casser (il ne supprime aucune donnée de joueur).
-- Tout se décide ici : le jeu demande, la base vérifie, paie, tire au sort et donne.
-- =====================================================================
create table if not exists public.seasons (id int primary key, name text not null, starts_on date not null, ends_on date not null, price int not null, step int not null);
create table if not exists public.items (id text primary key, season int not null, slot text not null, rar int not null check (rar between 1 and 5), src text not null, price int);
create table if not exists public.offers (id text primary key, season int not null, price int not null, gift jsonb not null);          -- coffres et packs de la boutique
create table if not exists public.pass_levels (season int not null, n int not null, pts int not null, gift jsonb not null, primary key (season, n));
create table if not exists public.chest_odds (rank int primary key, n int not null, odds int[] not null, coral int not null);
create table if not exists public.wallets (user_id uuid primary key references public.profiles(id) on delete cascade, coral int not null default 0 check (coral >= 0), tag uuid not null unique default gen_random_uuid(),
  worn jsonb not null default '{}', sets jsonb not null default '[]', created_at timestamptz not null default now());
create table if not exists public.coral_log (id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade, at timestamptz not null default now(), delta int not null, why text not null, ref text);
create index if not exists coral_log_user on public.coral_log (user_id, id desc);
create table if not exists public.inventory (user_id uuid not null references public.profiles(id) on delete cascade, item text not null references public.items(id), src text not null, at timestamptz not null default now(), primary key (user_id, item));
create table if not exists public.passes (user_id uuid not null references public.profiles(id) on delete cascade, season int not null references public.seasons(id), at timestamptz not null default now(), primary key (user_id, season));
create table if not exists public.pass_claims (user_id uuid not null references public.profiles(id) on delete cascade, season int not null, n int not null, at timestamptz not null default now(), primary key (user_id, season, n));
create table if not exists public.chests (id bigserial primary key, user_id uuid not null references public.profiles(id) on delete cascade, season int not null, rank int not null, src text not null, at timestamptz not null default now(), opened_at timestamptz, loot jsonb);
create index if not exists chests_user on public.chests (user_id) where opened_at is null;
create table if not exists public.league_paid (period text not null, d_from date not null, at timestamptz not null default now(), primary key (period, d_from));

-- personne n'écrit ni ne lit ces tables directement : tout passe par les fonctions
do $$ declare t text; begin
  foreach t in array array['seasons', 'items', 'offers', 'pass_levels', 'chest_odds', 'wallets', 'coral_log', 'inventory', 'passes', 'pass_claims', 'chests', 'league_paid'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('drop policy if exists admin_read on public.%I', t);
    execute format('create policy admin_read on public.%I for select using (public.is_admin())', t);
    execute format('revoke all on public.%I from anon', t);
    execute format('revoke insert, update, delete, truncate on public.%I from authenticated', t);
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Données de la saison : écrites par tools/gen_items.mjs (ne pas modifier à la main)
-- ---------------------------------------------------------------------
--GEN>
insert into public.seasons values (1, 'Banquise Party', '2026-12-23', '2027-01-31', 100, 120) on conflict (id) do update set name = excluded.name, starts_on = excluded.starts_on, ends_on = excluded.ends_on, price = excluded.price, step = excluded.step;
insert into public.items values
  ('k-rouge', 1, 'color', 1, 'pass', null),
  ('k-jaune', 1, 'color', 1, 'pass', null),
  ('k-violet', 1, 'color', 1, 'pass', null),
  ('k-blanc', 1, 'color', 1, 'pass', null),
  ('k-vert', 1, 'color', 1, 'pass', null),
  ('k-rose', 1, 'color', 1, 'pass', null),
  ('k-glacier', 1, 'color', 1, 'chest', null),
  ('k-orange', 1, 'color', 1, 'chest', null),
  ('k-menthe', 1, 'color', 2, 'chest', null),
  ('k-nuit', 1, 'color', 2, 'chest', null),
  ('k-pain', 1, 'color', 2, 'chest', null),
  ('s-poisson', 1, 'body', 1, 'pass', null),
  ('s-oiseau', 1, 'body', 1, 'pass', null),
  ('s-chevalier', 1, 'body', 1, 'pass', null),
  ('h-noel', 1, 'body', 4, 'pass', null),
  ('s-lutin', 1, 'body', 4, 'pass', null),
  ('h-charbon', 1, 'body', 3, 'pass', null),
  ('s-bonhomme', 1, 'body', 5, 'pass', null),
  ('s-buisson', 1, 'body', 4, 'bonus', null),
  ('s-epices', 1, 'body', 4, 'shop', 50),
  ('s-boule', 1, 'body', 4, 'shop', 50),
  ('h-smoking', 1, 'body', 4, 'shop', 50),
  ('h-fete', 1, 'body', 4, 'shop', 50),
  ('s-givre', 1, 'body', 5, 'shop', 100),
  ('s-casse', 1, 'body', 4, 'pack', null),
  ('h-mariniere', 1, 'body', 2, 'chest', null),
  ('h-laine', 1, 'body', 2, 'chest', null),
  ('h-skate', 1, 'body', 3, 'chest', null),
  ('h-sapin', 1, 'body', 4, 'chest', null),
  ('a-bonnet', 1, 'head', 2, 'pass', null),
  ('a-renne', 1, 'head', 2, 'pass', null),
  ('a-casquette', 1, 'head', 2, 'pass', null),
  ('a-badass', 1, 'head', 5, 'bonus', null),
  ('a-guirlande', 1, 'head', 2, 'shop', 20),
  ('a-persapin', 1, 'head', 3, 'shop', 30),
  ('a-couronne', 1, 'head', 5, 'shop', 100),
  ('a-oreilles', 1, 'head', 1, 'chest', null),
  ('a-pompon', 1, 'head', 2, 'chest', null),
  ('a-pergui', 1, 'head', 2, 'chest', null),
  ('a-cheminee', 1, 'head', 3, 'chest', null),
  ('a-dinde', 1, 'head', 3, 'chest', null),
  ('a-mere', 1, 'head', 3, 'chest', null),
  ('a-traineau', 1, 'head', 4, 'chest', null),
  ('a-aureole', 1, 'head', 4, 'chest', null),
  ('a-berger', 1, 'head', 5, 'chest', null),
  ('a-barbe', 1, 'face', 2, 'pass', null),
  ('a-sucre', 1, 'face', 2, 'shop', 20),
  ('a-ski', 1, 'face', 3, 'shop', 30),
  ('a-nez', 1, 'face', 1, 'chest', null),
  ('a-frisee', 1, 'face', 1, 'chest', null),
  ('a-etoiles', 1, 'face', 2, 'chest', null),
  ('a-glacons', 1, 'face', 3, 'chest', null),
  ('a-echarpe', 1, 'neck', 1, 'chest', null),
  ('a-noeud', 1, 'neck', 2, 'chest', null),
  ('a-grelots', 1, 'neck', 3, 'chest', null),
  ('a-pantoufles', 1, 'feet', 2, 'pass', null),
  ('d-salto', 1, 'dance', 4, 'pass', null),
  ('d-coucou', 1, 'dance', 1, 'chest', null),
  ('d-toupie', 1, 'dance', 2, 'chest', null),
  ('d-chapeau', 1, 'dance', 2, 'chest', null),
  ('d-ange', 1, 'dance', 3, 'chest', null),
  ('d-glisse', 1, 'dance', 3, 'chest', null),
  ('d-boule', 1, 'dance', 4, 'chest', null),
  ('d-feu', 1, 'dance', 4, 'chest', null),
  ('d-fonte', 1, 'dance', 5, 'chest', null),
  ('b-neige', 1, 'badge', 2, 'pass', null),
  ('b-sucre', 1, 'badge', 1, 'chest', null),
  ('b-etoiles', 1, 'badge', 1, 'chest', null),
  ('b-aurore', 1, 'badge', 3, 'chest', null),
  ('c-bois', 1, 'frame', 1, 'pass', null),
  ('c-rouge', 1, 'frame', 2, 'pass', null),
  ('c-givre', 1, 'frame', 1, 'shop', 10),
  ('c-kraft', 1, 'frame', 1, 'shop', 10),
  ('t-flocon', 1, 'trail', 2, 'pass', null),
  ('t-bulle', 1, 'trail', 1, 'pass', null),
  ('t-miettes', 1, 'trail', 1, 'shop', 10),
  ('t-confettis', 1, 'trail', 1, 'shop', 10),
  ('t-rubans', 1, 'trail', 2, 'pack', null),
  ('t-pas', 1, 'trail', 1, 'chest', null),
  ('p-cadeau', 1, 'pet', 2, 'pass', null),
  ('p-buche', 1, 'pet', 2, 'shop', 20),
  ('p-pingouin', 1, 'pet', 3, 'shop', 30),
  ('p-renne', 1, 'pet', 5, 'shop', 100),
  ('p-souris', 1, 'pet', 3, 'chest', null),
  ('p-mini', 1, 'pet', 4, 'chest', null),
  ('t-givre', 1, 'trail', 3, 'snow', null),
  ('a-vent', 1, 'neck', 3, 'snow', null),
  ('p-lanterne', 1, 'pet', 4, 'snow', null),
  ('a-yeti', 1, 'head', 4, 'snow', null),
  ('a-rois', 1, 'head', 5, 'snow', null),
  ('l-or', 1, 'pelle', 5, 'snow', null)
on conflict (id) do update set season = excluded.season, slot = excluded.slot, rar = excluded.rar, src = excluded.src, price = excluded.price;
delete from public.offers where season = 1;
insert into public.offers values
  ('x-coffre2', 1, 20, '[{"b":2}]'),
  ('x-coffre3', 1, 30, '[{"b":3}]'),
  ('x-pack1', 1, 70, '[{"i":"s-casse"},{"i":"t-rubans"},{"b":2}]');
delete from public.pass_levels where season = 1;
insert into public.pass_levels values
  (1, 1, 0, '[{"i":"s-poisson"},{"i":"s-oiseau"},{"i":"s-chevalier"},{"i":"k-rouge"},{"i":"k-jaune"},{"i":"k-violet"},{"i":"k-blanc"},{"i":"k-vert"},{"i":"k-rose"}]'),
  (1, 2, 120, '[{"i":"a-bonnet"}]'),
  (1, 3, 240, '[{"c":10}]'),
  (1, 4, 360, '[{"b":2}]'),
  (1, 5, 480, '[{"i":"b-neige"}]'),
  (1, 6, 600, '[{"c":10}]'),
  (1, 7, 720, '[{"b":3}]'),
  (1, 8, 840, '[{"i":"t-flocon"}]'),
  (1, 9, 960, '[{"i":"a-pantoufles"}]'),
  (1, 10, 1080, '[{"i":"h-noel"}]'),
  (1, 11, 1200, '[{"c":10}]'),
  (1, 12, 1320, '[{"i":"c-bois"}]'),
  (1, 13, 1440, '[{"b":4}]'),
  (1, 14, 1560, '[{"i":"a-renne"}]'),
  (1, 15, 1680, '[{"c":10}]'),
  (1, 16, 1800, '[{"b":2}]'),
  (1, 17, 1920, '[{"i":"s-lutin"}]'),
  (1, 18, 2040, '[{"i":"p-cadeau"}]'),
  (1, 19, 2160, '[{"c":10}]'),
  (1, 20, 2280, '[{"i":"h-charbon"}]'),
  (1, 21, 2400, '[{"i":"d-salto"}]'),
  (1, 22, 2520, '[{"i":"c-rouge"}]'),
  (1, 23, 2640, '[{"c":10}]'),
  (1, 24, 2760, '[{"i":"t-bulle"}]'),
  (1, 25, 2880, '[{"i":"a-barbe"}]'),
  (1, 26, 3000, '[{"c":10}]'),
  (1, 27, 3120, '[{"b":4}]'),
  (1, 28, 3240, '[{"i":"a-casquette"}]'),
  (1, 29, 3360, '[{"c":30}]'),
  (1, 30, 3600, '[{"i":"s-bonhomme"}]'),
  (1, 31, 3800, '[{"i":"s-buisson"}]'),
  (1, 32, 4000, '[{"i":"a-badass"}]');
insert into public.chest_odds values (2, 1, '{450,400,120,27,3}', 5), (3, 2, '{200,450,250,90,10}', 10), (4, 3, '{0,350,400,210,40}', 20) on conflict (rank) do update set n = excluded.n, odds = excluded.odds, coral = excluded.coral;
--<GEN

-- ---------------------------------------------------------------------
-- Outils internes
-- ---------------------------------------------------------------------
-- la saison en cours, ou celle qui vient de finir : on garde 7 jours pour réclamer ses paliers (over = true : plus d'achats)
create or replace function public.ldm_season() returns table (id int, name text, starts_on date, ends_on date, price int, step int, over boolean) language sql stable security definer set search_path = public
as $$ select s.id, s.name, s.starts_on, s.ends_on, s.price, s.step, public.ldm_today() > s.ends_on from public.seasons s
      where public.ldm_today() between s.starts_on and s.ends_on + 7 order by s.starts_on desc limit 1 $$;

create or replace function public.ldm_coral(uid uuid, d int, p_why text, p_ref text) returns int language plpgsql security definer set search_path = public
as $$
declare c int;
begin
  update public.wallets set coral = coral + d where user_id = uid and coral + d >= 0 returning coral into c;
  if c is null then return null; end if;                    -- pas assez de coraux
  insert into public.coral_log (user_id, delta, why, ref) values (uid, d, p_why, p_ref);
  return c;
end $$;
-- le porte-monnaie, créé à la première visite avec les 100 coraux de bienvenue (une seule fois par compte)
create or replace function public.ldm_wallet(uid uuid) returns void language plpgsql security definer set search_path = public
as $$
begin
  insert into public.wallets (user_id) values (uid) on conflict do nothing;
  if found then perform public.ldm_coral(uid, 100, 'welcome', null); end if;
end $$;
-- donne un lot : [{ i: objet } | { c: coraux } | { b: coffre }] ; renvoie ce qui a vraiment été reçu
create or replace function public.ldm_give(uid uuid, se int, gift jsonb, p_src text, p_ref text) returns jsonb language plpgsql security definer set search_path = public
as $$
declare e jsonb; o jsonb := '[]'; cid bigint;
begin
  for e in select * from jsonb_array_elements(gift) loop
    if e ? 'i' then insert into public.inventory (user_id, item, src) values (uid, e->>'i', p_src) on conflict do nothing; o := o || jsonb_build_array(e || jsonb_build_object('new', found));
    elsif e ? 'c' then perform public.ldm_coral(uid, (e->>'c')::int, p_src, p_ref); o := o || jsonb_build_array(e);
    elsif e ? 'b' then insert into public.chests (user_id, season, rank, src) values (uid, se, (e->>'b')::int, p_src) returning id into cid; o := o || jsonb_build_array(e || jsonb_build_object('id', cid));
    end if;
  end loop;
  return o;
end $$;
-- points du pass : ceux de la ligue, tous modes, depuis le premier jour de la saison
create or replace function public.ldm_pass_pts(uid uuid, a date, b date) returns numeric language sql stable security definer set search_path = public
as $$ select coalesce(sum(pts), 0) from public.points where user_id = uid and day between a and b $$;
-- palier n : les paliers écrits, puis 5 coraux tous les « step » points
create or replace function public.ldm_level(se int, k int) returns table (pts int, gift jsonb) language sql stable security definer set search_path = public
as $$
  select l.pts, l.gift from public.pass_levels l where l.season = se and l.n = k
  union all
  select m.pts + (k - m.n) * s.step, '[{"c":5}]'::jsonb from public.seasons s, lateral (select x.n, x.pts from public.pass_levels x where x.season = se order by x.n desc limit 1) m
  where s.id = se and k > m.n and k <= m.n + 2000
$$;
-- peut-on agir ? null si oui, sinon la raison
create or replace function public.ldm_gate(uid uuid) returns text language sql stable security definer set search_path = public
as $$ select case when uid is null then 'anon' when not exists (select 1 from public.profiles where id = uid) then 'anon' when exists (select 1 from public.profiles where id = uid and banned) then 'banned' end $$;

-- podiums de la ligue : semaine 5, 4 et 3 coraux ; mois 15, 12 et 9. Payés à la première visite de n'importe qui après la fin.
create or replace function public.ldm_league_pay() returns void language plpgsql security definer set search_path = public
as $$
declare s0 date := (select min(starts_on) from public.seasons); p text; k int; b record; r record; prize int[];
begin
  foreach p in array array['week', 'month'] loop
    prize := case when p = 'week' then array[5, 4, 3] else array[15, 12, 9] end;
    for k in 1..5 loop
      select * into b from public.ldm_period(p, -k);
      exit when b.d_to < s0;
      insert into public.league_paid (period, d_from) values (p, b.d_from) on conflict do nothing;
      if not found then continue; end if;
      for r in select x.user_id, row_number() over (order by sum(x.pts) desc, sum(x.wins) desc, md5(x.user_id::text)) rk
               from public.points x join public.profiles pr on pr.id = x.user_id
               where x.day between b.d_from and b.d_to and pr.in_league and not pr.league_ban and not pr.banned
               group by x.user_id having sum(x.pts) > 0 order by rk limit 3 loop
        perform public.ldm_wallet(r.user_id);
        perform public.ldm_coral(r.user_id, prize[r.rk], 'league', p || ' ' || r.rk);
      end loop;
    end loop;
  end loop;
end $$;

-- ---------------------------------------------------------------------
-- Ce que le jeu appelle
-- ---------------------------------------------------------------------
-- tout ce qu'il faut pour le casier, le pass, la boutique et la page des coraux
create or replace function public.my_season() returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); s record; w public.wallets;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  perform public.ldm_wallet(uid); perform public.ldm_league_pay();
  select * into s from public.ldm_season(); select * into w from public.wallets where user_id = uid;
  return jsonb_build_object('coral', w.coral, 'tag', w.tag, 'worn', w.worn, 'sets', w.sets,
    'items', (select coalesce(jsonb_agg(item order by at), '[]') from public.inventory where user_id = uid),
    'chests', (select coalesce(jsonb_agg(jsonb_build_object('id', id, 'rank', rank, 'src', src) order by id), '[]') from public.chests where user_id = uid and opened_at is null),
    'log', (select coalesce(jsonb_agg(jsonb_build_object('at', at, 'd', delta, 'why', why, 'ref', ref) order by id desc), '[]') from (select * from public.coral_log where user_id = uid order by id desc limit 30) l),
    'season', case when s.id is null then null else jsonb_build_object('id', s.id, 'name', s.name, 'over', s.over, 'price', s.price,
      'ends_at', ((s.ends_on + 1)::timestamp at time zone 'Europe/Paris'), 'pass', exists (select 1 from public.passes where user_id = uid and season = s.id),
      'pts', public.ldm_pass_pts(uid, s.starts_on, s.ends_on), 'claims', (select coalesce(jsonb_agg(n order by n), '[]') from public.pass_claims where user_id = uid and season = s.id)) end);
end $$;

create or replace function public.buy_pass() returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); s record; c int;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  perform public.ldm_wallet(uid);
  select * into s from public.ldm_season(); if s.id is null or s.over then return jsonb_build_object('error', 'closed'); end if;
  perform 1 from public.wallets where user_id = uid for update;       -- deux clics rapides : l'un après l'autre
  if exists (select 1 from public.passes where user_id = uid and season = s.id) then return jsonb_build_object('error', 'owned'); end if;
  c := public.ldm_coral(uid, -s.price, 'pass', s.id::text); if c is null then return jsonb_build_object('error', 'coral'); end if;
  insert into public.passes (user_id, season) values (uid, s.id);
  return jsonb_build_object('coral', c);
end $$;

-- achat en boutique : un objet exclusif, un coffre ou un pack
create or replace function public.buy_item(p_id text) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); s record; it public.items; o public.offers; c int; cost int; gift jsonb;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  perform public.ldm_wallet(uid);
  select * into s from public.ldm_season(); if s.id is null or s.over then return jsonb_build_object('error', 'closed'); end if;
  perform 1 from public.wallets where user_id = uid for update;
  select * into it from public.items where id = p_id and season = s.id and src = 'shop' and price is not null;
  if it.id is not null then
    if exists (select 1 from public.inventory where user_id = uid and item = it.id) then return jsonb_build_object('error', 'owned'); end if;
    cost := it.price; gift := jsonb_build_array(jsonb_build_object('i', it.id));
  else
    select * into o from public.offers where id = p_id and season = s.id;
    if o.id is null then return jsonb_build_object('error', 'unknown'); end if;
    -- un pack ne se rachète pas : ses objets sont déjà là
    if exists (select 1 from jsonb_array_elements(o.gift) e join public.inventory v on v.item = e->>'i' and v.user_id = uid) then return jsonb_build_object('error', 'owned'); end if;
    cost := o.price; gift := o.gift;
  end if;
  c := public.ldm_coral(uid, -cost, 'shop', p_id); if c is null then return jsonb_build_object('error', 'coral'); end if;
  return jsonb_build_object('gift', public.ldm_give(uid, s.id, gift, 'shop', p_id), 'coral', c);
end $$;

create or replace function public.claim_level(p_n int) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); s record; l record; r jsonb;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  select * into s from public.ldm_season(); if s.id is null then return jsonb_build_object('error', 'closed'); end if;
  if not exists (select 1 from public.passes where user_id = uid and season = s.id) then return jsonb_build_object('error', 'pass'); end if;
  select * into l from public.ldm_level(s.id, p_n); if l.pts is null or p_n < 1 then return jsonb_build_object('error', 'unknown'); end if;
  if public.ldm_pass_pts(uid, s.starts_on, s.ends_on) < l.pts then return jsonb_build_object('error', 'points'); end if;
  insert into public.pass_claims (user_id, season, n) values (uid, s.id, p_n) on conflict do nothing;
  if not found then return jsonb_build_object('error', 'owned'); end if;
  r := public.ldm_give(uid, s.id, l.gift, 'pass', p_n::text);
  return jsonb_build_object('gift', r, 'coral', (select coral from public.wallets where user_id = uid));
end $$;

-- un objet de coffre que le joueur n'a pas, de cette rareté ou de la plus proche (d'abord moins rare) ; jamais un objet du pass ou de la boutique
create or replace function public.ldm_draw(uid uuid, se int, want int, exact boolean) returns text language sql volatile security definer set search_path = public
as $$ select i.id from public.items i where i.season <= se and i.src = 'chest' and (not exact or i.rar = want) and not exists (select 1 from public.inventory v where v.user_id = uid and v.item = i.id)
      order by abs(i.rar - want), i.rar, random() limit 1 $$;

create or replace function public.open_chest(p_id bigint) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); ch public.chests; o public.chest_odds; k int; x int; r int; it text; won jsonb := '[]'; dup boolean;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  select * into ch from public.chests where id = p_id and user_id = uid for update;
  if ch.id is null then return jsonb_build_object('error', 'unknown'); end if;
  if ch.opened_at is not null then return jsonb_build_object('error', 'owned', 'loot', ch.loot); end if;
  select * into o from public.chest_odds where rank = ch.rank;
  for k in 1..o.n loop
    if random() < 0.2 then perform public.ldm_coral(uid, o.coral, 'chest', p_id::text); won := won || jsonb_build_object('c', o.coral); continue; end if;
    x := floor(random() * 1000); r := 1; while r < 5 and x >= o.odds[r] loop x := x - o.odds[r]; r := r + 1; end loop;
    it := public.ldm_draw(uid, ch.season, r, true); dup := it is null;
    -- toute cette rareté est déjà obtenue : l'objet est montré en double, avec le bouton « Échanger »
    if dup then select i.id into it from public.items i where i.season <= ch.season and i.src = 'chest' and i.rar = r order by random() limit 1; end if;
    if not dup then insert into public.inventory (user_id, item, src) values (uid, it, 'chest') on conflict do nothing; end if;
    won := won || jsonb_build_object('i', it, 'dup', dup);
  end loop;
  update public.chests set opened_at = now(), loot = won where id = p_id;
  return jsonb_build_object('rank', ch.rank, 'loot', won, 'coral', (select coral from public.wallets where user_id = uid));
end $$;
-- « Échanger » : seulement un élément déjà eu. On retire un objet de la rareté la plus proche ; s'il ne reste rien, des coraux.
create or replace function public.swap_loot(p_id bigint, p_k int) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); ch public.chests; e jsonb; it text; r int; c int;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  select * into ch from public.chests where id = p_id and user_id = uid and opened_at is not null for update;
  e := ch.loot->p_k; if e is null or p_k < 0 or not coalesce((e->>'dup')::boolean, false) then return jsonb_build_object('error', 'unknown'); end if;
  select rar into r from public.items where id = e->>'i';
  it := public.ldm_draw(uid, ch.season, r, false);
  if it is not null then insert into public.inventory (user_id, item, src) values (uid, it, 'chest') on conflict do nothing; e := jsonb_build_object('i', it, 'dup', false);
  else c := (array[5, 10, 15, 30, 60])[r]; perform public.ldm_coral(uid, c, 'swap', p_id::text); e := jsonb_build_object('c', c); end if;
  update public.chests set loot = jsonb_set(loot, array[p_k::text], e) where id = p_id;
  return jsonb_build_object('loot', e, 'coral', (select coral from public.wallets where user_id = uid));
end $$;

-- une tenue propre : seulement des objets possédés, chacun à sa place ; un objet « off » reste retiré même sur sa carte
create or replace function public.ldm_outfit(uid uuid, o jsonb) returns jsonb language sql stable security definer set search_path = public
as $$ select coalesce(jsonb_object_agg(e.key, e.value), '{}') from jsonb_each(case when jsonb_typeof(o) = 'object' then o else '{}' end) e
      join public.items i on i.id = e.value #>> '{}' and i.slot = e.key join public.inventory v on v.item = i.id and v.user_id = uid $$;
create or replace function public.save_outfit(p_worn jsonb, p_sets jsonb) returns jsonb language plpgsql security definer set search_path = public
as $$
declare uid uuid := auth.uid(); g text := public.ldm_gate(uid); s jsonb;
begin
  if g is not null then return jsonb_build_object('error', g); end if;
  perform public.ldm_wallet(uid);
  if p_worn is not null then update public.wallets set worn = public.ldm_outfit(uid, p_worn) where user_id = uid; end if;
  if jsonb_typeof(p_sets) = 'array' then
    select coalesce(jsonb_agg(case when jsonb_typeof(e) = 'object' then public.ldm_outfit(uid, e) end order by k), '[]') into s from jsonb_array_elements(p_sets) with ordinality q(e, k) where k <= 6;
    update public.wallets set sets = s where user_id = uid;
  end if;
  return (select jsonb_build_object('worn', worn, 'sets', sets) from public.wallets where user_id = uid);
end $$;
-- la tenue des autres (salon, partie en ligne) : par l'étiquette de tenue du joueur, ou le jeton d'une place sur le même écran.
-- Rien d'autre n'est donné, et personne ne peut annoncer une tenue qu'il n'a pas.
create or replace function public.worn_by(p_tags uuid[]) returns jsonb language sql stable security definer set search_path = public
as $$ select coalesce(jsonb_object_agg(t, w.worn || jsonb_build_object('own', (select coalesce(jsonb_agg(v.item), '[]') from public.inventory v join public.items i on i.id = v.item where v.user_id = w.user_id and i.slot in ('body', 'head') and i.src = 'pass'))), '{}')
      from (select distinct unnest(p_tags[1:12]) t) q join public.wallets w on w.tag = q.t or w.user_id = (select x.user_id from public.seats x where x.token = q.t and x.expires_at > now()) $$;

do $$ declare f text; begin
  foreach f in array array['my_season()', 'buy_pass()', 'buy_item(text)', 'claim_level(int)', 'open_chest(bigint)', 'swap_loot(bigint,int)', 'save_outfit(jsonb,jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon', f); execute format('grant execute on function public.%s to authenticated', f);
  end loop;
  foreach f in array array['ldm_coral(uuid,int,text,text)', 'ldm_wallet(uuid)', 'ldm_give(uuid,int,jsonb,text,text)', 'ldm_pass_pts(uuid,date,date)', 'ldm_gate(uuid)', 'ldm_league_pay()', 'ldm_draw(uuid,int,int,boolean)', 'ldm_outfit(uuid,jsonb)'] loop
    execute format('revoke execute on function public.%s from public, anon, authenticated', f);
  end loop;
  grant execute on function public.worn_by(uuid[]) to anon, authenticated;
end $$;
