-- area: hall
-- ko: 먹보 얼룩이 우리의 정원에도 나타남 — 정원에서 메인 전시실까지 들어오고, 놓쳐도 벌칙이 없음. 관리자가 나타날 곳을 고를 수 있음
-- en: The blot that eats colours comes to the shared garden, too, and into the hall, without a penalty; admins choose where
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that uses it is up and after the Edge Function "push" has been deployed again
-- (--no-verify-jwt). Idempotent: running the whole file again changes nothing that is
-- there. What it all is: js/hall-monster-plan.js, "in the garden, and from there into the hall".
--
-- Needs, applied before:
--   0139_water_fight.sql        water_rounds, water_open and what belongs to it
--   0140_monster.sql            everything about the blot
--
-- VILLAGE 0 IS THE GARDEN all of us share (zone 1), for as long as that appearance lasts, also while
-- it is in the hall: the pages work out from its age which of the two it is.
--
-- WHERE IT COMES, decided here when it comes, by chance: monsterGarden per cent of them (site option, 0 … 100; 50 while nobody has set it)
-- to the garden, the others to a village with a house in it, as before. But
--   · never to the garden while a round of the water fight among members is open or being played there
--   · to the garden, too, when there is no village with a house in it. Not with monsterGarden 0: then it never comes there by itself
--   · neither is possible: it does not come now. It is tried again with every question, till its hours are over
-- And while it is there nobody can open a round: water_open says 'busy', with the seconds it stays at most in `left`, and by: 'monster'.
-- Both look at the other under the lock of the water fight, so never both of them come about in the same moment.
-- THE ORDER OF THE LOCKS: 'monster', then 'water'. Nothing takes them the other way round.
--
-- NO PENALTY THERE: an appearance in the garden is written down with no stains and no grey hours, so monster_greys, and with it
-- garden_pick, cat_fruits, monster_wash and monster_look, never hear of it. One that was driven off there takes the grey from a village, as any other does; the
-- rainbow is over the garden then (bow.village 0).
--
-- THE NOTIFICATION   preview is 'garden:when it is over' for the garden, and as before 'village:when it is over' for a village. A page or a
-- "push" from before this does not know it: that "push" then sends nothing at all rather than say that it is in the village.
--
-- AN ADMIN CALLS IT   admin_monster_call(p_where)     'village' | 'garden' | null, or none as before: by chance, by the rules above
--   → { ok, reason, event, now }   reason as in 0140, and 'water': it was to come to the garden (or could only come there), and a round is on there
--
-- DEFINED AGAIN HERE   water_open (0139); monster_bring, monster_tell_all, admin_monster_call, admin_monster_stats (0140). If one of those files is ever run again, run
-- this one after it. TO TAKE IT BACK: set monsterGarden to 0 on the admin page.

-- ── 1. Village 0 ────────────────────────────────────────────────────────
alter table public.monster_events drop constraint if exists monster_events_village_check;
alter table public.monster_events add constraint monster_events_village_check check (village between 0 and 99);

-- ── 2. The garden, for one of the two ───────────────────────────────────
-- Nothing of the water fight among members is on there. Waits for whoever is just opening a round, and from then on none can be opened till this transaction is
-- over. (What is void or over, by the rules of water_turn in 0139, does not count, whether it has been put away or not. Three seconds are
-- added to a room that waits: water_begin goes by the time it was called, and may have been waiting for the lock since.)
create or replace function public.monster_garden_free()
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
begin
  perform pg_advisory_xact_lock(hashtext('water'));
  return not exists (
    select 1 from public.water_rounds r
    where r.settled_at is null
      and case when r.began_at is not null then clock_timestamp() < public.water_end(r)
               else r.opened_at > clock_timestamp() - interval '63 seconds'
                and (select count(*) from public.water_players p where p.round_id = r.id)
                    >= case when r.opened_at <= clock_timestamp() - interval '33 seconds' then 2 else 1 end end);
end;
$fn$;
revoke execute on function public.monster_garden_free() from public, anon, authenticated;

-- The seconds the blot stays in the garden at most, or null: it is not there. By the clock, whether its end has been written down or not.
create or replace function public.monster_in_garden()
returns integer
language sql
volatile
security definer
set search_path = public
as $fn$
  select greatest(1, ceil(extract(epoch from e.came_at + make_interval(secs => e.total) - clock_timestamp())))::integer
  from public.monster_events e
  where e.village = 0 and e.state = 'here' and clock_timestamp() < e.came_at + make_interval(secs => e.total)
  order by e.came_at desc limit 1;
$fn$;
revoke execute on function public.monster_in_garden() from public, anon, authenticated;

-- ── 3. One comes ────────────────────────────────────────────────────────
-- As in 0140, and where: 'village', 'garden' or null for by chance. Null: there is no place for it just now. Whoever calls it holds
-- the lock 'monster', has settled, and knows that none is here.
create or replace function public.monster_bring(p_day date, p_slot smallint, p_total integer, p_gather integer, p_but uuid, p_where text)
returns public.monster_events
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_event    public.monster_events;
  v_village  integer;
  v_share    numeric := public.hall_number('monsterGarden', 50, 0, 100);
begin
  if p_where is distinct from 'garden' then
    select l.village into v_village from (select distinct v.village from public.village_lots v) l order by random() limit 1;
  end if;
  -- (The garden is looked at only when it may come there: that waits for a lock.)
  if p_where = 'garden' or (p_where is null and v_share > 0 and (v_village is null or random() * 100 < v_share)) then
    if public.monster_garden_free() then
      v_village := 0;
    end if;
  end if;
  if v_village is null then
    return null;
  end if;

  insert into public.monster_events (day, slot, village, seed, total, gather, strength, grey_hours, stains, need)
  select p_day, p_slot, v_village, 1 + floor(random() * 2147483646)::integer, greatest(p_total, p_gather + 60), p_gather, s.strength,
         case when v_village = 0 then 0 else public.hall_number('monsterGreyHours', 24, 0, 72) end, case when v_village = 0 then 0 else 1048575 end,
         public.monster_need(1, s.strength)
  from (select public.hall_number('monsterStrength', 100, 25, 400) / 100 as strength) s
  on conflict do nothing
  returning * into v_event;
  if v_event.id is not null then
    delete from public.monster_events e where e.came_at < now() - interval '70 days';
    perform public.monster_tell_all(v_event.id, p_but);
  end if;
  return v_event;
end;
$fn$;
revoke execute on function public.monster_bring(date, smallint, integer, integer, uuid, text) from public, anon, authenticated;

-- The one that monster_look (0140) calls.
create or replace function public.monster_bring(p_day date, p_slot smallint, p_total integer, p_gather integer, p_but uuid)
returns public.monster_events
language sql
volatile
security definer
set search_path = public
as $fn$
  select public.monster_bring(p_day, p_slot, p_total, p_gather, p_but, null);
$fn$;
revoke execute on function public.monster_bring(date, smallint, integer, integer, uuid) from public, anon, authenticated;

-- As in 0140; preview says 'garden' when it is there.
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
      select p.id, null, 'monster', case when e.village = 0 then 'garden' else e.village::text end || ':' || floor(extract(epoch from e.came_at))::bigint + e.total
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

-- ── 4. The water fight ──────────────────────────────────────────────────
-- As in 0139, but for the blot in the garden. (A round that was open before it came keeps it out, so nothing else has to look.)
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
  v_blot   integer;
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
  v_blot := public.monster_in_garden();
  if v_blot is not null then
    return jsonb_build_object('ok', false, 'reason', 'busy', 'left', v_blot, 'by', 'monster');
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

-- ── 5. For the admin page ───────────────────────────────────────────────
-- (The one without an argument goes: with both there, a call without one could mean either.)
drop function if exists public.admin_monster_call();
create or replace function public.admin_monster_call(p_where text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_event   public.monster_events;
  v_where   text := case when p_where in ('village', 'garden') then p_where end;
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
    round(60 * (public.hall_number('monsterMinutes', 10, 5, 20) - public.hall_number('monsterGather', 3, 1, 5)))::integer + v_gather, v_gather, null, v_where);
  if v_event.id is null then
    return jsonb_build_object('ok', false, 'reason', case
      when (v_where = 'garden' or (v_where is null and public.hall_number('monsterGarden', 50, 0, 100) > 0)) and not public.monster_garden_free() then 'water'
      else 'nobody' end, 'event', null, 'now', null);
  end if;
  perform public.admin_log_action('monster_call', 'monster', v_event.id::text, jsonb_build_object('village', v_event.village));
  return jsonb_build_object('ok', true, 'reason', null, 'event', public.monster_json(v_event), 'now', public.monster_now());
end;
$fn$;
revoke execute on function public.admin_monster_call(text) from public, anon;
grant execute on function public.admin_monster_call(text) to authenticated;

-- As in 0140, and garden: { came, won, lost }, those of them that were in the garden. (The admin page also sees by it that one can choose where.)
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
      'garden', jsonb_build_object('came', count(*) filter (where s.village = 0), 'won', count(*) filter (where s.village = 0 and s.state = 'won'), 'lost', count(*) filter (where s.village = 0 and s.state = 'lost')),
      'fighters', round(avg(s.fighters) filter (where s.state <> 'here'), 1),
      'members', (select count(distinct p.user_id) from public.monster_players p join public.monster_events e on e.id = p.event_id
                  where p.hits > 0 and e.came_at > now() - interval '30 days'),
      'fruits', (select coalesce(sum(p.fruits), 0) from public.monster_players p join public.monster_events e on e.id = p.event_id where e.came_at > now() - interval '30 days'),
      'grey', (select count(*) from public.monster_greys()), 'muted', (select count(*) from public.monster_muted),
      'month', to_char(now() at time zone 'Asia/Seoul', 'YYYY-MM'), 'messages', public.monster_used(),
      'most', (public.hall_number('monsterMonthly', 50, 0, 300) * 10000)::integer)
    from (select public.monster_state(e) as state, e.fighters, e.village from public.monster_events e where e.came_at > now() - interval '30 days') s);
end;
$fn$;
revoke execute on function public.admin_monster_stats() from public, anon;
grant execute on function public.admin_monster_stats() to authenticated;
