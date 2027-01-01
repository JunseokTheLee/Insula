-- area: hall
-- ko: 마을 몬스터 먹보 얼룩 — 하루 두 번 아뜰리에 마을에 나타나고, 회원들이 함께 물총으로 물리침(못 물리치면 하루 동안 잿빛 마을). 관리자가 3분 뒤에 나타나게 할 수도 있음
-- en: The blot that eats colours: twice a day, or when an admin calls it, it comes to the village; members drive it off
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0139_water_fight.sql. Idempotent: running the whole file again changes nothing that is
-- there. What it all is: js/hall-monster-plan.js. Asked by js/hall-monster-data.js.
--
-- THE ORDER: the pages first, then the Edge Function "push" (--no-verify-jwt), then this
-- file. A "push" from before does not know the type: its push says "Weavo" and nothing else.
--
-- Needs, applied before:
--   supabase_notifications.sql, supabase_push.sql, supabase_push_tokens.sql,
--   supabase_admin_broadcast.sql                the bell, and how a row of it becomes a push
--   supabase_admin_moderation.sql               admin_log_action
--   supabase_hall.sql                           hall_on, hall_number
--   0063_garden.sql, 0069_garden_fruits.sql     garden_fruit_on, fruit_change, fruit_tickets
--   0093_village.sql                            village_on, village_lots
--   0095, 0096, 0113, 0118                      what cat_fruits and garden_pick go by
--   0126_deploy_push.sql                        the notification types there are before this one
--   0139_water_fight.sql                        the newest fruit_flow_kind before this one
--
-- WHEN IT COMES   Each day of Korea has two times, `slot` 1 and 2, somewhere in the
-- hours from monsterNoon and from monsterEvening on (monsterSpan hours each). When exactly follows from the day, the slot
-- and a secret in monster_secret that no browser can read: nobody can work it out, nothing has to be made
-- ready at midnight, and changing the hours on the admin page counts at once. From that
-- minute till the end of those hours the first MEMBER in the hall who asks brings it
-- out (monster_look); unique (day, slot) and one lock see to it that it is once.
-- It is never told long before. `next`, with which every page is answered, is never more than
-- NEAR (60 s), whatever the hour, and then the page asks again; only when it is nearer than that is it the
-- exact time. So all pages in the hall ask in the same second, and somebody who looks at the answers
-- knows of it a minute early at most, which brings them nothing: for the first
-- minutes it cannot be hit anyway.
--
-- AN ADMIN CALLS IT (admin_monster_call; the button on the admin page)   It comes at once, whatever the hour and however often a day
-- it does by itself, monsterPerDay 0 too: its shadow is in the sea, and 180 seconds later it is on the green. That long whatever monsterGather says; the time to fight is as long as always.
-- Its slot is null, so it takes the place of neither of the two of that day: if it is there when one of them is due, that one comes after it,
-- if its hours are not over by then. Nobody in the hall is told of it, so NEAR is how long it takes at most till they know. Everything else is as with the others; the admin who
-- called it is notified as well (unless they have muted it), and it stands in admin_audit_log as 'monster_call'.
--
-- WHEN IT IS OVER   Won: with the hit that makes it enough. Lost: `total` seconds after it came,
-- whether anybody asks then or not. monster_state() says which by the clock, so the grey village
-- begins at that second for everybody, garden_pick too; what is left to be written
-- down (monster_settle: when it was over, the notifications that go) is done by the next member who asks.
--
-- WHAT THE FUNCTIONS ANSWER
--   monster_look(village | null)   → { ok, reason, event, grey, bow, next, quiet, muted, owed }       guests, too: they change nothing
--      event   { id, village, seed, age, need, hits, fighters, state: 'here' | 'won' | 'lost', total, gather, mine } or null;
--              for five minutes after it is over as well (age stands still then). total, gather: its own, not those of the site options. mine: how many of the hits are those of whoever asks
--      grey    { id, village, left, stains: [bool × 20] } · bow { village, left }: of that village, without one the newest there is
--      next    seconds
--      owed    an appearance of the last three days that has been driven off, for which I have not been given anything yet (I had gone before): ask monster_result. Or null
--   monster_tell(event, hits)      → { ok, reason, event }        hits: all of mine so far
--   monster_result(event)          → { ok, reason, state, fighters, fruits, have }
--   monster_wash(event, stain)     → { ok, reason, grey }         'soon': the same member has just washed another one
--   monster_mute(on)               → { ok, reason, muted }
--      reason  'off' | 'signin' (signing up is not finished) | 'late' (no such one, or long over) | 'few', 'off' beside ok true (monster_result)
--   monster_may_join(topic)        → boolean, for the two policies below
--   admin_monster_call()           → { ok, reason, event, now }   'here': one is there already, event and now are that one's · 'nobody': there is no village with a house in it · 'off'
--   admin_monster_stats()          → §9
--
-- WHAT A BROWSER SAYS IS NOT BELIEVED. It tells how often it has hit. Taken is no more than one hit for each
-- GAP (0.42 s, js/hall-water-plan.js) since it can be hit and since this member's last word, two more at most (a shot is in the air, a clock is a little
-- off), and no more in all than a pistol holds and the easels can have filled since. Less than
-- before, or no number, is nothing. So somebody who cheats is as good as the quickest honest player, and what it brings is monsterFruits once.
-- Nobody is told who has hit how often: the functions only say how many fighters and how many hits in all, and me how many are mine.
--
-- LOCKS   Everything that changes an appearance takes the one lock 'monster' first, so they stand in line; then my row of
-- monster_players, then my purse (fruit_change). Whoever holds a purse elsewhere (garden_pick, cat_fruits …) only reads appearances, and a reader
-- never waits. monster_look takes the lock only when there is something to do. The notifications are written last, in a block of their own: what goes wrong
-- there is a warning in the log, and it has come all the same.
--
-- NOTIFICATIONS   One for every member who has finished signing up, but for whoever brought it out and whoever has
-- muted it (monster_mute); no actor. preview is 'village:when it is over, in seconds since 1970': for the push, which lives no longer than that, and the
-- bell. The one before is replaced; those not read yet go when it is over.
--
-- MESSAGES   n fighters say one each in max(1.5, n / 4) seconds and each is heard by all: n * n of them in that time, as if all had been there from the
-- beginning and had never stopped (monster_cost). Once a month's (Korea) come to monsterMonthly, `quiet` is true and nobody is let into the channel; the fight goes on, for it does not need it.
--
-- FOR PRIVACY   Kept: how often somebody has hit (for the present), and that somebody has muted it. Appearances, with everything in them, are deleted after 70
-- days; with an account its rows go at once. Who brought it out is not written down, but for an admin who called it.
--
-- DEFINED AGAIN HERE, as they were but for what is said there: garden_pick (0069), cat_fruits (0118): plants in a grey village wait, reason 'grey'; fruit_flow_kind (0139): 'monster'; the
-- list of notification types (0126). If one of those files, or 0066, 0079, 0080, 0084, 0085, 0103, 0114, 0120, 0127, 0128, 0129 or 0136, is ever run again, run this one after it.
--
-- IT SWITCHES ITSELF ON: the site option monsterEnabled, unless an admin has decided about it before. The
-- other numbers have the defaults of js/common.js. TO TAKE IT BACK: switch it off on the admin page; a grey village has its colours back at once.

-- ── 1. What is remembered ───────────────────────────────────────────────
-- The one thing nobody may know: what the times of each day are made from.
create table if not exists public.monster_secret (
  id      boolean primary key default true check (id),
  secret  text not null default gen_random_uuid()::text || gen_random_uuid()::text
);
alter table public.monster_secret enable row level security;
revoke all on public.monster_secret from anon, authenticated;
insert into public.monster_secret (id) values (true) on conflict (id) do nothing;

-- An appearance. slot null: an admin has called it, as often as they like (null is never the same as null). total, gather, strength and grey_hours: the site options as they were when it came.
-- stains: bit i is on while stain i (STAINS in js/hall-monster-plan.js) is still there.
create table if not exists public.monster_events (
  id          uuid primary key default gen_random_uuid(),
  day         date not null,
  slot        smallint check (slot in (1, 2)),
  village     integer not null check (village between 1 and 99),
  seed        integer not null check (seed > 0),
  came_at     timestamptz not null default now(),
  total       integer not null check (total between 60 and 3600),
  gather      integer not null check (gather between 0 and 600),
  strength    numeric not null default 1,
  grey_hours  numeric not null default 24,
  need        integer not null check (need > 0),
  hits        integer not null default 0,
  fighters    integer not null default 0,
  state       text not null default 'here' check (state in ('here', 'won', 'lost')),
  ended_at    timestamptz,
  stains      integer not null default 1048575 check (stains between 0 and 1048575),
  cleaned_at  timestamptz,
  constraint monster_events_once unique (day, slot)
);
create index if not exists monster_events_came_idx on public.monster_events (came_at);
alter table public.monster_events enable row level security;
revoke all on public.monster_events from anon, authenticated;

-- paid_at: how far the time has been used up by hits that were taken (monster_tell).
create table if not exists public.monster_players (
  event_id   uuid not null references public.monster_events(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  hits       integer not null default 0,
  paid_at    timestamptz not null default now(),
  fruits     integer,                 -- what they have been given; null: nothing yet
  washed_at  timestamptz,
  primary key (event_id, user_id)
);
create index if not exists monster_players_user_idx on public.monster_players (user_id);
alter table public.monster_players enable row level security;
revoke all on public.monster_players from anon, authenticated;

-- Who would rather not be told.
create table if not exists public.monster_muted (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  at       timestamptz not null default now()
);
alter table public.monster_muted enable row level security;
revoke all on public.monster_muted from anon, authenticated;

-- ── 2. A notification type for it ───────────────────────────────────────
-- Found by what it contains, not by name — see supabase_admin_broadcast.sql.
-- From here on this is the list that counts; a new type goes into a new file,
-- with all of these in it.
do $mig$
declare
  v_name text;
begin
  for v_name in
    select conname from pg_constraint
    where conrelid = 'public.notifications'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%submission_like%'
  loop
    execute format('alter table public.notifications drop constraint %I', v_name);
  end loop;
end
$mig$;

alter table public.notifications add constraint notifications_type_check
  check (type in (
    'submission_like', 'submission_comment', 'submission_reply', 'follow', 'announcement',
    'medal_changed', 'pixel_complete', 'flower', 'present', 'hall_visit', 'new_artwork',
    'new_member', 'atelier_letter', 'art_cheer', 'deploy', 'monster'
  ));

-- One for each member at most. (Also how the old ones are found.)
create unique index if not exists notifications_monster_uniq
  on public.notifications (recipient_id)
  where type = 'monster';

-- ── 3. Small helpers, for the functions below only ──────────────────────
-- As monsterPlan.on(settings) in js/hall-monster-plan.js. A missing key is a no.
create or replace function public.monster_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.village_on() and coalesce(
    (select (s.settings ->> 'monsterEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.monster_on() from public, anon, authenticated;

-- Has this one finished signing up?
create or replace function public.monster_member(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (select 1 from public.profiles p
                 where p.id = p_user and btrim(coalesce(p.username, '')) <> '' and p.country_id is not null);
$fn$;
revoke execute on function public.monster_member(uuid) from public, anon, authenticated;

-- need() of js/hall-monster-plan.js.
create or replace function public.monster_need(p_fighters integer, p_strength numeric)
returns integer
language sql
immutable
set search_path = public
as $fn$
  select greatest(10, round((80 + 55 * greatest(0, p_fighters - 1)) * p_strength))::integer;
$fn$;
revoke execute on function public.monster_need(integer, numeric) from public, anon, authenticated;

-- How it stands by the clock, whether it has been written down or not; and when it was over (null: not yet).
create or replace function public.monster_state(e public.monster_events)
returns text
language sql
stable
set search_path = public
as $fn$
  select case when e.state = 'here' and now() >= e.came_at + make_interval(secs => e.total) then 'lost' else e.state end;
$fn$;
revoke execute on function public.monster_state(public.monster_events) from public, anon, authenticated;

create or replace function public.monster_over(e public.monster_events)
returns timestamptz
language sql
stable
set search_path = public
as $fn$
  select case when e.state <> 'here' then e.ended_at
              when now() >= e.came_at + make_interval(secs => e.total) then e.came_at + make_interval(secs => e.total) end;
$fn$;
revoke execute on function public.monster_over(public.monster_events) from public, anon, authenticated;

-- What an appearance costs of the month's messages (see the header): n * n every max(1.5, n / 4) seconds, and everybody hears once of everybody who comes.
create or replace function public.monster_cost(e public.monster_events)
returns integer
language sql
stable
set search_path = public
as $fn$
  select ceil(e.fighters * e.fighters * (2 + greatest(0, extract(epoch from coalesce(public.monster_over(e), now()) - e.came_at)
                                                        - case when e.fighters > 0 then e.gather else 0 end) / greatest(1.5, e.fighters / 4.0)))::integer;
$fn$;
revoke execute on function public.monster_cost(public.monster_events) from public, anon, authenticated;

create or replace function public.monster_used()
returns bigint
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(sum(public.monster_cost(e)), 0)
  from public.monster_events e
  where e.came_at >= date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
$fn$;
revoke execute on function public.monster_used() from public, anon, authenticated;

create or replace function public.monster_quiet()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.monster_used() >= public.hall_number('monsterMonthly', 50, 0, 300) * 10000;
$fn$;
revoke execute on function public.monster_quiet() from public, anon, authenticated;

-- ── 4. When it comes ────────────────────────────────────────────────────
-- The times round about now: those of yesterday (hours may go past midnight), today and tomorrow.
--   opens, due, closes   the hours begin · from then on it comes · they are over
-- due is in the first three quarters of the hours, so that there is time left for somebody to come by.
create or replace function public.monster_times()
returns table (day date, slot smallint, opens timestamptz, due timestamptz, closes timestamptz)
language sql
stable
security definer
set search_path = public
as $fn$
  select d.day, h.slot, t.opens,
         t.opens + make_interval(secs => 3600 * n.span * 0.75 * r.part),
         t.opens + make_interval(secs => 3600 * n.span)
  from (select public.hall_number('monsterPerDay', 2, 0, 2)::integer as times, public.hall_number('monsterSpan', 3, 1, 6)::float8 as span) as n
  cross join (select (now() at time zone 'Asia/Seoul')::date + g.i as day from generate_series(-1, 1) as g(i)) as d
  cross join (values (1::smallint, public.hall_number('monsterNoon', 12, 0, 23)::float8), (2::smallint, public.hall_number('monsterEvening', 19, 0, 23)::float8)) as h(slot, hour)
  cross join lateral (select (d.day::timestamp + make_interval(secs => 3600 * h.hour)) at time zone 'Asia/Seoul' as opens) as t
  cross join lateral (
    -- 0 … 1, out of the day, the slot and the secret: 32 bits of a hash.
    select ('x' || substr(md5(s.secret || ':' || d.day::text || ':' || h.slot::text), 1, 8))::bit(32)::bigint / 4294967296.0::float8 as part
    from public.monster_secret s where s.id
  ) as r
  where h.slot > 2 - n.times;       -- (once a day: the evening)
$fn$;
revoke execute on function public.monster_times() from public, anon, authenticated;

-- ── 5. What is to be told ───────────────────────────────────────────────
create or replace function public.monster_json(e public.monster_events)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'id', e.id, 'village', e.village, 'seed', e.seed,
    'age', round(extract(epoch from coalesce(public.monster_over(e), now()) - e.came_at)::numeric, 2),
    'need', e.need, 'hits', least(e.hits, e.need), 'fighters', e.fighters, 'state', public.monster_state(e),
    'total', e.total, 'gather', e.gather,
    'mine', coalesce((select p.hits from public.monster_players p where p.event_id = e.id and p.user_id = auth.uid()), 0));
$fn$;
revoke execute on function public.monster_json(public.monster_events) from public, anon, authenticated;

-- The villages that are grey, each with what made it so: the last one that came there and got away, as long as the hours last, there
-- are stains, and nobody has driven one off since, wherever that was.
create or replace function public.monster_greys()
returns table (village integer, event_id uuid, ends timestamptz, stains integer)
language sql
stable
security definer
set search_path = public
as $fn$
  select g.village, g.id, g.over_at + make_interval(secs => 3600 * g.grey_hours::float8), g.stains
  from (
    select distinct on (e.village) e.village, e.id, e.grey_hours, e.stains, public.monster_over(e) as over_at
    from public.monster_events e
    where public.monster_state(e) = 'lost' and e.came_at > now() - interval '8 days'
    order by e.village, e.came_at desc
  ) g
  where public.monster_on() and g.stains > 0 and now() < g.over_at + make_interval(secs => 3600 * g.grey_hours::float8)
    and not exists (select 1 from public.monster_events w where w.state = 'won' and w.ended_at >= g.over_at);
$fn$;
revoke execute on function public.monster_greys() from public, anon, authenticated;

-- …that village, or without one the one that has become so last. null: none.
create or replace function public.monster_grey(p_village integer default null)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('id', g.event_id, 'village', g.village, 'left', ceil(extract(epoch from g.ends - now()))::integer,
           'stains', (select jsonb_agg(g.stains >> i & 1 = 1 order by i) from generate_series(0, 19) as i))
  from public.monster_greys() g
  where p_village is null or g.village = p_village
  order by g.ends desc limit 1;
$fn$;
revoke execute on function public.monster_grey(integer) from public, anon, authenticated;

-- The zones of the garden that are in a grey village (village v is zone 100 + v, 0093). For garden_pick and cat_fruits.
create or replace function public.monster_grey_zones()
returns integer[]
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(array_agg(100 + g.village), '{}'::integer[]) from public.monster_greys() g;
$fn$;
revoke execute on function public.monster_grey_zones() from public, anon, authenticated;

-- ── 6. Coming and going ─────────────────────────────────────────────────
-- Everybody hears of it, each once. Whatever goes wrong here, it has come all the same.
create or replace function public.monster_tell_all(p_event uuid, p_but uuid)
returns void
language plpgsql
security definer
set search_path = public
set lock_timeout = '2s'
as $fn$
begin
  begin
    delete from public.notifications n where n.type = 'monster';
    if coalesce((select (s.settings ->> 'monsterPush')::boolean from public.site_settings s where s.id = true), true) then
      insert into public.notifications (recipient_id, actor_id, type, preview)
      select p.id, null, 'monster', e.village || ':' || floor(extract(epoch from e.came_at))::bigint + e.total
      from public.monster_events e cross join public.profiles p
      where e.id = p_event and p.id is distinct from p_but and btrim(coalesce(p.username, '')) <> '' and p.country_id is not null
        and not exists (select 1 from public.monster_muted m where m.user_id = p.id)
      on conflict do nothing;
    end if;
  exception when others then
    raise warning 'monster_tell_all: %', sqlerrm;
  end;
end;
$fn$;
revoke execute on function public.monster_tell_all(uuid, uuid) from public, anon, authenticated;

-- It is over: nobody need be called any more.
create or replace function public.monster_hush()
returns void
language plpgsql
security definer
set search_path = public
set lock_timeout = '2s'
as $fn$
begin
  begin
    delete from public.notifications n where n.type = 'monster' and n.read_at is null;
  exception when others then
    raise warning 'monster_hush: %', sqlerrm;
  end;
end;
$fn$;
revoke execute on function public.monster_hush() from public, anon, authenticated;

-- Writes down what is over by the clock, as of when it was. Whoever calls it holds the lock.
create or replace function public.monster_settle()
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  update public.monster_events e
     set state = 'lost', ended_at = e.came_at + make_interval(secs => e.total)
   where e.state = 'here' and now() >= e.came_at + make_interval(secs => e.total);
  if found then
    perform public.monster_hush();
  end if;
end;
$fn$;
revoke execute on function public.monster_settle() from public, anon, authenticated;

-- One comes, to a village with a house in it. Null: there is none. Whoever calls it holds the lock, has settled, and knows that none is here.
-- p_slot null: called by an admin. At least a minute is left to fight, whatever the options say.
create or replace function public.monster_bring(p_day date, p_slot smallint, p_total integer, p_gather integer, p_but uuid)
returns public.monster_events
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_event public.monster_events;
begin
  insert into public.monster_events (day, slot, village, seed, total, gather, strength, grey_hours, need)
  select p_day, p_slot, h.village, 1 + floor(random() * 2147483646)::integer, greatest(p_total, p_gather + 60), p_gather,
         s.strength, public.hall_number('monsterGreyHours', 24, 0, 72), public.monster_need(1, s.strength)
  from (select l.village from (select distinct v.village from public.village_lots v) l order by random() limit 1) h
  cross join (select public.hall_number('monsterStrength', 100, 25, 400) / 100 as strength) s
  on conflict do nothing
  returning * into v_event;
  if v_event.id is not null then
    delete from public.monster_events e where e.came_at < now() - interval '70 days';
    perform public.monster_tell_all(v_event.id, p_but);
  end if;
  return v_event;
end;
$fn$;
revoke execute on function public.monster_bring(date, smallint, integer, integer, uuid) from public, anon, authenticated;

-- ── 7. What the hall asks ───────────────────────────────────────────────
create or replace function public.monster_look(p_village integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_member  boolean;
  v_event   public.monster_events;
  v_time    record;
  v_grey    jsonb;
  v_bow     jsonb;
  v_next    numeric;
  v_near    constant numeric := 60;        -- asked again after so many seconds at the latest; within them the time is told exactly
begin
  if not public.monster_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  v_member := public.monster_member(v_uid);

  -- The one that is here. (There is one at a time.)
  select * into v_event from public.monster_events e where e.state = 'here' order by e.came_at desc limit 1;

  -- Is there something to do? One is over and nobody has written it down, or it is time for the next.
  if v_member and ((v_event.id is not null and public.monster_state(v_event) <> 'here')
     or (v_event.id is null and exists (
       select 1 from public.monster_times() t
       where t.due <= now() and now() < t.closes and not exists (select 1 from public.monster_events e where e.day = t.day and e.slot = t.slot)))) then
    perform pg_advisory_xact_lock(hashtext('monster'));
    perform public.monster_settle();
    -- (Looked at again: whoever held the lock before me may have brought it out.)
    if not exists (select 1 from public.monster_events e where e.state = 'here') then
      select t.* into v_time from public.monster_times() t
       where t.due <= now() and now() < t.closes and not exists (select 1 from public.monster_events e where e.day = t.day and e.slot = t.slot)
       order by t.due limit 1;
      if found then
        perform public.monster_bring(v_time.day, v_time.slot, round(60 * public.hall_number('monsterMinutes', 10, 5, 20))::integer,
                                     round(60 * public.hall_number('monsterGather', 3, 1, 5))::integer, v_uid);
      end if;
    end if;
    select * into v_event from public.monster_events e where e.state = 'here' order by e.came_at desc limit 1;
  end if;

  -- Just over: it is still told for five minutes.
  if v_event.id is null then
    select * into v_event from public.monster_events e
     where e.state <> 'here' and e.ended_at > now() - interval '5 minutes' order by e.ended_at desc limit 1;
  elsif public.monster_over(v_event) < now() - interval '5 minutes' then
    v_event := null;
  end if;

  v_grey := public.monster_grey(p_village);
  select jsonb_build_object('village', e.village, 'left', ceil(extract(epoch from e.ended_at + interval '1 hour' - now()))::integer) into v_bow
    from public.monster_events e
   where e.state = 'won' and e.ended_at > now() - interval '1 hour' and (p_village is null or e.village = p_village)
   order by e.ended_at desc limit 1;

  if v_event.id is not null and public.monster_state(v_event) = 'here' then
    -- It may be driven off at any moment, and nobody would say so.
    v_next := least(extract(epoch from v_event.came_at + make_interval(secs => v_event.total) - now()),
                    case when now() < v_event.came_at + make_interval(secs => v_event.gather) then 30 else 15 end);
  else
    -- The next time: exactly only when it is near. Otherwise soon all the same, in the night and with monsterPerDay 0 too: an admin may call it at
    -- any moment, and somebody may be washing the village I am in.
    -- It is time, and it is not there: I am a guest, and it takes a member.
    select min(case when t.due <= now() then 20 else extract(epoch from t.due - now()) end) into v_next
      from public.monster_times() t
     where now() < t.closes and not exists (select 1 from public.monster_events e where e.day = t.day and e.slot = t.slot);
    v_next := least(v_next, v_near);       -- (none at all: null, and least() passes that over)
  end if;

  return jsonb_build_object(
    'ok', true, 'reason', null, 'event', case when v_event.id is not null then public.monster_json(v_event) end,
    'grey', v_grey, 'bow', v_bow, 'next', round(greatest(0.5, v_next), 2), 'quiet', public.monster_quiet(),
    'muted', v_uid is not null and exists (select 1 from public.monster_muted m where m.user_id = v_uid),
    'owed', case when v_member and public.garden_fruit_on() then (
      select e.id from public.monster_players p join public.monster_events e on e.id = p.event_id
       where p.user_id = v_uid and p.hits >= 10 and p.fruits is null and e.state = 'won' and e.ended_at > now() - interval '3 days'
       order by e.ended_at desc limit 1) end);
end;
$fn$;
revoke execute on function public.monster_look(integer) from public;
grant execute on function public.monster_look(integer) to anon, authenticated;

create or replace function public.monster_tell(p_event uuid, p_hits integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_event  public.monster_events;
  v_me     public.monster_players;
  v_from   timestamptz;                -- it can be hit from then on
  v_till   timestamptz;                -- what counts was before this
  v_gap    constant numeric := 0.42;   -- seconds between two shots: GAP in js/hall-water-plan.js
  v_most   integer;
  v_more   integer;
begin
  if not public.monster_member(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  perform pg_advisory_xact_lock(hashtext('monster'));
  perform public.monster_settle();
  select * into v_event from public.monster_events e where e.id = p_event;
  if v_event.id is null then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  v_from := v_event.came_at + make_interval(secs => v_event.gather);
  v_till := least(now(), v_event.ended_at);

  -- For ten seconds after the end my own hits are still counted, for what I am given (LEAST): my last words were on
  -- their way. They change nothing about how it ended.
  if p_hits between 1 and 9999 and now() >= v_from and (v_event.ended_at is null or now() < v_event.ended_at + interval '10 seconds') then
    select * into v_me from public.monster_players p where p.event_id = p_event and p.user_id = v_uid;
    if v_me.user_id is null then
      v_me.hits := 0;
      v_me.paid_at := v_from - make_interval(secs => 2 * v_gap);
    end if;
    -- As much as a pistol holds, one drop more from a cat now and then, and what the easels can have given.
    v_most := round(public.hall_number('waterTank', 18, 4, 30))::integer + 6
      + round(public.hall_number('waterShots', 6, 1, 10))::integer * ceil(extract(epoch from v_till - v_event.came_at) / public.hall_number('waterSoak', 1, 0.5, 5))::integer;
    v_more := least(least(p_hits, v_most) - v_me.hits, floor(extract(epoch from v_till - v_me.paid_at) / v_gap)::integer);
    if v_more > 0 then
      -- (What has not been used is not saved up, but for two shots.)
      v_me.paid_at := greatest(v_me.paid_at + make_interval(secs => v_more * v_gap), v_till - make_interval(secs => 2 * v_gap));
      insert into public.monster_players as p (event_id, user_id, hits, paid_at) values (p_event, v_uid, v_more, v_me.paid_at)
      on conflict (event_id, user_id) do update set hits = p.hits + v_more, paid_at = excluded.paid_at;
      if v_event.state = 'here' then
        update public.monster_events e
           -- (Counted as one who fights from LEAST hits on: whoever tries it once and goes leaves the others no more to do.)
           set hits = e.hits + v_more, fighters = e.fighters + case when v_me.hits < 10 and v_me.hits + v_more >= 10 then 1 else 0 end,
               need = public.monster_need(e.fighters + case when v_me.hits < 10 and v_me.hits + v_more >= 10 then 1 else 0 end, e.strength)
         where e.id = p_event returning * into v_event;
        if v_event.hits >= v_event.need then
          update public.monster_events e set state = 'won', ended_at = now() where e.id = p_event returning * into v_event;
          perform public.monster_hush();
        end if;
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'event', public.monster_json(v_event));
end;
$fn$;
revoke execute on function public.monster_tell(uuid, integer) from public, anon;
grant execute on function public.monster_tell(uuid, integer) to authenticated;

create or replace function public.monster_result(p_event uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_event   public.monster_events;
  v_me      public.monster_players;
  v_state   text;
  v_reason  text;
  v_fruits  integer := 0;
  v_have    integer;
begin
  if not public.monster_member(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  select * into v_event from public.monster_events e where e.id = p_event;
  if v_event.id is null or public.monster_over(v_event) < now() - interval '3 days' then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  v_state := public.monster_state(v_event);
  if v_state = 'won' then
    -- My own row stays locked till the end: two requests at once are given one prize. (Nothing about a
    -- won appearance changes any more, so the lock of them all is not needed.)
    select * into v_me from public.monster_players p where p.event_id = p_event and p.user_id = v_uid for update;
    if coalesce(v_me.hits, 0) < 10 then                                       -- LEAST
      v_reason := 'few';
    elsif v_me.fruits is not null then
      v_fruits := v_me.fruits;
    elsif not public.garden_fruit_on() then
      v_reason := 'off';
    else
      v_fruits := round(public.hall_number('monsterFruits', 5, 0, 30))::integer;
      if v_fruits > 0 then
        v_have := public.fruit_change(v_uid, v_fruits, 'monster');
      end if;
      update public.monster_players p set fruits = v_fruits where p.event_id = p_event and p.user_id = v_uid;
    end if;
  end if;
  return jsonb_build_object('ok', true, 'reason', v_reason, 'state', v_state, 'fighters', v_event.fighters, 'fruits', v_fruits,
    'have', coalesce(v_have, (select w.qty from public.fruit_wallets w where w.user_id = v_uid), 0));
end;
$fn$;
revoke execute on function public.monster_result(uuid) from public, anon;
grant execute on function public.monster_result(uuid) to authenticated;

create or replace function public.monster_wash(p_event uuid, p_stain integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_row  record;
begin
  if not public.monster_member(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  perform pg_advisory_xact_lock(hashtext('monster'));
  select g.* into v_row from public.monster_greys() g where g.event_id = p_event;
  if not found or p_stain is null or p_stain not between 0 and 19 then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  if v_row.stains >> p_stain & 1 = 1 then
    -- Three hits take longer than this, and so does the way to the next one: no page can wash them all at once.
    insert into public.monster_players as p (event_id, user_id, washed_at) values (p_event, v_uid, now())
    on conflict (event_id, user_id) do update set washed_at = now()
      where p.washed_at is null or p.washed_at <= now() - interval '0.9 seconds';
    if not found then
      return jsonb_build_object('ok', false, 'reason', 'soon');
    end if;
    update public.monster_events e
       set stains = e.stains & ~(1 << p_stain), cleaned_at = case when e.stains & ~(1 << p_stain) = 0 then now() end
     where e.id = p_event;
  end if;
  return jsonb_build_object('ok', true, 'reason', null,
    'grey', (select public.monster_grey(g.village) from public.monster_greys() g where g.event_id = p_event));
end;
$fn$;
revoke execute on function public.monster_wash(uuid, integer) from public, anon;
grant execute on function public.monster_wash(uuid, integer) to authenticated;

create or replace function public.monster_mute(p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if not public.monster_member(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  if coalesce(p_on, false) then
    insert into public.monster_muted (user_id) values (v_uid) on conflict do nothing;
  else
    delete from public.monster_muted m where m.user_id = v_uid;
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'muted', coalesce(p_on, false));
end;
$fn$;
revoke execute on function public.monster_mute(boolean) from public, anon;
grant execute on function public.monster_mute(boolean) to authenticated;

-- ── 8. The line between those who fight ─────────────────────────────────
-- 'monster:<appearance>', for members, while it is there (and a minute longer, for whoever dials again at the end).
create or replace function public.monster_may_join(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.monster_on() and public.monster_member(auth.uid()) and not public.monster_quiet() and exists (
    select 1 from public.monster_events e
    where e.id = case when p_topic ~ '^monster:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then substr(p_topic, 9)::uuid end
      and now() < coalesce(public.monster_over(e), now()) + interval '1 minute');
$fn$;
revoke execute on function public.monster_may_join(text) from public, anon;
grant execute on function public.monster_may_join(text) to authenticated;

-- Two more policies beside those of the hall (0093, 0123) and the water fight (0139), which are not touched. 'broadcast' and
-- 'presence' only. NEVER ADD 'persistence' (supabase_hall.sql §9): members could fill the database with messages.
drop policy if exists "Members hear one another against the blot" on realtime.messages;
create policy "Members hear one another against the blot"
  on realtime.messages for select
  to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select public.monster_may_join(realtime.topic()))
  );

drop policy if exists "Members are heard against the blot" on realtime.messages;
create policy "Members are heard against the blot"
  on realtime.messages for insert
  to authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select public.monster_may_join(realtime.topic()))
  );

-- ── 9. For the admin page ───────────────────────────────────────────────
-- The one that is here: { id, village, state: 'coming' (still in the sea) | 'fight', left: seconds till it is on the green, or till its time is up }. Or null.
create or replace function public.monster_now()
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('id', e.id, 'village', e.village, 'state', case when now() < g.lands then 'coming' else 'fight' end,
           'left', ceil(extract(epoch from case when now() < g.lands then g.lands else e.came_at + make_interval(secs => e.total) end - now()))::integer)
  from public.monster_events e cross join lateral (select e.came_at + make_interval(secs => e.gather) as lands) g
  where public.monster_state(e) = 'here'
  order by e.came_at desc limit 1;
$fn$;
revoke execute on function public.monster_now() from public, anon, authenticated;

-- An admin calls it (see the header). Pressed twice, or by two at once: one comes, and the second is told 'here'. So whoever
-- has lost the answer may press once more.
create or replace function public.admin_monster_call()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_event   public.monster_events;
  v_gather  constant integer := 180;       -- "in three minutes", as the button says
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  if not public.monster_on() then
    return jsonb_build_object('ok', false, 'reason', 'off', 'event', null, 'now', null);
  end if;
  perform pg_advisory_xact_lock(hashtext('monster'));
  perform public.monster_settle();
  select * into v_event from public.monster_events e where e.state = 'here' order by e.came_at desc limit 1;
  if v_event.id is not null then
    return jsonb_build_object('ok', false, 'reason', 'here', 'event', public.monster_json(v_event), 'now', public.monster_now());
  end if;
  v_event := public.monster_bring((now() at time zone 'Asia/Seoul')::date, null,
    round(60 * (public.hall_number('monsterMinutes', 10, 5, 20) - public.hall_number('monsterGather', 3, 1, 5)))::integer + v_gather, v_gather, null);
  if v_event.id is null then
    return jsonb_build_object('ok', false, 'reason', 'nobody', 'event', null, 'now', null);
  end if;
  perform public.admin_log_action('monster_call', 'monster', v_event.id::text, jsonb_build_object('village', v_event.village));
  return jsonb_build_object('ok', true, 'reason', null, 'event', public.monster_json(v_event), 'now', public.monster_now());
end;
$fn$;
revoke execute on function public.admin_monster_call() from public, anon;
grant execute on function public.admin_monster_call() to authenticated;

-- The last 30 days: how often it came, was driven off and got away, how many fought on average (of those that are over), members who have hit at least
-- once, fruits given. Now: whether one is here, and how it stands (now, as monster_now), villages that are grey, members who have muted it. This month (Korea): messages it may have cost, and may cost at most.
create or replace function public.admin_monster_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  return (
    select jsonb_build_object(
      'on', public.monster_on(), 'days', 30, 'came', count(*),
      'won', count(*) filter (where s.state = 'won'), 'lost', count(*) filter (where s.state = 'lost'), 'here', count(*) filter (where s.state = 'here') > 0, 'now', public.monster_now(),
      'fighters', round(avg(s.fighters) filter (where s.state <> 'here'), 1),
      'members', (select count(distinct p.user_id) from public.monster_players p join public.monster_events e on e.id = p.event_id
                  where p.hits > 0 and e.came_at > now() - interval '30 days'),
      'fruits', (select coalesce(sum(p.fruits), 0) from public.monster_players p join public.monster_events e on e.id = p.event_id where e.came_at > now() - interval '30 days'),
      'grey', (select count(*) from public.monster_greys()), 'muted', (select count(*) from public.monster_muted),
      'month', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM'), 'messages', public.monster_used(),
      'most', (public.hall_number('monsterMonthly', 50, 0, 300) * 10000)::integer)
    from (select public.monster_state(e) as state, e.fighters from public.monster_events e where e.came_at > now() - interval '30 days') s);
end;
$fn$;
revoke execute on function public.admin_monster_stats() from public, anon;
grant execute on function public.admin_monster_stats() to authenticated;

-- ── 10. The fruits of a grey village wait ───────────────────────────────
-- garden_pick as in 0069, cat_fruits as in 0118: nobody has defined them again since. Added to both: ripe fruits in a grey
-- village are passed over, and when there are no others the reason is 'grey'. They go on hanging there, nothing is lost.
create or replace function public.garden_pick(p_ticket uuid, p_plant bigint default null, p_zone integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_answer  jsonb;
  v_plant   public.garden_plants%rowtype;
  v_reason  text;
  v_left    integer;
  v_take    integer;
  v_sum     integer := 0;
  v_got     jsonb := '[]'::jsonb;
  v_ripe    boolean := false;
  v_zones   integer[] := public.monster_grey_zones();      -- 0140: these wait
  v_grey    boolean := false;
  r         record;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.garden_fruit_on() then
    return jsonb_build_object('ok', false, 'got', v_got, 'sum', 0, 'reason', 'off');
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    return jsonb_build_object('ok', false, 'got', v_got, 'sum', 0, 'reason', 'signin');
  end if;

  -- One after the other for the same visitor: whoever sends the same ticket
  -- twice waits here, and then finds it used.
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select t.answer into v_answer from public.fruit_tickets t where t.user_id = v_uid and t.ticket = p_ticket;
  if v_answer is not null then
    return public.garden_fruit_state(v_uid) || v_answer;
  end if;

  if p_ticket is null or (p_plant is null and p_zone is null) then
    v_reason := 'error';
  elsif p_plant is not null then
    select * into v_plant from public.garden_plants p where p.id = p_plant;
    if v_plant.id is null or v_plant.owner_id <> v_uid then
      v_reason := 'notmine';
    elsif v_plant.stage < v_plant.max_stage then
      v_reason := 'young';
    end if;
  end if;

  if v_reason is null then
    v_left := (public.garden_fruit_state(v_uid) ->> 'left')::integer;
    for r in
      select g.* from public.garden_fruit_plants(v_uid) g
      where g.n > 0 and (case when p_plant is not null then g.plant_id = p_plant else g.zone = p_zone end)
      order by g.plot, g.plant_id
    loop
      if r.zone = any (v_zones) then
        v_grey := true;
        continue;
      end if;
      v_ripe := true;
      if v_left < 1 then
        exit;
      end if;
      v_take := least(r.n, v_left);
      insert into public.garden_fruit_picks as f (plant_id, picked_at, rest) values (r.plant_id, now(), r.n - v_take)
      on conflict (plant_id) do update
         set rest = excluded.rest,
             -- (the rest of a crop does not start the clock again)
             picked_at = case when r.wait is null then excluded.picked_at else f.picked_at end;
      v_left := v_left - v_take;
      v_sum := v_sum + v_take;
      v_got := v_got || jsonb_build_object('id', r.plant_id, 'n', v_take);
    end loop;
    if v_sum = 0 then
      v_reason := case when v_ripe then 'many' when v_grey then 'grey' else 'none' end;
    end if;
  end if;

  if v_sum > 0 then
    perform public.fruit_change(v_uid, v_sum, 'pick');
    v_answer := jsonb_build_object('ok', true, 'got', v_got, 'sum', v_sum, 'reason', null::text);
    delete from public.fruit_tickets t where t.user_id = v_uid and t.at < now() - interval '2 days';
    insert into public.fruit_tickets (user_id, ticket, answer) values (v_uid, p_ticket, v_answer);
  else
    v_answer := jsonb_build_object('ok', false, 'got', v_got, 'sum', 0, 'reason', v_reason);
  end if;
  return public.garden_fruit_state(v_uid) || v_answer;
end;
$fn$;
revoke execute on function public.garden_pick(uuid, bigint, integer) from public, anon;
grant execute on function public.garden_pick(uuid, bigint, integer) to authenticated;

create or replace function public.cat_fruits(p_ticket uuid, p_plant bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_answer  jsonb;
  v_tricks  integer;
  v_most    integer;
  v_left    integer;
  v_take    integer;
  v_zone    integer;
  v_sum     integer := 0;
  v_got     jsonb := '[]'::jsonb;
  v_ripe    boolean := false;
  v_zones   integer[] := public.monster_grey_zones();      -- 0140: these wait
  v_grey    boolean := false;
  r         record;
begin
  -- (One after the other for the same visitor, in the line garden_pick stands in, too.)
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not (public.cat_may('catFruits') and public.garden_fruit_on()) then
    v_reason := 'off';
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'got', v_got, 'sum', 0, 'reason', v_reason);
  end if;

  select t.answer into v_answer from public.fruit_tickets t where t.user_id = v_uid and t.ticket = p_ticket;
  if v_answer is not null then
    return public.garden_fruit_state(v_uid) || v_answer;
  end if;

  if p_ticket is null then
    v_reason := 'error';
  else
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null then
    select case when f.out_at is null then 'busy' when f.fruits_on >= public.cat_day() then 'done' end,
           (select count(*) from public.cat_tricks() t where t.care <= f.care)
      into v_reason, v_tricks
      from public.cat_friends f where f.owner_id = v_uid;
  end if;

  if v_reason is null then
    v_most := case when v_tricks >= 10 then 3 when v_tricks >= 5 then 2 else 1 end;
    v_left := (public.garden_fruit_state(v_uid) ->> 'left')::integer;
    v_zone := (select g.zone from public.garden_fruit_plants(v_uid) g where g.plant_id = p_plant);
    for r in
      select g.* from public.garden_fruit_plants(v_uid) g
      where g.n > 0
      order by (g.plant_id is not distinct from p_plant) desc, (g.zone is not distinct from v_zone) desc, g.zone, g.plot, g.plant_id
    loop
      if r.zone = any (v_zones) then
        v_grey := true;
        continue;
      end if;
      v_ripe := true;
      if least(v_left, v_most) < 1 then
        exit;
      end if;
      v_take := least(r.n, v_left, v_most);
      -- As in garden_pick (0069): the rest of a crop does not start the clock again.
      insert into public.garden_fruit_picks as f (plant_id, picked_at, rest) values (r.plant_id, now(), r.n - v_take)
      on conflict (plant_id) do update
         set rest = excluded.rest,
             picked_at = case when r.wait is null then excluded.picked_at else f.picked_at end;
      v_left := v_left - v_take;
      v_most := v_most - v_take;
      v_sum := v_sum + v_take;
      v_got := v_got || jsonb_build_object('id', r.plant_id, 'n', v_take);
    end loop;
    if v_sum = 0 then
      v_reason := case when v_ripe then 'many' when v_grey then 'grey' else 'none' end;
    end if;
  end if;

  v_answer := jsonb_build_object('ok', v_sum > 0, 'got', v_got, 'sum', v_sum, 'reason', v_reason);
  if v_sum > 0 then
    perform public.fruit_change(v_uid, v_sum, 'pick');
    update public.cat_friends f set fruits_on = public.cat_day() where f.owner_id = v_uid;
    delete from public.fruit_tickets t where t.user_id = v_uid and t.at < now() - interval '2 days';
    insert into public.fruit_tickets (user_id, ticket, answer) values (v_uid, p_ticket, v_answer);
  end if;
  return public.garden_fruit_state(v_uid) || v_answer;
end;
$fn$;
revoke execute on function public.cat_fruits(uuid, bigint) from public, anon;
grant execute on function public.cat_fruits(uuid, bigint) to authenticated;

-- As in 0139, with one more word: 'monster'.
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

-- ── 11. Switch it on ────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('monsterEnabled', true), updated_at = now()
 where id = true and not (settings ? 'monsterEnabled');
