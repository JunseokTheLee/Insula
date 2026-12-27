-- area: hall
-- ko: 깜짝 선물 상자 — 전시장에서 20분을 보내면 그림열매 5개, 40분을 보내면 꾸미기 아이템이나 아뜰리에 소품 1개 (하루 한 번씩)
-- en: Surprise boxes — 5 picture fruits after 20 minutes in the hall, something to wear or to furnish after 40, once a day
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that shows the boxes is up. Idempotent: running the whole file again
-- changes nothing that is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_site_settings.sql, supabase_hall.sql   the options, hall_on(), hall_number(), the items
--   0068_christmas.sql       hall_christmas_on()
--   0069_garden_fruits.sql   fruit_change(), garden_fruit_on()
--   0070_atelier.sql, 0099_yards.sql   the things for an atelier, and which of them are for a yard only
--   0101_activity.sql        activity_member()
--   0103_fruit_flow.sql      fruit_flow_kind(), DEFINED ANEW in §4: AFTER RUNNING 0103 AGAIN, RUN THIS FILE AGAIN.
--
-- WHAT IT IS. Whoever has spent stayMinutes in the hall today — its rooms, the
-- garden, the village, ateliers, all together — finds a little box beside their
-- doll: stayFruits picture fruits. After twice as long there is a second one,
-- with something to wear or something for the atelier. That is all for the day,
-- a day in Korea. A box that has been earned waits until it is opened, also
-- tomorrow. Nothing says how much is missing: the page is not told either.
-- It has nothing to do with the points of activity (0101).
--
-- THE TIME IS COUNTED HERE. After about five minutes in which the visitor has
-- really done something the page says so (js/hall-stay.js); how many minutes
-- that is worth, the clock of this server says: as many as have gone by since
-- the last time, five at the most, and none when that was less than four ago.
-- So a second tab, or saying it again and again, makes no day longer. That
-- something has been done nobody but the browser can know; for all a script
-- could get here, that is good enough.
--
-- OPENED ONCE. Opening brings a ticket (a uuid). The same ticket again gets the
-- same answer and nothing more: an answer that was lost costs nobody a box.
--
-- WHO WAITS FOR WHOM. Both functions stand in line 'hall' before anything else,
-- hall_stay_open then in line 'atelier', as hall_treasure (0089, 0099) does.
--
-- IT SWITCHES ITSELF ON: the site option stayGifts, unless an admin has saved it
-- before, "off" included. While it is off, or the picture fruits are, nothing is
-- counted and no box can be opened; those that wait go on waiting.

-- ── 1. What is remembered ───────────────────────────────────────────────
-- minutes: those of `day`. last_at: when they were last added to; it outlives the day.
create table if not exists public.hall_stays (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  day      date not null,
  minutes  integer not null default 0 check (minutes >= 0),
  last_at  timestamptz
);
alter table public.hall_stays enable row level security;
revoke all on public.hall_stays from anon, authenticated;

-- One row a box: that there is one for each of the two and each day is what
-- keeps anybody from getting more. fruits: how many are in the first, as it was
-- when it was earned. kind, item_key, n: what came out of it.
create table if not exists public.hall_stay_boxes (
  user_id    uuid not null references auth.users(id) on delete cascade,
  day        date not null,
  no         smallint not null check (no in (1, 2)),
  fruits     integer not null default 0,
  ticket     uuid,
  opened_at  timestamptz,
  kind       text check (kind in ('fruit', 'item', 'atelier')),
  item_key   text,
  n          integer,
  primary key (user_id, day, no)
);
create unique index if not exists hall_stay_boxes_ticket_key on public.hall_stay_boxes (user_id, ticket) where ticket is not null;
alter table public.hall_stay_boxes enable row level security;
revoke all on public.hall_stay_boxes from anon, authenticated;

-- ── 2. The options, and what is there for somebody ──────────────────────
-- A missing key is a no. With the fruits switched off there would be nothing to
-- put into the first box, nor into the second when somebody has everything.
create or replace function public.stay_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and public.garden_fruit_on() and coalesce(
    (select (s.settings ->> 'stayGifts')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.stay_on() from public, anon, authenticated;

create or replace function public.stay_waiting(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select count(*)::integer from public.hall_stay_boxes b where b.user_id = p_user and b.opened_at is null;
$fn$;
revoke execute on function public.stay_waiting(uuid) from public, anon, authenticated;

-- ── 3. What the page says and asks ──────────────────────────────────────
-- hall_stay(did) → { ok, boxes, all, reason }
--   did     I have been doing something for about five minutes. false: only how things are
--   boxes   so many are waiting for me · all: today brings no more, so there is nothing to say until tomorrow
--   reason  'off' | 'signin' (signing up is not finished)
create or replace function public.hall_stay(p_did boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_today  date := (now() at time zone 'Asia/Seoul')::date;
  v_row    public.hall_stays%rowtype;
  v_most   integer;
  v_fruits integer;
  v_gone   numeric;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.stay_on() then
    return jsonb_build_object('ok', false, 'boxes', 0, 'all', false, 'reason', 'off');
  elsif not public.activity_member(v_uid) then
    return jsonb_build_object('ok', false, 'boxes', 0, 'all', false, 'reason', 'signin');
  end if;
  v_most := round(public.hall_number('stayMinutes', 20, 5, 60))::integer;
  v_fruits := round(public.hall_number('stayFruits', 5, 0, 50))::integer;

  if p_did is true then
    perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
    insert into public.hall_stays (user_id, day) values (v_uid, v_today) on conflict (user_id) do nothing;
    select * into v_row from public.hall_stays s where s.user_id = v_uid for update;
    if v_row.day is distinct from v_today then
      v_row.minutes := 0;
    end if;
    v_gone := case when v_row.last_at is null then 300 else extract(epoch from now() - v_row.last_at) end;
    if v_gone >= 240 then
      update public.hall_stays s
         set day = v_today, minutes = v_row.minutes + least(5, round(v_gone / 60))::integer, last_at = now()
       where s.user_id = v_uid
      returning * into v_row;
      insert into public.hall_stay_boxes (user_id, day, no, fruits)
      select v_uid, v_today, b.no, case b.no when 1 then v_fruits else 0 end
      from (values (1), (2)) as b(no)
      where v_row.minutes >= v_most * b.no and (b.no = 2 or v_fruits > 0)
      on conflict (user_id, day, no) do nothing;
    end if;
  else
    select * into v_row from public.hall_stays s where s.user_id = v_uid;
  end if;

  return jsonb_build_object(
    'ok', true,
    'boxes', public.stay_waiting(v_uid),
    'all', coalesce(v_row.day = v_today and v_row.minutes >= v_most * 2, false),
    'reason', null
  );
end;
$fn$;
revoke execute on function public.hall_stay(boolean) from public, anon;
grant execute on function public.hall_stay(boolean) to authenticated;

-- hall_stay_open(ticket) → { ok, kind, key, n, have, boxes, already, reason }
-- The one that has waited longest. As hall_treasure (0099) answers: kind is
-- 'fruit' (n of them; have: how many I have now), 'item' or 'atelier' (key).
--   boxes   so many are still waiting
--   reason  'none' (there is none) | 'off' | 'signin' | 'error'
create or replace function public.hall_stay_open(p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_box    public.hall_stay_boxes%rowtype;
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
  select * into v_box from public.hall_stay_boxes b where b.user_id = v_uid and b.ticket = p_ticket;
  if v_box.ticket is not null then
    return jsonb_build_object('ok', true, 'kind', v_box.kind, 'key', v_box.item_key, 'n', v_box.n,
      'have', public.fruit_change(v_uid, 0, 'ask'), 'boxes', public.stay_waiting(v_uid), 'already', true, 'reason', null::text);
  end if;

  if p_ticket is null then
    v_reason := 'error';
  elsif not public.stay_on() then
    v_reason := 'off';
  elsif not public.activity_member(v_uid) then
    v_reason := 'signin';
  else
    select * into v_box from public.hall_stay_boxes b
    where b.user_id = v_uid and b.opened_at is null
    order by b.day, b.no
    limit 1
    for update;
    if v_box.user_id is null then
      v_reason := 'none';
    elsif v_box.no = 1 then
      v_kind := 'fruit';
      v_n := greatest(1, v_box.fruits);
    else
      -- By the rules of hall_treasure, fruits left out: one of the two at even
      -- chances, the other when there is nothing (new) of that; ten fruits only
      -- when there is nothing of either.
      v_xmas := public.hall_christmas_on();
      foreach v_kind in array case when random() < 0.5 then array['item', 'atelier'] else array['atelier', 'item'] end loop
        if v_kind = 'item' then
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
        v_kind := 'fruit';
        v_n := 10;
      end if;
    end if;
    if v_reason is null then
      if v_kind = 'fruit' then
        perform public.fruit_change(v_uid, v_n, 'stay');
      end if;
      update public.hall_stay_boxes b
         set ticket = p_ticket, opened_at = now(), kind = v_kind, item_key = v_key, n = v_n
       where b.user_id = v_uid and b.day = v_box.day and b.no = v_box.no;
      -- (Those of the last days stay: they say that the day has had its box, and what a ticket brought.)
      delete from public.hall_stay_boxes b
       where b.user_id = v_uid and b.opened_at < now() - interval '2 days' and b.day < (now() at time zone 'Asia/Seoul')::date - 2;
    end if;
  end if;

  return jsonb_build_object(
    'ok',      v_reason is null,
    'kind',    case when v_reason is null then v_kind end,
    'key',     v_key,
    'n',       case when v_reason is null then v_n else 0 end,
    'have',    public.fruit_change(v_uid, 0, 'ask'),
    'boxes',   public.stay_waiting(v_uid),
    'already', false,
    'reason',  v_reason
  );
end;
$fn$;
revoke execute on function public.hall_stay_open(uuid) from public, anon;
grant execute on function public.hall_stay_open(uuid) to authenticated;

-- ── 4. Its line in the table of picture fruits (admin page) ─────────────
-- As in 0103, with one more word: 'stay'. It is a present: like those it is not
-- among what members earn by playing (admin_fruit_flow stays as it is).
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
      when 'welcome' then 'welcome'              -- 0100
      when 'atelier_gift' then 'atelier'         -- 0070, the first ten
      when 'atelier_sell' then 'sell'            -- 0071
      when 'present' then 'present'              -- 0069
      when 'admin' then 'admin'                  -- 0074
      else 'other' end
  else
    case
      when p_why = 'atelier_buy' then 'buy'      -- 0070, 0099
      when p_why like 'cat\_wear%' then 'catwear' -- 0096: with the thing itself behind a colon
      when p_why = 'gift' then 'gift'            -- 0069, 0091
      else 'other' end
  end;
$fn$;
revoke execute on function public.fruit_flow_kind(text, integer) from public, anon, authenticated;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('stayGifts', true), updated_at = now()
 where id = true and not (settings ? 'stayGifts');
