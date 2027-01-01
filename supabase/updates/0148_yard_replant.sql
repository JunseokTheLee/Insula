-- area: hall
-- ko: 내 정원 안에서 옮겨 심기 — 마을의 내 집 마당에서 꽃·덤불·나무와 빈자리를 원하는 곳으로 옮김
-- en: Moving plants within one's own yard - what grows there, and its free spots, can be put wherever one likes
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0144_yard_count.sql and after the page that shows moved plants is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- A yard in the ateliers' village has six places for plants (plots 101…160: four for
-- flowers, one for a bush, one for a tree). Until now they were where SPOTS of
-- js/hall-village-plan.js says. From now on their owner may move them about in their
-- yard, with what grows on them or free. The plants stay what they are, with their plot
-- numbers, and nothing is paid for it: only WHERE each of the six is belongs to the yard.
--
--   village_yards.spots   [[u, d], … six of them, in the order of the plots], metres as in
--                         js/hall-village-plan.js, at(lot, u, d); null: where they always were
--
-- yard_spots_ok() below and BEDS, mayGrow, apart, cleanSpots of js/hall-village-plan.js are
-- the same rules. WHOEVER CHANGES ONE CHANGES THE OTHER. They hold for all sizes of a yard:
-- the house only ever moves back, so what is allowed stays allowed. Whether a THING stands
-- on a plant only the page can tell (how large things are is not known here), as before.
--
-- Defined again here:
--   yard_state          as in 0143, and "spots" when there are any. Whatever gives a yard gives them: village(), yard_me, yard_save
--   yard_me             as in 0144, and "replants": true. By this the page knows of it
--   yard_save           as in 0143, and takes p_house.spots. Nothing said of them (a page from before): they stay. null: back to where they always were
--   garden_plant_json   as in 0093, and "at": [u, d] for a plant in a yard whose spots have been moved. So every answer with a plant in it says where it is
--   garden_mine         as in 0113, and "at" likewise
-- WHEN 0093, 0099, 0110, 0113, 0116, 0143 OR 0144 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT. (Nobody's spots are lost until then.)
--
-- LOCKS as before: yard_save takes the member's own line ('atelier', member) before it looks at anything.
-- garden_water and garden_replant only ask which number is free, and that has not changed.
-- NO OPTION OF ITS OWN: it belongs to yardEnabled; while that is off everything is where it always was.
-- TO TAKE IT BACK: a new file with the five functions as they were. The column can stay.

-- ── 1. Where they are ───────────────────────────────────────────────────
alter table public.village_yards add column if not exists spots jsonb check (spots is null or jsonb_typeof(spots) = 'array');

-- Six pairs of numbers that may be there in a yard of that size.
create or replace function public.yard_spots_ok(p_spots jsonb, p_size integer)
returns boolean
language plpgsql
immutable
set search_path = public
as $fn$
declare
  -- flower × 4, bush, tree: from the fence, from the middle of the yard, from the house, and from one another (each its own half)
  c_edge constant numeric[] := array[0.55, 0.55, 0.55, 0.55, 0.72, 0.8];
  c_way  constant numeric[] := array[0.85, 0.85, 0.85, 0.85, 1.15, 0.97];
  c_roof constant numeric[] := array[0.35, 0.35, 0.35, 0.35, 0.45, 0.7];
  c_own  constant numeric[] := array[0.45, 0.45, 0.45, 0.45, 0.62, 0.55];
  c_tiny constant numeric := 0.0015;
  v_deep  numeric := public.yard_deep(p_size);
  v_front numeric := public.yard_deep(p_size) - 0.95 - 0.78;      -- houseAt(size), less the eaves
  v_u numeric[] := '{}';
  v_d numeric[] := '{}';
  v_p jsonb;
begin
  if p_spots is null or jsonb_typeof(p_spots) <> 'array' or jsonb_array_length(p_spots) <> 6 then
    return false;
  end if;
  for i in 1..6 loop
    v_p := p_spots -> (i - 1);
    if jsonb_typeof(v_p) <> 'array' or jsonb_array_length(v_p) <> 2 or jsonb_typeof(v_p -> 0) <> 'number' or jsonb_typeof(v_p -> 1) <> 'number' then
      return false;
    end if;
    v_u := v_u || (v_p ->> 0)::numeric;
    v_d := v_d || (v_p ->> 1)::numeric;
    if abs(v_u[i]) > 2.4 - c_edge[i] + c_tiny or v_d[i] < c_edge[i] - c_tiny or v_d[i] > v_deep - c_edge[i] + c_tiny
       or abs(v_u[i]) < c_way[i] - c_tiny
       or sqrt(power(greatest(0, abs(v_u[i]) - 1.03), 2) + power(greatest(0, v_front - v_d[i]), 2)) < c_roof[i] - c_tiny then
      return false;
    end if;
    for j in 1..i - 1 loop
      if sqrt(power(v_u[i] - v_u[j], 2) + power(v_d[i] - v_d[j], 2)) < c_own[i] + c_own[j] - c_tiny then
        return false;
      end if;
    end loop;
  end loop;
  return true;
end;
$fn$;
revoke execute on function public.yard_spots_ok(jsonb, integer) from public, anon, authenticated;

-- Where the spot of that plot is in the yard of whoever owns what grows on it: [u, d], or null: where it always was.
create or replace function public.yard_spot(p_owner uuid, p_zone integer, p_plot integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select case when p_zone > 100 and p_plot > 100 then
    (select y.spots -> ((p_plot - 101) % 6) from public.village_yards y where y.owner_id = p_owner and y.spots is not null and public.yards_on()) end;
$fn$;
revoke execute on function public.yard_spot(uuid, integer, integer) from public, anon, authenticated;

-- ── 2. What stands there ────────────────────────────────────────────────
-- What is not owned any more is not there; "none" and "arch" nobody owns.
create or replace function public.yard_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select case when s.things <> '[]'::jsonb or s.house <> '{}'::jsonb or s.size > 0 or s.spots is not null
              then jsonb_build_object('things', s.things, 'house', s.house, 'size', s.size)
                   || case when s.spots is not null then jsonb_build_object('spots', s.spots) else '{}'::jsonb end end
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
        where h.part not in ('fence', 'steps', 'gate') or (h.part = 'gate' and h.key in ('none', 'arch')) or public.atelier_has(p_user, h.key) > 0
      ), '{}'::jsonb) as house,
      y.size, y.spots
    from public.village_yards y where y.owner_id = p_user
  ) s;
$fn$;
revoke execute on function public.yard_state(uuid) from public, anon, authenticated;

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
  ) || case when p.tended > 0 then jsonb_build_object('tended', p.tended, 'posies', to_jsonb(p.posies)) else '{}'::jsonb end
    || case when b.at is not null then jsonb_build_object('at', b.at) else '{}'::jsonb end
  from public.garden_plants p
  cross join lateral (select public.yard_spot(p.owner_id, p.zone, p.plot) as at) b
  -- Only whom I have blocked myself is nameless: a missing name must not tell anybody that they have been blocked.
  left join public.profiles o on o.id = p.owner_id
    and not exists (select 1 from public.user_blocks b2 where b2.blocker_id = auth.uid() and b2.blocked_id = p.owner_id)
    -- In a yard of the village: nobody's name where the house does not tell it either.
    and case when p.zone < 100 or p.owner_id = auth.uid() then true else public.village_open(p.owner_id, auth.uid()) end
  where p.id = p_id;
$fn$;
revoke execute on function public.garden_plant_json(bigint) from public, anon, authenticated;

-- ── 3. Mine ─────────────────────────────────────────────────────────────
create or replace function public.garden_mine()
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', m.id, 'zone', m.zone, 'plot', m.plot, 'kind', m.kind, 'stage', m.stage, 'max', m.max_stage)
           || case when b.at is not null then jsonb_build_object('at', b.at) else '{}'::jsonb end order by m.id desc),
         '[]'::jsonb)
  from (select p.* from public.garden_plants p where p.owner_id = auth.uid() and p.potted_at is null order by p.id desc limit 300) m
  cross join lateral (select public.yard_spot(m.owner_id, m.zone, m.plot) as at) b;
$fn$;
revoke execute on function public.garden_mine() from public, anon;
grant execute on function public.garden_mine() to authenticated;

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
    'reason', case when v_home is null then 'none' end, 'gates', true, 'grows', true, 'each', true, 'replants', true)
    || case when v_home is not null and public.village_gifts_on() then jsonb_build_object('gifts', public.village_gift_counts(v_uid)) else '{}'::jsonb end;
end;
$fn$;
revoke execute on function public.yard_me() from public, anon;
grant execute on function public.yard_me() to authenticated;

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
  v_size   smallint;
  v_knows  smallint;
  v_spots  jsonb;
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
  elsif jsonb_array_length(p_things) > public.yard_most(3)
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
    -- As large as it is, or larger by what is being put up now.
    select greatest(public.yard_size(p_things), coalesce((select y.size from public.village_yards y where y.owner_id = v_uid), 0)) into v_size;
    -- The size this page knows of. What is already there beyond that it has not seen as it is, and must not write over (see the header).
    v_knows := coalesce(public.atelier_num(p_house -> 'size', 0, 3), 0);
    if jsonb_array_length(p_things) > public.yard_most(v_size)
       or exists (select 1 from jsonb_array_elements(public.yard_state(v_uid) -> 'things') with ordinality as x (e, n)
                   where x.n > public.yard_most(v_knows) or (x.e ->> 'd')::numeric > public.yard_deep(v_knows)) then
      v_reason := 'place';
    end if;
  end if;

  if v_reason is null then
    -- Where its places for plants are. A page from before they could be moved says nothing of them: then they stay.
    if coalesce(jsonb_typeof(p_house), 'null') = 'object' and p_house ? 'spots' then
      v_spots := nullif(p_house -> 'spots', 'null'::jsonb);
      if v_spots is not null then
        if public.yard_spots_ok(v_spots, v_size) then
          select jsonb_agg(jsonb_build_array(round((e ->> 0)::numeric, 3), round((e ->> 1)::numeric, 3)) order by n) into v_spots
          from jsonb_array_elements(v_spots) with ordinality as x (e, n);
        else
          v_reason := 'place';
        end if;
      end if;
    else
      select y.spots into v_spots from public.village_yards y where y.owner_id = v_uid;
    end if;
  end if;

  if v_reason is null then
    foreach v_part in array array['roof', 'wall', 'door', 'fence', 'steps', 'gate'] loop
      v_key := p_house ->> v_part;
      if v_part = 'gate' and v_key is null then
        -- A page from before there were gates says nothing of it: then it stays as it is.
        v_key := public.yard_state(v_uid) #>> '{house,gate}';
      elsif v_part = 'gate' and v_key in ('none', 'arch') then
        null;                        -- (both are for nothing)
      elsif v_part in ('fence', 'steps', 'gate') then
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
      -- YARD and SIZES of js/hall-village-plan.js: so wide, and so deep. (What is too far back is not moved to the line, where something else may stand.)
      v_u := public.atelier_num(v_thing -> 'u', -2.4, 2.4);
      v_d := public.atelier_num(v_thing -> 'd', 0, 99);
      v_yaw := public.atelier_num(v_thing -> 'yaw', 0, 3);
      if v_u is null or v_d is null or v_yaw is null or v_d > public.yard_deep(v_size) then
        v_reason := 'place';
        exit;
      end if;
      v_things := v_things || jsonb_build_array(jsonb_build_object('key', v_thing ->> 'key', 'u', v_u, 'd', v_d, 'yaw', floor(v_yaw)::integer));
    end loop;
  end if;

  if v_reason is null then
    insert into public.village_yards as o (owner_id, things, house, size, spots) values (v_uid, v_things, v_house, v_size, v_spots)
    on conflict (owner_id) do update set things = excluded.things, house = excluded.house, size = greatest(o.size, excluded.size), spots = excluded.spots, at = now();
  end if;
  return jsonb_build_object('ok', v_reason is null, 'yard', case when public.yards_on() then public.yard_state(v_uid) end, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.yard_save(jsonb, jsonb) from public, anon;
grant execute on function public.yard_save(jsonb, jsonb) to authenticated;
