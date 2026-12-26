-- area: hall
-- ko: 활동 레벨 — 감상·물 주기·게임·고양이·꽃·선물로 하루 100점까지, 50점마다 레벨이 오르고 그림열매 10개
-- en: Activity levels — up to 100 points a day for what one does in the hall; a level and 10 fruits for every 50
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that shows it is up. Idempotent: running the whole file again changes
-- nothing that is there, and gives nobody fruits a second time.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_site_settings.sql, supabase_hall.sql    the options, hall_number(), flowers, snacks
--   0063_garden.sql    the paint, the waterings, garden_on()
--   0064_mini_games.sql, 0066_hall_present.sql, 0069_garden_fruits.sql (fruit_change, fruit_presents)
--   0076_garden_tend.sql (garden_waterings.gave), 0089_snack_powers.sql (hall_power_now)
--   0095_cats.sql, 0096_cat_walks.sql    cat_friends
-- IT DEFINES NOTHING AGAIN that is there already, so none of those files has to
-- be followed by this one when it is run once more.
--
-- WHAT IT IS. Whoever does something in the hall or its garden gets points; every
-- activityLevelPoints of them a level, and activityLevelFruits picture fruits with
-- it. A level is never taken back and there is no last one. Only oneself ever sees
-- one's own: no ranking, no comparing, no days in a row, no list of things to do,
-- no notification and no push.
--
-- WHAT COUNTS is only what the database finds out anyway. TRIGGERS on the tables
-- where it is written down do the counting (§4); the browser never says "a point":
--   look    a picture's colours have been taken in     garden_paint (garden_collect)
--           or, with a full can, it was looked at       activity_look(), §5
--   water   a plant of mine has been given paint        garden_waterings
--   plant   a new one has been planted: instead of      garden_waterings, gave = 'plant'
--           'water', not as well
--   game    a round has been finished                   mini_sessions
--   treat   my own cat has been given a treat           cat_friends.day_treats
--   walk    it has been for a walk with me              cat_friends.walks
--   flower  a flower has been put before an artwork     hall_flowers
--   gift    a thing or fruits have been given away      hall_presents, fruit_presents
--           or a snack has been shared                  hall_snack_state.shared
-- (Of a shared snack the database knows that it is used up and whom I have named,
-- a member; not that they stood beside me. The same is true of a present. The
-- point is for the one whose snack it was.)
-- Each has its points and how often a day it counts, as site options (js/common.js,
-- SITE_SETTING_DEFAULTS), and all together stop at activityDailyPoints. A day is a
-- day in Korea. Whoever only leaves the page open gets nothing.
--
-- COUNTING MUST NEVER BE IN THE WAY. Whatever goes wrong in here is swallowed: the
-- pour, the round, the present goes on as if there were no points (§3).
--
-- NOBODY WAITS FOR ONE ANOTHER FOR EVER. The triggers lock one thing only, my own
-- row in member_activity; nobody else's transaction ever wants that row, and
-- whoever holds it goes on to nothing that another one of mine could be holding
-- while it waits for it. That is why THE FRUITS ARE NOT GIVEN THERE but when the page asks
-- how I stand (activity_mine, §5): fruit wallets are also locked by functions that
-- would come to my row afterwards (garden_fruit_gift), which would be the other
-- way round. activity_mine stands in line with those first.
--
-- FRUITS COME ONCE FOR EVERY LEVEL. `rewarded` is the highest level they have been
-- given for and only grows. The level itself is counted on from where it is
-- (into_level), never worked out from the sum of points: whatever an admin makes of
-- activityLevelPoints, up or down and up again, nobody falls or gets a level twice.
--
-- IT SWITCHES ITSELF ON: the site option activityEnabled, unless an admin has saved
-- it before, "off" included. While it is off, or gardenFruitEnabled is, nothing is
-- counted. TO TAKE IT BACK: switch it off; everybody keeps what they have.

-- ── 1. One row for each member ──────────────────────────────────────────
-- counts: how often each kind has counted on `day`; looked: the artworks of that
-- day. Both begin anew with the first point of another day.
-- told: the level a card has been seen for; news_fruits: what has been given since.
create table if not exists public.member_activity (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  points       integer not null default 0 check (points >= 0),
  level        integer not null default 1 check (level >= 1),
  into_level   integer not null default 0 check (into_level >= 0),
  rewarded     integer not null default 1,
  told         integer not null default 1,
  news_fruits  integer not null default 0,
  day          date not null default (now() at time zone 'Asia/Seoul')::date,
  day_points   integer not null default 0,
  counts       jsonb not null default '{}'::jsonb,
  looked       bigint[] not null default '{}'
);
alter table public.member_activity enable row level security;
revoke all on public.member_activity from anon, authenticated;

-- ── 2. The options ──────────────────────────────────────────────────────
-- A missing key is a no.
create or replace function public.activity_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_fruit_on() and coalesce(
    (select (s.settings ->> 'activityEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.activity_on() from public, anon, authenticated;

-- Signing up is finished: a username and a country (as in 0084 and 0100, and as
-- js/hall-data.js has it). Nobody else gets points.
create or replace function public.activity_member(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (select 1 from public.profiles p
                 where p.id = p_user and btrim(coalesce(p.username, '')) <> '' and p.country_id is not null);
$fn$;
revoke execute on function public.activity_member(uuid) from public, anon, authenticated;

-- What one of a kind is worth, and how often a day it counts.
create or replace function public.activity_worth(p_kind text)
returns table (points integer, most integer)
language sql
stable
security definer
set search_path = public
as $fn$
  select round(public.hall_number('activity' || initcap(k.kind), k.points, 0, 20))::integer,
         round(public.hall_number('activity' || initcap(k.kind) || 'Max', k.most, 0, 100))::integer
  from (values ('look', 1, 30), ('water', 3, 6), ('plant', 5, 2), ('game', 2, 5),
               ('treat', 1, 3), ('walk', 3, 2), ('flower', 2, 3), ('gift', 2, 3)) as k(kind, points, most)
  where k.kind = p_kind;
$fn$;
revoke execute on function public.activity_worth(text) from public, anon, authenticated;

-- From one level to the next.
create or replace function public.activity_need()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select round(public.hall_number('activityLevelPoints', 50, 20, 1000))::integer;
$fn$;
revoke execute on function public.activity_need() from public, anon, authenticated;

-- ── 3. Counting ─────────────────────────────────────────────────────────
-- → whether it has counted. Never an error (see the header).
create or replace function public.activity_add(p_user uuid, p_kind text, p_work bigint default null)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_today  date := (now() at time zone 'Asia/Seoul')::date;
  v_row    public.member_activity%rowtype;
  v_points integer;
  v_most   integer;
  v_need   integer;
  v_used   integer;
  v_into   integer;
begin
  if p_user is null or not public.activity_on() then
    return false;
  end if;
  select w.points, w.most into v_points, v_most from public.activity_worth(p_kind) w;
  if coalesce(v_points, 0) < 1 or v_most < 1 or not public.activity_member(p_user) then
    return false;
  end if;

  insert into public.member_activity (user_id) values (p_user) on conflict (user_id) do nothing;
  select * into v_row from public.member_activity a where a.user_id = p_user for update;
  if v_row.day < v_today then
    v_row.day := v_today;
    v_row.day_points := 0;
    v_row.counts := '{}'::jsonb;
    v_row.looked := '{}';
  end if;
  v_used := coalesce((v_row.counts ->> p_kind)::integer, 0);
  v_points := least(v_points, round(public.hall_number('activityDailyPoints', 100, 0, 1000))::integer - v_row.day_points);
  if v_used >= v_most or v_points < 1 or (p_kind = 'look' and coalesce(p_work = any (v_row.looked), true)) then
    return false;
  end if;

  -- (Should a level take fewer points now than I have in this one already, it
  -- still takes one more to rise: lowering the number gives nobody several levels.)
  v_need := public.activity_need();
  v_into := least(v_row.into_level, v_need - 1) + v_points;
  update public.member_activity a
     set points = a.points + v_points,
         level = a.level + v_into / v_need,
         into_level = v_into % v_need,
         day = v_row.day,
         day_points = v_row.day_points + v_points,
         counts = v_row.counts || jsonb_build_object(p_kind, v_used + 1),
         looked = case when p_kind = 'look' then v_row.looked || p_work else v_row.looked end
   where a.user_id = p_user;
  return true;
exception when others then
  raise warning 'activity_add(%): %', p_kind, sqlerrm;
  return false;
end;
$fn$;
revoke execute on function public.activity_add(uuid, text, bigint) from public, anon, authenticated;

-- ── 4. What is counted ──────────────────────────────────────────────────
-- One function for all the tables; it says only who and what. (The when of each
-- trigger keeps it from being called for anything else.)
create or replace function public.activity_told()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_new jsonb;
begin
  v_new := to_jsonb(new);
  case tg_table_name
    when 'garden_paint' then
      perform public.activity_add(new.user_id, 'look', new.works[cardinality(new.works)]);
    when 'garden_waterings' then
      perform public.activity_add(new.user_id, case when v_new ->> 'gave' = 'plant' then 'plant' else 'water' end);
    when 'cat_friends' then
      perform public.activity_add(new.owner_id, tg_argv[0]);
    else
      perform public.activity_add((v_new ->> coalesce(tg_argv[1], 'user_id'))::uuid, tg_argv[0]);
  end case;
  return null;
exception when others then
  raise warning 'activity_told(%): %', tg_table_name, sqlerrm;
  return null;
end;
$fn$;
revoke execute on function public.activity_told() from public, anon, authenticated;

drop trigger if exists activity_look on public.garden_paint;
create trigger activity_look
  after update of works on public.garden_paint
  for each row
  when (cardinality(new.works) > cardinality(old.works))
  execute function public.activity_told();

drop trigger if exists activity_water on public.garden_waterings;
create trigger activity_water
  after insert on public.garden_waterings
  for each row
  execute function public.activity_told();

drop trigger if exists activity_game on public.mini_sessions;
create trigger activity_game
  after update of finished_at on public.mini_sessions
  for each row
  when (old.finished_at is null and new.finished_at is not null)
  execute function public.activity_told('game');

drop trigger if exists activity_treat on public.cat_friends;
create trigger activity_treat
  after update of day_treats on public.cat_friends
  for each row
  when (new.day_treats > old.day_treats)
  execute function public.activity_told('treat');

drop trigger if exists activity_walk on public.cat_friends;
create trigger activity_walk
  after update of walks on public.cat_friends
  for each row
  when (new.walks > old.walks)
  execute function public.activity_told('walk');

drop trigger if exists activity_flower on public.hall_flowers;
create trigger activity_flower
  after insert on public.hall_flowers
  for each row
  execute function public.activity_told('flower');

drop trigger if exists activity_gift on public.hall_presents;
create trigger activity_gift
  after insert on public.hall_presents
  for each row
  execute function public.activity_told('gift', 'from_id');

drop trigger if exists activity_gift on public.fruit_presents;
create trigger activity_gift
  after insert on public.fruit_presents
  for each row
  execute function public.activity_told('gift', 'from_id');

-- A snack is shared when it is opened together, or when the other half of one
-- that is open already is given away.
drop trigger if exists activity_share on public.hall_snack_state;
create trigger activity_share
  after insert on public.hall_snack_state
  for each row
  when (new.shared)
  execute function public.activity_told('gift');
drop trigger if exists activity_share_more on public.hall_snack_state;
create trigger activity_share_more
  after update of shared, opened_at on public.hall_snack_state
  for each row
  when (new.shared and (not old.shared or new.opened_at is distinct from old.opened_at))
  execute function public.activity_told('gift');

-- ── 5. What the page asks ───────────────────────────────────────────────
-- How many pictures still count for me today: none, either, once the day's points
-- are all there (so that the page does not go on asking).
create or replace function public.activity_looks(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select case when w.points < 1 or coalesce(a.day_points, 0) >= round(public.hall_number('activityDailyPoints', 100, 0, 1000)) then 0
              else greatest(0, w.most - coalesce((a.counts ->> 'look')::integer, 0)) end
  from public.activity_worth('look') w
  left join public.member_activity a on a.user_id = p_user and a.day >= (now() at time zone 'Asia/Seoul')::date;
$fn$;
revoke execute on function public.activity_looks(uuid) from public, anon, authenticated;

-- activity_look(artwork) → { ok, reason, looks }
-- A picture I have looked at long enough while my can was full, or had its colours
-- already. The rules of garden_collect (0063, 0089): the same pause since the last
-- one, wherever that was told; one at a time; an artwork everybody may see. It
-- takes nothing into the can.
--   looks   how many still count today
--   reason  'off' | 'signin' | 'work' | 'soon' | 'already' (today, or no more today)
create or replace function public.activity_look(p_work bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_last   timestamptz;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.activity_on() then
    v_reason := 'off';
  elsif not public.activity_member(v_uid) then
    v_reason := 'signin';
  elsif not exists (
    select 1 from public.mosaic_submissions s where s.id = p_work and s.parent_id is null and s.is_public
  ) then
    v_reason := 'work';
  else
    insert into public.garden_paint (user_id) values (v_uid) on conflict (user_id) do nothing;
    select g.last_at into v_last from public.garden_paint g where g.user_id = v_uid for update;
    if v_last > now() - make_interval(secs => (case when public.hall_power_now(v_uid, 'paint') then 0.4 else 0.8 end
                                               * public.hall_number('gardenSeconds', 5, 1, 60))::double precision) then
      v_reason := 'soon';
    elsif not public.activity_add(v_uid, 'look', p_work) then
      v_reason := 'already';
    else
      update public.garden_paint g set last_at = now() where g.user_id = v_uid;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'reason', v_reason,
                            'looks', case when v_reason in ('off', 'signin') then 0 else public.activity_looks(v_uid) end);
end;
$fn$;
revoke execute on function public.activity_look(bigint) from public, anon;
grant execute on function public.activity_look(bigint) to authenticated;

-- activity_mine() → { ok, reason, points, level, into, need, gives, looks, news, fruits }
-- How I stand, and the fruits for the levels I have risen since: those are given
-- here. js/hall-activity-data.js says what each of these is.
--   reason  'off' | 'signin'
create or replace function public.activity_mine()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_row   public.member_activity%rowtype;
  v_need  integer;
  v_gives integer;
  v_sum   integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.activity_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  elsif not public.activity_member(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  v_need := public.activity_need();
  v_gives := round(public.hall_number('activityLevelFruits', 10, 0, 100))::integer;

  select * into v_row from public.member_activity a where a.user_id = v_uid;
  if v_row.rewarded < v_row.level then
    -- First in line with whatever else changes my fruits, then my row (see the header).
    perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
    select * into v_row from public.member_activity a where a.user_id = v_uid for update;
    if v_row.rewarded < v_row.level then
      v_sum := (v_row.level - v_row.rewarded) * v_gives;
      if v_sum > 0 then
        perform public.fruit_change(v_uid, v_sum, 'level');
      end if;
      update public.member_activity a
         set rewarded = a.level, news_fruits = a.news_fruits + v_sum
       where a.user_id = v_uid
      returning * into v_row;
    end if;
  end if;

  return jsonb_build_object(
    'ok', true, 'reason', null,
    'points', coalesce(v_row.points, 0),
    'level', coalesce(v_row.level, 1),
    'into', least(coalesce(v_row.into_level, 0), v_need - 1),
    'need', v_need,
    'gives', v_gives,
    'looks', public.activity_looks(v_uid),
    'news', case when v_row.level > v_row.told then jsonb_build_object('level', v_row.level, 'fruits', v_row.news_fruits) end,
    'fruits', coalesce((select w.qty from public.fruit_wallets w where w.user_id = v_uid), 0)
  );
end;
$fn$;
revoke execute on function public.activity_mine() from public, anon;
grant execute on function public.activity_mine() to authenticated;

-- activity_seen(level) → { ok }
-- The card for this level has been seen. Should I have risen further meanwhile, on
-- another device, that stays news, with the part of the fruits that belongs to it.
create or replace function public.activity_seen(p_level integer)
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
  update public.member_activity a
     set told = least(p_level, a.rewarded),
         news_fruits = case when p_level >= a.rewarded then 0
                            else round(a.news_fruits::numeric * (a.rewarded - p_level) / (a.rewarded - a.told))::integer end
   where a.user_id = v_uid and p_level > a.told and a.rewarded > a.told;
  return jsonb_build_object('ok', true);
end;
$fn$;
revoke execute on function public.activity_seen(integer) from public, anon;
grant execute on function public.activity_seen(integer) to authenticated;

-- ── 6. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('activityEnabled', true), updated_at = now()
 where id = true and not (settings ? 'activityEnabled');
