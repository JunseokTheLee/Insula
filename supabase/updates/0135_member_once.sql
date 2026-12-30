-- area: stats
-- ko: 방문 통계 — 회원은 기기를 여러 대 써도 하루에 한 명으로 세기(방문자 수와 전시장 방문)
-- en: Visitor statistics: a member counts once a day however many devices they use (visitors, and visits to the hall)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Until now every browser counted: a member with a computer and a phone, or
-- with the app and the browser of one phone, was two members, and the number
-- beside the logo was higher than the members in the list of latest visits.
-- The page cannot know of the other device, so it is decided here. It goes on
-- telling once a day per browser (js/auth.js); nothing there has to change.
--
-- member_days keeps, for today alone, WHICH members have been counted. The
-- rows of earlier days are deleted by the first member of the next one, so no
-- history of anybody's visits comes of it.
--
-- A guest is still a device: nobody can tell who it is. Who came as a guest
-- and then signs in stops being that guest, whether or not they have been
-- counted on another device. The app's visits stay visits of devices, too.
-- Past days stay as they are: nobody was ever written down.
--
-- Redefines record_visit() of 0065 and record_hall_app_visit() of 0122: should
-- either be run again, run this file after it.
--
-- TO TAKE IT BACK: run 0065 and 0122 again, then drop table public.member_days.

-- ── 1. member_days: who has been counted today ──────────────────────────
create table if not exists public.member_days (
  day     date not null,
  user_id uuid not null references auth.users(id) on delete cascade,
  site    boolean not null default false,
  hall    boolean not null default false,
  primary key (day, user_id)
);
alter table public.member_days enable row level security;
-- No policies and no grants: only the functions below touch the rows.
revoke all on table public.member_days from public, anon, authenticated;

-- Those seen today have been counted already, before this file was applied.
do $do$
begin
  if to_regclass('public.member_visits') is not null then
    insert into public.member_days (day, user_id, site)
    select (now() at time zone 'Asia/Seoul')::date, v.user_id, true
    from public.member_visits v
    where (v.seen_at at time zone 'Asia/Seoul')::date = (now() at time zone 'Asia/Seoul')::date
    on conflict (day, user_id) do nothing;
  end if;
end;
$do$;

-- ── 2. member_first: whether this is the member's first time today ──────
-- p_what 'site' or 'hall'. Two devices at the same moment: one of them waits
-- for the other's row and then finds it there.
create or replace function public.member_first(p_what text)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if v_uid is null then return false; end if;
  delete from public.member_days where day < v_today;
  insert into public.member_days as d (day, user_id, site, hall)
  values (v_today, v_uid, p_what = 'site', p_what = 'hall')
  on conflict (day, user_id) do update
     set site = d.site or excluded.site, hall = d.hall or excluded.hall
   where (excluded.site and not d.site) or (excluded.hall and not d.hall);
  return found;
end;
$fn$;
revoke execute on function public.member_first(text) from public, anon, authenticated;

-- ── 3. record_visit: as in 0065, a member once ──────────────────────────
create or replace function public.record_visit(p_was_guest boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today  date    := (now() at time zone 'Asia/Seoul')::date;
  v_signed boolean := auth.uid() is not null;
  v_member integer := 0;
  v_moved  integer := case when auth.uid() is not null and coalesce(p_was_guest, false) then 1 else 0 end;
begin
  if coalesce((select (settings->>'countVisits')::boolean
               from public.site_settings where id = true), true) is false then
    return;
  end if;
  if v_signed and public.member_first('site') then v_member := 1; end if;
  if v_signed and v_member = 0 and v_moved = 0 then return; end if;
  insert into public.visit_days as v (day, guests, members)
  values (v_today, case when v_signed then 0 else 1 end, v_member)
  on conflict (day) do update
    set guests  = greatest(v.guests + excluded.guests - v_moved, 0),
        members = v.members + excluded.members;
end;
$$;
revoke execute on function public.record_visit(boolean) from public;
grant execute on function public.record_visit(boolean) to anon, authenticated;

-- ── 4. record_hall_app_visit: as in 0122, a member of the hall once ─────
create or replace function public.record_hall_app_visit(p_hall boolean default false, p_was_guest boolean default false, p_app text default null)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_hall   boolean := coalesce(p_hall, false);
  v_member integer := 0;
  v_guest  integer := case when v_hall and auth.uid() is null then 1 else 0 end;
  v_moved  integer := case when v_hall and auth.uid() is not null and coalesce(p_was_guest, false) then 1 else 0 end;
begin
  if not v_hall and p_app is null then return; end if;
  if coalesce((select (settings->>'countVisits')::boolean
               from public.site_settings where id = true), true) is false then
    return;
  end if;
  if v_hall and auth.uid() is not null and public.member_first('hall') then v_member := 1; end if;
  insert into public.hall_app_visit_days as v (day, hall_guests, hall_members, app_ios, app_android, app_other)
  values ((now() at time zone 'Asia/Seoul')::date, v_guest, v_member,
          case when p_app = 'ios' then 1 else 0 end,
          case when p_app = 'android' then 1 else 0 end,
          case when p_app is null or p_app in ('ios', 'android') then 0 else 1 end)
  on conflict (day) do update
    set hall_guests  = greatest(v.hall_guests + excluded.hall_guests - v_moved, 0),
        hall_members = v.hall_members + excluded.hall_members,
        app_ios      = v.app_ios      + excluded.app_ios,
        app_android  = v.app_android  + excluded.app_android,
        app_other    = v.app_other    + excluded.app_other;
end;
$fn$;
revoke execute on function public.record_hall_app_visit(boolean, boolean, text) from public;
grant execute on function public.record_hall_app_visit(boolean, boolean, text) to anon, authenticated;
