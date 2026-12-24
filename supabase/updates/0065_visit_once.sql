-- area: stats
-- ko: 방문 통계 — 로그인 없이 왔다가 같은 날 로그인한 기기를 두 번 세지 않고 회원 1로만 세기
-- en: Visitor statistics — a browser that comes as a guest and signs in the same day counts once, as a member
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on supabase_visit_stats.sql (visit_days, record_visit). That file
-- must not be run again after this one: it would bring back the function
-- without a parameter beside the new one, and PostgREST, unable to choose
-- between the two, would refuse every call.
--
-- Until now a browser counted once a day PER KIND, so whoever arrived signed
-- out and then signed in was one guest and one member — two visits. Now
-- js/auth.js says, when it reports a member, whether this browser has already
-- been counted as a guest today, and that one is moved over: a guest less, a
-- member more. A member who signs out is not counted again; that is decided
-- in the browser alone.
--
-- What can be told to it is worth no more than before: only somebody signed
-- in can move a guest, one at a time, and never below zero. The days that
-- have passed stay as they are — no visitor was ever written down, so nobody
-- can tell which of them were counted twice.
--
-- A call without the parameter (a page opened before the deployment) does
-- what it always did. Until this file has been applied js/auth.js finds no
-- function with the parameter and calls the former one.
--
-- TO TAKE IT BACK: drop function public.record_visit(boolean); and then run
-- part 2 of supabase_visit_stats.sql.

-- Not both at once: a call without a parameter would fit either of them.
drop function if exists public.record_visit();

create or replace function public.record_visit(p_was_guest boolean default false)
returns void
language plpgsql
security definer
set search_path = public
as $$
declare
  v_today  date    := (now() at time zone 'Asia/Seoul')::date;
  v_member integer := case when auth.uid() is not null then 1 else 0 end;
  v_moved  integer := case when auth.uid() is not null and coalesce(p_was_guest, false) then 1 else 0 end;
begin
  if coalesce((select (settings->>'countVisits')::boolean
               from public.site_settings where id = true), true) is false then
    return;
  end if;
  insert into public.visit_days as v (day, guests, members)
  values (v_today, 1 - v_member, v_member)
  on conflict (day) do update
    set guests  = greatest(v.guests + excluded.guests - v_moved, 0),
        members = v.members + excluded.members;
end;
$$;

revoke execute on function public.record_visit(boolean) from public;
grant execute on function public.record_visit(boolean) to anon, authenticated;

-- PostgREST has to notice that the function takes a parameter now.
notify pgrst, 'reload schema';
