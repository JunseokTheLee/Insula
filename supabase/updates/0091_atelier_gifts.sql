-- area: hall
-- ko: 남의 아뜰리에에 놀러 가서 주인에게 선물(간식·꾸미기 아이템·그림열매)을 두고 오기
-- en: A visitor to somebody's atelier can leave its owner a present
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on 0066 (hall_presents), 0069 (fruit_presents), 0070 and 0085
-- (atelier_may). Three functions are defined again here, each as it is in the
-- file named, but for what is said below. THIS FILE HAS THE NEWEST OF THEM:
--   hall_gift           0087_new_places.sql (before it 0066)
--   garden_fruit_gift   0073_admin_fruit_gift.sql (before it 0069)
--   hall_open_presents  0069_garden_fruits.sql (before it 0066, 0067)
-- If any of 0066, 0067, 0069, 0073 or 0087 is ever run again, this one has to
-- be run after it. Most of them bring back a function with fewer arguments
-- beside the one here, and a call that fits both is refused as ambiguous.
--
-- p_atelier, the last argument of both: the present is left in p_to's atelier.
-- They need not be there, and need not be an artist with a room; instead of
-- that the database asks atelier_may, the one place that says who may come in
-- (open to all, to those the owner follows, by a letter; never after one has
-- blocked the other). Whoever may not is told 'closed', and no more than that.
-- All else is as with the present box in an artist's room: not the sprout,
-- nothing they own already, 6 things a minute and 30 a day all together, the
-- fruits' own limit, none of it for an admin's fruits. A page from before this
-- file does not send the argument, and nothing changes for it.
--
-- by_atelier remembers where it was left: the card says so (by: 'atelier'),
-- and so does the list of notifications (type 'present', preview 'atelier:'
-- and the key). The push says what it says of every present, so the Edge
-- Function need not be deployed again.
--
-- IT SWITCHES ITSELF ON (§4): the pages offer it while the site option
-- atelierGifts is on, and it is off until this file turns it on — not if an
-- admin has saved it before, "off" included. hallGiftEnabled has to be on too.
--
-- TO TAKE IT BACK: switch the option off on the admin page. For good: a new
-- file that drops these two functions with their new arguments and has the
-- three as they are in the files above; the columns may stay.

-- ── 1. Where it was left, and whether it may be ─────────────────────────
alter table public.hall_presents add column if not exists by_atelier boolean not null default false;
alter table public.fruit_presents add column if not exists by_atelier boolean not null default false;

create or replace function public.atelier_gifts_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.atelier_on() and coalesce(
    (select (s.settings ->> 'atelierGifts')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.atelier_gifts_on() from public, anon, authenticated;

-- ── 2. Leaving one ──────────────────────────────────────────────────────
drop function if exists public.hall_gift(uuid, text, boolean);
create or replace function public.hall_gift(p_to uuid, p_key text, p_room boolean default false, p_atelier boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_atelier boolean := coalesce(p_atelier, false);
  v_room   boolean := coalesce(p_room, false) and not v_atelier;
  v_slot   text;
  v_have   integer;
  v_left   integer;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  -- hall_on() takes a missing key for "on"; this option is off by default
  -- (SITE_SETTING_DEFAULTS in js/common.js), so it is read here.
  if not (public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')
          and coalesce((select (s.settings ->> 'hallGiftEnabled')::boolean
                        from public.site_settings s where s.id = true), false)
          and (not v_atelier or public.atelier_gifts_on())) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'off');
  end if;
  if p_to = v_uid then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'own');
  end if;
  if v_atelier and not public.atelier_may(p_to, v_uid) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'closed');
  end if;
  if p_to is null
     or (select count(*) from public.profiles p
         where p.id in (v_uid, p_to) and btrim(coalesce(p.username, '')) <> '') < 2
     or public.hall_blocked(v_uid, p_to)
     or (v_room and (
       select count(*) from public.mosaic_submissions s
       where s.author_id = p_to and s.parent_id is null and s.is_public and coalesce(s.image_url, '') <> ''
     ) < public.hall_number('hallArtistRoomMin', 3, 1, 1000000)) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'error');
  end if;

  -- Both visitors' things change. The two locks of hall_give_snack in the same
  -- order, so that two people giving to each other at once do not wait for one
  -- another for ever.
  perform pg_advisory_xact_lock(hashtext('hall'), least(hashtext(v_uid::text), hashtext(p_to::text)));
  perform pg_advisory_xact_lock(hashtext('hall'), greatest(hashtext(v_uid::text), hashtext(p_to::text)));

  -- Everything is decided before anything is written.
  select c.slot, o.qty into v_slot, v_have
  from public.hall_item_catalog c
  join public.hall_items_owned o on o.item_key = c.key and o.user_id = v_uid and o.qty > 0
  where c.key = p_key and c.key <> 'sprout';

  if (select count(*) from public.hall_presents g
      where g.from_id = v_uid and g.at > now() - interval '1 minute') >= 6
     or (select count(*) from public.hall_presents g
         where g.from_id = v_uid and g.at > now() - interval '24 hours') >= 30 then
    v_reason := 'many';
  elsif v_slot is null then
    v_reason := 'none';
  elsif v_slot not in ('snack', 'cat') and exists (
    select 1 from public.hall_items_owned o where o.user_id = p_to and o.item_key = p_key and o.qty > 0
  ) then
    v_reason := 'has';
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', v_reason);
  end if;

  v_left := v_have - 1;
  if v_left = 0 and v_slot not in ('snack', 'cat') then
    -- Given away for good, so the games may give it again: hall_claim_item
    -- passes over whatever there is a row for. And nobody goes on wearing what
    -- is no longer theirs; without a hat the sprout shows.
    delete from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
    update public.hall_characters c
       set head = case when c.head = p_key then 'sprout' else c.head end,
           face = nullif(c.face, p_key),
           neck = nullif(c.neck, p_key),
           places = (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
                     from jsonb_each_text(c.places) e where e.value <> p_key)
     where c.user_id = v_uid
       and (p_key in (c.head, c.face, c.neck)
            or exists (select 1 from jsonb_each_text(c.places) e where e.value = p_key));
  else
    -- (A snack that is used up keeps its row with 0, as when it is eaten.)
    update public.hall_items_owned o set qty = v_left where o.user_id = v_uid and o.item_key = p_key;
  end if;
  insert into public.hall_items_owned (user_id, item_key) values (p_to, p_key)
  on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
  insert into public.hall_presents (to_id, from_id, item_key, by_room, by_atelier) values (p_to, v_uid, p_key, v_room, v_atelier);

  -- Somebody close by sees it happen. An artist, or whose atelier it is, is told, but once in ten
  -- minutes by the same visitor, however many things they put into the box.
  if (v_room or v_atelier) and not exists (
    select 1 from public.notifications n
    where n.recipient_id = p_to and n.actor_id = v_uid and n.type = 'present'
      and n.created_at > now() - interval '10 minutes'
  ) then
    insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
    values (p_to, v_uid, 'present', null, case when v_atelier then 'atelier:' else '' end || p_key);
  end if;

  return jsonb_build_object('ok', true, 'left', v_left, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_gift(uuid, text, boolean, boolean) from public, anon;
grant execute on function public.hall_gift(uuid, text, boolean, boolean) to authenticated;

drop function if exists public.garden_fruit_gift(uuid, uuid, integer);
create or replace function public.garden_fruit_gift(p_ticket uuid, p_to uuid, p_n integer, p_atelier boolean default false)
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
     or (not v_atelier and (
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
  insert into public.fruit_presents (to_id, from_id, qty, by_atelier) values (p_to, v_uid, p_n, v_atelier);
  -- As for every other present: whoever gets it is told, once in ten minutes by the
  -- same visitor.
  if not exists (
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
revoke execute on function public.garden_fruit_gift(uuid, uuid, integer, boolean) from public, anon;
grant execute on function public.garden_fruit_gift(uuid, uuid, integer, boolean) to authenticated;

-- ── 3. On the card with what has been given to me ───────────────────────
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

  with things as (
    update public.hall_presents g
       set seen_at = now()
     where g.id in (
       select t.id from public.hall_presents t
       where t.to_id = v_uid and t.seen_at is null
       order by t.at, t.id
       limit 20
     )
    returning g.id, g.item_key, g.by_room, g.by_atelier, g.at, g.from_id
  ), fruits as (
    update public.fruit_presents g
       set seen_at = now()
     where g.id in (
       select t.id from public.fruit_presents t
       where t.to_id = v_uid and t.seen_at is null
       order by t.at, t.id
       limit 20
     )
    returning g.id, g.qty, g.by_atelier, g.at, g.from_id
  )
  select coalesce(jsonb_agg(o.gift order by o.at, o.id), '[]'::jsonb) into v_list
  from (
    select t.id, t.at, jsonb_build_object('key', t.item_key, 'by', case when t.by_atelier then 'atelier' when t.by_room then 'room' else 'near' end, 'at', t.at, 'from', t.from_id) as gift
    from things t
    union all
    select f.id, f.at, jsonb_build_object('key', 'fruit', 'n', f.qty, 'by', case when f.by_atelier then 'atelier' else 'room' end, 'at', f.at, 'from', f.from_id)
    from fruits f
  ) o;
  return v_list;
end;
$fn$;
revoke execute on function public.hall_open_presents() from public, anon;
grant execute on function public.hall_open_presents() to authenticated;

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('atelierGifts', true), updated_at = now()
 where id = true and not (settings ? 'atelierGifts');
