-- area: hall
-- ko: 정원 바닷가의 소품 상점과 가구 상점 — 간식·고양이 간식·꾸미기 아이템을 그림열매로 사고팔기, 선물받은 것은 팔 수 없음
-- en: The two shops by the sea: snacks, cat treats and things to wear are bought and sold for fruits; no selling of presents
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after 0135_member_once.sql and after the page that has the
-- shops is up. Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on supabase_hall.sql, 0064_mini_games.sql (tier), 0068_christmas.sql (season), 0069_garden_fruits.sql, 0091_atelier_gifts.sql and
-- 0129_picnic.sql. Asked by js/hall-shops-data.js; what the shops are: js/hall-shops-plan.js. Furniture is bought and sold by atelier_buy and
-- atelier_sell, clothes for a cat by cat_buy, all as before: nothing of that is touched here.
--
--   shop_state() → { ok, goods: { key: [buy, sell, tier] }, gifted: { key: [given, all] }, left, daily, reason }      only reads; guests, too
--             goods    everything that is traded. null instead of a price: not sold there, or not bought there
--             gifted   mine that came as presents: so many of so many. Empty for a guest
--             left     so many fruits may sales still bring me today, of `daily`
--   shop_buy(key, ticket) → { ok, qty, gifted, fruits, left, reason }
--             qty, gifted   of this thing I have now · fruits: in my purse
--             reason   'off' | 'signin' (signing up is not finished) | 'none' (there is no such thing here) | 'has' (one of each to wear) |
--                      'full' (99 of a snack) | 'fruits' (too few) | 'error'
--   shop_sell(key, ticket) → the same and got: what it brought      reason also 'none' (I have none) | 'gift' (all I have were given to me) |
--                      'today' (it would go over the day's limit; nothing is taken)
--             The last one of a thing to wear comes off my doll as well, and the games may give it again (as in hall_gift).
--             PRESSED TWICE: a ticket that has been used says ok once more, and nothing moves. For another thing it is an 'error'.
--
-- WHAT IS TRADED        what has no season: not what is of Christmas or made in the workshop; and never the sprout. Tier 3 is what only the
-- games give: never sold. To wear it brings shopSpecialSell; a snack of tier 3 brings what any snack does.
--
-- PRICES                site options (js/common.js has the same numbers): shopSnackBuy 3, shopSnackSell 1, shopCatBuy 4, shopCatSell 1, shopWearBuy 12,
-- shopWearSell 3 (tier 1), shopFineBuy 24, shopFineSell 6 (tier 2), shopSpecialSell 15, shopSellDaily 20 (in 24 hours). 0: that is not sold, or not
-- bought. What is no number counts as not set. WHATEVER they are set to, the shop pays at most half of what it asks for the same thing: buying and
-- selling can never make fruits.
--
-- NOT FOR FRUITS        hall_items_owned.gifted says how many of the qty came as presents from other members. The functions that take something
-- away (eating, feeding a cat, giving on, the workshop, a picnic) only ever lower qty; a trigger lowers gifted with it, so presents go first. Only
-- selling takes from my own and leaves gifted alone. What arrives through hall_gift is always a given one, so nothing becomes a bought one by going
-- round. What the hall itself gives (games, treasures, the welcome, a walk) is mine. PRESENTS FROM BEFORE this file are taken from
-- hall_presents: so many as came, less what has been given on since, no more than there are. Nobody wrote down what was eaten, so for snacks that is
-- the most it can be; it is done once, when the column is made.
--   hall_give_snack, which has not been asked for since 2026-12-24, put a snack into somebody else's bag without a word in hall_presents:
-- members may not call it any more.
--
-- WHO WAITS FOR WHOM    line 'hall' of the member, then the purse, like everything that touches items (hall_gift, hall_claim_item, garden_pick).
-- 'atelier' is never asked for, and whoever is in that line never asks for 'hall' afterwards.
--
-- shop_sales            for the tickets and the day's limit, two days long; each trade sweeps out what is older, a few of other members' as well.
--
-- DEFINED AGAIN HERE, each from its newest version
--   hall_gift         0091: gifted            fruit_flow_kind   0129: 'shopbuy', 'shopsell'            join_kind   0129: 'shop'
-- AFTER RUNNING ANY OF 0066, 0087, 0090, 0091, 0097, 0103, 0114, 0127, 0128 OR 0129 AGAIN, RUN THIS FILE AGAIN. (Some of them need others after them
-- first; this one comes last.)
--
-- IT SWITCHES ITSELF ON: the site options shopsEnabled and shopsOnly (buying and selling at the shops only: the page sees to that), each unless an admin
-- has saved it before, "off" included. A missing key is a no. hallEnabled, gardenEnabled and gardenFruitEnabled have to be on as well.
-- TO TAKE IT BACK: switch it off there; everybody keeps what they have.

-- ── 1. What came as a present ───────────────────────────────────────────
do $do$
begin
  if not exists (select 1 from information_schema.columns
                 where table_schema = 'public' and table_name = 'hall_items_owned' and column_name = 'gifted') then
    alter table public.hall_items_owned add column gifted integer not null default 0;
    -- (Only now, see the header.)
    update public.hall_items_owned o
       set gifted = least(o.qty, greatest(0, g.came - (
             select count(*) from public.hall_presents w
             where w.from_id = o.user_id and w.item_key = o.item_key and w.at > g.first_at)::integer))
      from (select p.to_id, p.item_key, count(*)::integer as came, min(p.at) as first_at
            from public.hall_presents p group by 1, 2) g
     where g.to_id = o.user_id and g.item_key = o.item_key and o.qty > 0;
  end if;
end;
$do$;
alter table public.hall_items_owned drop constraint if exists hall_items_owned_gifted_check;
alter table public.hall_items_owned add constraint hall_items_owned_gifted_check check (gifted between 0 and qty);

-- Whoever lowers qty need not know of gifted: presents go first. It never leaves 0 … qty.
create or replace function public.hall_items_gifted()
returns trigger
language plpgsql
set search_path = public
as $fn$
begin
  if new.qty < old.qty and new.gifted = old.gifted then
    new.gifted := old.gifted - (old.qty - new.qty);
  end if;
  new.gifted := greatest(0, least(new.gifted, new.qty));
  return new;
end;
$fn$;
revoke execute on function public.hall_items_gifted() from public, anon, authenticated;
drop trigger if exists hall_items_gifted on public.hall_items_owned;
create trigger hall_items_gifted
  before update on public.hall_items_owned
  for each row
  execute function public.hall_items_gifted();

revoke execute on function public.hall_give_snack(uuid, text, boolean) from public, anon, authenticated;

-- As in 0091, and: gifted.
drop function if exists public.hall_gift(uuid, text, boolean);
create or replace function public.hall_gift(p_to uuid, p_key text, p_room boolean default false, p_atelier boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_atelier boolean := coalesce(p_atelier, false);
  v_room   boolean := coalesce(p_room, false) and not v_atelier;
  v_slot   text;
  v_have   integer;
  v_left   integer;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  -- hall_on() takes a missing key for "on"; this option is off by default
  -- (SITE_SETTING_DEFAULTS in js/common.js), so it is read here.
  if not (public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')
          and coalesce((select (s.settings ->> 'hallGiftEnabled')::boolean
                        from public.site_settings s where s.id = true), false)
          and (not v_atelier or public.atelier_gifts_on())) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'off');
  end if;
  if p_to = v_uid then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'own');
  end if;
  if v_atelier and not public.atelier_may(p_to, v_uid) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'closed');
  end if;
  if p_to is null
     or (select count(*) from public.profiles p
         where p.id in (v_uid, p_to) and btrim(coalesce(p.username, '')) <> '') < 2
     or public.hall_blocked(v_uid, p_to)
     or (v_room and (
       select count(*) from public.mosaic_submissions s
       where s.author_id = p_to and s.parent_id is null and s.is_public and coalesce(s.image_url, '') <> ''
     ) < public.hall_number('hallArtistRoomMin', 3, 1, 1000000)) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'error');
  end if;

  -- Both visitors' things change. The two locks of hall_give_snack in the same
  -- order, so that two people giving to each other at once do not wait for one
  -- another for ever.
  perform pg_advisory_xact_lock(hashtext('hall'), least(hashtext(v_uid::text), hashtext(p_to::text)));
  perform pg_advisory_xact_lock(hashtext('hall'), greatest(hashtext(v_uid::text), hashtext(p_to::text)));

  -- Everything is decided before anything is written.
  select c.slot, o.qty into v_slot, v_have
  from public.hall_item_catalog c
  join public.hall_items_owned o on o.item_key = c.key and o.user_id = v_uid and o.qty > 0
  where c.key = p_key and c.key <> 'sprout';

  if (select count(*) from public.hall_presents g
      where g.from_id = v_uid and g.at > now() - interval '1 minute') >= 6
     or (select count(*) from public.hall_presents g
         where g.from_id = v_uid and g.at > now() - interval '24 hours') >= 30 then
    v_reason := 'many';
  elsif v_slot is null then
    v_reason := 'none';
  elsif v_slot not in ('snack', 'cat') and exists (
    select 1 from public.hall_items_owned o where o.user_id = p_to and o.item_key = p_key and o.qty > 0
  ) then
    v_reason := 'has';
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', v_reason);
  end if;

  v_left := v_have - 1;
  if v_left = 0 and v_slot not in ('snack', 'cat') then
    -- Given away for good, so the games may give it again: hall_claim_item
    -- passes over whatever there is a row for. And nobody goes on wearing what
    -- is no longer theirs; without a hat the sprout shows.
    delete from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
    update public.hall_characters c
       set head = case when c.head = p_key then 'sprout' else c.head end,
           face = nullif(c.face, p_key),
           neck = nullif(c.neck, p_key),
           places = (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
                     from jsonb_each_text(c.places) e where e.value <> p_key)
     where c.user_id = v_uid
       and (p_key in (c.head, c.face, c.neck)
            or exists (select 1 from jsonb_each_text(c.places) e where e.value = p_key));
  else
    -- (A snack that is used up keeps its row with 0, as when it is eaten.)
    update public.hall_items_owned o set qty = v_left where o.user_id = v_uid and o.item_key = p_key;
  end if;
  -- (gifted. On my side the trigger of section 1 has let what came to me as a present go first.)
  insert into public.hall_items_owned as o (user_id, item_key, gifted) values (p_to, p_key, 1)
  on conflict (user_id, item_key) do update set qty = o.qty + 1, gifted = o.gifted + 1;
  insert into public.hall_presents (to_id, from_id, item_key, by_room, by_atelier) values (p_to, v_uid, p_key, v_room, v_atelier);

  -- Somebody close by sees it happen. An artist, or whose atelier it is, is told, but once in ten
  -- minutes by the same visitor, however many things they put into the box.
  if (v_room or v_atelier) and not exists (
    select 1 from public.notifications n
    where n.recipient_id = p_to and n.actor_id = v_uid and n.type = 'present'
      and n.created_at > now() - interval '10 minutes'
  ) then
    insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
    values (p_to, v_uid, 'present', null, case when v_atelier then 'atelier:' else '' end || p_key);
  end if;

  return jsonb_build_object('ok', true, 'left', v_left, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_gift(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.hall_gift(uuid, text, boolean, boolean) to authenticated;

-- ── 2. The trades of the last two days ──────────────────────────────────
create table if not exists public.shop_sales (
  user_id   uuid not null references auth.users(id) on delete cascade,
  ticket    uuid not null,
  sold      boolean not null,
  item_key  text not null references public.hall_item_catalog(key),
  fruits    integer not null check (fruits > 0),
  at        timestamptz not null default now(),
  primary key (user_id, ticket)
);
alter table public.shop_sales enable row level security;
revoke all on public.shop_sales from anon, authenticated;
create index if not exists shop_sales_at_idx on public.shop_sales (at);

-- ── 3. The options, the prices ──────────────────────────────────────────
-- (hall_on() takes a missing key for "on"; the options that begin switched off are read here.)
create or replace function public.shops_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and public.garden_fruit_on() and coalesce(
    (select s.settings -> 'shopsEnabled' = 'true'::jsonb from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.shops_on() from public, anon, authenticated;

-- A whole number of the site options, 0 … 1000. (Not hall_number(): words in there must not stop the shop.)
create or replace function public.shop_number(p_key text, p_default integer)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(
    (select case when jsonb_typeof(s.settings -> p_key) = 'number'
                 then floor(least(1000, greatest(0, (s.settings ->> p_key)::numeric)))::integer end
     from public.site_settings s where s.id = true),
    p_default);
$fn$;
revoke execute on function public.shop_number(text, integer) from public, anon, authenticated;

-- Everything that is traded and what it costs. p_key: only that one.
create or replace function public.shop_goods(p_key text default null)
returns table (key text, wear boolean, tier integer, buy integer, sell integer)
language sql
stable
security definer
set search_path = public
as $fn$
  with n as materialized (
    select public.shop_number('shopSnackBuy', 3) as snack_buy, public.shop_number('shopSnackSell', 1) as snack_sell,
           public.shop_number('shopCatBuy', 4)   as cat_buy,   public.shop_number('shopCatSell', 1)   as cat_sell,
           public.shop_number('shopWearBuy', 12) as wear_buy,  public.shop_number('shopWearSell', 3)  as wear_sell,
           public.shop_number('shopFineBuy', 24) as fine_buy,  public.shop_number('shopFineSell', 6)  as fine_sell,
           public.shop_number('shopSpecialSell', 15) as special_sell
  ), t as (
    -- asks: what one of its kind costs, also where this very thing is not sold.
    select c.key, c.slot not in ('snack', 'cat') as wear, c.tier::integer as tier,
           case when c.slot = 'snack' then n.snack_buy when c.slot = 'cat' then n.cat_buy
                when c.tier >= 3 then 0 when c.tier = 2 then n.fine_buy else n.wear_buy end as asks,
           case when c.slot = 'snack' then n.snack_sell when c.slot = 'cat' then n.cat_sell
                when c.tier >= 3 then n.special_sell when c.tier = 2 then n.fine_sell else n.wear_sell end as pays
    from public.hall_item_catalog c cross join n
    where c.season is null and c.key <> 'sprout' and (p_key is null or c.key = p_key)
  )
  select t.key, t.wear, t.tier,
         case when t.tier < 3 then nullif(t.asks, 0) end,
         nullif(case when t.asks > 0 then least(t.pays, t.asks / 2) else t.pays end, 0)
  from t;
$fn$;
revoke execute on function public.shop_goods(text) from public, anon, authenticated;

create or replace function public.shop_left(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select greatest(0, public.shop_number('shopSellDaily', 20) - coalesce((
    select sum(b.fruits) from public.shop_sales b
    where b.user_id = p_user and b.sold and b.at > now() - interval '24 hours'), 0))::integer;
$fn$;
revoke execute on function public.shop_left(uuid) from public, anon, authenticated;

-- ── 4. What there is ────────────────────────────────────────────────────
create or replace function public.shop_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if not public.shops_on() then
    return jsonb_build_object('ok', false, 'goods', '{}'::jsonb, 'gifted', '{}'::jsonb, 'left', 0, 'daily', 0, 'reason', 'off');
  end if;
  return jsonb_build_object(
    'ok',     true,
    'goods',  (select coalesce(jsonb_object_agg(g.key, jsonb_build_array(g.buy, g.sell, g.tier)), '{}'::jsonb) from public.shop_goods() g),
    'gifted', (select coalesce(jsonb_object_agg(o.item_key, jsonb_build_array(o.gifted, o.qty)), '{}'::jsonb)
               from public.hall_items_owned o where o.user_id = v_uid and o.gifted > 0),
    'left',   public.shop_left(v_uid),
    'daily',  public.shop_number('shopSellDaily', 20),
    'reason', null);
end;
$fn$;
revoke execute on function public.shop_state() from public;
grant execute on function public.shop_state() to anon, authenticated;

-- ── 5. Buying and selling ───────────────────────────────────────────────
-- Both ways, for the two below only.
create or replace function public.shop_trade(p_key text, p_ticket uuid, p_sold boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_good   record;
  v_was    public.shop_sales%rowtype;
  v_qty    integer := 0;
  v_gifted integer := 0;
  v_got    integer := 0;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.shops_on() then
    v_reason := 'off';
  elsif p_ticket is null or p_key is null then
    v_reason := 'error';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  else
    -- Two devices, or two presses: one after the other. From here on nobody else changes what I have.
    perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
    select * into v_was from public.shop_sales b where b.user_id = v_uid and b.ticket = p_ticket;
    select * into v_good from public.shop_goods(p_key);
    select o.qty, o.gifted into v_qty, v_gifted from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
    v_qty := coalesce(v_qty, 0);
    v_gifted := coalesce(v_gifted, 0);

    if v_was.ticket is not null then
      -- Done already: the answer had been lost on its way.
      if v_was.item_key = p_key and v_was.sold = p_sold then
        v_got := v_was.fruits;
      else
        v_reason := 'error';
      end if;
    elsif v_good.key is null or (case when p_sold then v_good.sell else v_good.buy end) is null then
      v_reason := 'none';
    elsif not p_sold then
      if v_good.wear and v_qty > 0 then
        v_reason := 'has';
      elsif v_qty >= 99 then
        v_reason := 'full';
      elsif public.fruit_change(v_uid, -v_good.buy, 'shop_buy') is null then
        v_reason := 'fruits';
      else
        v_got := v_good.buy;
        insert into public.hall_items_owned as o (user_id, item_key) values (v_uid, p_key)
        on conflict (user_id, item_key) do update set qty = o.qty + 1;
      end if;
    elsif v_qty < 1 then
      v_reason := 'none';
    elsif v_gifted >= v_qty then
      v_reason := 'gift';
    elsif public.shop_left(v_uid) < v_good.sell then
      v_reason := 'today';
    else
      v_got := v_good.sell;
      if v_qty = 1 and v_good.wear then
        -- Gone for good, as when it is given away (hall_gift).
        delete from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
        update public.hall_characters c
           set head = case when c.head = p_key then 'sprout' else c.head end,
               face = nullif(c.face, p_key),
               neck = nullif(c.neck, p_key),
               places = (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
                         from jsonb_each_text(c.places) e where e.value <> p_key)
         where c.user_id = v_uid
           and (p_key in (c.head, c.face, c.neck)
                or exists (select 1 from jsonb_each_text(c.places) e where e.value = p_key));
      else
        update public.hall_items_owned o set qty = o.qty - 1 where o.user_id = v_uid and o.item_key = p_key;
        -- From my own: the trigger has just let a present go.
        update public.hall_items_owned o set gifted = v_gifted where o.user_id = v_uid and o.item_key = p_key;
      end if;
      perform public.fruit_change(v_uid, v_good.sell, 'shop_sell');
    end if;

    if v_reason is null and v_was.ticket is null then
      delete from public.shop_sales b where b.user_id = v_uid and b.at < now() - interval '2 days';
      -- (Of those who do not come back. Whoever is at it just now is passed over.)
      delete from public.shop_sales b where (b.user_id, b.ticket) in (
        select o.user_id, o.ticket from public.shop_sales o
        where o.at < now() - interval '2 days' order by o.at limit 50 for update skip locked);
      insert into public.shop_sales (user_id, ticket, sold, item_key, fruits) values (v_uid, p_ticket, p_sold, p_key, v_got);
    end if;
    select coalesce(max(o.qty), 0), coalesce(max(o.gifted), 0) into v_qty, v_gifted
    from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
  end if;
  return jsonb_build_object(
    'ok',     v_reason is null,
    'qty',    v_qty,
    'gifted', v_gifted,
    'fruits', public.fruit_change(v_uid, 0, 'ask'),
    'got',    case when p_sold and v_reason is null then v_got else 0 end,
    'left',   public.shop_left(v_uid),
    'reason', v_reason);
end;
$fn$;
revoke execute on function public.shop_trade(text, uuid, boolean) from public, anon, authenticated;

create or replace function public.shop_buy(p_key text, p_ticket uuid)
returns jsonb
language sql
security definer
set search_path = public
as $fn$
  select public.shop_trade(p_key, p_ticket, false);
$fn$;
revoke execute on function public.shop_buy(text, uuid) from public, anon;
grant execute on function public.shop_buy(text, uuid) to authenticated;

create or replace function public.shop_sell(p_key text, p_ticket uuid)
returns jsonb
language sql
security definer
set search_path = public
as $fn$
  select public.shop_trade(p_key, p_ticket, true);
$fn$;
revoke execute on function public.shop_sell(text, uuid) from public, anon;
grant execute on function public.shop_sell(text, uuid) to authenticated;

-- ── 6. The two lists ────────────────────────────────────────────────────
-- As in 0129, with 'shopbuy' and 'shopsell' (their names are rows of the admin pages: data-flow).
create or replace function public.fruit_flow_kind(p_why text, p_by integer)
returns text
language sql
immutable
set search_path = public
as $fn$
  select case when p_by > 0 then
    case p_why
      when 'pick' then 'pick'                    -- 0069
      when 'mini' then 'game'                    -- 0071, 0075
      when 'treasure' then 'treasure'            -- 0089
      when 'cat_walk' then 'walk'                -- 0096
      when 'level' then 'level'                  -- 0101
      when 'stay' then 'stay'                    -- 0114
      when 'folk_gift' then 'folk'               -- 0127
      when 'welcome' then 'welcome'              -- 0100
      when 'atelier_gift' then 'atelier'         -- 0070, the first ten
      when 'atelier_sell' then 'sell'            -- 0071
      when 'shop_sell' then 'shopsell'           -- 0136
      when 'present' then 'present'              -- 0069
      when 'admin' then 'admin'                  -- 0074
      else 'other' end
  else
    case
      when p_why = 'atelier_buy' then 'buy'      -- 0070, 0099
      when p_why = 'shop_buy' then 'shopbuy'     -- 0136
      when p_why like 'cat\_wear%' then 'catwear' -- 0096: with the thing itself behind a colon
      when p_why = 'workshop' then 'workshop'    -- 0128, a cake
      when p_why = 'lunch' then 'lunch'          -- 0129
      when p_why = 'gift' then 'gift'            -- 0069, 0091
      else 'other' end
  end;
$fn$;
revoke execute on function public.fruit_flow_kind(text, integer) from public, anon, authenticated;

-- As in 0129 (KINDS in js/guest.js), with one more word: 'shop'.
create or replace function public.join_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select coalesce(p_kind in ('top', 'other', 'game', 'inapp', 'hello', 'flower', 'view', 'garden', 'atelier', 'polaroid',
                             'letter', 'look', 'present', 'snack', 'cat', 'items', 'photo', 'lot', 'claim', 'make', 'picnic', 'shop'), false);
$fn$;
revoke execute on function public.join_kind(text) from public, anon, authenticated;

-- ── 7. Switch it on ─────────────────────────────────────────────────────
-- Each only while nobody has decided about it (see the header): what is there already wins.
update public.site_settings
   set settings = '{"shopsEnabled": true, "shopsOnly": true}'::jsonb || settings, updated_at = now()
 where id = true and not (settings ?& array['shopsEnabled', 'shopsOnly']);
