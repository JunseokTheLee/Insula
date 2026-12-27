-- area: hall
-- ko: 입구 꾸미기 — 마을의 내 집 입구를 없애거나 꽃 아치·나무 대문·정낭·돌하르방·등불 기둥으로 바꾸기
-- en: The way into one's yard — nothing at all, the arch of flowers, a wooden gate, a jeongnang, stone grandfathers or lamps
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0110_village_gifts.sql and after the page that shows them is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- js/hall-yard-plan.js says what a yard is. Its house has one more word now:
--
--     gate   'none' and 'arch' are for nothing; else something of the new kind
--            'gate' that one owns, got once for fruits like a fence. Not there:
--            nobody has chosen yet, and only I see the arch before my house
--
-- Defined again here, each as it is in the newest file but for the gate:
--   yard_state, atelier_buy          as in 0099_yards.sql
--   yard_count, yard_me, yard_save   as in 0110_village_gifts.sql. atelier_save and atelier_sell
--                                    ask yard_count, so nothing had to be changed there
-- WHEN 0110 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT. 0099 cannot be run again
-- any more: its list of the kinds of things there are knows no gates, and says so.
--
-- yard_me also answers `gates`: true. By this the page knows that there is
-- something to choose (js/hall-yard-data.js); before, it says nothing of it.
--
-- NO GATE IS EVER FOUND OR GIVEN: hall_treasure (0099) and hall_stay_open (0114)
-- give things of 1 to 20 fruits only. So each costs more than that. KEEP IT SO,
-- or leave the kind out there as they leave out fences.
--
-- NO OPTION OF ITS OWN: it belongs to yardEnabled. TO TAKE IT BACK: a new
-- file with these five functions as they are in 0099 and 0110. Nobody's gate is
-- lost by that, it is only not asked for any more.

-- ── 1. The things there are ─────────────────────────────────────────────
alter table public.atelier_items drop constraint if exists atelier_items_kind_check;
alter table public.atelier_items add constraint atelier_items_kind_check
  check (kind in ('floor', 'wall', 'rug', 'paper', 'boards', 'yard', 'fence', 'steps', 'gate'));

insert into public.atelier_items (key, kind, price) values
  ('gate_wood',      'gate', 32),
  ('gate_jeongnang', 'gate', 28),
  ('gate_hareubang', 'gate', 40),
  ('gate_lamps',     'gate', 36)
on conflict (key) do update set kind = excluded.kind, price = excluded.price;

-- ── 2. What stands there ────────────────────────────────────────────────
-- What is not owned any more is not there; "none" and "arch" nobody owns.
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
        where h.part not in ('fence', 'steps', 'gate') or (h.part = 'gate' and h.key in ('none', 'arch')) or public.atelier_has(p_user, h.key) > 0
      ), '{}'::jsonb) as house
    from public.village_yards y where y.owner_id = p_user
  ) s;
$fn$;
revoke execute on function public.yard_state(uuid) from public, anon, authenticated;

create or replace function public.yard_count(p_yard jsonb, p_key text)
returns integer
language sql
immutable
set search_path = public
as $fn$
  select ((select count(*) from jsonb_array_elements(coalesce(p_yard -> 'things', '[]'::jsonb)) e where e ->> 'key' = p_key)
    + case when p_key in (p_yard #>> '{house,fence}', p_yard #>> '{house,steps}', p_yard #>> '{house,gate}') then 1 else 0 end
    + coalesce((p_yard -> 'gifts' ->> p_key)::integer, 0))::integer;
$fn$;
revoke execute on function public.yard_count(jsonb, text) from public, anon, authenticated;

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
    'reason', case when v_home is null then 'none' end, 'gates', true)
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

-- ── 4. Getting one ──────────────────────────────────────────────────────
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
      if v_item.key is null or (v_item.kind in ('yard', 'fence', 'steps', 'gate') and not public.yards_on()) then
        v_reason := 'none';
      elsif v_item.price = 0
            or public.atelier_has(v_uid, p_key) >= (case when v_item.kind in ('paper', 'boards', 'fence', 'steps', 'gate') then 1 else 6 end) then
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
