-- area: hall
-- ko: 마을에 선물하기 — 마을에 집이 있는 회원이 광장·길가·바닷가 20곳에 가로등·벤치·화분을 놓아 모두가 함께 쓰기
-- en: Presents to the village — whoever lives there puts lamps, benches and flowers on its common ground
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0099_yards.sql and after the page that shows them is up. Idempotent: running
-- the whole file again changes nothing that is there.
--
-- What the places are and what may stand there: js/hall-commons-plan.js. Asked
-- by js/hall-commons-data.js, and read by everybody along with the village.
--
--     village_gift(village, spot, key)    puts something up, or exchanges it
--     village_gift_back(village, spot)    takes it back
--     village(v)                          `gifts` as well
--     yard_me()                           `gifts`: { key: n }, mine
--
-- Builds on 0070 (ateliers, what is owned), 0093 (the village) and 0099 (yards).
-- Defined again here, each as it is in 0099_yards.sql but for the gifts:
--   yard_now, yard_count   what they count is taken also by a gift. atelier_save and
--                          atelier_sell ask these two, so nothing had to be changed there
--   yard_me, yard_save, village
-- WHEN 0099 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT.
--
-- ONE AND THE SAME THING stands in the atelier, in the yard or here. Every
-- function that puts up, buys or sells waits in the same line (the advisory lock
-- 'atelier' of that member). While this is switched off nobody knows about
-- the gifts, and atelier and yard may take what is still given; that is why gifts are always
-- read through village_gifts_of, which leaves out what is not there for them any more. A place that
-- only such a one is on is free.
--
-- TWO WHO PRESS AT ONCE. A place is the key of the table: whoever comes second
-- waits for the first, and is told 'taken'.
--
-- WHOSE IT IS is said only where the houses say who lives there (village_open);
-- else nothing at all: "a neighbour". Nobody is told how many somebody has given.
--
-- IT SWITCHES ITSELF ON: the site option villageGifts, unless an admin has
-- saved it before, "off" included. yardEnabled has to be on as well. TO TAKE IT
-- BACK: switch it off there. The common ground is empty then; everybody keeps
-- what they have, and their gifts for when it is switched on again.

-- ── 1. Tables ───────────────────────────────────────────────────────────
create table if not exists public.village_gifts (
  village   integer not null check (village between 1 and 99),
  spot      integer not null check (spot between 1 and 20),
  owner_id  uuid not null references auth.users(id) on delete cascade,
  item_key  text not null references public.atelier_items(key),
  at        timestamptz not null default now(),
  primary key (village, spot)
);
create index if not exists village_gifts_owner_idx on public.village_gifts (owner_id);
alter table public.village_gifts enable row level security;
revoke all on public.village_gifts from anon, authenticated;

-- commons: how much room it takes on common ground, null: not for there. KEYS of js/hall-commons-plan.js.
alter table public.atelier_items add column if not exists commons text;
alter table public.atelier_items drop constraint if exists atelier_items_commons_check;
alter table public.atelier_items add constraint atelier_items_commons_check check (commons in ('small', 'large'));

-- ── 2. The things there are ─────────────────────────────────────────────
-- New ones, for a yard as well.
insert into public.atelier_items (key, kind, price) values
  ('lamp_globe',     'yard',   28),
  ('lamp_twin',      'yard',   42),
  ('lamp_stone',     'yard',   34),
  ('planter_round',  'yard',   16),
  ('bench_painted',  'yard',   26)
on conflict (key) do update set kind = excluded.kind, price = excluded.price;

update public.atelier_items set commons = case
  when key in ('lamp_globe', 'lamp_twin', 'lamp_stone', 'garden_lamp', 'planter_round', 'pinwheel', 'bird_table', 'stone_cat') then 'small'
  when key in ('bench_painted', 'bench_log', 'swing_bench', 'parasol_table', 'flower_cart', 'jangdok', 'campfire') then 'large'
end;

-- ── 3. Small helpers, for the functions below only ──────────────────────
-- A missing key is a no.
create or replace function public.village_gifts_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.yards_on() and coalesce(
    (select (s.settings ->> 'villageGifts')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.village_gifts_on() from public, anon, authenticated;

-- How many places one member may have at a time.
create or replace function public.village_gifts_each()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((
    select case when jsonb_typeof(s.settings -> 'villageGiftsEach') = 'number'
                then least(10, greatest(0, floor((s.settings ->> 'villageGiftsEach')::numeric)))::integer end
    from public.site_settings s where s.id = true), 2);
$fn$;
revoke execute on function public.village_gifts_each() from public, anon, authenticated;

-- SPOTS of js/hall-commons-plan.js: 'small' | 'large', or null: there is no such place.
create or replace function public.village_gift_size(p_spot integer)
returns text
language sql
immutable
set search_path = public
as $fn$
  select case when p_spot in (5, 6, 7, 10, 11, 12, 15, 19, 20) then 'large' when p_spot between 1 and 20 then 'small' end;
$fn$;
revoke execute on function public.village_gift_size(integer) from public, anon, authenticated;

-- How many of a thing a yard { things, house } has; and of `gifts`, which yard_now adds.
create or replace function public.yard_count(p_yard jsonb, p_key text)
returns integer
language sql
immutable
set search_path = public
as $fn$
  select ((select count(*) from jsonb_array_elements(coalesce(p_yard -> 'things', '[]'::jsonb)) e where e ->> 'key' = p_key)
    + case when p_key in (p_yard #>> '{house,fence}', p_yard #>> '{house,steps}') then 1 else 0 end
    + coalesce((p_yard -> 'gifts' ->> p_key)::integer, 0))::integer;
$fn$;
revoke execute on function public.yard_count(jsonb, text) from public, anon, authenticated;

-- What somebody has given and is still there for it: of every thing no more than
-- they have beyond those in their atelier and their yard (see the header).
create or replace function public.village_gifts_of(p_user uuid)
returns table (village integer, spot integer, item_key text)
language sql
stable
security definer
set search_path = public
as $fn$
  select t.village, t.spot, t.item_key
  from (
    select g.village, g.spot, g.item_key, row_number() over (partition by g.item_key order by g.at, g.village, g.spot) as i
    from public.village_gifts g where g.owner_id = p_user
  ) t
  cross join (select public.yard_state(p_user) as yard) y
  where t.i <= public.atelier_has(p_user, t.item_key) - public.yard_count(y.yard, t.item_key) - coalesce((
    select count(*) from public.ateliers a cross join lateral jsonb_array_elements(a.things) as u (e)
    where a.owner_id = p_user and u.e ->> 'key' = t.item_key), 0);
$fn$;
revoke execute on function public.village_gifts_of(uuid) from public, anon, authenticated;

-- { key: n } of them.
create or replace function public.village_gift_counts(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_object_agg(k.item_key, k.n), '{}'::jsonb)
  from (select g.item_key, count(*) as n from public.village_gifts_of(p_user) g group by 1) k;
$fn$;
revoke execute on function public.village_gift_counts(uuid) from public, anon, authenticated;

-- What is taken outside the atelier, for those who count: { things, house, gifts }, or null: nothing, or there are no yards.
create or replace function public.yard_now(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select case
    when not public.yards_on() then null
    when not public.village_gifts_on() then public.yard_state(p_user)
    else coalesce(public.yard_state(p_user), '{}'::jsonb) || jsonb_build_object('gifts', public.village_gift_counts(p_user))
  end;
$fn$;
revoke execute on function public.yard_now(uuid) from public, anon, authenticated;

-- The gifts of a village as p_user (null: a guest) may know them: [{ spot, key, mine: true | lot: n | neither }].
create or replace function public.village_gift_rows(p_village integer, p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(jsonb_build_object('spot', g.spot, 'key', g.item_key) || o.whose order by g.spot), '[]'::jsonb)
  from (
    select d.owner_id,
           case when d.owner_id = p_user then jsonb_build_object('mine', true)
                when l.village = p_village and public.village_open(d.owner_id, p_user) then jsonb_build_object('lot', l.lot)
                else '{}'::jsonb end as whose
    from (select distinct x.owner_id from public.village_gifts x where x.village = p_village) d
    left join public.village_lots l on l.owner_id = d.owner_id
  ) o
  cross join lateral public.village_gifts_of(o.owner_id) g
  where g.village = p_village;
$fn$;
revoke execute on function public.village_gift_rows(integer, uuid) from public, anon, authenticated;

-- ── 4. Giving, and taking back ──────────────────────────────────────────
-- village_gift(village, spot, key) → { ok, gifts, reason }
--   gifts    that village's, as they are now, also when it has been refused
--   reason   'signin' (signing up is not finished) | 'home' (I do not live there) |
--            'place' (no such place, or it is nothing for there) | 'taken' | 'many' |
--            'missing' (I have none left) | 'off'
-- Sent again after a lost answer it is simply there already.
create or replace function public.village_gift(p_village integer, p_spot integer, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_size   text := public.village_gift_size(p_spot);
  v_owner  uuid;
  v_had    text;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.village_gifts_on() then
    return jsonb_build_object('ok', false, 'gifts', '[]'::jsonb, 'reason', 'off');
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif (public.village_home(v_uid) ->> 'village')::integer is distinct from p_village then
    v_reason := 'home';
  elsif v_size is null or not exists (
          select 1 from public.atelier_items i where i.key = p_key and (i.commons = 'small' or i.commons = v_size)) then
    v_reason := 'place';
  end if;

  if v_reason is null then
    -- In line with buying, selling and furnishing atelier and yard.
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    -- What was given once and is needed elsewhere since: that place is given up.
    delete from public.village_gifts g
     where g.owner_id = v_uid
       and not exists (select 1 from public.village_gifts_of(v_uid) o where o.village = g.village and o.spot = g.spot);
    select g.owner_id, g.item_key into v_owner, v_had from public.village_gifts g where g.village = p_village and g.spot = p_spot;
    if v_owner <> v_uid then
      if exists (select 1 from public.village_gifts_of(v_owner) o where o.village = p_village and o.spot = p_spot) then
        v_reason := 'taken';
      else
        delete from public.village_gifts g where g.village = p_village and g.spot = p_spot and g.owner_id = v_owner;
        v_owner := null;
      end if;
    end if;
  end if;

  if v_reason is null and v_owner is null
     and (select count(*) from public.village_gifts g where g.owner_id = v_uid) >= public.village_gifts_each() then
    v_reason := 'many';
  end if;

  if v_reason is null and (v_owner is distinct from v_uid or v_had <> p_key) then
    if public.atelier_has(v_uid, p_key) - public.yard_count(public.yard_now(v_uid), p_key) - coalesce((
         select count(*) from public.ateliers a cross join lateral jsonb_array_elements(a.things) as u (e)
         where a.owner_id = v_uid and u.e ->> 'key' = p_key), 0) < 1 then
      v_reason := 'missing';
    else
      insert into public.village_gifts as g (village, spot, owner_id, item_key) values (p_village, p_spot, v_uid, p_key)
      on conflict (village, spot) do update set item_key = excluded.item_key, at = now() where g.owner_id = v_uid;
      if not found then
        v_reason := 'taken';
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'gifts', public.village_gift_rows(p_village, v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.village_gift(integer, integer, text) from public, anon;
grant execute on function public.village_gift(integer, integer, text) to authenticated;

-- village_gift_back(village, spot) → { ok, gifts, reason }     ok also when nothing of mine was there (any more)
create or replace function public.village_gift_back(p_village integer, p_spot integer)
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
  if not public.village_gifts_on() then
    return jsonb_build_object('ok', false, 'gifts', '[]'::jsonb, 'reason', 'off');
  end if;
  perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
  delete from public.village_gifts g where g.village = p_village and g.spot = p_spot and g.owner_id = v_uid;
  return jsonb_build_object('ok', true, 'gifts', public.village_gift_rows(p_village, v_uid), 'reason', null);
end;
$fn$;
revoke execute on function public.village_gift_back(integer, integer) from public, anon;
grant execute on function public.village_gift_back(integer, integer) to authenticated;

-- ── 5. The yard, which has the same things ──────────────────────────────
-- As in 0099_yards.sql, and `gifts`: { key: n }, what I have given, while there are gifts.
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
    'reason', case when v_home is null then 'none' end)
    || case when v_home is not null and public.village_gifts_on() then jsonb_build_object('gifts', public.village_gift_counts(v_uid)) else '{}'::jsonb end;
end;
$fn$;
revoke execute on function public.yard_me() from public, anon;
grant execute on function public.yard_me() to authenticated;

-- As in 0099_yards.sql; 'missing' also for what has been given to the village.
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
  v_gifts  jsonb;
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
    v_gifts := case when public.village_gifts_on() then public.village_gift_counts(v_uid) end;
    if exists (
         select 1
         from (select e ->> 'key' as key, count(*) as n from jsonb_array_elements(p_things) e group by 1) t
         left join public.atelier_items i on i.key = t.key and (i.kind = 'yard' or i.outdoors)
         where i.key is null
            or t.n > public.atelier_has(v_uid, t.key) - coalesce((
                 select count(*) from public.ateliers a cross join lateral jsonb_array_elements(a.things) as u (e)
                 where a.owner_id = v_uid and u.e ->> 'key' = t.key), 0) - coalesce((v_gifts ->> t.key)::integer, 0)) then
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
  return jsonb_build_object('ok', v_reason is null, 'yard', case when public.yards_on() then public.yard_state(v_uid) end, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.yard_save(jsonb, jsonb) from public, anon;
grant execute on function public.yard_save(jsonb, jsonb) to authenticated;

-- ── 6. A village, for everybody ─────────────────────────────────────────
-- As in 0099_yards.sql. While there are gifts also
--   gifts   [{ spot, key, mine | lot }]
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
  ) || case when public.village_gifts_on() then jsonb_build_object('gifts', public.village_gift_rows(p_village, v_uid)) else '{}'::jsonb end;
end;
$fn$;
revoke execute on function public.village(integer) from public;
grant execute on function public.village(integer) to anon, authenticated;

-- ── 7. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('villageGifts', true), updated_at = now()
 where id = true and not (settings ? 'villageGifts');
