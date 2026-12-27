-- area: admin
-- ko: 관리자 화면에서 회원 누구에게나 그림열매를 원하는 개수만큼 선물하기
-- en: Give any member picture fruits from the admin page, as many as chosen
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing.
--
-- Builds on 0069_garden_fruits.sql (fruit_change, garden_fruit_on, fruit_tickets,
-- fruit_presents), 0061 (name_en), 0074 and 0091 (hall_open_presents). It needs
-- nothing of 0105, 0106 or 0107.
--
--     admin_fruit_members(search, skip)   members to choose from, and how many fruits they have
--     admin_gift_fruits(ticket, to, n)    so many fruits for that one member
--
-- WHO. Whoever calls must be an admin. Whoever gets them is any one member who
-- has finished signing up (has a username), an admin or oneself included. One at
-- a time: there is no function that gives to many at once, and none is to be made.
--
-- HOW MANY: 1 to 500, checked here. They come out of nowhere: an admin's own
-- fruits stay as they are, and no limit of a day counts them, neither the
-- admin's nor the member's (in the ledger they are 'admin', as those of 0074,
-- which is also the row of the table "Picture fruits in and out" they are in).
--
-- PRESSED TWICE, OR THE ANSWER LOST. As in 0069: every press has a ticket (a
-- uuid), and the same one again gives nothing: it is answered that it has been done.
--
-- HOW THEY HEAR OF IT. As of every present: a notification ('present', once in
-- ten minutes from the same admin) and the card with what has been given to me
-- when they next come into the hall, with the admin's name. Presents to oneself
-- have neither. Somebody who has blocked the admin, or has been blocked, gets
-- the fruits and the card, but no notification.
--
-- WHILE PICTURE FRUITS ARE SWITCHED OFF nothing is given ('off'): nobody could
-- see or spend them. While only presents are (hallGiftEnabled), the fruits are
-- given, and their card waits until presents are on again.
--
-- WRITTEN DOWN in the same transaction in the admins' own log, as 'fruit_add'
-- like those of 0074.
--
-- hall_open_presents IS DEFINED AGAIN HERE (§3): as in 0091, and besides says of
-- these fruits by: 'admin'. If 0066, 0067, 0069 or 0091 is ever run again, this
-- file has to be run after it. A later file that defines it once more has to
-- keep by_admin and by_near, or the card says "left in your room" to people who have none.
--
-- admin_fruit_wallets and admin_add_fruits of 0074 stay: a page that was open
-- before this file goes on working.
--
-- TO TAKE IT BACK: drop the two functions. The columns may stay.

-- ── 1. Members to choose from ───────────────────────────────────────────
-- admin_fruit_members(search, skip)
--   → { on, more, members: [{ id, username, name_en, name, avatar_url, member_type, is_admin, have }] }
--   search  part of the username, the English name or the name of the account they signed
--           in with; empty: everybody, the newest first
--   skip    how many I have already; twelve come at a time, more: there are others
--   on      whether picture fruits are switched on
create or replace function public.admin_fruit_members(p_search text default '', p_skip integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  c_page   constant integer := 12;
  v_search text := lower(left(btrim(coalesce(p_search, '')), 60));
  v_rows   jsonb;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  -- (strpos, not like: a % somebody types is a %)
  select coalesce(jsonb_agg(to_jsonb(r) - 'nr' order by r.nr), '[]'::jsonb) into v_rows
  from (
    select row_number() over (order by (v_search <> '' and strpos(lower(p.username), v_search) = 1) desc, p.created_at desc, p.id) as nr,
           p.id, p.username, p.name_en, p.name, p.avatar_url, p.member_type, p.is_admin, coalesce(w.qty, 0) as have
    from public.profiles p
    left join public.fruit_wallets w on w.user_id = p.id
    where btrim(coalesce(p.username, '')) <> ''
      and (v_search = '' or strpos(lower(p.username), v_search) > 0
           or strpos(lower(coalesce(p.name_en, '')), v_search) > 0
           or strpos(lower(coalesce(p.name, '')), v_search) > 0)
    order by nr
    offset greatest(0, least(coalesce(p_skip, 0), 1000000)) limit c_page + 1
  ) r;
  return jsonb_build_object('on', public.garden_fruit_on(), 'more', jsonb_array_length(v_rows) > c_page, 'members', v_rows - c_page);
end;
$fn$;
revoke execute on function public.admin_fruit_members(text, integer) from public, anon, authenticated;
grant execute on function public.admin_fruit_members(text, integer) to authenticated;

-- ── 2. Giving ───────────────────────────────────────────────────────────
-- Which fruits on their way to a card come from the admin page. (by_near: from
-- somebody standing beside them in the hall. Nothing writes that yet; the update
-- that lets members do so then need not define hall_open_presents once more.)
alter table public.fruit_presents add column if not exists by_admin boolean not null default false;
alter table public.fruit_presents add column if not exists by_near boolean not null default false;

-- admin_gift_fruits(ticket, to, n) → { ok, to, n, have, again, reason }
--   have    how many that member has now
--   again   true: nothing was given this time, the same ticket had done it before
--   reason  'off' | 'nobody' (no such member, or one who has not finished signing up) |
--           'n' (not 1 to 500) | 'error' (no ticket, or one that was used for something else)
create or replace function public.admin_gift_fruits(p_ticket uuid, p_to uuid, p_n integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  c_most    constant integer := 500;
  v_uid     uuid := auth.uid();
  v_answer  jsonb;
  v_name    text;
  v_have    integer;
begin
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.is_admin) then
    raise exception 'admin only';
  end if;
  if p_ticket is null then
    return jsonb_build_object('ok', false, 'reason', 'error');
  end if;
  if p_n is null or p_n < 1 or p_n > c_most then
    return jsonb_build_object('ok', false, 'reason', 'n');
  end if;

  -- The two locks of garden_fruit_gift in the same order. Whoever sends the
  -- same ticket twice waits here, and then finds it used.
  perform pg_advisory_xact_lock(hashtext('hall'), least(hashtext(v_uid::text), hashtext(coalesce(p_to, v_uid)::text)));
  perform pg_advisory_xact_lock(hashtext('hall'), greatest(hashtext(v_uid::text), hashtext(coalesce(p_to, v_uid)::text)));
  select t.answer into v_answer from public.fruit_tickets t where t.user_id = v_uid and t.ticket = p_ticket;
  if v_answer is not null then
    if v_answer ->> 'to' = p_to::text and v_answer ->> 'n' = p_n::text then
      return v_answer || jsonb_build_object('again', true, 'have', public.fruit_change(p_to, 0, 'admin'));
    end if;
    return jsonb_build_object('ok', false, 'reason', 'error');
  end if;

  if not public.garden_fruit_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  select btrim(p.username) into v_name
    from public.profiles p where p.id = p_to and btrim(coalesce(p.username, '')) <> '';
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'nobody');
  end if;

  v_have := public.fruit_change(p_to, p_n, 'admin');
  if p_to <> v_uid then
    insert into public.fruit_presents (to_id, from_id, qty, by_admin) values (p_to, v_uid, p_n, true);
    if not public.hall_blocked(v_uid, p_to) and not exists (
      select 1 from public.notifications n
      where n.recipient_id = p_to and n.actor_id = v_uid and n.type = 'present'
        and n.created_at > now() - interval '10 minutes'
    ) then
      insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
      values (p_to, v_uid, 'present', null, 'fruit');
    end if;
  end if;
  perform public.admin_log_action('fruit_add', 'profile', p_to::text,
    jsonb_build_object('name', v_name, 'by', p_n, 'have', v_have));

  v_answer := jsonb_build_object('ok', true, 'to', p_to, 'n', p_n, 'have', v_have, 'reason', null::text);
  delete from public.fruit_tickets t where t.user_id = v_uid and t.at < now() - interval '2 days';
  insert into public.fruit_tickets (user_id, ticket, answer) values (v_uid, p_ticket, v_answer);
  return v_answer;
end;
$fn$;
revoke execute on function public.admin_gift_fruits(uuid, uuid, integer) from public, anon, authenticated;
grant execute on function public.admin_gift_fruits(uuid, uuid, integer) to authenticated;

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
    returning g.id, g.qty, g.by_atelier, g.by_admin, g.by_near, g.at, g.from_id
  )
  select coalesce(jsonb_agg(o.gift order by o.at, o.id), '[]'::jsonb) into v_list
  from (
    select t.id, t.at, jsonb_build_object('key', t.item_key, 'by', case when t.by_atelier then 'atelier' when t.by_room then 'room' else 'near' end, 'at', t.at, 'from', t.from_id) as gift
    from things t
    union all
    select f.id, f.at, jsonb_build_object('key', 'fruit', 'n', f.qty, 'by', case when f.by_admin then 'admin' when f.by_near then 'near' when f.by_atelier then 'atelier' else 'room' end, 'at', f.at, 'from', f.from_id)
    from fruits f
  ) o;
  return v_list;
end;
$fn$;
revoke execute on function public.hall_open_presents() from public, anon;
grant execute on function public.hall_open_presents() to authenticated;
