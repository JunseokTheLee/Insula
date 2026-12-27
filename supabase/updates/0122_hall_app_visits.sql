-- area: stats
-- ko: 전시장 방문과 앱으로 온 방문 — 방문자 가운데 전시장을 연 기기(회원·게스트)와 Weavo 앱으로 온 기기(아이폰·안드로이드)를 날짜별로 세기
-- en: Visits per day to the exhibition hall (members, guests) and from the Weavo app (iPhone, Android), on the admin page
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- WHAT THE VISITORS DID AND WHERE THEY CAME FROM. visit_days says how many
-- there were; it stays as it is, with record_visit(). These are two further
-- counts of the same devices, once a day each (Korean time):
--   hall  the device opened the exhibition hall — as a member or as a guest.
--         A guest who signs in the same day is moved over to the members,
--         the way record_visit() does it.
--   app   the device opened the site inside the Weavo app. The app and the
--         browser of one phone keep their storage apart, so they are two.
--
-- Five numbers a day and nothing else: no visitor, no address. "Once a day
-- per device" is decided in the page (js/auth.js recordPlacesOnce), so what
-- is told here is worth no more than in record_visit(). Whether somebody is a
-- member is asked here, and so is the site option countVisits.
--
-- Until this file has been applied the page finds no function, does not ask
-- again that day, and the visitors are counted as before.
--
-- TO TAKE IT BACK: drop the two functions and the table.

-- ── 1. hall_app_visit_days: one row a day ───────────────────────────────
create table if not exists public.hall_app_visit_days (
  day          date primary key,
  hall_guests  integer not null default 0,
  hall_members integer not null default 0,
  app_ios      integer not null default 0,
  app_android  integer not null default 0,
  app_other    integer not null default 0
);
alter table public.hall_app_visit_days enable row level security;
-- No policies and no grants: only the two functions below touch the rows.
revoke all on table public.hall_app_visit_days from public, anon, authenticated;

-- ── 2. record_hall_app_visit: one more for today ────────────────────────
-- p_hall       this device is in the hall for the first time today
-- p_was_guest  … and has already been counted there as a guest: moved over
--              (only for somebody signed in, and never below zero)
-- p_app        'ios', 'android' or anything else for the app's first visit
--              today; null when it is no app, or has been counted
create or replace function public.record_hall_app_visit(p_hall boolean default false, p_was_guest boolean default false, p_app text default null)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_hall   boolean := coalesce(p_hall, false);
  v_member integer := case when v_hall and auth.uid() is not null then 1 else 0 end;
  v_guest  integer := case when v_hall and auth.uid() is null then 1 else 0 end;
  v_moved  integer := case when v_member = 1 and coalesce(p_was_guest, false) then 1 else 0 end;
begin
  if not v_hall and p_app is null then return; end if;
  if coalesce((select (settings->>'countVisits')::boolean
               from public.site_settings where id = true), true) is false then
    return;
  end if;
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

-- ── 3. admin_hall_app_visits: the last days, and all there ever were ────
-- { days: [{ day, hall_guests, hall_members, app_ios, app_android,
--   app_other }, …], total: the same five, hall_since, app_since: the first
--   day with such a visit, or null }. The days are complete, the oldest
-- first, with zeros where nobody came. p_days is kept within 1..90.
create or replace function public.admin_hall_app_visits(p_days integer default 10)
returns json
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_days  integer := least(greatest(coalesce(p_days, 10), 1), 90);
  v_today date    := (now() at time zone 'Asia/Seoul')::date;
begin
  if not exists (select 1 from public.profiles where id = auth.uid() and is_admin) then
    raise exception 'admins only';
  end if;
  return json_build_object(
    'days', (
      select json_agg(json_build_object('day', d.day,
               'hall_guests', coalesce(v.hall_guests, 0), 'hall_members', coalesce(v.hall_members, 0),
               'app_ios', coalesce(v.app_ios, 0), 'app_android', coalesce(v.app_android, 0), 'app_other', coalesce(v.app_other, 0)) order by d.day)
      from (select v_today - i as day from generate_series(0, v_days - 1) as i) d
      left join public.hall_app_visit_days v on v.day = d.day),
    'total', (
      select json_build_object('hall_guests', coalesce(sum(hall_guests), 0), 'hall_members', coalesce(sum(hall_members), 0),
               'app_ios', coalesce(sum(app_ios), 0), 'app_android', coalesce(sum(app_android), 0), 'app_other', coalesce(sum(app_other), 0))
      from public.hall_app_visit_days),
    'hall_since', (select min(day) from public.hall_app_visit_days where hall_guests + hall_members > 0),
    'app_since', (select min(day) from public.hall_app_visit_days where app_ios + app_android + app_other > 0));
end;
$fn$;
revoke execute on function public.admin_hall_app_visits(integer) from public, anon;
grant execute on function public.admin_hall_app_visits(integer) to authenticated; -- (admins only, asked inside)
