-- area: hall
-- ko: 마을 공용 자리에 한 사람이 놓을 수 있는 개수 제한 없애기
-- en: No limit any more on how many things one member puts up on the village's common ground
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0130_more_favours.sql and after the page that knows of it is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- Until now one member could put up two things at a time (site option villageGiftsEach). Now as many as places are free: a
-- village has twenty. Everything else is as it was: only in the village one lives in, only what one owns and what stands
-- nowhere else, and what a neighbour has put up is left alone.
--
--   village_gift          0110, without the count: the reason 'many' is gone
--   village_gifts_each    is needed no more. The option's value stays among the settings, nobody reads it
--
-- If 0110 is run again, this file has to be run after it.
--
-- To take it back: run village_gifts_each and village_gift of 0110 again. What stands there by then stays.

create or replace function public.village_gift(p_village integer, p_spot integer, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_size   text := public.village_gift_size(p_spot);
  v_owner  uuid;
  v_had    text;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.village_gifts_on() then
    return jsonb_build_object('ok', false, 'gifts', '[]'::jsonb, 'reason', 'off');
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif (public.village_home(v_uid) ->> 'village')::integer is distinct from p_village then
    v_reason := 'home';
  elsif v_size is null or not exists (
          select 1 from public.atelier_items i where i.key = p_key and (i.commons = 'small' or i.commons = v_size)) then
    v_reason := 'place';
  end if;

  if v_reason is null then
    -- In line with buying, selling and furnishing atelier and yard.
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    -- What was given once and is needed elsewhere since: that place is given up.
    delete from public.village_gifts g
     where g.owner_id = v_uid
       and not exists (select 1 from public.village_gifts_of(v_uid) o where o.village = g.village and o.spot = g.spot);
    select g.owner_id, g.item_key into v_owner, v_had from public.village_gifts g where g.village = p_village and g.spot = p_spot;
    if v_owner <> v_uid then
      if exists (select 1 from public.village_gifts_of(v_owner) o where o.village = p_village and o.spot = p_spot) then
        v_reason := 'taken';
      else
        delete from public.village_gifts g where g.village = p_village and g.spot = p_spot and g.owner_id = v_owner;
        v_owner := null;
      end if;
    end if;
  end if;

  if v_reason is null and (v_owner is distinct from v_uid or v_had <> p_key) then
    if public.atelier_has(v_uid, p_key) - public.yard_count(public.yard_now(v_uid), p_key) - coalesce((
         select count(*) from public.ateliers a cross join lateral jsonb_array_elements(a.things) as u (e)
         where a.owner_id = v_uid and u.e ->> 'key' = p_key), 0) < 1 then
      v_reason := 'missing';
    else
      insert into public.village_gifts as g (village, spot, owner_id, item_key) values (p_village, p_spot, v_uid, p_key)
      on conflict (village, spot) do update set item_key = excluded.item_key, at = now() where g.owner_id = v_uid;
      if not found then
        v_reason := 'taken';
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'gifts', public.village_gift_rows(p_village, v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.village_gift(integer, integer, text) from public, anon;
grant execute on function public.village_gift(integer, integer, text) to authenticated;

drop function if exists public.village_gifts_each();
