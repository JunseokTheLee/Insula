-- area: hall
-- ko: 물총 싸움 회원 대전 — 정원의 회원 2~6명이 한 판을 함께 하고, 1등과 끝까지 함께한 사람이 그림열매를 받음
-- en: The water fight among members: 2 to 6 of them in the garden, picture fruits for the first and whoever stays
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0138_hall_steps.sql and after the page that uses it is up. Idempotent: running the
-- whole file again changes nothing that is there. What the game is: js/hall-water-plan.js.
--
-- Needs, applied before:
--   supabase_hall.sql                  hall_on, hall_number, hall_blocked
--   0063_garden.sql, 0069_garden_fruits.sql   garden_fruit_on, fruit_change
--   0136_shops.sql                     the newest fruit_flow_kind before this one
--
-- A ROUND   water_rounds, one row each; water_players, who is in it. First it gathers
-- (20 s, js: LOBBY), then it is begun, then everybody tells what they have counted, then
-- it is settled. THERE IS ONE AT A TIME in the garden. One that was not begun is void a
-- minute after it was opened, after half a minute when there is only one in it (a page that
-- has died says no goodbye), at once with nobody; one nobody has told anything of, a minute
-- after its end.
--
-- WHAT THE FUNCTIONS ANSWER   (js/hall-water-data.js asks them)
--   water_open()          → a lobby. Pressed twice, or asked again because the answer was lost: the same one,
--      but a new one when its time is over and nobody has come
--   water_join(round)     → a lobby. The same
--      lobby: { ok, reason, round, i, mine, players: [{ id, i }], left, seats, seconds }
--      reason 'off' | 'signin' (signing up is not finished) | 'busy' (with left: about so many seconds
--      till the garden is free) | 'full' | 'late' (no such round, or it has begun) | 'month' (the
--      messages of this month are used up)
--      BLOCKED: whoever has blocked, or was blocked by, somebody in the round hears 'full', as if it were
--   water_begin(round)    → { ok, reason, round, i, mine, players, seconds, late }     late: it began so many seconds ago
--      whoever has opened it at any time; everybody else once the 20 s are over, should that one be gone
--      reason also 'alone' (nobody else is in it; after the 20 s that closes it) | 'wait'
--   water_finish(round, { "<user id>": { hits, got }, … })   → a prize. Only the first that somebody tells counts
--   water_result(round)   → a prize
--      prize: { ok, done, left, place, fruits, have, kind, reason, board: [{ id, i, hits, got, place }] }
--      done false: not settled yet, ask again in left seconds. ok false: reason 'early' | 'late' | 'failed'
--   water_leave(round)    → { ok }. Out of a lobby as if I had never been in it; if it was mine it is the next one's.
--   water_may_join(topic) → boolean, for the two policies below
--   admin_water_stats()   → { on, month, rounds, players, messages, most, fruits }
--
-- THE PRIZES ARE DECIDED HERE. A browser tells what it has counted, and may tell anything. So:
--   · the board is the median of what was told, by whoever told; numbers that cannot be are left out
--   · there is a first only if more than half of those who told have the same first (or the same two …):
--     that one is it. Otherwise nobody is, and everybody who told is given the small prize ('odds')
--   · the first must have hit somebody at least once: two who stand about are not both the first
--   · nothing before four fifths of the time have passed by the clock of this database, nothing with fewer
--     than two who told ('few'); how large the first prize is goes by how many told, not how many came
--   · so many first prizes and so many small ones in 24 hours (site options); a first beyond that is
--     given a small one if there is one left ('daily')
--   · two who are the only ones who told are given prizes twice in 24 hours at most ('same')
-- Settled when everybody who has not left has told, or 15 s after the end. By whoever asks next: there is no timer.
-- What remains is that friends may agree on a result. The limits say how much that can bring.
--
-- LOCKS   Everything that changes a round takes one lock of the whole game first, so there is one after
-- the other and nothing in here can wait in a circle; the purses are taken after it, in the order of their
-- owners. Whoever holds a purse elsewhere never waits for this lock.
--
-- MESSAGES   What a round may cost of the month's Realtime messages (n * n * 3.6 a second) is written down
-- when it begins, and made less when all of them leave before its end. Once the rounds of a month (Korea) have come to waterMonthly, none can be opened.
--
-- FOR PRIVACY   What somebody has told is kept by the places in the round, without user ids. Rounds are
-- deleted after 70 days, with an account its rows go at once. No tally of wins is shown anywhere.
--
-- DEFINED AGAIN HERE   fruit_flow_kind. After running 0103, 0114, 0127, 0128, 0129 or 0136 again, run this again.
-- IT SWITCHES ITSELF ON: the site option waterMembers, unless an admin has decided about it before. A missing
-- key is a no. The other numbers have the defaults of js/common.js.
-- TO TAKE IT BACK: switch it off on the admin page. A round that has begun is still settled then.

-- ── 1. Rounds and players ───────────────────────────────────────────────
create table if not exists public.water_rounds (
  id          uuid primary key default gen_random_uuid(),
  opened_by   uuid references auth.users(id) on delete set null,
  opened_at   timestamptz not null default now(),
  seconds     integer not null check (seconds between 30 and 600),
  seats       smallint not null check (seats between 2 and 6),
  began_at    timestamptz,
  n           smallint not null default 0,            -- how many were in it when it began
  cost        integer not null default 0,             -- messages it may have cost
  settled_at  timestamptz,
  told        smallint not null default 0             -- how many had told when it was settled
);
create index if not exists water_rounds_began_idx on public.water_rounds (began_at);
alter table public.water_rounds enable row level security;
revoke all on public.water_rounds from anon, authenticated;

-- report: { "<i>": [hits, got], … }, by the places in this round.
create table if not exists public.water_players (
  round_id   uuid not null references public.water_rounds(id) on delete cascade,
  user_id    uuid not null references auth.users(id) on delete cascade,
  i          smallint not null check (i between 0 and 5),
  joined_at  timestamptz not null default now(),
  left_at    timestamptz,
  told_at    timestamptz,
  report     jsonb,
  hits       integer,
  got        integer,
  place      smallint,
  kind       text check (kind in ('first', 'part')),
  reason     text check (reason in ('daily', 'same', 'few', 'odds', 'late')),
  fruits     integer not null default 0,
  primary key (round_id, user_id),
  unique (round_id, i)
);
create index if not exists water_players_user_idx on public.water_players (user_id);
alter table public.water_players enable row level security;
revoke all on public.water_players from anon, authenticated;

-- ── 2. Small helpers, for the functions below only ──────────────────────
-- As waterPlan.members(settings) in js/hall-water-plan.js. (waterFight is on when nobody has set it, folkEnabled is not.)
create or replace function public.water_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_fruit_on() and public.hall_on('waterFight') and public.hall_on('hallShareEnabled') and coalesce(
    (select coalesce((s.settings ->> 'waterMembers')::boolean, false) and coalesce((s.settings ->> 'folkEnabled')::boolean, false)
     from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.water_on() from public, anon, authenticated;

-- May somebody play at all? null, 'off' or 'signin'.
create or replace function public.water_no(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  select case
    when not public.water_on() then 'off'
    when not exists (select 1 from public.profiles p
                     where p.id = p_user and btrim(coalesce(p.username, '')) <> '' and p.country_id is not null) then 'signin'
  end;
$fn$;
revoke execute on function public.water_no(uuid) from public, anon, authenticated;

create or replace function public.water_month()
returns timestamptz
language sql
stable
set search_path = public
as $fn$
  select date_trunc('month', now() at time zone 'Asia/Seoul') at time zone 'Asia/Seoul';
$fn$;
revoke execute on function public.water_month() from public, anon, authenticated;

-- The end of a round by this clock: three seconds are counted down before it (COUNT).
create or replace function public.water_end(p_round public.water_rounds)
returns timestamptz
language sql
stable
set search_path = public
as $fn$
  select p_round.began_at + make_interval(secs => p_round.seconds + 3);
$fn$;
revoke execute on function public.water_end(public.water_rounds) from public, anon, authenticated;

create or replace function public.water_list(p_round uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(jsonb_build_object('id', p.user_id, 'i', p.i) order by p.i), '[]'::jsonb)
  from public.water_players p where p.round_id = p_round and p.left_at is null;
$fn$;
revoke execute on function public.water_list(uuid) from public, anon, authenticated;

create or replace function public.water_lobby(p_round public.water_rounds, p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'ok', true, 'reason', null, 'round', p_round.id,
    'i', (select p.i from public.water_players p where p.round_id = p_round.id and p.user_id = p_user),
    'mine', p_round.opened_by is not distinct from p_user,
    'players', public.water_list(p_round.id),
    'left', least(20, greatest(0, ceil(20 - extract(epoch from now() - p_round.opened_at))))::integer,
    'seats', p_round.seats, 'seconds', p_round.seconds);
$fn$;
revoke execute on function public.water_lobby(public.water_rounds, uuid) from public, anon, authenticated;

-- (Not marked stable: fruit_change is not either, though it writes nothing when it is given 0.)
create or replace function public.water_prize(p_round public.water_rounds, p_user uuid)
returns jsonb
language sql
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'ok', true, 'done', p_round.settled_at is not null,
    'left', case when p_round.settled_at is null
                 then greatest(1, ceil(extract(epoch from public.water_end(p_round) + interval '15 seconds' - now())))::integer else 0 end,
    'place', p.place, 'fruits', p.fruits, 'have', public.fruit_change(p_user, 0, 'ask'), 'kind', p.kind, 'reason', p.reason,
    'board', case when p_round.settled_at is null then '[]'::jsonb else (
      select coalesce(jsonb_agg(jsonb_build_object('id', o.user_id, 'i', o.i, 'hits', o.hits, 'got', o.got, 'place', o.place) order by o.place, o.i), '[]'::jsonb)
      from public.water_players o where o.round_id = p_round.id) end)
  from public.water_players p where p.round_id = p_round.id and p.user_id = p_user;
$fn$;
revoke execute on function public.water_prize(public.water_rounds, uuid) from public, anon, authenticated;

-- ── 3. Settling ─────────────────────────────────────────────────────────
-- Settles a round that has begun, if it is time. Whoever calls it holds the lock of the game.
create or replace function public.water_settle(p_round uuid)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_round   public.water_rounds;
  v_told    integer;
  v_first   smallint[];        -- those whom more than half of the tellers have as the first
  v_most    integer;           -- first prize
  v_part    integer := public.hall_number('waterPart', 1, 0, 10)::integer;
  v_firsts  integer := public.hall_number('waterFirstDaily', 3, 0, 20)::integer;
  v_parts   integer := public.hall_number('waterPartDaily', 5, 0, 30)::integer;
  v_same    boolean := false;
  v_one     record;
  v_had     record;
  v_kind    text;
  v_reason  text;
  v_fruits  integer;
begin
  select * into v_round from public.water_rounds r where r.id = p_round;
  if v_round.id is null or v_round.began_at is null or v_round.settled_at is not null then
    return;
  end if;
  select count(*) into v_told from public.water_players p where p.round_id = p_round and p.told_at is not null;
  if exists (select 1 from public.water_players p where p.round_id = p_round and p.left_at is null and p.told_at is null)
     and now() < public.water_end(v_round) + (case when v_told > 0 then interval '15 seconds' else interval '1 minute' end) then
    return;
  end if;

  -- Whom each teller has as the first: most hits, then hit least often.
  select t.firsts into v_first
  from (
    select x.teller, array_agg(x.i order by x.i) as firsts
    from (
      select p.i as teller, e.key::smallint as i,
             rank() over (partition by p.i order by (e.value ->> 0)::integer desc, (e.value ->> 1)::integer) as r
      from public.water_players p cross join lateral jsonb_each(p.report) e
      where p.round_id = p_round and p.told_at is not null
    ) x
    where x.r = 1 group by x.teller
  ) t
  group by t.firsts having count(*) * 2 > v_told;

  -- The board.
  with said as (
    select e.key::smallint as i,
           percentile_disc(0.5) within group (order by (e.value ->> 0)::integer) as hits,
           percentile_disc(0.5) within group (order by (e.value ->> 1)::integer) as got
    from public.water_players p cross join lateral jsonb_each(p.report) e
    where p.round_id = p_round and p.told_at is not null
    group by 1
  ),
  board as (
    select q.user_id, coalesce(s.hits, 0) as hits, coalesce(s.got, 0) as got, coalesce(q.i = any (v_first), false) as first
    from public.water_players q left join said s on s.i = q.i
    where q.round_id = p_round
  ),
  placed as (
    select b.*, rank() over (order by b.first desc, case when b.first then 0 else -b.hits end, case when b.first then 0 else b.got end) as place
    from board b
  )
  update public.water_players q
     set hits = d.hits, got = d.got, place = d.place, reason = case when q.told_at is null then 'late' end
    from placed d where q.round_id = p_round and q.user_id = d.user_id;

  -- The same two again? Rounds in which only these two told, and were given something.
  if v_told = 2 then
    select count(*) >= 2 into v_same
    from public.water_rounds r
    where r.settled_at > now() - interval '24 hours' and r.told = 2
      and exists (select 1 from public.water_players o where o.round_id = r.id and o.kind is not null)
      and (select count(*) from public.water_players o join public.water_players me on me.round_id = p_round and me.user_id = o.user_id and me.told_at is not null
           where o.round_id = r.id and o.told_at is not null) = 2;
  end if;
  v_most := case when v_told <= 2 then public.hall_number('waterFirst2', 3, 0, 20)
                 when v_told <= 4 then public.hall_number('waterFirst4', 5, 0, 20)
                 else public.hall_number('waterFirst6', 8, 0, 20) end::integer;
  if cardinality(v_first) > 1 then
    v_most := ceil(v_most / 2.0)::integer;
  end if;

  for v_one in
    select p.user_id, p.hits, coalesce(p.i = any (v_first), false) as first
    from public.water_players p where p.round_id = p_round and p.told_at is not null order by p.user_id
  loop
    v_kind := null; v_reason := null; v_fruits := 0;
    if v_told < 2 then
      v_reason := 'few';
    elsif v_same then
      v_reason := 'same';
    else
      select count(*) filter (where o.kind = 'first') as firsts, count(*) filter (where o.kind = 'part') as parts into v_had
      from public.water_players o join public.water_rounds r on r.id = o.round_id
      where o.user_id = v_one.user_id and r.settled_at > now() - interval '24 hours';
      if v_one.first and v_one.hits > 0 and v_had.firsts < v_firsts then
        v_kind := 'first'; v_fruits := v_most;
      elsif v_had.parts < v_parts then
        v_kind := 'part'; v_fruits := v_part;
        v_reason := case when v_one.first and v_one.hits > 0 then 'daily' when v_first is null then 'odds' end;
      else
        v_reason := 'daily';
      end if;
      if v_fruits > 0 then
        perform public.fruit_change(v_one.user_id, v_fruits, 'water');
      end if;
    end if;
    update public.water_players p set kind = v_kind, reason = v_reason, fruits = v_fruits
     where p.round_id = p_round and p.user_id = v_one.user_id;
  end loop;
  -- (Everybody left early: it has cost no more than the time it lasted. Else two could use up a month by beginning and leaving.)
  update public.water_rounds r set settled_at = now(), told = v_told,
         cost = least(r.cost, ceil(r.n * r.n * 3.6 * greatest(1, extract(epoch from now() - r.began_at)))::integer)
   where r.id = p_round;
end;
$fn$;
revoke execute on function public.water_settle(uuid) from public, anon, authenticated;

-- One after the other, and what is over put away. Then at most one round is not settled.
create or replace function public.water_turn()
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform pg_advisory_xact_lock(hashtext('water'));
  delete from public.water_rounds r
   where r.began_at is null
     and (r.opened_at <= now() - interval '1 minute'
          or (select count(*) from public.water_players p where p.round_id = r.id)
             < case when r.opened_at <= now() - interval '30 seconds' then 2 else 1 end);
  delete from public.water_rounds r where r.opened_at < now() - interval '70 days';
  perform public.water_settle(r.id) from public.water_rounds r where r.began_at is not null and r.settled_at is null;
end;
$fn$;
revoke execute on function public.water_turn() from public, anon, authenticated;

-- ── 4. Finding one another ──────────────────────────────────────────────
create or replace function public.water_open()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_no     text := public.water_no(v_uid);
  v_round  public.water_rounds;
begin
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;
  perform public.water_turn();
  -- (Mine, its time over, and nobody has come: my page had died in it. It would be over the moment I am back.)
  delete from public.water_rounds r
   where r.began_at is null and r.opened_by = v_uid and r.opened_at <= now() - interval '19 seconds'
     and not exists (select 1 from public.water_players p where p.round_id = r.id and p.user_id <> v_uid);
  select * into v_round from public.water_rounds r where r.settled_at is null order by r.opened_at desc limit 1;
  if v_round.id is not null then
    if v_round.began_at is null and v_round.opened_by = v_uid then
      return public.water_lobby(v_round, v_uid);
    end if;
    return jsonb_build_object('ok', false, 'reason', 'busy', 'left', greatest(1, ceil(extract(epoch from
      coalesce(public.water_end(v_round), greatest(now(), v_round.opened_at + interval '20 seconds') + make_interval(secs => v_round.seconds + 3)) - now())))::integer);
  end if;
  if (select coalesce(sum(r.cost), 0) from public.water_rounds r where r.began_at >= public.water_month())
     >= public.hall_number('waterMonthly', 100, 0, 300) * 10000 then
    return jsonb_build_object('ok', false, 'reason', 'month');
  end if;
  insert into public.water_rounds (opened_by, seconds, seats)
  values (v_uid, round(60 * public.hall_number('waterMinutes', 3, 1, 5))::integer, round(public.hall_number('waterPlayers', 6, 2, 6))::smallint)
  returning * into v_round;
  insert into public.water_players (round_id, user_id, i) values (v_round.id, v_uid, 0);
  return public.water_lobby(v_round, v_uid);
end;
$fn$;
revoke execute on function public.water_open() from public, anon;
grant execute on function public.water_open() to authenticated;

create or replace function public.water_join(p_round uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_no     text := public.water_no(v_uid);
  v_round  public.water_rounds;
begin
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;
  perform public.water_turn();
  select * into v_round from public.water_rounds r where r.id = p_round and r.settled_at is null;
  if v_round.id is not null and exists (
    select 1 from public.water_players p where p.round_id = v_round.id and p.user_id = v_uid and p.left_at is null) then
    return public.water_lobby(v_round, v_uid);
  elsif v_round.id is null or v_round.began_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'late');
  elsif (select count(*) from public.water_players p where p.round_id = v_round.id) >= v_round.seats
     or exists (select 1 from public.water_players p where p.round_id = v_round.id and public.hall_blocked(v_uid, p.user_id)) then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;
  insert into public.water_players (round_id, user_id, i)
  select v_round.id, v_uid, min(s.i)
  from generate_series(0, v_round.seats - 1) as s(i)
  where not exists (select 1 from public.water_players p where p.round_id = v_round.id and p.i = s.i);
  return public.water_lobby(v_round, v_uid);
end;
$fn$;
revoke execute on function public.water_join(uuid) from public, anon;
grant execute on function public.water_join(uuid) to authenticated;

create or replace function public.water_begin(p_round uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_no     text := public.water_no(v_uid);
  v_round  public.water_rounds;
  v_n      integer;
  v_past   boolean;            -- the time for gathering is over
begin
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;
  perform public.water_turn();
  select * into v_round from public.water_rounds r where r.id = p_round and r.settled_at is null
    and exists (select 1 from public.water_players p where p.round_id = r.id and p.user_id = v_uid and p.left_at is null);
  if v_round.id is null or now() >= public.water_end(v_round) then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  if v_round.began_at is null then
    -- (A second less than 20: two clocks, and an answer that took a while.)
    v_past := now() >= v_round.opened_at + interval '19 seconds';
    select count(*) into v_n from public.water_players p where p.round_id = v_round.id;
    if v_round.opened_by is distinct from v_uid and not v_past then
      return jsonb_build_object('ok', false, 'reason', 'wait');
    elsif v_n < 2 then
      if v_past then
        delete from public.water_rounds r where r.id = v_round.id;
      end if;
      return jsonb_build_object('ok', false, 'reason', 'alone');
    end if;
    update public.water_rounds r set began_at = now(), n = v_n, cost = ceil(v_n * v_n * 3.6 * r.seconds)::integer
     where r.id = v_round.id returning * into v_round;
  end if;
  return (public.water_lobby(v_round, v_uid) - 'left' - 'seats')
      || jsonb_build_object('late', round(greatest(0, extract(epoch from now() - v_round.began_at))::numeric, 2));
end;
$fn$;
revoke execute on function public.water_begin(uuid) from public, anon;
grant execute on function public.water_begin(uuid) to authenticated;

create or replace function public.water_leave(p_round uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_round  public.water_rounds;
begin
  perform public.water_turn();
  select * into v_round from public.water_rounds r where r.id = p_round and r.settled_at is null;
  if v_round.id is null then
    return jsonb_build_object('ok', true);
  elsif v_round.began_at is null then
    delete from public.water_players p where p.round_id = p_round and p.user_id = v_uid;
    if not exists (select 1 from public.water_players p where p.round_id = p_round) then
      delete from public.water_rounds r where r.id = p_round;
    elsif v_round.opened_by is not distinct from v_uid then
      update public.water_rounds r
         set opened_by = (select p.user_id from public.water_players p where p.round_id = p_round order by p.i limit 1)
       where r.id = p_round;
    end if;
  else
    update public.water_players p set left_at = now()
     where p.round_id = p_round and p.user_id = v_uid and p.left_at is null and p.told_at is null;
    perform public.water_settle(p_round);
  end if;
  return jsonb_build_object('ok', true);
end;
$fn$;
revoke execute on function public.water_leave(uuid) from public, anon;
grant execute on function public.water_leave(uuid) to authenticated;

-- ── 5. The end ──────────────────────────────────────────────────────────
create or replace function public.water_finish(p_round uuid, p_report jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_round  public.water_rounds;
  v_me     public.water_players;
  v_got    integer;            -- nobody can have been hit more often than this
  v_said   jsonb;
begin
  perform public.water_turn();
  select * into v_round from public.water_rounds r where r.id = p_round and r.began_at is not null;
  select * into v_me from public.water_players p where p.round_id = p_round and p.user_id = v_uid;
  if v_round.id is null or v_me.user_id is null or v_me.left_at is not null then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  if v_round.settled_at is null and v_me.told_at is null then
    if now() < v_round.began_at + make_interval(secs => v_round.seconds * 0.8) then
      return jsonb_build_object('ok', false, 'reason', 'early');
    elsif p_report is null or jsonb_typeof(p_report) <> 'object' then
      return jsonb_build_object('ok', false, 'reason', 'failed');
    end if;
    -- Of the players only, whole numbers only, and only what can be: after a hit one cannot be hit for 2.5 s (SHIELD).
    v_got := ceil(v_round.seconds / 2.5)::integer + 1;
    select coalesce(jsonb_object_agg(s.i::text, jsonb_build_array(s.hits::integer, s.got::integer)), '{}'::jsonb) into v_said
    from (
      select p.i, p_report -> p.user_id::text ->> 'hits' as hits, p_report -> p.user_id::text ->> 'got' as got
      from public.water_players p where p.round_id = p_round
    ) s
    where s.hits ~ '^[0-9]{1,4}$' and s.got ~ '^[0-9]{1,4}$'
      and case when s.hits ~ '^[0-9]{1,4}$' and s.got ~ '^[0-9]{1,4}$'
               then s.hits::integer <= v_got * (v_round.n - 1) and s.got::integer <= v_got else false end;
    update public.water_players p set told_at = now(), report = v_said where p.round_id = p_round and p.user_id = v_uid;
    perform public.water_settle(p_round);
    select * into v_round from public.water_rounds r where r.id = p_round;
  end if;
  return public.water_prize(v_round, v_uid);
end;
$fn$;
revoke execute on function public.water_finish(uuid, jsonb) from public, anon;
grant execute on function public.water_finish(uuid, jsonb) to authenticated;

create or replace function public.water_result(p_round uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_round  public.water_rounds;
begin
  -- (Once it is settled nothing changes any more, and nobody has to wait for anybody.)
  if exists (select 1 from public.water_rounds r where r.id = p_round and r.settled_at is null) then
    perform public.water_turn();
  end if;
  select * into v_round from public.water_rounds r where r.id = p_round and r.began_at is not null
    and exists (select 1 from public.water_players p where p.round_id = r.id and p.user_id = v_uid);
  if v_round.id is null then
    return jsonb_build_object('ok', false, 'reason', 'late');
  end if;
  return public.water_prize(v_round, v_uid);
end;
$fn$;
revoke execute on function public.water_result(uuid) from public, anon;
grant execute on function public.water_result(uuid) to authenticated;

-- ── 6. The line between the players ─────────────────────────────────────
-- 'water:<round>', from the lobby until a minute after the end, for whoever is in it and has not left.
-- Security definer: the policy must not read the two tables with the rights of whoever asks (they have none).
create or replace function public.water_may_join(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.water_on() and exists (
    select 1
    from public.water_rounds r join public.water_players p on p.round_id = r.id
    where r.id = case when p_topic ~ '^water:[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$' then substr(p_topic, 7)::uuid end
      and p.user_id = auth.uid() and p.left_at is null
      and now() < coalesce(public.water_end(r), r.opened_at) + interval '1 minute');
$fn$;
revoke execute on function public.water_may_join(text) from public, anon;
grant execute on function public.water_may_join(text) to authenticated;

-- Two more policies beside those of the hall (0093, 0123), which are not touched. 'broadcast' and 'presence'
-- only. NEVER ADD 'persistence' (supabase_hall.sql §9): members could fill the database with messages.
drop policy if exists "Players hear one another in a water fight" on realtime.messages;
create policy "Players hear one another in a water fight"
  on realtime.messages for select
  to authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select public.water_may_join(realtime.topic()))
  );

drop policy if exists "Players are heard in a water fight" on realtime.messages;
create policy "Players are heard in a water fight"
  on realtime.messages for insert
  to authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select public.water_may_join(realtime.topic()))
  );

-- ── 7. For the admin page ───────────────────────────────────────────────
-- This month (Korea): rounds that have begun, members who were in one, messages they may have cost and may
-- cost at most, picture fruits given. Nobody by name.
create or replace function public.admin_water_stats()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_from timestamptz := public.water_month();
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  return (
    select jsonb_build_object(
      'on', public.water_on(), 'month', to_char(v_from at time zone 'Asia/Seoul', 'YYYY-MM'),
      'rounds', count(*), 'messages', coalesce(sum(r.cost), 0), 'most', (public.hall_number('waterMonthly', 100, 0, 300) * 10000)::integer,
      'players', (select count(distinct p.user_id) from public.water_players p join public.water_rounds q on q.id = p.round_id where q.began_at >= v_from),
      'fruits', (select coalesce(sum(p.fruits), 0) from public.water_players p join public.water_rounds q on q.id = p.round_id where q.began_at >= v_from))
    from public.water_rounds r where r.began_at >= v_from);
end;
$fn$;
revoke execute on function public.admin_water_stats() from public, anon;
grant execute on function public.admin_water_stats() to authenticated;

-- As in 0136, with one more word: 'water'.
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

-- ── 8. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('waterMembers', true), updated_at = now()
 where id = true and not (settings ? 'waterMembers');
