-- area: hall
-- ko: 관리자는 하루 한도나 가진 열매 수와 상관없이 작가에게 그림열매를 선물
-- en: Admins can give picture fruits to artists without a daily limit and without using up their own
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on 0069_garden_fruits.sql. Two of its functions are defined again
-- here: if 0069 is ever run again, this file has to be run after it, or
-- admins are held to the limits of everybody else again.
--
-- AN ADMIN (profiles.is_admin, looked up here and never taken from the page)
-- gives as many as they like: gardenFruitGiftDaily does not count for them,
-- they need not have any, and what they have stays theirs. Nothing is written
-- into THEIR fruit_ledger; fruit_presents says who gave how many to whom, and
-- the artist's fruits, their ledger, card and notification are those of every
-- other present.
--
-- ALL THE REST IS AS IT WAS, for admins too: 1, 3 or 5 at a time, only to an
-- artist who has a room, not to myself, not between two of whom one has
-- blocked the other, one ticket gives once, and the switches of the site
-- options. For everybody else nothing changes.
--
-- TO TAKE IT BACK: a new file with these two functions as they are in 0069.

-- ── 1. The state, and whether giving is free ────────────────────────────
-- As in 0069, and besides:
--   gift_free  true: an admin, who gives without a limit and without having any.
--              have and gift_left are said as for everybody else
--   gift_last  only then: the number of the last present of fruits I gave, null
--              while there is none. Nothing else of mine changes when I give, so
--              this is how the page finds out whether one whose answer was lost
--              has gone (Hall.fruits.give, js/hall-garden-fruits.js)
-- garden_fruits, garden_pick and garden_fruit_gift all answer with it.
create or replace function public.garden_fruit_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'have', coalesce((select w.qty from public.fruit_wallets w where w.user_id = p_user), 0),
    'daily', d.daily,
    'left', greatest(0, d.daily - l.picked),
    'again', l.again,
    'gift_left', greatest(0, public.hall_number('gardenFruitGiftDaily', 10, 0, 1000)::integer - l.given),
    'gift_free', a.free,
    'gift_last', case when a.free then (select max(g.id) from public.fruit_presents g where g.from_id = p_user) end,
    'plants', (select coalesce(jsonb_agg(jsonb_build_object('id', t.plant_id, 'n', t.n, 'crop', t.crop, 'wait', t.wait) order by t.plant_id desc), '[]'::jsonb)
               from (select * from public.garden_fruit_plants(p_user) g order by g.plant_id desc limit 300) t))
  from (select public.hall_number('gardenFruitDaily', 20, 1, 1000)::integer) as d(daily)
  cross join (
    select coalesce(sum(b.by) filter (where b.why = 'pick'), 0)::integer,
           coalesce(-sum(b.by) filter (where b.why = 'gift'), 0)::integer,
           ceil(extract(epoch from min(b.at) filter (where b.why = 'pick') + interval '24 hours' - now()))::integer
    from public.fruit_ledger b
    where b.user_id = p_user and b.why in ('pick', 'gift') and b.at > now() - interval '24 hours'
  ) as l(picked, given, again)
  cross join (select coalesce((select p.is_admin from public.profiles p where p.id = p_user), false)) as a(free);
$fn$;
revoke execute on function public.garden_fruit_state(uuid) from public, anon, authenticated;

-- ── 2. Giving ───────────────────────────────────────────────────────────
-- garden_fruit_gift(ticket, to, n) → { ok, …the state, reason }, as in 0069;
-- 'none' and 'many' are never the answer to an admin.
create or replace function public.garden_fruit_gift(p_ticket uuid, p_to uuid, p_n integer)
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
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not (public.garden_fruit_on() and public.hall_on('hallItemsEnabled')
          and coalesce((select (s.settings ->> 'hallGiftEnabled')::boolean
                        from public.site_settings s where s.id = true), false)) then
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
  elsif p_ticket is null or p_to is null or p_n is null or p_n not in (1, 3, 5)
     or not exists (select 1 from public.profiles p where p.id = p_to and btrim(coalesce(p.username, '')) <> '')
     or public.hall_blocked(v_uid, p_to)
     or (
       select count(*) from public.mosaic_submissions s
       where s.author_id = p_to and s.parent_id is null and s.is_public and coalesce(s.image_url, '') <> ''
     ) < public.hall_number('hallArtistRoomMin', 3, 1, 1000000) then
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
  insert into public.fruit_presents (to_id, from_id, qty) values (p_to, v_uid, p_n);
  -- As for every other present: the artist is told, once in ten minutes by the
  -- same visitor.
  if not exists (
    select 1 from public.notifications n
    where n.recipient_id = p_to and n.actor_id = v_uid and n.type = 'present'
      and n.created_at > now() - interval '10 minutes'
  ) then
    insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
    values (p_to, v_uid, 'present', null, 'fruit');
  end if;

  v_answer := jsonb_build_object('ok', true, 'reason', null::text);
  delete from public.fruit_tickets t where t.user_id = v_uid and t.at < now() - interval '2 days';
  insert into public.fruit_tickets (user_id, ticket, answer) values (v_uid, p_ticket, v_answer);
  return public.garden_fruit_state(v_uid) || v_answer;
end;
$fn$;
revoke execute on function public.garden_fruit_gift(uuid, uuid, integer) from public, anon;
grant execute on function public.garden_fruit_gift(uuid, uuid, integer) to authenticated;
