-- area: hall
-- ko: 마당 꾸미기 — 마을의 내 집 앞마당에 물건 놓기, 지붕·벽·문 색, 울타리와 디딤돌
-- en: Making the yard of my house in the village my own: things in it, colours of the house, fences, stepping stones
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- What a yard is, and which numbers mean what: js/hall-yard-plan.js. Asked by
-- js/hall-yard-data.js, and read by everybody along with the village.
--
--     yard_me()                      mine
--     yard_save(things, house)       how it is arranged
--     village(v)                     each of its lots has `yard` as well
--
-- Builds on 0070 (ateliers, what is owned), 0071, 0089, 0093 (the village).
-- Five things are defined again here, each as it is in the file named, but for
-- what is said beside it. THIS FILE HAS THE NEWEST OF THEM; if one of those
-- files is ever run again, this one has to be run after it:
--   atelier_save     0070_atelier.sql        what stands in the yard cannot be put up in the atelier too
--   atelier_buy      0070_atelier.sql        one of a fence and of stepping stones; things for a yard only while there are yards
--   atelier_sell     0071_game_fruits.sql    what stands in the yard cannot be traded for fruits, nor the fence that is up
--   hall_treasure    0089_snack_powers.sql   nothing for a yard in the parcels: whoever finds one may have no lot
--   village          0093_village.sql        `yard`
--
-- ONE AND THE SAME THING. A chair one owns stands in the atelier or in the
-- yard. Every function that puts up, buys or sells waits in the same line (the
-- advisory lock 'atelier' of that member), so two tabs cannot put one chair in
-- both places. While yards are switched off nobody knows about them, and the
-- atelier may take what still stands in one; that is why a yard is always read
-- through yard_state, which leaves out what is not there for it any more.
--
-- WHO IS TOLD WHAT. A yard is seen by everybody, also at a house that is
-- 'shut': it has nothing in it but keys of our own lists and places, and it
-- does not say whose it is, nor why the house is shut.
--
-- WHERE THINGS STAND is not looked at here beyond "inside the fence": whether
-- they stand in one another spoils nobody's yard but one's own (as in 0070).
--
-- IT SWITCHES ITSELF ON: the site option yardEnabled, unless an admin has
-- saved it before, "off" included. villageEnabled has to be on as well. TO
-- TAKE IT BACK: switch it off there. All houses are then as they were;
-- everybody keeps what they have, and their yard for when it is switched on
-- again.

-- ── 1. Tables ───────────────────────────────────────────────────────────
-- things   [{ key, u, d, yaw }] · house   { roof, wall, door, fence, steps }, only those that have been chosen
create table if not exists public.village_yards (
  owner_id  uuid primary key references auth.users(id) on delete cascade,
  things    jsonb not null default '[]'::jsonb check (jsonb_typeof(things) = 'array'),
  house     jsonb not null default '{}'::jsonb check (jsonb_typeof(house) = 'object'),
  at        timestamptz not null default now()
);
alter table public.village_yards enable row level security;
revoke all on public.village_yards from anon, authenticated;

-- outdoors: of the atelier's things, those that may stand in a yard as well.
alter table public.atelier_items add column if not exists outdoors boolean not null default false;
alter table public.atelier_items drop constraint if exists atelier_items_kind_check;
alter table public.atelier_items add constraint atelier_items_kind_check
  check (kind in ('floor', 'wall', 'rug', 'paper', 'boards', 'yard', 'fence', 'steps'));

-- ── 2. The things there are ─────────────────────────────────────────────
-- NEW and OUT of js/hall-yard-plan.js.
insert into public.atelier_items (key, kind, price) values
  ('parasol_table',  'yard',   48),
  ('swing_bench',    'yard',   64),
  ('bench_log',      'yard',   18),
  ('jangdok',        'yard',   30),
  ('pond_small',     'yard',   58),
  ('bird_table',     'yard',   22),
  ('pinwheel',       'yard',   12),
  ('mailbox',        'yard',   20),
  ('cat_hut',        'yard',   36),
  ('garden_lamp',    'yard',   24),
  ('campfire',       'yard',   40),
  ('picnic_mat',     'yard',   16),
  ('flower_cart',    'yard',   32),
  ('clothesline',    'yard',   28),
  ('stone_cat',      'yard',   26),
  ('fence_rope',     'fence',  18),
  ('fence_picket',   'fence',  22),
  ('fence_log',      'fence',  26),
  ('fence_stone',    'fence',  30),
  ('fence_hedge',    'fence',  30),
  ('fence_flower',   'fence',  38),
  ('steps_round',    'steps',  14),
  ('steps_wood',     'steps',  14),
  ('steps_petal',    'steps',  18),
  ('steps_brick',    'steps',  20),
  ('steps_paw',      'steps',  20)
on conflict (key) do update set kind = excluded.kind, price = excluded.price;

update public.atelier_items set outdoors = key in (
  'stool_oak', 'stool_mushroom', 'cushion_pile', 'chair_wood', 'rocking_chair', 'swing_chair',
  'table_round', 'table_side', 'table_tea', 'cake_stand', 'hammock', 'tent',
  'mulheobeok', 'yarn_basket', 'easel_painting', 'easel_blank', 'paint_pots', 'brush_jar',
  'statue', 'pottery_wheel', 'nambange', 'maetdol', 'hareubang_mini', 'lamp_paper',
  'lamp_moon', 'candles', 'plant_monstera', 'plant_lemon', 'plant_snake', 'plant_cactus',
  'plant_tulips', 'plant_tray', 'guitar', 'gramophone', 'radio', 'telescope',
  'rocking_horse', 'blocks', 'bear', 'cat_house', 'cat_tower', 'cat_cushion',
  'cat_ball', 'cat_tunnel', 'cat_scratcher', 'teu_model'
);

-- ── 3. Small helpers, for the functions below only ──────────────────────
-- A missing key is a no.
create or replace function public.yards_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.village_on() and coalesce(
    (select (s.settings ->> 'yardEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.yards_on() from public, anon, authenticated;

-- COLOURS of js/hall-yard-plan.js. None chosen (null) is fine.
create or replace function public.yard_colour(p_part text, p_key text)
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select p_key is null or coalesce(p_key = any (case p_part
    when 'roof' then array['straw', 'coral', 'mint', 'sky', 'lilac', 'berry', 'cocoa', 'leaf']
    when 'wall' then array['cream', 'butter', 'peach', 'rose', 'mint', 'sky', 'lilac', 'sand']
    when 'door' then array['oak', 'coral', 'butter', 'mint', 'sky', 'lilac', 'rose', 'milk']
  end), false);
$fn$;
revoke execute on function public.yard_colour(text, text) from public, anon, authenticated;

-- The yard of somebody as it stands → { things, house }, or null: as it was in
-- the beginning. Of every thing no more than its owner has beyond those in the
-- atelier (see the header).
create or replace function public.yard_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select case when s.things <> '[]'::jsonb or s.house <> '{}'::jsonb then jsonb_build_object('things', s.things, 'house', s.house) end
  from (
    select
      coalesce((
        select jsonb_agg(t.e order by t.n)
        from (
          select x.e, x.n, x.e ->> 'key' as key, row_number() over (partition by x.e ->> 'key' order by x.n) as i
          from jsonb_array_elements(y.things) with ordinality as x (e, n)
        ) t
        join public.atelier_items k on k.key = t.key and (k.kind = 'yard' or k.outdoors)
        left join (
          select u.e ->> 'key' as key, count(*) as n
          from public.ateliers a cross join lateral jsonb_array_elements(a.things) as u (e)
          where a.owner_id = p_user group by 1
        ) up on up.key = t.key
        where t.i <= public.atelier_has(p_user, t.key) - coalesce(up.n, 0)
      ), '[]'::jsonb) as things,
      coalesce((
        select jsonb_object_agg(h.part, h.key)
        from jsonb_each_text(y.house) as h (part, key)
        where h.part not in ('fence', 'steps') or public.atelier_has(p_user, h.key) > 0
      ), '{}'::jsonb) as house
    from public.village_yards y where y.owner_id = p_user
  ) s;
$fn$;
revoke execute on function public.yard_state(uuid) from public, anon, authenticated;

-- The same for those who count what is taken: null while there are no yards.
create or replace function public.yard_now(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select case when public.yards_on() then public.yard_state(p_user) end;
$fn$;
revoke execute on function public.yard_now(uuid) from public, anon, authenticated;

-- How many of a thing such a yard has.
create or replace function public.yard_count(p_yard jsonb, p_key text)
returns integer
language sql
immutable
set search_path = public
as $fn$
  select ((select count(*) from jsonb_array_elements(coalesce(p_yard -> 'things', '[]'::jsonb)) e where e ->> 'key' = p_key)
    + case when p_key in (p_yard #>> '{house,fence}', p_yard #>> '{house,steps}') then 1 else 0 end)::integer;
$fn$;
revoke execute on function public.yard_count(jsonb, text) from public, anon, authenticated;

-- ── 4. Mine ─────────────────────────────────────────────────────────────
-- yard_me() → { ok, yard, village, lot, reason }
--   yard     { things, house } | null: as in the beginning
--   reason   'none' (I have no lot) | 'off'
create or replace function public.yard_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_home jsonb;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.yards_on() then
    return jsonb_build_object('ok', false, 'yard', null, 'village', null, 'lot', null, 'reason', 'off');
  end if;
  v_home := public.village_home(v_uid);
  return jsonb_build_object(
    'ok', v_home is not null,
    'yard', case when v_home is not null then public.yard_state(v_uid) end,
    'village', v_home -> 'village', 'lot', v_home -> 'lot',
    'reason', case when v_home is null then 'none' end);
end;
$fn$;
revoke execute on function public.yard_me() from public, anon;
grant execute on function public.yard_me() to authenticated;

-- yard_save(things, house) → { ok, yard, reason }
--   yard     what is true now, also when it has been refused
--   reason   'signin' (signing up is not finished) | 'none' (I have no lot) |
--            'missing' (not mine, or it stands in the atelier, or it is nothing for a yard) |
--            'place' (too many, or something that makes no sense) | 'off'
-- What is kept is put together here anew: nothing else that came along stays in it.
create or replace function public.yard_save(p_things jsonb, p_house jsonb default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_house  jsonb := '{}'::jsonb;
  v_things jsonb := '[]'::jsonb;
  v_thing  jsonb;
  v_part   text;
  v_key    text;
  v_u      numeric;
  v_d      numeric;
  v_yaw    numeric;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  -- (Its length first: nothing below looks at something huge.)
  if p_things is null or octet_length(p_things::text) > 3000 or octet_length(coalesce(p_house, '{}'::jsonb)::text) > 500 then
    v_reason := 'place';
  elsif not public.yards_on() then
    v_reason := 'off';
  elsif jsonb_typeof(p_things) <> 'array' or jsonb_typeof(coalesce(p_house, '{}'::jsonb)) not in ('object', 'null') then
    v_reason := 'place';
  elsif jsonb_array_length(p_things) > 12
        or exists (select 1 from jsonb_array_elements(p_things) e where jsonb_typeof(e) <> 'object') then
    v_reason := 'place';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif public.village_home(v_uid) is null then
    v_reason := 'none';
  end if;

  if v_reason is null then
    -- In line with buying, selling and furnishing the atelier.
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    if exists (
         select 1
         from (select e ->> 'key' as key, count(*) as n from jsonb_array_elements(p_things) e group by 1) t
         left join public.atelier_items i on i.key = t.key and (i.kind = 'yard' or i.outdoors)
         where i.key is null
            or t.n > public.atelier_has(v_uid, t.key) - coalesce((
                 select count(*) from public.ateliers a cross join lateral jsonb_array_elements(a.things) as u (e)
                 where a.owner_id = v_uid and u.e ->> 'key' = t.key), 0)) then
      v_reason := 'missing';
    end if;
  end if;

  if v_reason is null then
    foreach v_part in array array['roof', 'wall', 'door', 'fence', 'steps'] loop
      v_key := p_house ->> v_part;
      if v_part in ('fence', 'steps') then
        if v_key is not null and (public.atelier_has(v_uid, v_key) < 1
             or not exists (select 1 from public.atelier_items i where i.key = v_key and i.kind = v_part)) then
          v_reason := 'missing';
        end if;
      elsif not public.yard_colour(v_part, v_key) then
        v_reason := 'place';
      end if;
      exit when v_reason is not null;
      if v_key is not null then
        v_house := v_house || jsonb_build_object(v_part, v_key);
      end if;
    end loop;
  end if;

  if v_reason is null then
    for v_thing in select x.e from jsonb_array_elements(p_things) with ordinality as x (e, n) order by x.n loop
      -- YARD of js/hall-village-plan.js: so wide, and so deep.
      v_u := public.atelier_num(v_thing -> 'u', -2.4, 2.4);
      v_d := public.atelier_num(v_thing -> 'd', 0, 4.9);
      v_yaw := public.atelier_num(v_thing -> 'yaw', 0, 3);
      if v_u is null or v_d is null or v_yaw is null then
        v_reason := 'place';
        exit;
      end if;
      v_things := v_things || jsonb_build_array(jsonb_build_object('key', v_thing ->> 'key', 'u', v_u, 'd', v_d, 'yaw', floor(v_yaw)::integer));
    end loop;
  end if;

  if v_reason is null then
    insert into public.village_yards (owner_id, things, house) values (v_uid, v_things, v_house)
    on conflict (owner_id) do update set things = excluded.things, house = excluded.house, at = now();
  end if;
  return jsonb_build_object('ok', v_reason is null, 'yard', public.yard_now(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.yard_save(jsonb, jsonb) from public, anon;
grant execute on function public.yard_save(jsonb, jsonb) to authenticated;

-- ── 5. The atelier, which has the same things ───────────────────────────
-- As in 0070_atelier.sql; reason 'missing' also for what stands in the yard.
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
  v_yard   jsonb;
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
    v_yard := public.yard_now(v_uid);
    if exists (
         select 1
         from (select e ->> 'key' as key, count(*) as n from jsonb_array_elements(p_things) e group by 1) t
         left join public.atelier_items i on i.key = t.key and i.kind in ('floor', 'wall', 'rug')
         where i.key is null or t.n > public.atelier_has(v_uid, t.key) - public.yard_count(v_yard, t.key))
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

-- As in 0070_atelier.sql; 'full' with the first fence of a kind and the first stepping stones.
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
      if v_item.key is null or (v_item.kind in ('yard', 'fence', 'steps') and not public.yards_on()) then
        v_reason := 'none';
      elsif v_item.price = 0
            or public.atelier_has(v_uid, p_key) >= (case when v_item.kind in ('paper', 'boards', 'fence', 'steps') then 1 else 6 end) then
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

-- As in 0071_game_fruits.sql; 'placed' also for what stands in the yard or round it.
create or replace function public.atelier_sell(p_key text, p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_item   public.atelier_items%rowtype;
  v_got    integer := 0;
  v_used   integer;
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
    -- The lock of atelier_save and atelier_buy: what is being put up is not sold.
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    select * into v_item from public.atelier_items i where i.key = p_key;
    v_got := greatest(1, coalesce(v_item.price, 0) / 2);
    -- (Done already: the answer had been lost on its way.)
    if not exists (select 1 from public.atelier_buys b where b.user_id = v_uid and b.ticket = p_ticket) then
      select coalesce((select count(*) from jsonb_array_elements(a.things) e where e ->> 'key' = p_key), 0)
             + case when p_key in (a.wall, a.floor) then 1 else 0 end
        into v_used from public.ateliers a where a.owner_id = v_uid;
      v_used := coalesce(v_used, 0) + public.yard_count(public.yard_now(v_uid), p_key);
      if v_item.key is null then
        v_reason := 'none';
      elsif v_item.price = 0 then
        v_reason := 'free';
      elsif public.atelier_has(v_uid, p_key) < 1 then
        v_reason := 'none';
      elsif public.atelier_has(v_uid, p_key) <= v_used then
        v_reason := 'placed';
      else
        delete from public.atelier_owned o where o.user_id = v_uid and o.item_key = p_key and o.qty = 1;
        if not found then
          update public.atelier_owned o set qty = o.qty - 1 where o.user_id = v_uid and o.item_key = p_key;
        end if;
        perform public.fruit_change(v_uid, v_got, 'atelier_sell');
        delete from public.atelier_buys b where b.user_id = v_uid and b.at < now() - interval '2 days';
        insert into public.atelier_buys (user_id, ticket, item_key) values (v_uid, p_ticket, p_key);
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'owned', public.atelier_things_of(v_uid),
                            'fruits', public.fruit_change(v_uid, 0, 'ask'),
                            'got', case when v_reason is null then v_got else 0 end, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.atelier_sell(text, uuid) from public, anon;
grant execute on function public.atelier_sell(text, uuid) to authenticated;

-- As in 0089_snack_powers.sql.
create or replace function public.hall_treasure(p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_power  public.hall_snack_powers%rowtype;
  v_it     public.hall_treasures%rowtype;
  v_most   integer;
  v_roll   numeric;
  v_tier   integer;
  v_kind   text;
  v_key    text;
  v_n      integer := 1;
  v_reason text;
  v_xmas   boolean;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select * into v_it from public.hall_treasures t where t.user_id = v_uid and t.ticket = p_ticket;
  if v_it.ticket is not null then
    return jsonb_build_object('ok', true, 'kind', v_it.kind, 'key', v_it.item_key, 'n', v_it.n,
      'have', public.fruit_change(v_uid, 0, 'ask'), 'left', public.hall_treasures_left(v_uid), 'already', true, 'reason', null::text);
  end if;

  select * into v_power from public.hall_snack_powers w where w.user_id = v_uid and w.power = 'treasure' for update;
  v_most := public.hall_number('hallTreasurePerSnack', 3, 0, 10)::integer;
  if v_most > 0 and v_power.shared then
    v_most := v_most + 1;
  end if;
  if p_ticket is null then
    v_reason := 'error';
  elsif public.hall_power_seconds() <= 0 then
    v_reason := 'off';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif v_power.user_id is null or v_power.until <= now() then
    v_reason := 'late';
  elsif v_power.found >= v_most then
    v_reason := 'done';
  elsif (select count(*) from public.hall_treasures t where t.user_id = v_uid and t.at > now() - interval '24 hours')
        >= public.hall_number('hallTreasureDaily', 15, 0, 100) then
    v_reason := 'many';
  -- (last_at outlives the snack: eating again does not get round the pause.)
  elsif v_power.last_at > now() - interval '4 seconds' or v_power.eaten_at > now() - interval '8 seconds' then
    v_reason := 'soon';
  else
    v_roll := random() * 100;
    v_xmas := public.hall_christmas_on();
    foreach v_kind in array case when v_roll < 60 then array['fruit', 'item', 'atelier']
                                 when v_roll < 85 then array['item', 'atelier', 'fruit']
                                 else array['atelier', 'item', 'fruit'] end loop
      if v_kind = 'fruit' then
        if public.garden_fruit_on() then
          v_n := 1 + floor(random() * 2)::integer;
          perform public.fruit_change(v_uid, v_n, 'treasure');
          exit;
        end if;
      elsif v_kind = 'item' then
        if public.hall_on('hallItemsEnabled') then
          v_roll := random() * 100;
          v_tier := case when v_roll < 60 then 1 when v_roll < 95 then 2 else 3 end;
          -- Of that kind, or the next below it; whoever has all of the simplest
          -- gets one of the middle kind. A special one only by that chance.
          select c.key into v_key
          from public.hall_item_catalog c
          where c.slot not in ('snack', 'cat') and c.key <> 'sprout' and c.tier <= greatest(v_tier, 2)
            and (c.season is null or (c.season = 'xmas' and v_xmas))
            and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key)
          order by c.tier <= v_tier desc, c.tier desc, random()
          limit 1;
          if v_key is not null then
            insert into public.hall_items_owned (user_id, item_key) values (v_uid, v_key)
            on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
            exit;
          end if;
        end if;
      elsif public.atelier_on() then
        -- In line with buying, selling and putting up (0070, 0071).
        perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
        select i.key into v_key
        from public.atelier_items i, lateral (select public.atelier_has(v_uid, i.key) as n) h
        where i.price between 1 and 20 and i.kind not in ('yard', 'fence', 'steps') and h.n < case when i.kind in ('paper', 'boards') then 1 else 6 end
        order by h.n = 0 desc, random()
        limit 1;
        if v_key is not null then
          insert into public.atelier_owned as o (user_id, item_key) values (v_uid, v_key)
          on conflict (user_id, item_key) do update set qty = o.qty + 1;
          exit;
        end if;
      end if;
      v_kind := null;
    end loop;
    if v_kind is null then
      v_reason := 'none';
    else
      delete from public.hall_treasures t where t.user_id = v_uid and t.at < now() - interval '2 days';
      insert into public.hall_treasures (user_id, ticket, kind, item_key, n) values (v_uid, p_ticket, v_kind, v_key, v_n);
      update public.hall_snack_powers w set found = w.found + 1, last_at = now() where w.user_id = v_uid and w.power = 'treasure';
    end if;
  end if;

  return jsonb_build_object(
    'ok',      v_reason is null,
    'kind',    case when v_reason is null then v_kind end,
    'key',     v_key,
    'n',       case when v_reason is null then v_n else 0 end,
    'have',    public.fruit_change(v_uid, 0, 'ask'),
    'left',    public.hall_treasures_left(v_uid),
    'already', false,
    'reason',  v_reason
  );
end;
$fn$;
revoke execute on function public.hall_treasure(uuid) from public, anon;
grant execute on function public.hall_treasure(uuid) to authenticated;

-- ── 6. A village, for everybody ─────────────────────────────────────────
-- As in 0093_village.sql. While there are yards every lot also has
--   yard   { things, house } | null: nobody lives there, or it is as it was in the beginning
create or replace function public.village(p_village integer default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_brief jsonb;
  v_yards boolean := public.yards_on();
begin
  if not public.village_on() then
    return jsonb_build_object('ok', false, 'village', p_village, 'villages', 0, 'lots', '[]'::jsonb, 'mine', null, 'plants', '[]'::jsonb, 'reason', 'off');
  end if;
  v_brief := public.village_brief(v_uid) || jsonb_build_object('village', p_village, 'zones', public.garden_zones(), 'lots', '[]'::jsonb, 'plants', '[]'::jsonb);
  if p_village is null then
    return v_brief || jsonb_build_object('ok', true, 'reason', null);
  elsif p_village < 1 or p_village > (v_brief ->> 'villages')::integer then
    return v_brief || jsonb_build_object('ok', false, 'reason', 'place');
  end if;
  return v_brief || jsonb_build_object(
    'ok', true,
    'lots', (
      select jsonb_agg(jsonb_build_object(
               'lot', l.lot, 'state', l.state,
               'person', case when l.state in ('mine', 'open') then
                 (select public.atelier_person(p.id) || jsonb_build_object('avatar', nullif(btrim(p.avatar_url), '')) from public.profiles p where p.id = l.owner_id) end)
             || case when v_yards then jsonb_build_object('yard', public.yard_state(l.owner_id)) else '{}'::jsonb end
             order by l.lot)
      from (
        select g.lot, v.owner_id,
               case when v.owner_id is null then 'free' when v.owner_id = v_uid then 'mine'
                    when public.village_open(v.owner_id, v_uid) then 'open' else 'shut' end as state
        from generate_series(1, 10) as g(lot)
        left join public.village_lots v on v.village = p_village and v.lot = g.lot
      ) l
    ),
    'plants', coalesce(
      (select jsonb_agg(public.garden_plant_json(p.id) order by p.plot) from public.garden_plants p where p.zone = 100 + p_village),
      '[]'::jsonb),
    'reason', null
  );
end;
$fn$;
revoke execute on function public.village(integer) from public;
grant execute on function public.village(integer) to anon, authenticated;

-- ── 7. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('yardEnabled', true), updated_at = now()
 where id = true and not (settings ? 'yardEnabled');
