-- area: hall
-- ko: 내 아뜰리에 — 그림열매로 꾸미는 작업실, 방문 범위, 벽에 붙이는 폴라로이드
-- en: My atelier — a studio furnished with picture fruits, who may visit, polaroids on its wall
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_user_saves.sql, supabase_user_blocks.sql, supabase_site_settings.sql
--   0061_profile_english.sql   profiles.name_en
--   0062_hall_patches.sql, 0063_garden.sql   hall_characters.patches, .flower; the live channels' two policies (§8)
--   0069_garden_fruits.sql     fruit_change: every fruit that comes or goes
--   supabase_hall.sql          hall_on, hall_blocked, hall_characters
--
-- Everybody in the exhibition hall has a small studio of their own
-- (js/hall-atelier-plan.js, 2026-12-25). It is furnished with things paid for
-- in picture fruits, and the more DIFFERENT things have been up in it at one
-- time, the larger it is, for ever.
--
--     atelier_me(enter)            mine; the first time I really enter there are ten fruits in it
--     atelier_visit(owner)         somebody else's, if I may come in. Guests, too
--     atelier_look(owners)         which of these I may enter right now
--     atelier_save(things, wall, floor)   how it is furnished
--     atelier_open(who)            who may come in: 'all' | 'follow' (whom I follow) | 'me'
--     atelier_buy(key, ticket)     one more of a thing
--     atelier_photos(owner, all)   the polaroids on its wall, or all there are
--     atelier_hang(owner, scene)   one of me, as I stand there now
--     atelier_unhang(photo)        by the owner, or by whoever is on it
--
-- NOBODY BUT ITS OWNER GETS IN before the owner has chosen who may (`who` is
-- null until then), nor when either of the two has blocked the other.
--
-- A POLAROID IS NEVER A PICTURE FILE. What is kept is what stood where, and
-- every browser draws it again; so nothing but the hall itself can be seen on
-- one. What the visitor wears and how the room is furnished this file takes
-- from its own tables. From the browser come only the pose, the place, the
-- camera and the paint one is dyed with, each of them checked.
--
-- THE LIST OF THINGS (§2) is made by tools/atelier-items.js --sql out of
-- js/hall-atelier-catalog.js. A thing added later needs a new file with its row.
--
-- IT SWITCHES ITSELF ON. The pages show ateliers only while the site option
-- atelierEnabled is on, and it is off until this file turns it on (§9) — not
-- if an admin has saved it before, "off" included.
--
-- TO TAKE IT BACK: switch the option off on the admin page; everybody keeps
-- what they have. (If 0063 or supabase_hall.sql is ever run again, §8 of this
-- file has to be run after it, or people no longer see each other in ateliers.)

-- ── 1. Tables ───────────────────────────────────────────────────────────
create table if not exists public.atelier_items (
  key    text primary key check (key ~ '^[a-z][a-z0-9_]{1,30}$'),
  kind   text not null check (kind in ('floor', 'wall', 'rug', 'paper', 'boards')),
  price  integer not null check (price >= 0)
);
alter table public.atelier_items enable row level security;
revoke all on public.atelier_items from anon, authenticated;

-- What has been bought. What costs nothing everybody has one of, without a row.
create table if not exists public.atelier_owned (
  user_id   uuid not null references auth.users(id) on delete cascade,
  item_key  text not null references public.atelier_items(key),
  qty       integer not null default 1 check (qty between 1 and 6),
  first_at  timestamptz not null default now(),
  primary key (user_id, item_key)
);
alter table public.atelier_owned enable row level security;
revoke all on public.atelier_owned from anon, authenticated;

-- things   [{ key, x, z, yaw } | { key, wall, u, y }], see js/hall-atelier-plan.js
-- most     the largest number of different things ever up at one time
-- who      null: not chosen yet, nobody else may come in
-- welcomed_at  when its owner came in for the first time and got the fruits
create table if not exists public.ateliers (
  owner_id     uuid primary key references auth.users(id) on delete cascade,
  wall         text not null default 'paper_cream',
  floor        text not null default 'boards_oak',
  things       jsonb not null default '[]'::jsonb check (jsonb_typeof(things) = 'array'),
  most         integer not null default 0 check (most >= 0),
  who          text check (who in ('all', 'follow', 'me')),
  welcomed_at  timestamptz,
  updated_at   timestamptz not null default now()
);
alter table public.ateliers enable row level security;
revoke all on public.ateliers from anon, authenticated;

-- One row per press of "buy": the same ticket again takes no fruits twice.
-- Kept for two days, then swept out with the owner's next one.
create table if not exists public.atelier_buys (
  user_id   uuid not null references auth.users(id) on delete cascade,
  ticket    uuid not null,
  item_key  text not null,
  at        timestamptz not null default now(),
  primary key (user_id, ticket)
);
alter table public.atelier_buys enable row level security;
revoke all on public.atelier_buys from anon, authenticated;

-- gone_at: taken down. The row stays, empty, for one more day, so that taking
-- down and hanging up again does not get round the limit of a day.
create table if not exists public.atelier_photos (
  id        bigint generated by default as identity primary key,
  owner_id  uuid not null references auth.users(id) on delete cascade,
  by_id     uuid not null references auth.users(id) on delete cascade,
  scene     jsonb check (octet_length(scene::text) <= 8192),
  at        timestamptz not null default now(),
  gone_at   timestamptz
);
create index if not exists atelier_photos_owner_idx on public.atelier_photos (owner_id, id desc);
create index if not exists atelier_photos_by_idx on public.atelier_photos (by_id);
alter table public.atelier_photos enable row level security;
revoke all on public.atelier_photos from anon, authenticated;

-- ── 2. The things there are ─────────────────────────────────────────────
insert into public.atelier_items (key, kind, price) values
-- [items]
  ('stool_oak',       'floor',    0),
  ('stool_mushroom',  'floor',   12),
  ('cushion_pile',    'floor',   10),
  ('chair_wood',      'floor',   20),
  ('armchair_butter', 'floor',   34),
  ('rocking_chair',   'floor',   38),
  ('swing_chair',     'floor',   66),
  ('sofa_cream',      'floor',   60),
  ('sofa_shell',      'floor',   76),
  ('sofa_cloud',      'floor',   90),
  ('table_round',     'floor',   24),
  ('table_side',      'floor',   15),
  ('table_tea',       'floor',   26),
  ('desk',            'floor',   40),
  ('cake_stand',      'floor',   36),
  ('bed_cozy',        'floor',   80),
  ('bed_canopy',      'floor',  100),
  ('hammock',         'floor',   62),
  ('tent',            'floor',   70),
  ('bookcase',        'floor',   45),
  ('drawers',         'floor',   36),
  ('coat_rack',       'floor',   20),
  ('paint_shelf',     'floor',   40),
  ('books',           'floor',    6),
  ('yarn_basket',     'floor',    9),
  ('easel_painting',  'floor',   30),
  ('easel_blank',     'floor',   22),
  ('brush_jar',       'floor',    7),
  ('paint_pots',      'floor',    8),
  ('palette_wall',    'wall',    10),
  ('workbench',       'floor',   48),
  ('statue',          'floor',   44),
  ('pottery_wheel',   'floor',   46),
  ('sewing_machine',  'floor',   50),
  ('dress_form',      'floor',   30),
  ('loom',            'floor',   40),
  ('lamp_floor',      'floor',   26),
  ('lamp_desk',       'floor',   14),
  ('lamp_paper',      'floor',   22),
  ('candles',         'floor',    6),
  ('lamp_moon',       'floor',   15),
  ('string_lights',   'wall',    16),
  ('fireplace',       'floor',   95),
  ('plant_monstera',  'floor',   22),
  ('plant_lemon',     'floor',   28),
  ('plant_snake',     'floor',   16),
  ('plant_cactus',    'floor',    8),
  ('plant_tulips',    'floor',    9),
  ('plant_tray',      'floor',   10),
  ('plant_hanging',   'wall',    15),
  ('piano',           'floor',  100),
  ('guitar',          'floor',   24),
  ('gramophone',      'floor',   42),
  ('radio',           'floor',   14),
  ('aquarium',        'floor',   56),
  ('globe',           'floor',   13),
  ('telescope',       'floor',   48),
  ('rocking_horse',   'floor',   36),
  ('toy_train',       'floor',   30),
  ('blocks',          'floor',    7),
  ('bear',            'floor',   12),
  ('cat_house',       'floor',   44),
  ('cat_tower',       'floor',   58),
  ('clock_wall',      'wall',    14),
  ('mirror_wall',     'wall',    26),
  ('shelf_wall',      'wall',    20),
  ('garland',         'wall',    10),
  ('poster_shapes',   'wall',     8),
  ('poster_waves',    'wall',     8),
  ('kite_wall',       'wall',    12),
  ('curtain',         'wall',    30),
  ('rug_round',       'rug',     18),
  ('rug_stripe',      'rug',     16),
  ('rug_flower',      'rug',     24),
  ('rug_cloud',       'rug',     22),
  ('rug_heart',       'rug',     20),
  ('paper_cream',     'paper',    0),
  ('paper_stripe',    'paper',   20),
  ('paper_dots',      'paper',   20),
  ('paper_flower',    'paper',   28),
  ('paper_leaf',      'paper',   28),
  ('paper_star',      'paper',   34),
  ('boards_oak',      'boards',   0),
  ('boards_white',    'boards',  24),
  ('boards_herring',  'boards',  32),
  ('tiles_check',     'boards',  28),
  ('tiles_terra',     'boards',  28)
-- [/items]
on conflict (key) do update set kind = excluded.kind, price = excluded.price;

-- ── 3. Small helpers, for the functions below only ──────────────────────
create or replace function public.atelier_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and coalesce(
    (select (s.settings ->> 'atelierEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.atelier_on() from public, anon, authenticated;

-- LEVELS of js/hall-atelier-plan.js: from so many different things on, so wide
-- and so deep, in metres. The two lists have to stay the same.
create or replace function public.atelier_level(p_most integer)
returns table (level integer, w numeric, d numeric)
language sql
immutable
set search_path = public
as $fn$
  select l.level, l.w, l.d
  from (values (1, 0, 4.0, 4.0), (2, 5, 5.5, 5.0), (3, 12, 7.0, 6.0), (4, 20, 8.5, 7.0), (5, 30, 10.0, 8.5)) as l (level, most, w, d)
  where l.most <= greatest(coalesce(p_most, 0), 0)
  order by l.level desc
  limit 1;
$fn$;
revoke execute on function public.atelier_level(integer) from public, anon, authenticated;

-- A number out of what a browser sent, inside its limits and in whole
-- millimetres; null when it is not a number.
create or replace function public.atelier_num(p_value jsonb, p_min numeric, p_max numeric)
returns numeric
language sql
immutable
set search_path = public
as $fn$
  select case when jsonb_typeof(p_value) = 'number'
              then round(least(p_max, greatest(p_min, (p_value #>> '{}')::numeric)), 3) end;
$fn$;
revoke execute on function public.atelier_num(jsonb, numeric, numeric) from public, anon, authenticated;

-- May this visitor (null: a guest) come into this atelier now?
create or replace function public.atelier_may(p_owner uuid, p_visitor uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.atelier_on() and exists (
    select 1 from public.ateliers a
    where a.owner_id = p_owner
      and (a.owner_id = p_visitor
           or ((a.who = 'all'
                or (a.who = 'follow' and exists (
                  select 1 from public.user_saves f where f.saver_id = a.owner_id and f.saved_id = p_visitor)))
               and not public.hall_blocked(a.owner_id, p_visitor)))
  );
$fn$;
revoke execute on function public.atelier_may(uuid, uuid) from public, anon, authenticated;

-- The room as the page wants it. Without a row it is as it is on the first day.
create or replace function public.atelier_state(p_owner uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'level',  l.level,
    'most',   coalesce(a.most, 0),
    'wall',   coalesce(a.wall, 'paper_cream'),
    'floor',  coalesce(a.floor, 'boards_oak'),
    'things', coalesce(a.things, '[]'::jsonb),
    'who',    a.who)
  from (select p_owner as id) o
  left join public.ateliers a on a.owner_id = o.id
  cross join lateral public.atelier_level(a.most) l;
$fn$;
revoke execute on function public.atelier_state(uuid) from public, anon, authenticated;

-- How many of a thing somebody has.
create or replace function public.atelier_has(p_user uuid, p_key text)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((
    select greatest(coalesce(o.qty, 0), case when i.price = 0 then 1 else 0 end)
    from public.atelier_items i
    left join public.atelier_owned o on o.item_key = i.key and o.user_id = p_user
    where i.key = p_key), 0);
$fn$;
revoke execute on function public.atelier_has(uuid, text) from public, anon, authenticated;

-- { key: n } of everything somebody has.
create or replace function public.atelier_things_of(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_object_agg(i.key, greatest(coalesce(o.qty, 0), 1)), '{}'::jsonb)
  from public.atelier_items i
  left join public.atelier_owned o on o.item_key = i.key and o.user_id = p_user
  where i.price = 0 or o.qty > 0;
$fn$;
revoke execute on function public.atelier_things_of(uuid) from public, anon, authenticated;

create or replace function public.atelier_person(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('id', p.id, 'username', p.username, 'name_en', p.name_en)
  from public.profiles p where p.id = p_user;
$fn$;
revoke execute on function public.atelier_person(uuid) from public, anon, authenticated;

-- ── 4. Mine, and other people's ─────────────────────────────────────────
-- atelier_me(enter) → { ok, state, owned: { key: n }, fruits, first, gift, reason }
--   enter   true: I am walking in, not only being asked for on the way
--   first   I have never been in it
--   gift    { fruits, key } with the entering that was the first, else null:
--           ten fruits, and the stool everybody has. Once per account
--   reason  'off'
create or replace function public.atelier_me(p_enter boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_first  boolean;
  v_gift   jsonb;
  v_fruits integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.atelier_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;

  v_first := not exists (select 1 from public.ateliers a where a.owner_id = v_uid and a.welcomed_at is not null);
  -- Not for somebody who has not finished signing up.
  if v_first and coalesce(p_enter, false)
     and exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    -- Two tabs at once: the row lets only one of them through.
    insert into public.ateliers as a (owner_id, welcomed_at) values (v_uid, now())
    on conflict (owner_id) do update set welcomed_at = now() where a.welcomed_at is null;
    if found then
      v_fruits := public.fruit_change(v_uid, 10, 'atelier_gift');
      v_gift := jsonb_build_object('fruits', 10, 'key', 'stool_oak');
    end if;
  end if;

  return jsonb_build_object(
    'ok',     true,
    'state',  public.atelier_state(v_uid),
    'owned',  public.atelier_things_of(v_uid),
    'fruits', coalesce(v_fruits, public.fruit_change(v_uid, 0, 'ask')),
    'first',  v_first,
    'gift',   v_gift
  );
end;
$fn$;
revoke execute on function public.atelier_me(boolean) from public, anon;
grant execute on function public.atelier_me(boolean) to authenticated;

-- atelier_visit(owner) → { ok, state, owner: { id, username, name_en }, reason }
--   reason  'closed' (also when one of us has blocked the other: nobody is
--           told that) | 'none' (there is none yet) | 'off'
create or replace function public.atelier_visit(p_owner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_reason text;
begin
  if not public.atelier_on() then
    v_reason := 'off';
  elsif not public.atelier_may(p_owner, auth.uid()) then
    v_reason := case when exists (select 1 from public.ateliers a where a.owner_id = p_owner and a.who is not null)
                     then 'closed' else 'none' end;
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'state', null, 'reason', v_reason);
  end if;
  return jsonb_build_object('ok', true, 'state', public.atelier_state(p_owner),
                            'owner', public.atelier_person(p_owner), 'reason', null);
end;
$fn$;
revoke execute on function public.atelier_visit(uuid) from public;
grant execute on function public.atelier_visit(uuid) to anon, authenticated;

-- atelier_look(owners) → [id] of those I may enter now; the first sixty are looked at.
create or replace function public.atelier_look(p_owners uuid[])
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(o.id), '[]'::jsonb)
  from (select distinct u.id from unnest(p_owners[1:60]) as u (id)) o
  where public.atelier_may(o.id, auth.uid());
$fn$;
revoke execute on function public.atelier_look(uuid[]) from public;
grant execute on function public.atelier_look(uuid[]) to anon, authenticated;

-- atelier_open(who) → { ok, state }
create or replace function public.atelier_open(p_who text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_ok  boolean := public.atelier_on() and coalesce(p_who in ('all', 'follow', 'me'), false);
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if v_ok then
    insert into public.ateliers (owner_id, who) values (v_uid, p_who)
    on conflict (owner_id) do update set who = excluded.who, updated_at = now();
  end if;
  return jsonb_build_object('ok', v_ok, 'state', public.atelier_state(v_uid));
end;
$fn$;
revoke execute on function public.atelier_open(text) from public, anon;
grant execute on function public.atelier_open(text) to authenticated;

-- ── 5. Furnishing ───────────────────────────────────────────────────────
-- atelier_save(things, wall, floor) → { ok, state, reason }
--   reason  'missing' (more of something than I have, or no such thing) |
--           'place' (too many, or put somewhere that makes no sense) | 'off'
-- What is kept is put together here anew: nothing else that came along with a
-- thing stays in it. Whether things stand inside one another is not looked at;
-- that spoils nobody's room but one's own.
create or replace function public.atelier_save(p_things jsonb, p_wall text, p_floor text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_most   integer;
  v_w      numeric;
  v_d      numeric;
  v_thing  jsonb;
  v_kind   text;
  v_a      numeric;
  v_b      numeric;
  v_yaw    numeric;
  v_things jsonb := '[]'::jsonb;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.atelier_on() then
    v_reason := 'off';
  -- (Its length first: nothing below looks at something huge.)
  elsif p_things is null or octet_length(p_things::text) > 20000 then
    v_reason := 'place';
  elsif jsonb_typeof(p_things) <> 'array' then
    v_reason := 'place';
  elsif jsonb_array_length(p_things) > 60
        or exists (select 1 from jsonb_array_elements(p_things) e where jsonb_typeof(e) <> 'object') then
    v_reason := 'place';
  end if;

  if v_reason is null then
    -- One change of my things at a time: what is being bought counts, or does not.
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    if exists (
         select 1
         from (select e ->> 'key' as key, count(*) as n from jsonb_array_elements(p_things) e group by 1) t
         left join public.atelier_items i on i.key = t.key and i.kind in ('floor', 'wall', 'rug')
         where i.key is null or t.n > public.atelier_has(v_uid, t.key))
       or not exists (select 1 from public.atelier_items i where i.key = p_wall and i.kind = 'paper')
       or not exists (select 1 from public.atelier_items i where i.key = p_floor and i.kind = 'boards')
       or public.atelier_has(v_uid, p_wall) < 1 or public.atelier_has(v_uid, p_floor) < 1 then
      v_reason := 'missing';
    end if;
  end if;

  if v_reason is null then
    select greatest(
             coalesce((select a.most from public.ateliers a where a.owner_id = v_uid), 0),
             (select count(distinct e ->> 'key') from jsonb_array_elements(p_things) e))
      into v_most;
    select l.w, l.d into v_w, v_d from public.atelier_level(v_most) l;

    for v_thing in select x.e from jsonb_array_elements(p_things) with ordinality as x (e, n) order by x.n loop
      select i.kind into v_kind from public.atelier_items i where i.key = v_thing ->> 'key';
      if v_kind = 'wall' then
        v_a := public.atelier_num(v_thing -> 'u', 0, case when v_thing ->> 'wall' = 'n' then v_w else v_d end);
        v_b := public.atelier_num(v_thing -> 'y', 0.3, 3);
        if v_a is null or v_b is null or coalesce(v_thing ->> 'wall', '') not in ('n', 'w', 'e') then
          v_reason := 'place';
          exit;
        end if;
        v_things := v_things || jsonb_build_array(jsonb_build_object(
          'key', v_thing ->> 'key', 'wall', v_thing ->> 'wall', 'u', v_a, 'y', v_b));
      else
        v_a := public.atelier_num(v_thing -> 'x', 0, v_w);
        v_b := public.atelier_num(v_thing -> 'z', 0, v_d);
        v_yaw := public.atelier_num(v_thing -> 'yaw', 0, 3);
        if v_a is null or v_b is null or v_yaw is null then
          v_reason := 'place';
          exit;
        end if;
        v_things := v_things || jsonb_build_array(jsonb_build_object(
          'key', v_thing ->> 'key', 'x', v_a, 'z', v_b, 'yaw', floor(v_yaw)::integer));
      end if;
    end loop;
  end if;

  if v_reason is null then
    insert into public.ateliers (owner_id, wall, floor, things, most) values (v_uid, p_wall, p_floor, v_things, v_most)
    on conflict (owner_id) do update
      set wall = excluded.wall, floor = excluded.floor, things = excluded.things, most = excluded.most, updated_at = now();
  end if;
  return jsonb_build_object('ok', v_reason is null, 'state', public.atelier_state(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.atelier_save(jsonb, text, text) from public, anon;
grant execute on function public.atelier_save(jsonb, text, text) to authenticated;

-- atelier_buy(key, ticket) → { ok, owned, fruits, reason }
--   ticket  a uuid made for this press of the button
--   reason  'fruits' (too few) | 'full' (six of it, one of a wallpaper or a
--           flooring, or it is free: everybody has one) | 'none' | 'off'
create or replace function public.atelier_buy(p_key text, p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_item   public.atelier_items%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.atelier_on() then
    v_reason := 'off';
  elsif p_ticket is null then
    v_reason := 'none';
  else
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    -- (Done already: the answer had been lost on its way.)
    if not exists (select 1 from public.atelier_buys b where b.user_id = v_uid and b.ticket = p_ticket) then
      select * into v_item from public.atelier_items i where i.key = p_key;
      if v_item.key is null then
        v_reason := 'none';
      elsif v_item.price = 0
            or public.atelier_has(v_uid, p_key) >= (case when v_item.kind in ('paper', 'boards') then 1 else 6 end) then
        v_reason := 'full';
      elsif public.fruit_change(v_uid, -v_item.price, 'atelier_buy') is null then
        v_reason := 'fruits';
      else
        insert into public.atelier_owned as o (user_id, item_key) values (v_uid, p_key)
        on conflict (user_id, item_key) do update set qty = o.qty + 1;
        delete from public.atelier_buys b where b.user_id = v_uid and b.at < now() - interval '2 days';
        insert into public.atelier_buys (user_id, ticket, item_key) values (v_uid, p_ticket, p_key);
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'ok',     v_reason is null,
    'owned',  public.atelier_things_of(v_uid),
    'fruits', public.fruit_change(v_uid, 0, 'ask'),
    'reason', v_reason
  );
end;
$fn$;
revoke execute on function public.atelier_buy(text, uuid) from public, anon;
grant execute on function public.atelier_buy(text, uuid) to authenticated;

-- ── 6. Polaroids ────────────────────────────────────────────────────────
-- atelier_photos(owner, all) → [{ id, by: { id, username, name_en }, at, scene, mine }]
-- Newest first: the twelve for the wall and one more, which tells the page that
-- there are others; with `all` (the album) every one. Each carries the whole
-- room as it was, so they are not all sent to everybody who comes in. Nothing at all to somebody who may not come in. Not those of
-- anybody whom the owner or whoever is looking has blocked, or been blocked by.
create or replace function public.atelier_photos(p_owner uuid, p_all boolean default false)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', f.id, 'by', public.atelier_person(f.by_id), 'at', f.at, 'scene', f.scene,
           'mine', coalesce(f.by_id = auth.uid(), false)) order by f.id desc), '[]'::jsonb)
  from (
    select p.id, p.by_id, p.at, p.scene
    from public.atelier_photos p
    where p.owner_id = p_owner and p.gone_at is null
      and (select public.atelier_may(p_owner, auth.uid()))
      and not public.hall_blocked(p.owner_id, p.by_id)
      and not public.hall_blocked(auth.uid(), p.by_id)
    order by p.id desc
    limit case when p_all then 60 else 13 end
  ) f;
$fn$;
revoke execute on function public.atelier_photos(uuid, boolean) from public;
grant execute on function public.atelier_photos(uuid, boolean) to anon, authenticated;

-- atelier_hang(owner, scene) → { ok, photo, reason }
--   scene   { pose, x, z, yaw, camera: { x, y, z, tx, ty, tz }, flower, paint: { of, colors } | null }
--   photo   as atelier_photos has it, with what this function has added
--   reason  'closed' (I may not come in) | 'today' (five by me in this atelier
--           within 24 hours) | 'full' (sixty hang there) | 'off' | 'error'
create or replace function public.atelier_hang(p_owner uuid, p_scene jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_state  jsonb;
  v_look   public.hall_characters%rowtype;
  v_w      numeric;
  v_d      numeric;
  v_scene  jsonb;
  v_camera jsonb;
  v_paint  jsonb;
  v_of     integer;
  v_photo  public.atelier_photos%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not (public.atelier_on() and public.hall_on('atelierPhotos')) then
    v_reason := 'off';
  elsif not public.atelier_may(p_owner, v_uid) then
    v_reason := 'closed';
  elsif p_scene is null or octet_length(p_scene::text) > 4000
        or not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'error';
  else
    -- Two people at once cannot both hang the sixtieth.
    perform pg_advisory_xact_lock(hashtext('atelier_photos'), hashtext(p_owner::text));
    if (select count(*) from public.atelier_photos f
        where f.owner_id = p_owner and f.by_id = v_uid and f.at > now() - interval '24 hours') >= 5 then
      v_reason := 'today';
    elsif (select count(*) from public.atelier_photos f where f.owner_id = p_owner and f.gone_at is null) >= 60 then
      v_reason := 'full';
    end if;
  end if;

  if v_reason is null then
    v_state := public.atelier_state(p_owner);
    select l.w, l.d into v_w, v_d from public.atelier_level((v_state ->> 'most')::integer) l;
    select * into v_look from public.hall_characters c where c.user_id = v_uid;

    v_camera := jsonb_build_object(
      'x',  public.atelier_num(p_scene #> '{camera,x}', -8, 20),
      'y',  public.atelier_num(p_scene #> '{camera,y}', 0, 6),
      'z',  public.atelier_num(p_scene #> '{camera,z}', -8, 20),
      'tx', public.atelier_num(p_scene #> '{camera,tx}', -8, 20),
      'ty', public.atelier_num(p_scene #> '{camera,ty}', 0, 6),
      'tz', public.atelier_num(p_scene #> '{camera,tz}', -8, 20));
    -- The paint one is dyed with in the garden: so many of the colours it takes.
    v_of := public.atelier_num(p_scene #> '{paint,of}', 1, 14)::integer;
    if v_of is not null and jsonb_typeof(p_scene #> '{paint,colors}') = 'array' then
      v_paint := jsonb_build_object('of', v_of, 'colors', (
        select coalesce(jsonb_agg(lower(c.color) order by c.n), '[]'::jsonb)
        from (select x.color, x.n
              from jsonb_array_elements_text(p_scene #> '{paint,colors}') with ordinality as x (color, n)
              where x.color ~* '^#[0-9a-f]{6}$'
              order by x.n
              limit v_of) c));
    end if;
    v_scene := jsonb_build_object(
      'v',      1,
      'pose',   p_scene ->> 'pose',
      'x',      public.atelier_num(p_scene -> 'x', 0, v_w),
      'z',      public.atelier_num(p_scene -> 'z', 0, v_d),
      'yaw',    public.atelier_num(p_scene -> 'yaw', -7, 7),
      'camera', v_camera,
      'look',   jsonb_build_object(
        'colors',  to_jsonb(coalesce(v_look.colors, '{}'::text[])),
        'patches', to_jsonb(coalesce(v_look.patches, '{}'::text[])),
        'head',    case when v_look.user_id is null then 'sprout' else v_look.head end,
        'face',    v_look.face,
        'neck',    v_look.neck,
        'flower',  case when (p_scene ->> 'flower') = v_look.flower then v_look.flower end,
        'paint',   v_paint),
      'room',   jsonb_build_object(
        'level', v_state -> 'level', 'wall', v_state -> 'wall', 'floor', v_state -> 'floor', 'things', v_state -> 'things'));

    if coalesce(v_scene ->> 'pose', '') not in ('stand', 'wave', 'cheer', 'shy', 'sit')
       or (v_scene ->> 'x') is null or (v_scene ->> 'z') is null or (v_scene ->> 'yaw') is null
       or exists (select 1 from jsonb_each_text(v_camera) k where k.value is null) then
      v_reason := 'error';
    else
      -- (Those that were taken down more than a day ago; they are empty.)
      delete from public.atelier_photos f
       where f.owner_id = p_owner and f.gone_at is not null and f.at < now() - interval '24 hours';
      insert into public.atelier_photos (owner_id, by_id, scene) values (p_owner, v_uid, v_scene)
      returning * into v_photo;
    end if;
  end if;

  if v_reason is not null then
    return jsonb_build_object('ok', false, 'photo', null, 'reason', v_reason);
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'photo', jsonb_build_object(
    'id', v_photo.id, 'by', public.atelier_person(v_uid), 'at', v_photo.at, 'scene', v_photo.scene, 'mine', true));
end;
$fn$;
revoke execute on function public.atelier_hang(uuid, jsonb) from public, anon;
grant execute on function public.atelier_hang(uuid, jsonb) to authenticated;

-- atelier_unhang(photo) → { ok }. One picture at a time, by the owner of the
-- room or by whoever is on it; also while ateliers are switched off.
create or replace function public.atelier_unhang(p_photo bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  update public.atelier_photos f set gone_at = now(), scene = null
   where f.id = p_photo and f.gone_at is null and v_uid in (f.owner_id, f.by_id);
  return jsonb_build_object('ok', found);
end;
$fn$;
revoke execute on function public.atelier_unhang(bigint) from public, anon;
grant execute on function public.atelier_unhang(bigint) to authenticated;

-- ── 7. Who may join an atelier's live channels ──────────────────────────
-- For the policies below, which run with the member's own rights: it answers
-- for whoever is asking and for nobody else.
create or replace function public.atelier_may_join(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select auth.uid() is not null and coalesce(public.atelier_may(
    substring(p_topic from '^hall:atelier-([0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}):[0-9]{1,2}$')::uuid,
    auth.uid()), false);
$fn$;
revoke execute on function public.atelier_may_join(text) from public, anon;
grant execute on function public.atelier_may_join(text) to authenticated;

-- ── 8. The two policies ─────────────────────────────────────────────────
-- As in 0063_garden.sql §7 (read there and in supabase_hall.sql §9 before
-- changing them; above all, no 'persistence'), with the ateliers beside the
-- other rooms: 'hall:atelier-<owner>:<copy>', for whoever may come in.
drop policy if exists "Members hear the others in a hall room" on realtime.messages;
create policy "Members hear the others in a hall room"
  on realtime.messages for select
  to authenticated
  using (
    ((select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
     or ((select realtime.topic()) ~ '^hall:garden(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true), false))
     or (select public.atelier_may_join(realtime.topic())))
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
         and coalesce((select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true), false))
     or (select public.atelier_may_join(realtime.topic())))
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );

-- ── 9. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('atelierEnabled', true), updated_at = now()
 where id = true and not (settings ? 'atelierEnabled');
