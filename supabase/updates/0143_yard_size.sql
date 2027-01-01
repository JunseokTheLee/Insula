-- area: hall
-- ko: 마당이 넓어지기 — 마을의 내 집 마당이 꾸민 소품의 가짓수에 따라 뒤로 세 번 넓어지고 줄어들지 않음
-- en: Yards grow - with more kinds of things put up, the yard of one's house in the village reaches further back
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0142_drawings.sql and after the page that shows larger yards is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- js/hall-yard-plan.js, "IT GROWS", says what this is, and SIZES of
-- js/hall-village-plan.js how large: yard_size, yard_deep and yard_most below are
-- the same numbers. WHOEVER CHANGES ONE CHANGES THE OTHER.
--
--     size   so deep (m)   from so many kinds   so many things
--      0        4.9               0                  12
--      1        6.3               6                  16
--      2        7.7              10                  20
--      3        9.2              15                  26
--
-- Kinds are different things, each counted once; fence, stepping stones and way in are not among them.
--
-- village_yards.size is what has been reached. Only yard_save changes it, and only
-- to something larger. Everybody who has a yard already gets what the things in it
-- are worth; nothing else of theirs is touched, and a second run only ever raises it.
--
-- A PAGE FROM BEFORE. It knows nothing of sizes: what stands further back it draws
-- at the old line, and of more than twelve things it knows the first twelve. Would
-- it save that, the others were gone. So a page says with the house which size it
-- knows of ({ size }, js/hall-yard-data.js; 0116 and older pass over it), and if
-- more is there than one can see with that, the answer is 'place', with the yard
-- as it is, and nothing is written. All else a page from before saves as ever.
--
-- Defined again here, each as in 0116_yard_gate.sql but for the size:
--   yard_state   also `size`, and so whatever gives a yard: village(), yard_me,
--                yard_save. A yard that is empty but has grown is no longer null
--   yard_me      also `grows`: true. By this the page knows of it
--   yard_save    makes it larger, and measures places and numbers by it
-- WHEN 0110 OR 0116 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT. (Nobody's size is lost until then.)
-- atelier_save, atelier_sell, village_gift and furniture_gift only count what
-- stands in a yard (yard_count), and photos have no measure of it: nothing to change there.
--
-- LOCKS as before: the member's own line ('atelier', member), then their row.
-- NO OPTION OF ITS OWN: it belongs to yardEnabled. TO TAKE IT BACK: a new file with
-- the three functions as they are in 0116. What stands beyond the old line stays
-- there, and can be saved again only once it has been moved.

-- ── 1. How large ────────────────────────────────────────────────────────
alter table public.village_yards add column if not exists size smallint not null default 0 check (size between 0 and 3);

create or replace function public.yard_size(p_things jsonb)
returns smallint
language sql
immutable
set search_path = public
as $fn$
  select (case when k.n >= 15 then 3 when k.n >= 10 then 2 when k.n >= 6 then 1 else 0 end)::smallint
  from (select count(distinct e ->> 'key') as n from jsonb_array_elements(coalesce(p_things, '[]'::jsonb)) e) k;
$fn$;
revoke execute on function public.yard_size(jsonb) from public, anon, authenticated;

create or replace function public.yard_deep(p_size integer)
returns numeric
language sql
immutable
set search_path = public
as $fn$
  select (array[4.9, 6.3, 7.7, 9.2])[p_size + 1];
$fn$;
revoke execute on function public.yard_deep(integer) from public, anon, authenticated;

create or replace function public.yard_most(p_size integer)
returns integer
language sql
immutable
set search_path = public
as $fn$
  select (array[12, 16, 20, 26])[p_size + 1];
$fn$;
revoke execute on function public.yard_most(integer) from public, anon, authenticated;

-- ── 2. What stands there ────────────────────────────────────────────────
-- What is not owned any more is not there; "none" and "arch" nobody owns.
create or replace function public.yard_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select case when s.things <> '[]'::jsonb or s.house <> '{}'::jsonb or s.size > 0 then jsonb_build_object('things', s.things, 'house', s.house, 'size', s.size) end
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
      y.size
    from public.village_yards y where y.owner_id = p_user
  ) s;
$fn$;
revoke execute on function public.yard_state(uuid) from public, anon, authenticated;

-- Those there are. (What is not theirs any more does not count.)
update public.village_yards y
   set size = public.yard_size(public.yard_state(y.owner_id) -> 'things')
 where y.size < public.yard_size(public.yard_state(y.owner_id) -> 'things');

-- ── 3. Mine ─────────────────────────────────────────────────────────────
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
    'reason', case when v_home is null then 'none' end, 'gates', true, 'grows', true)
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
    insert into public.village_yards as o (owner_id, things, house, size) values (v_uid, v_things, v_house, v_size)
    on conflict (owner_id) do update set things = excluded.things, house = excluded.house, size = greatest(o.size, excluded.size), at = now();
  end if;
  return jsonb_build_object('ok', v_reason is null, 'yard', case when public.yards_on() then public.yard_state(v_uid) end, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.yard_save(jsonb, jsonb) from public, anon;
grant execute on function public.yard_save(jsonb, jsonb) to authenticated;
