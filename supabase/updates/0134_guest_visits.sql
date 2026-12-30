-- area: member
-- ko: 최근 방문에 손님도 함께 — 로그인하지 않은 방문의 들어온·나간·머문 시간을 기록하고, 0133 전의 회원 방문은 로그인 유지 기록으로 채우기
-- en: Guests among the latest visits: when they came, left and how long they stayed; older member visits from their sessions
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- GUESTS BESIDE THE MEMBERS of 0133_member_visits.sql, by the same rules (30
-- minutes without a word end a visit, 150 seconds of silence are not counted)
-- and under the same switch, the site option memberVisits.
--
-- One row a visit. The number is made up by the browser for this visit alone
-- (js/auth.js memberStay) and forgotten with it: the same person coming back
-- in the evening is a new guest, and nothing here says otherwise. Besides the
-- times there is the kind of device, no address and no page. Rows go after
-- seven days, and there are never more than 1000 of them.
--
-- Anybody may call guest_here(), so what it says is worth no more than the
-- visitor count. More than 60 new guests within a minute are turned away.
--
-- MEMBERS FROM BEFORE 0133: the only thing kept of them was the last time they
-- pressed "sign in", which may be months ago although they came yesterday. A
-- sign-in that lasts is renewed when they come back, and auth.sessions knows
-- when: the later of the two is shown now, still with nothing about leaving.
--
-- Until this file has been applied the page finds no guest_here() and rests
-- for ten minutes, and the admin page shows the members of 0133 alone.
--
-- TO TAKE IT BACK: drop the three functions and the table.

-- ── 1. guest_visits: one row a visit ────────────────────────────────────
create table if not exists public.guest_visits (
  id      uuid primary key,
  came_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  stayed  integer not null default 0,
  here    boolean not null default true,
  device  text not null default 'other' check (device in ('ios', 'android', 'pc', 'app_ios', 'app_android', 'other'))
);
create index if not exists guest_visits_came_idx on public.guest_visits (came_at desc);
alter table public.guest_visits enable row level security;
-- No policies and no grants: only the functions below touch the rows.
revoke all on table public.guest_visits from public, anon, authenticated;

-- ── 2. guest_here: I am here, I am leaving, I have signed in ────────────
-- p_state 'here', 'leave', or 'member': the guest has become a member, whose
-- visit is told by member_here() from now on, and is not to stand there twice.
-- false: switched off, or turned away; the page need not go on.
create or replace function public.guest_here(p_id uuid, p_device text default 'other', p_state text default 'here')
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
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
  insert into public.guest_visits as v (id, device)
  values (p_id, case when p_device in ('ios', 'android', 'pc', 'app_ios', 'app_android') then p_device else 'other' end)
  on conflict (id) do update
     set came_at = case when now() - v.seen_at > interval '30 minutes' then now() else v.came_at end,
         stayed  = case when now() - v.seen_at > interval '30 minutes' then 0
                        when now() - v.seen_at <= interval '150 seconds'
                        then v.stayed + greatest(0, round(extract(epoch from now() - v.seen_at)))::integer
                        else v.stayed end,
         seen_at = greatest(v.seen_at, now()),
         here    = true;
  return true;
end;
$fn$;
revoke execute on function public.guest_here(uuid, text, text) from public;
grant execute on function public.guest_here(uuid, text, text) to anon, authenticated;

-- ── 3. sessions_renewed: when each member's sign-in was last renewed ────
-- Kept apart because the table is Supabase's own: should it ever change or be
-- closed to us, the list goes on without it.
create or replace function public.sessions_renewed()
returns table (user_id uuid, renewed timestamptz)
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  return query execute
    'select s.user_id, max(greatest(s.created_at, s.refreshed_at at time zone ''utc'')) from auth.sessions s group by s.user_id';
exception when insufficient_privilege or undefined_table or undefined_column or undefined_function or datatype_mismatch then
  return;
end;
$fn$;
revoke execute on function public.sessions_renewed() from public, anon, authenticated;

-- ── 4. admin_recent_visits: who came last, members and guests ───────────
-- { on, rows: [{ guest, id, username, name, avatar_url, member_type, is_admin,
--   device, came_at, seen_at, stayed, here }, …] }, the latest to come first.
-- p_who 'all', 'members' or 'guests'. A guest has a device and no name; a
-- member from before 0133 has no seen_at, stayed and here.
create or replace function public.admin_recent_visits(p_max integer default 20, p_who text default 'all')
returns json
language plpgsql
stable
security definer
set search_path = public
as $fn$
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
               'came_at', r.came, 'seen_at', r.seen_at, 'stayed', r.stayed,
               'here', r.here and now() - r.seen_at <= interval '150 seconds') order by r.came desc, r.id), '[]'::json)
      from (
        select * from (
          select false as guest, p.id, p.username, p.name, p.avatar_url, p.member_type, p.is_admin, null::text as device,
                 coalesce(v.came_at, greatest(u.last_sign_in_at, s.renewed)) as came, v.seen_at, v.stayed, v.here
          from public.profiles p
          join auth.users u on u.id = p.id
          left join public.member_visits v on v.user_id = p.id
          left join public.sessions_renewed() s on s.user_id = p.id
          where coalesce(p_who, 'all') <> 'guests'
          union all
          select true, g.id, null, null, null, null, false, g.device, g.came_at, g.seen_at, g.stayed, g.here
          from public.guest_visits g
          where coalesce(p_who, 'all') <> 'members' and g.seen_at >= now() - interval '7 days') a
        where a.came is not null
        order by a.came desc, a.id
        limit least(greatest(coalesce(p_max, 20), 1), 100)) r));
end;
$fn$;
revoke execute on function public.admin_recent_visits(integer, text) from public, anon;
grant execute on function public.admin_recent_visits(integer, text) to authenticated; -- (admins only, asked inside)
