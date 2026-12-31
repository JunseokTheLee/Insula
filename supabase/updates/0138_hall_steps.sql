-- area: stats
-- ko: 전시장 손님이 어디까지 해 보고 나가는지 단계별로 세기, 그리고 최근 방문에서 움직임이 없던 손님을 따로 접어 두기
-- en: How far guests get in the hall, step by step; guests who never touched the page set apart in the latest visits
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- PART ONE, THE STEPS. A visit to the hall without signing in goes through
--   open     the page is there, the 3D files are not yet
--   ready    the doors are open: the hall can be seen
--   touch    pressed something, used a key or the wheel, themselves
--   walk     took the first step themselves
--   colour   got the colours of the first picture
--   stay30, stay60   looked at the open hall for so many seconds
-- and may also be shown round (auto) and told the story (story, storyEnd).
-- js/hall-steps.js decides which of them a visit has reached and says each of
-- them once. Here is one number a day for every step and kind of device, and
-- nothing else: no visitor, no address, no number that would tell one visit
-- from another. Hence nobody can say later who it was that left.
--
-- Anybody may call hall_step(), so the numbers are worth as much as the
-- visitor count is. Only the names above are taken, each once a call, and no
-- more than 240 calls a minute from everybody together. It follows the site
-- option countVisits.
--
-- PART TWO, THE LATEST VISITS (0134). Many of the guests there are programs
-- that open the page every half hour and do nothing. A guest's row now knows
-- whether the page has ever been touched, and whether it was last heard of in
-- the hall or on another page: one of two words, never the address of the page.
-- Both come as new values of p_state, not as new arguments: a page that is
-- older than this file goes on as before, and so does this function when it is
-- older than the page ('site', 'hall' and 'touch' are 'here' to it).
-- Rows from before are not known to have been quiet: touched is null there,
-- and they stay in the list.
--
-- Redefines guest_here() and admin_recent_visits() of 0134: should that file
-- be run again, run this one after it.
--
-- TO TAKE IT BACK: run 0134 again; drop the functions hall_step and
-- admin_hall_steps and the tables hall_steps and hall_steps_pace; drop the
-- columns touched and place of guest_visits.

-- ── 1. hall_steps: how many got how far, a day ──────────────────────────
create table if not exists public.hall_steps (
  day    date not null,
  device text not null check (device in ('phone', 'pc')),
  step   text not null check (step in ('open', 'ready', 'touch', 'walk', 'colour', 'stay30', 'stay60', 'auto', 'story', 'storyEnd')),
  n      integer not null default 0,
  primary key (day, device, step)
);
alter table public.hall_steps enable row level security;
-- No policies and no grants: only the functions below touch the rows.
revoke all on table public.hall_steps from public, anon, authenticated;

-- How many calls there were in the minute that is running. One row.
create table if not exists public.hall_steps_pace (
  id    boolean primary key default true check (id),
  began timestamptz not null default now(),
  calls integer not null default 0
);
alter table public.hall_steps_pace enable row level security;
revoke all on table public.hall_steps_pace from public, anon, authenticated;
insert into public.hall_steps_pace (id) values (true) on conflict (id) do nothing;

-- ── 2. hall_step: this visit has got so far ─────────────────────────────
-- p_steps: what it has reached since it last said so. false: this is not
-- counted (switched off, or a member), and the page need not go on.
create or replace function public.hall_step(p_steps text[], p_device text default 'pc')
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_calls integer;
begin
  if auth.uid() is not null then return false; end if;
  if coalesce((select (settings->>'countVisits')::boolean
               from public.site_settings where id = true), true) is false then
    return false;
  end if;
  -- Ten names there are; whoever sends a longer list is not our page.
  if p_steps is null or cardinality(p_steps) not between 1 and 10 then return true; end if;

  update public.hall_steps_pace
     set calls = case when now() - began >= interval '1 minute' then 1 else least(calls + 1, 241) end,
         began = case when now() - began >= interval '1 minute' then now() else began end
   where id
  returning calls into v_calls;
  if v_calls > 240 then return true; end if;

  insert into public.hall_steps as h (day, device, step, n)
  select (now() at time zone 'Asia/Seoul')::date, case when p_device = 'phone' then 'phone' else 'pc' end, s.step, 1
  from (select distinct t.step from unnest(p_steps) as t(step)
        where t.step in ('open', 'ready', 'touch', 'walk', 'colour', 'stay30', 'stay60', 'auto', 'story', 'storyEnd')) s
  on conflict (day, device, step) do update set n = h.n + 1;
  return true;
end;
$fn$;
revoke execute on function public.hall_step(text[], text) from public;
grant execute on function public.hall_step(text[], text) to anon, authenticated;

-- ── 3. admin_hall_steps: the last days together ─────────────────────────
-- { on, days, since: the first day that was counted, or null,
--   steps: { phone: { open: n, … }, pc: { … } } }. A step nobody got to is
-- not there. p_days is kept within 1..90, today being one of them.
create or replace function public.admin_hall_steps(p_days integer default 7)
returns json
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_days  integer := least(greatest(coalesce(p_days, 7), 1), 90);
  v_first date    := (now() at time zone 'Asia/Seoul')::date - (v_days - 1);
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'admins only';
  end if;
  return json_build_object(
    'on', coalesce((select (settings->>'countVisits')::boolean from public.site_settings where id = true), true),
    'days', v_days,
    'since', (select min(day) from public.hall_steps),
    'steps', (
      select coalesce(json_object_agg(d.device, d.steps), '{}'::json)
      from (select s.device, json_object_agg(s.step, s.n) as steps
            from (select device, step, sum(n) as n from public.hall_steps where day >= v_first group by device, step) s
            group by s.device) d));
end;
$fn$;
revoke execute on function public.admin_hall_steps(integer) from public, anon;
grant execute on function public.admin_hall_steps(integer) to authenticated; -- (admins only, asked inside)

-- ── 4. guest_visits: touched at all, and where last ─────────────────────
-- null: not known (a visit from before, or told by a page from before).
alter table public.guest_visits add column if not exists touched boolean;
alter table public.guest_visits add column if not exists place text;
alter table public.guest_visits drop constraint if exists guest_visits_place_check;
alter table public.guest_visits add constraint guest_visits_place_check check (place in ('hall', 'site'));

-- ── 5. guest_here: the same as in 0134, with three more words ───────────
-- p_state 'site' or 'hall': I am here, on a page of the site or in the hall;
-- 'touch': here, and I have just touched the page for the first time;
-- 'here': here, said by a page that does not know the other three;
-- 'leave' and 'member' as before.
create or replace function public.guest_here(p_id uuid, p_device text default 'other', p_state text default 'here')
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  -- Nobody is called quiet by a page that would not tell of the first touch.
  v_touched boolean := case p_state when 'touch' then true when 'site' then false when 'hall' then false end;
  v_place   text    := case when p_state in ('site', 'hall') then p_state end;
begin
  if p_id is null or not public.member_visits_on() then return false; end if;

  if p_state = 'member' then
    if auth.uid() is not null then delete from public.guest_visits where id = p_id; end if;
    return true;
  end if;
  -- Somebody signed in is no guest, whatever the page thinks.
  if auth.uid() is not null then return false; end if;

  if p_state = 'leave' then
    update public.guest_visits
       set stayed  = stayed + case when now() - seen_at <= interval '150 seconds'
                                   then greatest(0, round(extract(epoch from now() - seen_at)))::integer else 0 end,
           seen_at = case when now() - seen_at <= interval '150 seconds' then greatest(seen_at, now()) else seen_at end,
           here    = false
     where id = p_id;
    return true;
  end if;

  if not exists (select 1 from public.guest_visits where id = p_id) then
    if (select count(*) from public.guest_visits where came_at > now() - interval '1 minute') >= 60 then return false; end if;
    delete from public.guest_visits
     where seen_at < now() - interval '7 days'
        or id in (select id from public.guest_visits order by came_at desc, id offset 999);
  end if;
  insert into public.guest_visits as v (id, device, touched, place)
  values (p_id, case when p_device in ('ios', 'android', 'pc', 'app_ios', 'app_android') then p_device else 'other' end, v_touched, v_place)
  on conflict (id) do update
     set came_at = case when now() - v.seen_at > interval '30 minutes' then now() else v.came_at end,
         stayed  = case when now() - v.seen_at > interval '30 minutes' then 0
                        when now() - v.seen_at <= interval '150 seconds'
                        then v.stayed + greatest(0, round(extract(epoch from now() - v.seen_at)))::integer
                        else v.stayed end,
         seen_at = greatest(v.seen_at, now()),
         here    = true,
         -- Once touched is touched; and what was not known at the beginning is not known later.
         touched = v.touched or (v_touched is true) or null::boolean is true,
         place   = coalesce(v_place, v.place);
  return true;
end;
$fn$;
revoke execute on function public.guest_here(uuid, text, text) from public;
grant execute on function public.guest_here(uuid, text, text) to anon, authenticated;

-- ── 6. admin_recent_visits: the quiet guests apart ──────────────────────
-- As in 0134, and besides: a guest's row has touched and place, `rows` is
-- without the guests who never touched the page, and
-- quiet: { n: how many there are of them within the seven days that guests are
--   kept, rows: the latest, as many as p_max }. For 'members' there are none.
create or replace function public.admin_recent_visits(p_max integer default 20, p_who text default 'all')
returns json
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_max integer := least(greatest(coalesce(p_max, 20), 1), 100);
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'admins only';
  end if;
  return json_build_object(
    'on', public.member_visits_on(),
    'rows', (
      select coalesce(json_agg(json_build_object(
               'guest', r.guest, 'id', r.id, 'username', r.username, 'name', r.name, 'avatar_url', r.avatar_url,
               'member_type', r.member_type, 'is_admin', r.is_admin, 'device', r.device,
               'came_at', r.came, 'seen_at', r.seen_at, 'stayed', r.stayed, 'touched', r.touched, 'place', r.place,
               'here', r.here and now() - r.seen_at <= interval '150 seconds') order by r.came desc, r.id), '[]'::json)
      from (
        select * from (
          select false as guest, p.id, p.username, p.name, p.avatar_url, p.member_type, p.is_admin, null::text as device,
                 coalesce(v.came_at, greatest(u.last_sign_in_at, s.renewed)) as came, v.seen_at, v.stayed, v.here,
                 null::boolean as touched, null::text as place
          from public.profiles p
          join auth.users u on u.id = p.id
          left join public.member_visits v on v.user_id = p.id
          left join public.sessions_renewed() s on s.user_id = p.id
          where coalesce(p_who, 'all') <> 'guests'
          union all
          select true, g.id, null, null, null, null, false, g.device, g.came_at, g.seen_at, g.stayed, g.here, g.touched, g.place
          from public.guest_visits g
          where coalesce(p_who, 'all') <> 'members' and g.seen_at >= now() - interval '7 days' and g.touched is distinct from false) a
        where a.came is not null
        order by a.came desc, a.id
        limit v_max) r),
    'quiet', (
      select json_build_object(
        'n', (select count(*) from public.guest_visits g
              where coalesce(p_who, 'all') <> 'members' and g.seen_at >= now() - interval '7 days' and g.touched is false),
        'rows', (
          select coalesce(json_agg(json_build_object('guest', true, 'id', q.id, 'device', q.device, 'came_at', q.came_at,
                   'seen_at', q.seen_at, 'stayed', q.stayed, 'touched', false, 'place', q.place,
                   'here', q.here and now() - q.seen_at <= interval '150 seconds') order by q.came_at desc, q.id), '[]'::json)
          from (select g.* from public.guest_visits g
                where coalesce(p_who, 'all') <> 'members' and g.seen_at >= now() - interval '7 days' and g.touched is false
                order by g.came_at desc, g.id limit v_max) q))));
end;
$fn$;
revoke execute on function public.admin_recent_visits(integer, text) from public, anon;
grant execute on function public.admin_recent_visits(integer, text) to authenticated; -- (admins only, asked inside)
