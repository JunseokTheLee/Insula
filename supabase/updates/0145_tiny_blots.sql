-- area: hall
-- ko: 꼬마 얼룩 — 정원과 마을에 가끔 나타나는 작은 얼룩을 물총으로 알록달록하게 만들면 그림열매 1~3개(하루 10개까지)
-- en: Tiny blots stray about the garden and villages; colored with a squirter they leave 1 to 3 picture fruits (10 a day)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0140_monster.sql. Idempotent: running the whole file again changes nothing that is
-- there. What it all is: js/hall-blot-plan.js. Asked by js/hall-blot-data.js. Until it
-- has been applied there are no tiny blots, and nothing is asked.
--
-- Needs, applied before:
--   supabase_hall.sql                           hall_on, hall_number
--   0063_garden.sql, 0113_garden_pots.sql       garden_on, garden_zones
--   0069_garden_fruits.sql                      garden_fruit_on, fruit_wallets, fruit_change
--   0093_village.sql                            village_on, village_count
--   0140_monster.sql                            monster_member (signing up is finished), the newest fruit_flow_kind before this one
--
-- WHERE AND WHEN THEY ARE is worked out by every page from the clock alone. The database is
-- only told that a member has caught the one of a zone, a lane and a turn, and decides what it is worth:
--   blot_kind   as kindOf of js/hall-blot-plan.js, to the number. Change both or neither
--   blot_turn   as turnAt there
-- Whether one has come at all in that turn (four in five do), and whether the page was quick enough, is
-- not looked at: a browser could say whatever it likes about it. What that could bring is bounded by blotsDaily.
--
-- blot_catch(zone, lane, turn)   → { ok, reason, fruits, have, wait }       members only
--   ok true    fruits: what this one has brought, 0 with reason 'daily' (those of today have all been given; the last one
--              may bring fewer than it is worth) · have: all I have now
--   ok false   'signin'  signing up is not finished
--              'off'     there are none, or no fruits for them just now (blotsEnabled, the garden or its fruits are off, blotsDaily is 0)
--              'gone'    there is no such zone or lane, or its turn is neither the one of now nor the one before
--              'soon'    less than GAP (4 s) after my last one: ask again in `wait` seconds
--   The same one again: the same answer, whatever the options say by then, and nothing is given twice. One member's catches go one after the other (a lock for each member), so
--   neither a second press nor two tabs in the same moment bring more.
--
-- DEFINED AGAIN HERE: fruit_flow_kind (0140), with one more word: 'blot'. If one of 0103, 0114, 0118, 0119, 0127, 0128, 0129, 0136, 0139
-- or 0140 is ever run again, run this one after it.
--
-- IT SWITCHES ITSELF ON: the site option blotsEnabled, unless an admin has decided about it before. The
-- other numbers have the defaults of js/common.js. TO TAKE IT BACK: switch it off on the admin page.

-- ── 1. What is remembered ───────────────────────────────────────────────
-- One row for each that a member has caught. Nobody is shown them or how many there are. Those
-- older than two days go with that member's next catch.
create table if not exists public.blot_catches (
  user_id  uuid not null references auth.users(id) on delete cascade,
  zone     integer not null,
  lane     integer not null,
  turn     integer not null,
  kind     text not null check (kind in ('slow', 'bouncy', 'gold')),
  fruits   integer not null check (fruits between 0 and 3),
  at       timestamptz not null default clock_timestamp(),
  primary key (user_id, zone, lane, turn)
);
create index if not exists blot_catches_user_at_idx on public.blot_catches (user_id, at);
alter table public.blot_catches enable row level security;
revoke all on public.blot_catches from anon, authenticated;

-- ── 2. Small helpers, for the function below only ───────────────────────
-- A missing key is a no.
create or replace function public.blots_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_on() and coalesce(
    (select (s.settings ->> 'blotsEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.blots_on() from public, anon, authenticated;

-- bigint: turn * 7919 is more than an integer holds.
create or replace function public.blot_kind(p_zone integer, p_lane integer, p_turn integer, p_gold integer)
returns text
language sql
immutable
set search_path = public
as $fn$
  select case when l.n < p_gold then 'gold' when l.n < p_gold + 30 then 'bouncy' else 'slow' end
  from (select (((p_turn % 1000003)::bigint * 7919 + p_lane::bigint * 104729 + p_zone::bigint * 1299709) % 9973) % 100 as n) l;
$fn$;
revoke execute on function public.blot_kind(integer, integer, integer, integer) from public, anon, authenticated;

-- 240 s a turn, each lane 79 s later than the one before.
create or replace function public.blot_turn(p_lane integer, p_at timestamptz)
returns integer
language sql
immutable
set search_path = public
as $fn$
  select floor((extract(epoch from p_at)::numeric - p_lane * 79) / 240)::integer;
$fn$;
revoke execute on function public.blot_turn(integer, timestamptz) from public, anon, authenticated;

-- ── 3. A catch ──────────────────────────────────────────────────────────
create or replace function public.blot_catch(p_zone integer, p_lane integer, p_turn integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  c_gap    constant interval := interval '4 seconds';     -- GAP
  v_uid    uuid := auth.uid();
  v_now    timestamptz;
  v_last   timestamptz;
  v_daily  integer;
  v_kind   text;
  v_fruits integer;
  v_have   integer;
begin
  if not public.monster_member(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  perform pg_advisory_xact_lock(hashtext('blot'), hashtext(v_uid::text));
  v_now := clock_timestamp();                             -- (now() is from before the wait for the lock)

  select b.fruits into v_fruits from public.blot_catches b
   where b.user_id = v_uid and b.zone = p_zone and b.lane = p_lane and b.turn = p_turn;
  if not found then
    v_daily := round(public.hall_number('blotsDaily', 10, 0, 100))::integer;
    if not public.blots_on() or not public.garden_fruit_on() or v_daily = 0 then
      return jsonb_build_object('ok', false, 'reason', 'off');
    end if;
    -- coalesce: with a null in it, it is no such one.
    if not coalesce(
      (p_zone between 1 and public.garden_zones() or (p_zone between 101 and 100 + public.village_count() and public.village_on()))
      and p_lane >= 0 and p_lane < round(public.hall_number('blotsMost', 3, 0, 5))
      and p_turn between public.blot_turn(p_lane, v_now) - 1 and public.blot_turn(p_lane, v_now), false) then
      return jsonb_build_object('ok', false, 'reason', 'gone');
    end if;
    select max(b.at) into v_last from public.blot_catches b where b.user_id = v_uid;
    if v_last > v_now - c_gap then
      return jsonb_build_object('ok', false, 'reason', 'soon', 'wait', ceil(extract(epoch from v_last + c_gap - v_now) * 10) / 10);
    end if;

    delete from public.blot_catches b where b.user_id = v_uid and b.at < v_now - interval '2 days';
    v_kind := public.blot_kind(p_zone, p_lane, p_turn, round(public.hall_number('blotsGold', 5, 0, 50))::integer);
    v_fruits := least(
      case v_kind when 'gold' then 3 when 'bouncy' then 2 else 1 end,
      greatest(0, v_daily - coalesce((select sum(b.fruits) from public.blot_catches b where b.user_id = v_uid and b.at > v_now - interval '24 hours'), 0)));
    insert into public.blot_catches (user_id, zone, lane, turn, kind, fruits, at) values (v_uid, p_zone, p_lane, p_turn, v_kind, v_fruits, v_now);
    if v_fruits > 0 then
      v_have := public.fruit_change(v_uid, v_fruits, 'blot');
    end if;
  end if;
  return jsonb_build_object('ok', true, 'reason', case when v_fruits = 0 then 'daily' end, 'fruits', v_fruits,
    'have', coalesce(v_have, (select w.qty from public.fruit_wallets w where w.user_id = v_uid), 0));
end;
$fn$;
revoke execute on function public.blot_catch(integer, integer, integer) from public, anon;
grant execute on function public.blot_catch(integer, integer, integer) to authenticated;

-- ── 4. Where fruits come from, on the admin page ────────────────────────
-- As in 0140, with one more word: 'blot'.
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
      when 'water' then 'water'                  -- 0139
      when 'monster' then 'monster'              -- 0140
      when 'blot' then 'blot'                    -- 0145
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

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('blotsEnabled', true), updated_at = now()
 where id = true and not (settings ? 'blotsEnabled');
