-- area: member
-- ko: 최근 접속한 회원 — 회원마다 마지막으로 들어온 시간·나간 시간·머문 시간을 기록해 관리자 "회원" 탭 맨 위에 보이기
-- en: Members seen lately: when each came last, when they left, how long they stayed (admin page, Members tab)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- THE LAST VISIT OF EACH MEMBER, one row each and no history. Signing in
-- happens once and then lasts for weeks, so "came" is opening the site while
-- signed in, not the sign-in itself. The page (js/auth.js, memberStay) tells
-- once a minute that it is still being looked at, and once more when it is
-- closed or put away.
--   came_at  the visit began. A new one begins after 30 minutes without a word.
--   seen_at  the last word heard: when they left, once here is false.
--   stayed   seconds the site was really on their screen. Two words up to 150
--            seconds apart count as one stretch, a longer gap does not count;
--            two devices at once count once.
--   here     false after "I am leaving"; somebody not heard of for 150 seconds
--            is taken to have left as well (a phone that was switched off).
--
-- Nobody but an admin can read it, and a member can only ever move their own
-- row, with the server's clock. It goes when the account is deleted.
--
-- Members who have not come since this was applied are shown with the time of
-- their last real sign-in (auth.users), and no more than that.
--
-- Until this file has been applied the page finds no function and stops
-- asking for ten minutes.
--
-- TO TAKE IT BACK: drop the three functions and the table.

-- ── 1. member_visits: one row a member ──────────────────────────────────
create table if not exists public.member_visits (
  user_id uuid primary key references auth.users(id) on delete cascade,
  came_at timestamptz not null default now(),
  seen_at timestamptz not null default now(),
  stayed  integer not null default 0,
  here    boolean not null default true
);
alter table public.member_visits enable row level security;
-- No policies and no grants: only the functions below touch the rows.
revoke all on table public.member_visits from public, anon, authenticated;

-- ── 2. the switch ───────────────────────────────────────────────────────
create or replace function public.member_visits_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((select settings -> 'memberVisits' = 'true'::jsonb from public.site_settings where id = true), false);
$fn$;
revoke execute on function public.member_visits_on() from public, anon, authenticated;

-- ── 3. member_here: I am here, or I am leaving ──────────────────────────
-- false: it is switched off, or nobody is signed in; the page need not go on.
-- Leaving never begins a visit: it only ends the one there is.
create or replace function public.member_here(p_leaving boolean default false)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.member_visits_on() then return false; end if;

  if coalesce(p_leaving, false) then
    update public.member_visits
       set stayed  = stayed + case when now() - seen_at <= interval '150 seconds'
                                   then greatest(0, round(extract(epoch from now() - seen_at)))::integer else 0 end,
           -- After a long silence they had left already, back then.
           seen_at = case when now() - seen_at <= interval '150 seconds' then greatest(seen_at, now()) else seen_at end,
           here    = false
     where user_id = v_uid;
    return true;
  end if;

  insert into public.member_visits as v (user_id) values (v_uid)
  on conflict (user_id) do update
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
revoke execute on function public.member_here(boolean) from public, anon;
grant execute on function public.member_here(boolean) to authenticated;

-- ── 4. admin_member_visits: who came last ───────────────────────────────
-- { on, rows: [{ id, username, name, avatar_url, member_type, is_admin,
--   came_at, seen_at, stayed, here }, …] }, the latest to come first.
-- seen_at, stayed and here are null where only the sign-in is known.
create or replace function public.admin_member_visits(p_max integer default 20)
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
               'id', r.id, 'username', r.username, 'name', r.name, 'avatar_url', r.avatar_url,
               'member_type', r.member_type, 'is_admin', r.is_admin,
               'came_at', r.came, 'seen_at', r.seen_at, 'stayed', r.stayed,
               'here', r.here and now() - r.seen_at <= interval '150 seconds') order by r.came desc, r.id), '[]'::json)
      from (
        select p.id, p.username, p.name, p.avatar_url, p.member_type, p.is_admin,
               coalesce(v.came_at, u.last_sign_in_at) as came, v.seen_at, v.stayed, v.here
        from public.profiles p
        join auth.users u on u.id = p.id
        left join public.member_visits v on v.user_id = p.id
        where coalesce(v.came_at, u.last_sign_in_at) is not null
        order by came desc, p.id
        limit least(greatest(coalesce(p_max, 20), 1), 100)) r));
end;
$fn$;
revoke execute on function public.admin_member_visits(integer) from public, anon;
grant execute on function public.admin_member_visits(integer) to authenticated; -- (admins only, asked inside)

-- ── Switch it on ────────────────────────────────────────────────────────
update public.site_settings
   set settings = settings || '{"memberVisits": true}'::jsonb, updated_at = now()
 where id = true and not (settings ? 'memberVisits');
