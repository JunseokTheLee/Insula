-- area: hall
-- ko: 받은 선물 카드에 준 사람의 이름 표시
-- en: The card of a present that has arrived says who it is from
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on 0066_hall_present.sql (hall_presents, hall_open_presents).
--
-- Until now hall_open_presents() did not tell who had given something, because
-- in the hall nobody was ever named. The site owner has decided (2026-12-25)
-- that whoever gets a present sees its giver's name for a moment
-- (js/hall-greet.js), and the sheet in which a present is chosen says so to the
-- giver. This adds their user id, `from`; the page reads the name of that
-- profile itself. Only to the one the present is for, as before. null: that
-- account is gone.
--
-- Pages from before this file do not look at it; without this file the card
-- says what it always did.
--
-- TO TAKE IT BACK: run §4 of 0066_hall_present.sql again.

create or replace function public.hall_open_presents()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_list jsonb;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  -- Two tabs do not both show the card.
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));

  with opened as (
    update public.hall_presents g
       set seen_at = now()
     where g.id in (
       select t.id from public.hall_presents t
       where t.to_id = v_uid and t.seen_at is null
       order by t.at, t.id
       limit 20
     )
    returning g.id, g.item_key, g.by_room, g.at, g.from_id
  )
  select coalesce(
           jsonb_agg(jsonb_build_object('key', o.item_key, 'by', case when o.by_room then 'room' else 'near' end, 'at', o.at, 'from', o.from_id)
                     order by o.at, o.id),
           '[]'::jsonb)
    into v_list
  from opened o;
  return v_list;
end;
$fn$;
revoke execute on function public.hall_open_presents() from public, anon;
grant execute on function public.hall_open_presents() to authenticated;
