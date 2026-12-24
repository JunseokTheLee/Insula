-- area: hall
-- ko: 우리의 정원 — 물감 모으기, 심고 키우기, 식물 카드, 완성한 꽃 달기, 정원의 실시간 위치
-- en: Our Garden — gathering paint, planting and growing, plant cards, wearing a grown flower, live positions
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_mosaic_pieces.sql, supabase_portfolios.sql    parent_id, is_public
--   supabase_user_blocks.sql                               who has blocked whom
--   supabase_site_settings.sql                             the garden… options
--   supabase_hall.sql                                      hall_on, hall_number, hall_blocked, the live channels
--   0061_profile_english.sql, 0062_hall_patches.sql        name_en; hall_me as it was before this file
--
-- The garden everybody grows together (js/hall-garden-plan.js says what it is,
-- js/hall-garden-data.js is what calls this, 2026-12-24). Artworks that have
-- been looked at fill a visitor with paint; full, it is poured out: a seedling
-- comes up on a free plot, or a plant of theirs grows by one step.
--
-- IT STAYS SHUT until an admin switches the site option gardenEnabled on. The
-- option is off by default, so — unlike the hall's other options — a missing
-- key means off here too (garden_on below).
--
-- HOW IT IS CLOSED OFF. Like the hall: the browser has no privileges on any
-- table here, everything goes through the functions of §4 and §5, and they look
-- only at auth.uid(). Nobody can touch a plant of somebody else.
--
-- WHAT THE SERVER CANNOT KNOW is whether somebody really looked at a picture.
-- What it does guarantee: public artworks, each once in a filling, no faster
-- than they can be looked at, and no more than a hundred pours a day (or a
-- script would have every plot of the garden by the evening).
--
-- ONE AT A TIME, IN ONE ORDER. garden_collect and garden_water first lock the
-- visitor's row in garden_paint, so two tabs or a repeated request wait for each
-- other; the plant comes after that. Two people who plant on one plot at the
-- same moment meet at unique (zone, plot): the second insert waits for the first
-- to be committed and then does nothing ('taken', the paint is kept). Whatever
-- fails, fails as a whole: function and transaction are one.
--
-- POURED ONCE. Each filling has a ticket (charge). A pour is recorded under it,
-- so a request that is sent again because its answer got lost is answered with
-- the plant it had grown, and pours nothing.
--
-- REMOVING AN ACCOUNT takes its plants along ("on delete cascade"): a plant is
-- its owner's, with their name on its card, and what is in it is the record of
-- what they have looked at. The plot is free again. Nothing else holds on to a
-- plant: the bench and the sign below a big tree are drawn by the browser for
-- as long as the tree stands there. An artwork that is removed only leaves the
-- plants it went into; they keep the colours.
--
-- TO TAKE IT BACK: switch gardenEnabled off on the admin page. The plants stay
-- for when it is switched on again.

-- ── 1. Where something can be planted, and what comes up ────────────────
-- Both lists are those of js/hall-garden-plan.js, written by
-- tools/garden-plots.js. Every zone has the same plots. Plots are only ever
-- added at the end: a later file that adds some inserts them here.
create table if not exists public.garden_plots (
  n     integer primary key check (n > 0),
  size  text not null check (size in ('flower', 'bush', 'tree', 'big')),
  x     numeric(5, 2) not null,
  z     numeric(5, 2) not null
);
alter table public.garden_plots enable row level security;
revoke all on public.garden_plots from anon, authenticated;

insert into public.garden_plots (n, size, x, z) values
  (1, 'big', -5.5, 0.7), (2, 'big', 13.2, -11.2), (3, 'big', -13.4, 10.9), (4, 'tree', 3.34, 4.89),
  (5, 'tree', 8.16, -10.54), (6, 'tree', -6.81, -10.05), (7, 'tree', 12.32, 7.65), (8, 'tree', 15.93, 2.33),
  (9, 'tree', -12.32, -6.23), (10, 'tree', -2.83, 10.7), (11, 'tree', -7.23, -4.85), (12, 'bush', 9.81, 8.27),
  (13, 'bush', 3.31, 10.78), (14, 'bush', 3, -5.09), (15, 'bush', 12.78, 3.6), (16, 'bush', 4.85, -9.71),
  (17, 'bush', 8.98, 0.73), (18, 'bush', -8.27, 8.68), (19, 'bush', -3.38, -5.37), (20, 'bush', -15.05, 4.1),
  (21, 'bush', -13.69, -1.97), (22, 'flower', -7.4, 4.55), (23, 'flower', -8.39, 3.64), (24, 'flower', -7.83, 2.03),
  (25, 'flower', -6.96, 3.22), (26, 'flower', -8.68, 2.5), (27, 'flower', -6.61, 2.37), (28, 'flower', -6.31, 3.93),
  (29, 'flower', -9.26, -7.3), (30, 'flower', -11.2, -7.94), (31, 'flower', -8.93, -8.79), (32, 'flower', -11.26, -9.05),
  (33, 'flower', -10.29, -8.09), (34, 'flower', -10.36, -9.07), (35, 'flower', -10.14, -7.1), (36, 'flower', 7.98, -3.55),
  (37, 'flower', 7.05, -5.3), (38, 'flower', 6.18, -4.95), (39, 'flower', 8.13, -5.05), (40, 'flower', 7.21, -3.1),
  (41, 'flower', 6.53, -4.1), (42, 'flower', 8.88, -3.74), (43, 'flower', 14.35, -3.56), (44, 'flower', 12.58, -2.65),
  (45, 'flower', 13, -1.6), (46, 'flower', 13.4, -3.47), (47, 'flower', 14.32, -1.74), (48, 'flower', 14.97, -2.76),
  (49, 'flower', 13.68, -2.57), (50, 'flower', 5.53, 10.24), (51, 'flower', 7.21, 9.34), (52, 'flower', 5, 9.47),
  (53, 'flower', 6.83, 11.21), (54, 'flower', 7.72, 10.89), (55, 'flower', 6.86, 10.21), (56, 'flower', 5.52, 11.26),
  (57, 'flower', 5.94, 4.52), (58, 'flower', 6.8, 3.5), (59, 'flower', 7.52, 4.28), (60, 'flower', 5.35, 5.2),
  (61, 'flower', 6.16, 5.62), (62, 'flower', 5.24, 3.31), (63, 'flower', 7.03, 5.08), (64, 'flower', -2.34, -8.93),
  (65, 'flower', -4.76, -9.73), (66, 'flower', -3.58, -9.43), (67, 'flower', -2.07, -9.8), (68, 'flower', -3.97, -10.57),
  (69, 'flower', -3, -10.34), (70, 'flower', -4.32, -8.84)
on conflict (n) do update set size = excluded.size, x = excluded.x, z = excluded.z;

-- 'small' and 'large' flowers share the 'flower' plots. hues: the colours that
-- call for a kind, in degrees; none = many colours at once.
create table if not exists public.garden_kinds (
  key   text primary key check (key ~ '^[a-z]{2,20}$'),
  size  text not null check (size in ('small', 'large', 'bush', 'tree', 'big')),
  hues  integer[] not null default '{}'
);
alter table public.garden_kinds enable row level security;
revoke all on public.garden_kinds from anon, authenticated;

insert into public.garden_kinds (key, size, hues) values
  ('daisy', 'small', '{45,330}'), ('dandelion', 'small', '{50}'), ('violet', 'small', '{270}'), ('clover', 'small', '{120}'),
  ('forgetmenot', 'small', '{215}'), ('tulip', 'large', '{340,0}'), ('sunflower', 'large', '{48}'), ('poppy', 'large', '{15}'),
  ('lavender', 'large', '{265}'), ('hydrangea', 'bush', '{220,250}'), ('rose', 'bush', '{350}'), ('camellia', 'bush', '{330,5}'),
  ('tangerine', 'tree', '{28}'), ('apple', 'tree', '{0,110}'), ('lemon', 'tree', '{55}'), ('camelliatree', 'tree', '{345}'),
  ('cherry', 'big', '{335}'), ('zelkova', 'big', '{110}'), ('blossom', 'big', '{40,300}'), ('rainbow', 'big', '{}')
on conflict (key) do update set size = excluded.size, hues = excluded.hues;

-- ── 2. What has been planted, and what is being gathered ────────────────
-- stage 1 is the seedling, max_stage the grown plant; how many steps a kind of
-- this size takes is decided by the site options at the moment it is planted,
-- so a changed option neither shrinks a grown plant nor makes one unfinished.
-- colors: what was poured over it, oldest first. grown_at: when it was
-- finished, null until then.
create table if not exists public.garden_plants (
  id          bigint generated by default as identity primary key,
  owner_id    uuid not null references auth.users(id) on delete cascade,
  zone        integer not null check (zone between 1 and 99),
  plot        integer not null references public.garden_plots(n),
  x           numeric(5, 2) not null,
  z           numeric(5, 2) not null,
  kind        text not null references public.garden_kinds(key),
  stage       integer not null default 1,
  max_stage   integer not null,
  colors      text[] not null default '{}' check (cardinality(colors) <= 14),
  seed        integer not null,
  created_at  timestamptz not null default now(),
  grown_at    timestamptz,
  constraint garden_plants_place_key unique (zone, plot),
  constraint garden_plants_stage_check check (stage between 1 and max_stage)
);
create index if not exists garden_plants_owner_idx on public.garden_plants (owner_id, id desc);
alter table public.garden_plants enable row level security;
revoke all on public.garden_plants from anon, authenticated;

-- The artworks that are in a plant: with which step they came (step), and in
-- which order they were looked at (n). One that is poured over the same plant
-- again moves up to the newest.
create table if not exists public.garden_plant_works (
  plant_id       bigint not null references public.garden_plants(id) on delete cascade,
  submission_id  bigint not null references public.mosaic_submissions(id) on delete cascade,
  step           integer not null,
  n              integer not null,
  primary key (plant_id, submission_id)
);
create index if not exists garden_plant_works_submission_idx on public.garden_plant_works (submission_id);
alter table public.garden_plant_works enable row level security;
revoke all on public.garden_plant_works from anon, authenticated;

-- The paint somebody has gathered: one row per visitor, emptied by a pour.
-- works are remembered by number only; what has been removed meanwhile is left
-- out when they go into a plant. charge: the ticket of this filling. last_at:
-- when the last artwork was taken in; it stays through a pour.
create table if not exists public.garden_paint (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  works    bigint[] not null default '{}',
  colors   text[] not null default '{}',
  charge   uuid not null default gen_random_uuid(),
  last_at  timestamptz
);
alter table public.garden_paint enable row level security;
revoke all on public.garden_paint from anon, authenticated;

-- Every pour, by the ticket it used up.
create table if not exists public.garden_waterings (
  charge      uuid primary key,
  user_id     uuid not null references auth.users(id) on delete cascade,
  plant_id    bigint not null references public.garden_plants(id) on delete cascade,
  created_at  timestamptz not null default now()
);
create index if not exists garden_waterings_user_idx on public.garden_waterings (user_id, created_at desc);
create index if not exists garden_waterings_plant_idx on public.garden_waterings (plant_id);
alter table public.garden_waterings enable row level security;
revoke all on public.garden_waterings from anon, authenticated;

-- The flower on the head: 'kind.rrggbb.rrggbb' of a plant its wearer has grown.
alter table public.hall_characters add column if not exists flower text;
alter table public.hall_characters drop constraint if exists hall_characters_flower_check;
alter table public.hall_characters add constraint hall_characters_flower_check
  check (flower ~ '^[a-z]{2,20}([.][0-9a-f]{6}){2}$');

-- ── 3. Small helpers, for the functions below only ──────────────────────
-- Is the garden open? A missing key is a no (hall_on() takes it for a yes).
create or replace function public.garden_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and coalesce(
    (select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.garden_on() from public, anon, authenticated;

-- So many different artworks fill somebody up.
create or replace function public.garden_need()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select round(public.hall_number('gardenWorks', 5, 1, 20))::integer;
$fn$;
revoke execute on function public.garden_need() from public, anon, authenticated;

-- How many zones are open: up to the last one with a plant in it, and one more
-- once that is four fifths full, or its flower beds are: a first plant can only
-- go into a bed, and there are fewer plots in them than those four fifths, so
-- newcomers would otherwise find no place at all. Worked out on every reading rather than kept:
-- however many people plant at the same moment, there is no number that could
-- come out wrong. (Should an account be removed just then, a new zone in which
-- nobody has planted yet may close again for a while. One with a plant never
-- does.)
create or replace function public.garden_zones()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select least(99, l.zone + case when
    (select count(*) from public.garden_plants p where p.zone = l.zone) * 5
      >= (select count(*) from public.garden_plots) * 4
    or
    (select count(*) from public.garden_plants p join public.garden_plots q on q.n = p.plot
      where p.zone = l.zone and q.size = 'flower') * 5
      >= (select count(*) from public.garden_plots q where q.size = 'flower') * 4 then 1 else 0 end)
  from (select coalesce(max(p.zone), 1) as zone from public.garden_plants p) l;
$fn$;
revoke execute on function public.garden_zones() from public, anon, authenticated;

-- { paint, first }: what goes with every answer to a member.
--   paint  { works: [ids], colors, need, seconds, full, charge }   charge is
--          null as long as nothing has ever been gathered
--   first  no plant of theirs stands in the garden
create or replace function public.garden_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'paint', jsonb_build_object(
      'works',   to_jsonb(coalesce(g.works, '{}'::bigint[])),
      'colors',  to_jsonb(coalesce(g.colors, '{}'::text[])),
      'need',    public.garden_need(),
      'seconds', public.hall_number('gardenSeconds', 5, 1, 60),
      'full',    coalesce(cardinality(g.works), 0) >= public.garden_need(),
      'charge',  g.charge
    ),
    'first', not exists (select 1 from public.garden_plants p where p.owner_id = p_user)
  )
  from (select 1) one
  left join public.garden_paint g on g.user_id = p_user;
$fn$;
revoke execute on function public.garden_state(uuid) from public, anon, authenticated;

-- A plant as the page knows it (js/hall-garden-plan.js, "SHAPES"), or null.
-- Both of the owner's names, for the page to pick by its language. The owner
-- is left out altogether when I have blocked them: the id
-- alone would give the name away, profiles can be read by everybody.
create or replace function public.garden_plant_json(p_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'id',     p.id,
    'zone',   p.zone,
    'plot',   p.plot,
    'kind',   p.kind,
    'stage',  p.stage,
    'max',    p.max_stage,
    'colors', to_jsonb(p.colors),
    'seed',   p.seed,
    'mine',   coalesce(p.owner_id = auth.uid(), false),
    'owner',  jsonb_build_object('id', o.id, 'username', nullif(btrim(o.username), ''), 'name_en', o.name_en),
    'count',  (select count(*) from public.garden_plant_works w where w.plant_id = p.id)
  )
  from public.garden_plants p
  -- Only whom I have blocked myself is nameless: a missing name must not tell anybody that they have been blocked.
  left join public.profiles o on o.id = p.owner_id
    and not exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = p.owner_id)
  where p.id = p_id;
$fn$;
revoke execute on function public.garden_plant_json(bigint) from public, anon, authenticated;

-- Which kind comes up. A kind scores by how much of the paint lies near one of
-- its hues (grey counts for nothing), one without hues by how many different
-- hues there are. Then one is drawn with the seed, the chances by the scores:
-- orange pictures mostly give a tangerine tree, but nothing is out of reach,
-- whatever hangs in the hall. (-ln(luck) / weight, the smallest wins,
-- draws exactly in proportion to the weights.)
create or replace function public.garden_pick_kind(p_sizes text[], p_colors text[], p_seed integer)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  with rgb as (
    select get_byte(t.b, 0) as r, get_byte(t.b, 1) as g, get_byte(t.b, 2) as b
    from (select decode(substr(u.c, 2), 'hex') as b from unnest(p_colors) as u(c)) t
  ), paint as (
    select greatest(r, g, b) - least(r, g, b) as w,
           (case
              when greatest(r, g, b) = least(r, g, b) then 0
              when r >= g and r >= b then 360 + 60.0 * (g - b) / (greatest(r, g, b) - least(r, g, b))
              when g >= b            then 120 + 60.0 * (b - r) / (greatest(r, g, b) - least(r, g, b))
              else                        240 + 60.0 * (r - g) / (greatest(r, g, b) - least(r, g, b))
            end)::integer % 360 as hue
    from rgb
  ), total as (
    select greatest(coalesce(sum(p.w), 0), 1)::double precision as w from paint p
  ), sectors as (    -- sixths of the colour wheel that hold a fair part of the paint
    select count(*) as n
    from (select 1 from paint p group by p.hue / 60 having sum(p.w) >= 0.08 * (select t.w from total t)) s
  ), scored as (
    select k.key,
           case when cardinality(k.hues) = 0
             then (select case when s.n >= 5 then 0.7 when s.n = 4 then 0.5 when s.n = 3 then 0.25 else 0 end from sectors s)::double precision
             else (select max((select coalesce(sum(p.w * exp(-power(abs((p.hue - h.hue + 540) % 360 - 180) / 28.0::double precision, 2))), 0)
                               from paint p))
                   from unnest(k.hues) as h(hue)) / (select t.w from total t)
           end as score,
           -- above 0, up to 1; the same for the same seed and kind
           (hashtext(p_seed::text || k.key)::bigint + 2147483649) / 4294967296.0::double precision as luck
    from public.garden_kinds k
    where k.size = any(p_sizes)
  )
  select s.key from scored s order by -ln(s.luck) / power(s.score + 0.1, 2), s.key limit 1;
$fn$;
revoke execute on function public.garden_pick_kind(text[], text[], integer) from public, anon, authenticated;

-- ── 4. What everybody may see ───────────────────────────────────────────
-- For guests too, and also while the garden is shut: nothing here is secret,
-- and the page does not offer the rooms then.
--
-- garden_zone(n) → { ok, zone, zones, plants: [Plant], reason }
--   zones   how many are open
--   reason  'place': there is no such zone (yet); plants is empty then
create or replace function public.garden_zone(p_zone integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_zones integer := public.garden_zones();
begin
  if p_zone is null or p_zone < 1 or p_zone > v_zones then
    return jsonb_build_object('ok', false, 'zone', p_zone, 'zones', v_zones, 'plants', '[]'::jsonb, 'reason', 'place');
  end if;
  return jsonb_build_object(
    'ok', true, 'zone', p_zone, 'zones', v_zones,
    'plants', coalesce(
      (select jsonb_agg(public.garden_plant_json(p.id) order by p.plot) from public.garden_plants p where p.zone = p_zone),
      '[]'::jsonb),
    'reason', null::text
  );
end;
$fn$;
revoke execute on function public.garden_zone(integer) from public;
grant execute on function public.garden_zone(integer) to anon, authenticated;

-- garden_plant(id) → Plant, or null when it is not there
create or replace function public.garden_plant(p_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_plant_json(p_id);
$fn$;
revoke execute on function public.garden_plant(bigint) from public;
grant execute on function public.garden_plant(bigint) to anon, authenticated;

-- garden_card(id) → { ok, plant, works: [ids], reason }   reason: 'none'
--   works   the artworks in it, the newest first; only those that everybody may
--           see right now, and none of an artist the visitor has blocked.
--           plant.count is how many there are with the others.
create or replace function public.garden_card(p_plant bigint)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_plant jsonb := public.garden_plant_json(p_plant);
begin
  if v_plant is null then
    return jsonb_build_object('ok', false, 'plant', null::text, 'works', '[]'::jsonb, 'reason', 'none');
  end if;
  return jsonb_build_object(
    'ok', true, 'plant', v_plant,
    'works', coalesce((
      select jsonb_agg(w.submission_id order by w.step desc, w.n desc)
      from public.garden_plant_works w
      join public.mosaic_submissions s on s.id = w.submission_id
      where w.plant_id = p_plant and s.is_public and s.parent_id is null
        and not exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = s.author_id)
    ), '[]'::jsonb),
    'reason', null::text
  );
end;
$fn$;
revoke execute on function public.garden_card(bigint) from public;
grant execute on function public.garden_card(bigint) to anon, authenticated;

-- ── 5. What a member does ───────────────────────────────────────────────
-- garden_me() → { ok: true, paint, first, flower }
--   flower  what I wear, 'kind.rrggbb.rrggbb', or null
create or replace function public.garden_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  return public.garden_state(v_uid) || jsonb_build_object(
    'ok', true,
    'flower', (select c.flower from public.hall_characters c where c.user_id = v_uid)
  );
end;
$fn$;
revoke execute on function public.garden_me() from public, anon;
grant execute on function public.garden_me() to authenticated;

-- garden_mine() → [{ id, zone, plot, kind, stage, max }], the newest first, at
-- most 300
create or replace function public.garden_mine()
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', m.id, 'zone', m.zone, 'plot', m.plot, 'kind', m.kind, 'stage', m.stage, 'max', m.max_stage) order by m.id desc),
         '[]'::jsonb)
  from (select p.* from public.garden_plants p where p.owner_id = auth.uid() order by p.id desc limit 300) m;
$fn$;
revoke execute on function public.garden_mine() from public, anon;
grant execute on function public.garden_mine() to authenticated;

-- garden_collect(artwork, colors) → { ok, paint, first, reason }
--   colors  one to three '#rrggbb', the most telling first; the first two are
--           kept, as on the doll (PER_PICTURE in js/hall.js)
--   reason  'signin' (signing up is not finished: no username) | 'off' |
--           'work' (no such public artwork) | 'colors' | 'full' (pour first) |
--           'already' (it is in this filling: nothing lost, paint has it) |
--           'soon' (faster than anybody looks at a picture: gardenSeconds,
--           and a fifth off for clocks and a slow network)
create or replace function public.garden_collect(p_work bigint, p_colors text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_paint  public.garden_paint%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  if not public.garden_on() then
    v_reason := 'off';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif coalesce(cardinality(p_colors), 0) not between 1 and 3
        or exists (select 1 from unnest(p_colors) as t(c) where t.c is null or t.c !~ '^#[0-9a-fA-F]{6}$') then
    v_reason := 'colors';
  elsif not exists (
    select 1 from public.mosaic_submissions s where s.id = p_work and s.parent_id is null and s.is_public
  ) then
    v_reason := 'work';
  else
    insert into public.garden_paint (user_id) values (v_uid) on conflict (user_id) do nothing;
    select * into v_paint from public.garden_paint g where g.user_id = v_uid for update;
    if p_work = any(v_paint.works) then
      v_reason := 'already';
    elsif cardinality(v_paint.works) >= public.garden_need() then
      v_reason := 'full';
    elsif v_paint.last_at > now() - make_interval(secs => (0.8 * public.hall_number('gardenSeconds', 5, 1, 60))::double precision) then
      v_reason := 'soon';
    else
      update public.garden_paint g
         set works = g.works || p_work,
             colors = g.colors || (select array_agg(lower(t.c) order by t.n) from unnest(p_colors) with ordinality as t(c, n) where t.n <= 2),
             last_at = now()
       where g.user_id = v_uid;
    end if;
  end if;

  return public.garden_state(v_uid) || jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.garden_collect(bigint, text[]) from public, anon;
grant execute on function public.garden_collect(bigint, text[]) to authenticated;

-- garden_water(charge, zone, plot, plant) → { ok, plant: Plant | null, paint, first, reason }
--   plant given    it grows by one step; zone and plot are not looked at
--   plant null     a seedling comes up on that plot
--   charge         paint.charge of the filling that is poured
--   reason  'signin' | 'off' | 'paint' (not full, or another filling than this
--           one) | 'taken' | 'notmine' | 'grown' | 'place' (no such zone, plot
--           or plant, or a first plant anywhere but in a flower bed) | 'error'
--           (a hundred pours within a day)
-- The paint is gone only when ok. Asked again with a charge that has been
-- poured: ok, and the plant as it is now.
create or replace function public.garden_water(p_charge uuid, p_zone integer, p_plot integer, p_plant bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_paint  public.garden_paint%rowtype;
  v_plant  public.garden_plants%rowtype;
  v_plot   public.garden_plots%rowtype;
  v_id     bigint;
  v_step   integer;
  v_first  boolean;
  v_seed   integer;
  v_kind   text;
  v_size   text;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  -- Everybody's own row first: whoever sends the same pour twice waits here,
  -- and then finds it recorded.
  select * into v_paint from public.garden_paint g where g.user_id = v_uid for update;
  select w.plant_id into v_id from public.garden_waterings w where w.charge = p_charge and w.user_id = v_uid;
  if v_id is not null then
    return public.garden_state(v_uid)
      || jsonb_build_object('ok', true, 'plant', public.garden_plant_json(v_id), 'reason', null::text);
  end if;

  if not public.garden_on() then
    v_reason := 'off';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif v_paint.user_id is null or p_charge is distinct from v_paint.charge
        or cardinality(v_paint.works) < public.garden_need() then
    v_reason := 'paint';
  elsif (select count(*) from public.garden_waterings w
         where w.user_id = v_uid and w.created_at > now() - interval '24 hours') >= 100 then
    v_reason := 'error';

  elsif p_plant is not null then
    select * into v_plant from public.garden_plants p where p.id = p_plant for update;
    if v_plant.id is null then
      v_reason := 'place';
    elsif v_plant.owner_id <> v_uid then
      v_reason := 'notmine';
    elsif v_plant.stage >= v_plant.max_stage then
      v_reason := 'grown';
    else
      update public.garden_plants p
         set stage = p.stage + 1,
             colors = (p.colors || v_paint.colors)[greatest(1, cardinality(p.colors) + cardinality(v_paint.colors) - 13):],
             grown_at = case when p.stage + 1 >= p.max_stage then now() end
       where p.id = v_plant.id
      returning p.id, p.stage into v_id, v_step;
    end if;

  else
    select * into v_plot from public.garden_plots q where q.n = p_plot;
    v_first := not exists (select 1 from public.garden_plants p where p.owner_id = v_uid);
    if v_plot.n is null or p_zone is null or p_zone < 1 or p_zone > public.garden_zones()
       or (v_first and v_plot.size <> 'flower') then
      v_reason := 'place';
    else
      -- A first plant is a small flower: finished with the second filling.
      v_seed := floor(random() * 2147483647)::integer;
      v_kind := public.garden_pick_kind(
        case when v_plot.size <> 'flower' then array[v_plot.size] when v_first then array['small'] else array['small', 'large'] end,
        v_paint.colors, v_seed);
      select k.size into v_size from public.garden_kinds k where k.key = v_kind;
      v_step := 1;
      insert into public.garden_plants (owner_id, zone, plot, x, z, kind, stage, max_stage, colors, seed)
      values (
        v_uid, p_zone, v_plot.n, v_plot.x, v_plot.z, v_kind, v_step,
        round(case v_size
          when 'small' then public.hall_number('gardenStepsSmall', 2, 2, 12)
          when 'large' then public.hall_number('gardenStepsLarge', 3, 2, 12)
          when 'bush'  then public.hall_number('gardenStepsBush', 4, 2, 12)
          when 'tree'  then public.hall_number('gardenStepsTree', 5, 2, 12)
          else              public.hall_number('gardenStepsBig', 7, 2, 12)
        end)::integer,
        v_paint.colors[greatest(1, cardinality(v_paint.colors) - 13):], v_seed
      )
      on conflict (zone, plot) do nothing
      returning id into v_id;
      if v_id is null then
        v_reason := 'taken';
      end if;
    end if;
  end if;

  if v_id is not null then
    -- Held while they are written down ("for key share"): an artwork that is
    -- being removed at this very moment is left out instead of failing the pour.
    insert into public.garden_plant_works (plant_id, submission_id, step, n)
    select v_id, s.id, v_step, t.n
    from unnest(v_paint.works) with ordinality as t(id, n)
    join public.mosaic_submissions s on s.id = t.id
    for key share of s
    on conflict (plant_id, submission_id) do update set step = excluded.step, n = excluded.n;
    insert into public.garden_waterings (charge, user_id, plant_id) values (v_paint.charge, v_uid, v_id);
    update public.garden_paint g set works = '{}', colors = '{}', charge = gen_random_uuid() where g.user_id = v_uid;
  end if;

  return public.garden_state(v_uid) || jsonb_build_object(
    'ok', v_id is not null,
    'plant', case when v_id is not null then public.garden_plant_json(v_id) end,
    'reason', v_reason
  );
end;
$fn$;
revoke execute on function public.garden_water(uuid, integer, integer, bigint) from public, anon;
grant execute on function public.garden_water(uuid, integer, integer, bigint) to authenticated;

-- garden_wear(plant | null) → { ok, flower, reason }
--   A grown flower or bush of mine goes on my head, in its first two colours;
--   null takes it off. flower: what I wear now.
--   reason  'off' | 'notmine' | 'young' (not grown yet) | 'kind' (a tree)
create or replace function public.garden_wear(p_plant bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_plant  public.garden_plants%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  select * into v_plant from public.garden_plants p where p.id = p_plant and p.owner_id = v_uid;

  if not public.garden_on() then
    v_reason := 'off';
  elsif p_plant is null then
    update public.hall_characters c set flower = null where c.user_id = v_uid;
  elsif v_plant.id is null then
    v_reason := 'notmine';
  elsif not exists (select 1 from public.garden_kinds k where k.key = v_plant.kind and k.size in ('small', 'large', 'bush')) then
    v_reason := 'kind';
  elsif v_plant.stage < v_plant.max_stage then
    v_reason := 'young';
  else
    -- Somebody without a saved look has the sprout everybody starts with (hall_me).
    insert into public.hall_characters (user_id, head, flower)
    values (v_uid, 'sprout',
            v_plant.kind || '.' || substr(v_plant.colors[1], 2) || '.' || substr(coalesce(v_plant.colors[2], v_plant.colors[1]), 2))
    on conflict (user_id) do update set flower = excluded.flower;
  end if;

  return jsonb_build_object(
    'ok', v_reason is null,
    'flower', (select c.flower from public.hall_characters c where c.user_id = v_uid),
    'reason', v_reason
  );
end;
$fn$;
revoke execute on function public.garden_wear(bigint) from public, anon;
grant execute on function public.garden_wear(bigint) to authenticated;

-- ── 6. The flower is part of the look ───────────────────────────────────
-- hall_me() as in 0062_hall_patches.sql, with look.flower. hall_save_character
-- stays as it is there: it names the columns it writes, and flower is not one
-- of them, so saving clothes leaves the flower where it is.
create or replace function public.hall_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_look    public.hall_characters%rowtype;
  v_items   jsonb;
  v_flowers bigint;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  select * into v_look from public.hall_characters c where c.user_id = v_uid;

  select coalesce(
           jsonb_agg(jsonb_build_object('key', o.item_key, 'qty', o.qty) order by o.first_at, o.item_key),
           '[]'::jsonb)
    into v_items
  from public.hall_items_owned o
  where o.user_id = v_uid and o.qty > 0 and o.item_key <> 'sprout';

  select count(*) into v_flowers
  from public.hall_flowers f
  join public.mosaic_submissions s on s.id = f.artwork_id
  where s.author_id = v_uid and s.parent_id is null;

  return jsonb_build_object(
    'look', jsonb_build_object(
      'colors',  to_jsonb(coalesce(v_look.colors, '{}'::text[])),
      'patches', to_jsonb(coalesce(v_look.patches, '{}'::text[])),
      'head',    case when v_look.user_id is null then 'sprout' else v_look.head end,
      'face',    v_look.face,
      'neck',    v_look.neck,
      'flower',  v_look.flower
    ),
    'saved_at', v_look.updated_at,
    'items',    jsonb_build_array(jsonb_build_object('key', 'sprout', 'qty', 1)) || v_items,
    'flowers',  v_flowers
  );
end;
$fn$;
revoke execute on function public.hall_me() from public, anon;
grant execute on function public.hall_me() to authenticated;

-- ── 7. Who may join the garden's live channels ──────────────────────────
-- The two policies of supabase_hall.sql §9 (read there before changing them;
-- above all, no 'persistence'), with the garden's rooms beside the others:
-- 'hall:garden:<copy>', 'hall:garden-2:<copy>' …, only while gardenEnabled is
-- on. The rule for the other rooms, the first line of each, is as it was.
drop policy if exists "Members hear the others in a hall room" on realtime.messages;
create policy "Members hear the others in a hall room"
  on realtime.messages for select
  to authenticated
  using (
    ((select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
     or ((select realtime.topic()) ~ '^hall:garden(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true), false)))
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );

drop policy if exists "Members are heard in a hall room" on realtime.messages;
create policy "Members are heard in a hall room"
  on realtime.messages for insert
  to authenticated
  with check (
    ((select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
     or ((select realtime.topic()) ~ '^hall:garden(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true), false)))
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );
