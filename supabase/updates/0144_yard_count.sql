-- area: hall
-- ko: 마당을 소품 개수로 넓히기 — 같은 소품을 여러 개 놓아도 모두 세어 6·10·15개에서 넓어짐
-- en: Yards grow by number - every thing put up counts, also the same one twice, at 6, 10 and 15
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0143_yard_size.sql and after the page that counts like this is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- Until now a yard grew with the KINDS of things in it. Now it is their number, by
-- the site owner's wish (2027-01-02). How many it takes, how deep a yard is then and
-- how many things it holds stay as they are in 0143 (SIZES, js/hall-village-plan.js).
-- Fence, stepping stones, way in and plants count as little as before. The same thing
-- more than once still has to be owned more than once: yard_save looks at that first.
--
-- Defined again here, each as in 0143 but for this:
--   yard_size   counts all of them
--   yard_me     also `each`: true. By this the page knows how it is counted
-- WHEN 0099, 0110, 0116 OR 0143 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT.
--
-- Everybody who has a yard gets at once what the things in it are worth now. A yard
-- only ever becomes larger. TO TAKE IT BACK: a new file with the two functions as
-- they are in 0143; what has been reached stays.

create or replace function public.yard_size(p_things jsonb)
returns smallint
language sql
immutable
set search_path = public
as $fn$
  select (case when k.n >= 15 then 3 when k.n >= 10 then 2 when k.n >= 6 then 1 else 0 end)::smallint
  from (select jsonb_array_length(coalesce(p_things, '[]'::jsonb)) as n) k;
$fn$;
revoke execute on function public.yard_size(jsonb) from public, anon, authenticated;

-- (What is not theirs any more does not count: yard_state leaves it out.)
update public.village_yards y
   set size = public.yard_size(public.yard_state(y.owner_id) -> 'things')
 where y.size < public.yard_size(public.yard_state(y.owner_id) -> 'things');

create or replace function public.yard_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_home jsonb;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.yards_on() then
    return jsonb_build_object('ok', false, 'yard', null, 'village', null, 'lot', null, 'reason', 'off');
  end if;
  v_home := public.village_home(v_uid);
  return jsonb_build_object(
    'ok', v_home is not null,
    'yard', case when v_home is not null then public.yard_state(v_uid) end,
    'village', v_home -> 'village', 'lot', v_home -> 'lot',
    'reason', case when v_home is null then 'none' end, 'gates', true, 'grows', true, 'each', true)
    || case when v_home is not null and public.village_gifts_on() then jsonb_build_object('gifts', public.village_gift_counts(v_uid)) else '{}'::jsonb end;
end;
$fn$;
revoke execute on function public.yard_me() from public, anon;
grant execute on function public.yard_me() to authenticated;
