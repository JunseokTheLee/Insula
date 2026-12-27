-- area: hall
-- ko: 전시장에서 곁에 있는 회원에게 그림열매 선물하기
-- en: Giving picture fruits to a member standing beside me in the hall
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing.
--
-- Builds on 0108_admin_fruit_gift_member.sql (fruit_presents.by_near, and
-- hall_open_presents, which says it). Two functions are defined again here, each
-- as it is in the file named but for what is said below. THIS FILE HAS THE
-- NEWEST OF THEM; if one of those is ever run again, this has to be run after it:
--   garden_fruit_gift   0091_atelier_gifts.sql (before it 0073, 0069)
--   garden_fruits       0069_garden_fruits.sql
--
-- p_near, the last argument: the fruits are for somebody beside me, as when a
-- thing is given (hall_gift without p_room). So they need not be an artist with
-- a room, and they are not notified: they see it, and the card with what has been
-- given to me comes at once, or, if they have gone by then or their page is an
-- old one, when they next come in. Whether they do stand beside me only the two
-- browsers know; hall_gift does not ask either.
-- All else is as with every present of fruits: 1, 3 or 5 out of my own, the same
-- limit of a day for all of them together, neither of it for an admin, never to
-- oneself, to somebody who has not finished signing up, or after one of the two
-- has blocked the other.
--
-- A page from before this file does not send the argument, and nothing changes
-- for it. The other way round, garden_fruits() says gift_near: before this file
-- has been applied nobody beside me is offered any.
--
-- NO SITE OPTION OF ITS OWN: gardenFruitEnabled and hallGiftEnabled, as before.
--
-- TO TAKE IT BACK: a new file with the two functions as they are in the files
-- above, after dropping garden_fruit_gift with its five arguments.

alter table public.fruit_presents add column if not exists by_near boolean not null default false;

-- ── 1. Giving ───────────────────────────────────────────────────────────
-- (The one with four arguments goes: a call that fits both is refused as ambiguous.)
drop function if exists public.garden_fruit_gift(uuid, uuid, integer, boolean);
create or replace function public.garden_fruit_gift(p_ticket uuid, p_to uuid, p_n integer, p_atelier boolean default false, p_near boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_answer  jsonb;
  v_state   jsonb;
  v_reason  text;
  v_free    boolean;
  v_atelier boolean := coalesce(p_atelier, false);
  v_near    boolean := coalesce(p_near, false) and not v_atelier;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not (public.garden_fruit_on() and public.hall_on('hallItemsEnabled')
          and coalesce((select (s.settings ->> 'hallGiftEnabled')::boolean
                        from public.site_settings s where s.id = true), false)
          and (not v_atelier or public.atelier_gifts_on())) then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;

  -- Both visitors' fruits change: their two locks, in the order of hall_gift.
  perform pg_advisory_xact_lock(hashtext('hall'), least(hashtext(v_uid::text), hashtext(coalesce(p_to, v_uid)::text)));
  perform pg_advisory_xact_lock(hashtext('hall'), greatest(hashtext(v_uid::text), hashtext(coalesce(p_to, v_uid)::text)));
  select t.answer into v_answer from public.fruit_tickets t where t.user_id = v_uid and t.ticket = p_ticket;
  if v_answer is not null then
    return public.garden_fruit_state(v_uid) || v_answer;
  end if;

  v_state := public.garden_fruit_state(v_uid);
  -- Asked of the profile itself, not taken from anything the browser sent.
  v_free := coalesce((select p.is_admin from public.profiles p where p.id = v_uid), false);
  if p_to = v_uid then
    v_reason := 'own';
  elsif v_atelier and not public.atelier_may(p_to, v_uid) then
    v_reason := 'closed';
  elsif p_ticket is null or p_to is null or p_n is null or p_n not in (1, 3, 5)
     or not exists (select 1 from public.profiles p where p.id = p_to and btrim(coalesce(p.username, '')) <> '')
     or public.hall_blocked(v_uid, p_to)
     or (not v_atelier and not v_near and (
       select count(*) from public.mosaic_submissions s
       where s.author_id = p_to and s.parent_id is null and s.is_public and coalesce(s.image_url, '') <> ''
     ) < public.hall_number('hallArtistRoomMin', 3, 1, 1000000)) then
    v_reason := 'error';
  elsif v_free then
    null;                         -- an admin: no limit, and nothing of their own is taken
  elsif (v_state ->> 'gift_left')::integer < p_n then
    v_reason := 'many';
  elsif public.fruit_change(v_uid, -p_n, 'gift') is null then
    v_reason := 'none';
  end if;
  if v_reason is not null then
    return v_state || jsonb_build_object('ok', false, 'reason', v_reason);
  end if;

  perform public.fruit_change(p_to, p_n, 'present');
  insert into public.fruit_presents (to_id, from_id, qty, by_atelier, by_near) values (p_to, v_uid, p_n, v_atelier, v_near);
  -- Somebody close by sees it happen, as with a thing (hall_gift). Everybody else
  -- is told, once in ten minutes by the same visitor.
  if not v_near and not exists (
    select 1 from public.notifications n
    where n.recipient_id = p_to and n.actor_id = v_uid and n.type = 'present'
      and n.created_at > now() - interval '10 minutes'
  ) then
    insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
    values (p_to, v_uid, 'present', null, case when v_atelier then 'atelier:' else '' end || 'fruit');
  end if;

  v_answer := jsonb_build_object('ok', true, 'reason', null::text);
  delete from public.fruit_tickets t where t.user_id = v_uid and t.at < now() - interval '2 days';
  insert into public.fruit_tickets (user_id, ticket, answer) values (v_uid, p_ticket, v_answer);
  return public.garden_fruit_state(v_uid) || v_answer;
end;
$fn$;
revoke execute on function public.garden_fruit_gift(uuid, uuid, integer, boolean, boolean) from public, anon;
grant execute on function public.garden_fruit_gift(uuid, uuid, integer, boolean, boolean) to authenticated;

-- ── 2. Saying that it can be done ───────────────────────────────────────
create or replace function public.garden_fruits()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.garden_fruit_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  return public.garden_fruit_state(v_uid) || jsonb_build_object('ok', true, 'reason', null::text, 'gift_near', true);
end;
$fn$;
revoke execute on function public.garden_fruits() from public, anon;
grant execute on function public.garden_fruits() to authenticated;
