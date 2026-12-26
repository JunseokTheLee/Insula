-- area: hall
-- ko: 고양이와 산책하기·꾸미기 — 산책 선물, 그림열매로 사는 고양이 옷과 소품 30가지, 아뜰리에의 고양이 물건 6가지
-- en: Walks with your cat and dressing it — presents from walks, 30 things to wear, 6 new things in the atelier
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that has the walks, the clothes and the six things is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- What it is all about, and all its lists: js/hall-cat-plan.js. Asked by
-- js/hall-cat-data.js. Builds on 0095_cats.sql, whose table has the columns for
-- this already, on 0069 (fruit_change) and 0070 (atelier_items, atelier_owned).
--
--   cat_walked()          a walk has ended
--   cat_buy(key)          something to wear, for picture fruits
--   cat_wear(slot, key)   put it on; null takes it off
--
-- NOBODY CAN KNOW whether somebody has really walked. So a walk counts once the
-- cat has been out for a minute by the clock here, and what it brings is small:
-- two fruits or a treat, for the first catWalkGifts of a day. The presents for so
-- many walks in all (§1) come once each, whatever the day. Another walk begins
-- the moment one has counted.
--
-- THEY SWITCH THEMSELVES ON: catWalksEnabled and catWearEnabled, each unless an
-- admin has saved it before, "off" included. TO TAKE IT BACK: switch them off
-- there; everything is kept.

-- ── 1. The lists ────────────────────────────────────────────────────────
-- Those of js/hall-cat-plan.js, written by tools/cat-lists.js. price 0: only as a present.
create or replace function public.cat_wears()
returns table (key text, place text, price integer)
language sql
immutable
security definer
set search_path = public
as $fn$
  select w.key, w.place, w.price from (values
    ('bell', 'neck', 0), ('ribbon', 'neck', 8), ('bowtie', 'neck', 10), ('scarf', 'neck', 12),
    ('garland', 'neck', 14), ('pearls', 'neck', 20), ('citrus', 'neck', 16), ('chime', 'neck', 14),
    ('pendant', 'neck', 18), ('muffler', 'neck', 16), ('tag', 'neck', 0), ('artscarf', 'neck', 0),
    ('beret', 'head', 14), ('straw', 'head', 14), ('wreath', 'head', 16), ('crown', 'head', 40),
    ('tangerine', 'head', 18), ('goggles', 'head', 20), ('santa', 'head', 16), ('bow', 'head', 8),
    ('sprout', 'head', 0), ('mushroom', 'head', 16), ('beewings', 'back', 24), ('angel', 'back', 30),
    ('backpack', 'back', 22), ('cape', 'back', 20), ('raincoat', 'back', 22), ('vest', 'back', 18),
    ('ladybird', 'back', 24), ('fishbag', 'back', 22)
  ) as w (key, place, price);
$fn$;
revoke execute on function public.cat_wears() from public, anon, authenticated;

-- After so many walks in all: something to wear, or a thing for the atelier.
create or replace function public.cat_gifts()
returns table (walks integer, sort text, key text)
language sql
immutable
security definer
set search_path = public
as $fn$
  select g.walks, g.sort, g.key from (values
    (1, 'wear', 'bell'), (3, 'wear', 'tag'), (6, 'thing', 'cat_cushion'), (10, 'wear', 'artscarf'),
    (15, 'thing', 'cat_ball'), (21, 'wear', 'sprout'), (28, 'thing', 'cat_scratcher'), (36, 'wear', 'wreath'),
    (45, 'thing', 'cat_tunnel'), (55, 'wear', 'angel'), (70, 'thing', 'cat_tower'), (90, 'wear', 'crown')
  ) as g (walks, sort, key);
$fn$;
revoke execute on function public.cat_gifts() from public, anon, authenticated;

-- For the atelier (THINGS), bought there with picture fruits like the rest.
insert into public.atelier_items (key, kind, price) values
  ('cat_cushion', 'floor', 14),
  ('cat_ball', 'floor', 7),
  ('cat_rod', 'floor', 9),
  ('cat_tunnel', 'floor', 26),
  ('cat_scratcher', 'floor', 20),
  ('cat_perch', 'wall', 22)
on conflict (key) do update set kind = excluded.kind, price = excluded.price;

-- One of the two options of this file. A missing key is a no.
create or replace function public.cat_may(p_option text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.cats_on() and coalesce(
    (select (s.settings ->> p_option)::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.cat_may(text) from public, anon, authenticated;

-- ── 2. Walks ────────────────────────────────────────────────────────────
-- What the walk that has just been counted brings → { gift, fruits }
--   gift    { wear: key } | { thing: key } | { treat: key } | { fruits: n } | null
--   fruits  how many there are now, or null when that has not changed
create or replace function public.cat_present(p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_sort  text;
  v_key   text;
  v_n     integer := 2;
  v_fruit boolean := public.garden_fruit_on();
  v_xmas  boolean := public.hall_christmas_on();
begin
  select g.sort, g.key into v_sort, v_key
  from public.cat_gifts() g join public.cat_friends f on f.owner_id = p_user and f.walks = g.walks;

  if v_sort = 'wear' then
    update public.cat_friends f set own = f.own || v_key where f.owner_id = p_user and not (v_key = any (f.own));
    if found then
      return jsonb_build_object('gift', jsonb_build_object('wear', v_key), 'fruits', null);
    end if;
    v_n := (select w.price from public.cat_wears() w where w.key = v_key);
  elsif v_sort = 'thing' then
    -- In line with buying, selling and putting up (0070, 0071).
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(p_user::text));
    insert into public.atelier_owned as o (user_id, item_key) values (p_user, v_key)
    on conflict (user_id, item_key) do update set qty = o.qty + 1 where o.qty < 6;
    if found then
      return jsonb_build_object('gift', jsonb_build_object('thing', v_key), 'fruits', null);
    end if;
    v_n := (select i.price from public.atelier_items i where i.key = v_key);
  else
    update public.cat_friends f set day_gifts = f.day_gifts + 1
     where f.owner_id = p_user and f.day_gifts < public.hall_number('catWalkGifts', 2, 0, 20);
    if not found then
      return jsonb_build_object('gift', null, 'fruits', null);
    end if;
    if public.hall_on('hallItemsEnabled') and (not v_fruit or random() < 0.5) then
      select c.key into v_key from public.hall_item_catalog c
      where c.slot = 'cat' and (c.season is null or (c.season = 'xmas' and v_xmas))
      order by random() limit 1;
      insert into public.hall_items_owned (user_id, item_key) values (p_user, v_key)
      on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
      return jsonb_build_object('gift', jsonb_build_object('treat', v_key), 'fruits', null);
    end if;
  end if;

  -- Fruits: today's two, or what a present is worth that is there already.
  if not v_fruit or coalesce(v_n, 0) < 1 then
    return jsonb_build_object('gift', null, 'fruits', null);
  end if;
  return jsonb_build_object('gift', jsonb_build_object('fruits', v_n), 'fruits', public.fruit_change(p_user, v_n, 'cat_walk'));
end;
$fn$;
revoke execute on function public.cat_present(uuid) from public, anon, authenticated;

-- cat_walked() → { ok, cat, reason, learnt, gift, fruits }
--   reason  'kind' | 'trust' | 'room' (it has not moved in) | 'busy' (not out, or not for a minute yet)
-- It stays out. Every walk is counted; for what it learns, three a day.
create or replace function public.cat_walked()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_learnt  text;
  v_today   integer;
  v_more    jsonb := '{}'::jsonb;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not public.cat_may('catWalksEnabled') then
    v_reason := 'off';
  end if;
  if v_reason is null then
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null then
    update public.cat_friends f set walks = f.walks + 1, day_walks = f.day_walks + 1, out_at = now()
     where f.owner_id = v_uid and f.out_at <= now() - interval '60 seconds'
    returning f.day_walks into v_today;
    if v_today is null then
      v_reason := 'busy';
    else
      if v_today <= (public.cat_most() ->> 'walks')::integer then
        v_learnt := public.cat_care(v_uid, 3);
      end if;
      v_more := public.cat_present(v_uid);
    end if;
  end if;
  return v_more || jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason, 'learnt', v_learnt);
end;
$fn$;
revoke execute on function public.cat_walked() from public, anon;
grant execute on function public.cat_walked() to authenticated;

-- ── 3. Clothes ──────────────────────────────────────────────────────────
-- cat_buy(key) → { ok, cat, reason, fruits }   fruits: how many are left
--   reason  'kind' (no cat, or no such thing) | 'trust' | 'room' | 'has' | 'none' (only as a present) | 'fruits' (too few)
create or replace function public.cat_buy(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_price   integer;
  v_left    integer;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not public.cat_may('catWearEnabled') then
    v_reason := 'off';
  end if;
  if v_reason is null then
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null then
    select w.price into v_price from public.cat_wears() w where w.key = p_key;
    if v_price is null then
      v_reason := 'kind';
    elsif exists (select 1 from public.cat_friends f where f.owner_id = v_uid and p_key = any (f.own)) then
      v_reason := 'has';
    elsif v_price = 0 then
      v_reason := 'none';
    else
      v_left := public.fruit_change(v_uid, -v_price, 'cat_wear:' || p_key);
      if v_left is null then
        v_reason := 'fruits';
      else
        update public.cat_friends f set own = f.own || p_key where f.owner_id = v_uid;
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason,
                            'fruits', coalesce(v_left, public.fruit_change(v_uid, 0, 'ask')));
end;
$fn$;
revoke execute on function public.cat_buy(text) from public, anon;
grant execute on function public.cat_buy(text) to authenticated;

-- cat_wear(slot, key) → { ok, cat, reason }   slot 'neck' | 'head' | 'back'
--   reason  'kind' (no cat, or that is not worn there) | 'trust' | 'room' | 'none' (not mine)
create or replace function public.cat_wear(p_slot text, p_key text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not public.cat_may('catWearEnabled') then
    v_reason := 'off';
  end if;
  if v_reason is null then
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null then
    if not coalesce(p_slot in ('neck', 'head', 'back'), false)
       or (p_key is not null and not exists (select 1 from public.cat_wears() w where w.key = p_key and w.place = p_slot)) then
      v_reason := 'kind';
    elsif p_key is not null and not exists (select 1 from public.cat_friends f where f.owner_id = v_uid and p_key = any (f.own)) then
      v_reason := 'none';
    else
      update public.cat_friends f
         set neck = case when p_slot = 'neck' then p_key else f.neck end,
             head = case when p_slot = 'head' then p_key else f.head end,
             back = case when p_slot = 'back' then p_key else f.back end
       where f.owner_id = v_uid;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_wear(text, text) from public, anon;
grant execute on function public.cat_wear(text, text) to authenticated;

-- ── 4. Switch them on ───────────────────────────────────────────────────
-- Each only while nobody has decided about it (see the header).
update public.site_settings
   set settings = jsonb_build_object('catWalksEnabled', true, 'catWearEnabled', true) || settings, updated_at = now()
 where id = true and not (settings ?& array['catWalksEnabled', 'catWearEnabled']);
