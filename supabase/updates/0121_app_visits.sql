-- area: stats
-- ko: 앱 다운로드 주소 방문 — weavo.art/app 으로 들어온 기기를 날짜별로 아이폰·안드로이드·그 밖으로 세어 관리자 화면에 보이기
-- en: Visits to the app download address (weavo.art/app) per day: iPhone, Android and others, on the admin page
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- FOR SEEING WHAT AN ADVERTISEMENT BRINGS: it points at weavo.art/app
-- (functions/app.js), a page that loads none of the site's scripts and hands
-- phones on to their store, so none of its visitors were counted anywhere.
--
-- Three numbers a day (Korean time) and nothing else: no visitor, no address,
-- no advertisement behind the link. They stay apart from visit_days: whoever
-- comes from /app to the website is a visitor there as well, as before.
-- Phones that have the app open it straight away and never get to the page,
-- so they are not in here.
--
-- What a browser says is worth no more than in record_visit(): once a day per
-- device is decided in the page. The site option countVisits is asked here.
--
-- Until this file has been applied the page finds no function and nothing is
-- counted; it sends people to the stores just the same.
--
-- TO TAKE IT BACK: drop the two functions and the table.

-- ── 1. app_visit_days: one row a day ────────────────────────────────────
create table if not exists public.app_visit_days (
  day     date primary key,
  ios     integer not null default 0,
  android integer not null default 0,
  other   integer not null default 0
);
alter table public.app_visit_days enable row level security;
-- No policies and no grants: only the two functions below touch the rows.
revoke all on table public.app_visit_days from public, anon, authenticated;

-- ── 2. record_app_visit: one more for today ─────────────────────────────
-- p_kind: 'ios', 'android' or anything else. For everybody, signed in or not.
create or replace function public.record_app_visit(p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if coalesce((select (settings->>'countVisits')::boolean
               from public.site_settings where id = true), true) is false then
    return;
  end if;
  insert into public.app_visit_days as v (day, ios, android, other)
  values ((now() at time zone 'Asia/Seoul')::date,
          case when p_kind = 'ios' then 1 else 0 end,
          case when p_kind = 'android' then 1 else 0 end,
          case when p_kind in ('ios', 'android') then 0 else 1 end)
  on conflict (day) do update
    set ios     = v.ios     + excluded.ios,
        android = v.android + excluded.android,
        other   = v.other   + excluded.other;
end;
$fn$;
revoke execute on function public.record_app_visit(text) from public;
grant execute on function public.record_app_visit(text) to anon, authenticated;

-- ── 3. admin_app_visits: the last days, and all there ever were ─────────
-- { days: [{ day, ios, android, other }, …], total: { ios, android, other },
--   since: the first day with a number, or null }. The days are complete, the
-- oldest first, with zeros where nobody came. p_days is kept within 1..90.
create or replace function public.admin_app_visits(p_days integer default 10)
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
      select json_agg(json_build_object('day', d.day, 'ios', coalesce(v.ios, 0),
                                        'android', coalesce(v.android, 0), 'other', coalesce(v.other, 0)) order by d.day)
      from (select v_today - i as day from generate_series(0, v_days - 1) as i) d
      left join public.app_visit_days v on v.day = d.day),
    'total', (
      select json_build_object('ios', coalesce(sum(ios), 0), 'android', coalesce(sum(android), 0), 'other', coalesce(sum(other), 0))
      from public.app_visit_days),
    'since', (select min(day) from public.app_visit_days));
end;
$fn$;
revoke execute on function public.admin_app_visits(integer) from public, anon;
grant execute on function public.admin_app_visits(integer) to authenticated; -- (admins only, asked inside)
