-- area: hall
-- ko: 게임 열매·게임 통계·가구 되팔기 — 하루치 아이템을 다 받은 뒤 그림열매, 게임별 횟수 기록, 가구를 절반 값에 열매로 바꾸기
-- en: Game fruits, game counts, selling furniture — fruits once the day's items are gone, rounds counted, half price back
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on (all with a lower number, so they are there):
--   0064_mini_games.sql       mini_sessions, mini_start, mini_finish
--   0068_christmas.sql        hall_claim_item as it is now (left alone here)
--   0069_garden_fruits.sql    fruit_change(), garden_fruit_on()
--   0070_atelier.sql          what somebody has, atelier_has(), atelier_things_of()
--
-- Three things (2026-12-25):
--   * Whoever has had all the items the games give in a day gets a picture
--     fruit for every further round instead, miniFruitsPerDay of them within
--     24 hours (mini_fruit below; js/item-reward.js).
--   * How often each game is played, for the admin page: mini_days, a number
--     per day and game. A member's round is counted by a trigger, a guest's by
--     mini_guest — nothing about who it was (admin_mini_stats; js/admin.js).
--   * Furniture can be given back for half of what it cost (atelier_sell;
--     js/hall-atelier-shop.js). Half, because a room never gets smaller
--     again: for the full price anybody could borrow thirty things for a
--     minute and have the largest room for nothing.
--
-- IT SWITCHES ITSELF ON. The site option miniFruitsPerDay is 0 until this file
-- sets it to 20, and only while nobody has saved one.
--
-- TO TAKE IT BACK: set miniFruitsPerDay to 0 on the admin page. The counting
-- goes on unseen; dropping the two triggers of public.mini_sessions (§2)
-- ends it.

-- ── 1. A fruit instead of an item ───────────────────────────────────────
alter table public.mini_sessions add column if not exists fruit_at timestamptz;

-- mini_fruit(session) → { ok, got, have, left, daily, reason }
--   Asked for a finished round hall_claim_item has just refused an item for.
--   Asked again for the same round it says the same, and gives nothing more.
--   have    how many I have now · left   how many the games still give within 24 hours
--   reason  'many' (the day's limit) | 'none' (no such round, or it could still
--           have given an item) | 'off' | 'signin' (signing up is not finished)
create or replace function public.mini_fruit(p_session uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_daily  integer := public.hall_number('miniFruitsPerDay', 0, 0, 100)::integer;
  v_items  integer := public.hall_number('miniItemsPerDay', 0, 0, 100)::integer;
  v_round  public.mini_sessions%rowtype;
  v_had    integer;
  v_have   integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if v_daily < 1 or v_items < 1 or not public.garden_fruit_on()
     or not (public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')) then
    return jsonb_build_object('ok', false, 'got', 0, 'reason', 'off');
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    return jsonb_build_object('ok', false, 'got', 0, 'reason', 'signin');
  end if;

  -- The lock hall_claim_item takes: a round gives an item or a fruit, not both.
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select * into v_round from public.mini_sessions m
   where m.id = p_session and m.user_id = v_uid and m.finished_at is not null;
  select count(*) into v_had from public.mini_sessions m
   where m.user_id = v_uid and m.fruit_at > now() - interval '24 hours';

  if v_round.id is null then
    return jsonb_build_object('ok', false, 'got', 0, 'reason', 'none');
  elsif v_round.fruit_at is null then
    -- Rounds of long ago are not saved up for a day like this one.
    if v_round.finished_at < now() - interval '1 hour'
       or exists (select 1 from public.hall_item_claims c
                  where c.user_id = v_uid and c.game = 'mini' and c.session_id = p_session)
       or (select count(*) from public.hall_item_claims c
           where c.user_id = v_uid and c.game = 'mini' and c.created_at > now() - interval '24 hours') < v_items then
      return jsonb_build_object('ok', false, 'got', 0, 'reason', 'none');
    end if;
    if v_had >= v_daily then
      return jsonb_build_object('ok', false, 'got', 0, 'left', 0, 'daily', v_daily, 'reason', 'many');
    end if;
    update public.mini_sessions m set fruit_at = now() where m.id = p_session;
    v_have := public.fruit_change(v_uid, 1, 'mini');
    v_had := v_had + 1;
  end if;
  return jsonb_build_object('ok', true, 'got', 1, 'have', coalesce(v_have, public.fruit_change(v_uid, 0, 'ask')),
                            'left', greatest(0, v_daily - v_had), 'daily', v_daily, 'reason', null::text);
end;
$fn$;
revoke execute on function public.mini_fruit(uuid) from public, anon;
grant execute on function public.mini_fruit(uuid) to authenticated;

-- ── 2. How often each game is played ────────────────────────────────────
-- A row per day (in Korea) and game. Numbers only: they stay when somebody
-- deletes their account, and nobody can be recognised in them.
--   begun, done   rounds of members, since this file · guests  finished ones of visitors who are not signed in
--   earlier       finished rounds of members from before this file. How many had been begun then
--                 nobody knows any more: rounds that were left are swept out.
create table if not exists public.mini_days (
  day      date not null,
  game     text not null check (game in ('match', 'brick', 'land', 'bubble', 'swap')),
  begun    integer not null default 0 check (begun >= 0),
  done     integer not null default 0 check (done >= 0),
  guests   integer not null default 0 check (guests >= 0),
  earlier  integer not null default 0 check (earlier >= 0),
  primary key (day, game)
);
alter table public.mini_days enable row level security;
revoke all on public.mini_days from anon, authenticated;

-- What is there already, once: only while nothing has ever been counted, and
-- before the trigger. (Taking the lock first keeps a round that ends at this
-- very moment from falling between the two.)
lock table public.mini_sessions in share row exclusive mode;
insert into public.mini_days (day, game, earlier)
select (m.finished_at at time zone 'Asia/Seoul')::date, m.game, count(*)
from public.mini_sessions m
where m.finished_at is not null and not exists (select 1 from public.mini_days)
group by 1, 2;

create or replace function public.mini_session_counted()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_begun integer := case when tg_op = 'INSERT' then 1 else 0 end;
begin
  insert into public.mini_days as d (day, game, begun, done)
  values ((now() at time zone 'Asia/Seoul')::date, new.game, v_begun, 1 - v_begun)
  on conflict (day, game) do update set begun = d.begun + excluded.begun, done = d.done + excluded.done;
  return null;
end;
$fn$;
revoke execute on function public.mini_session_counted() from public, anon, authenticated;

drop trigger if exists mini_sessions_counted on public.mini_sessions;
create trigger mini_sessions_counted after insert on public.mini_sessions
  for each row execute function public.mini_session_counted();
drop trigger if exists mini_sessions_counted_done on public.mini_sessions;
create trigger mini_sessions_counted_done after update of finished_at on public.mini_sessions
  for each row when (old.finished_at is null and new.finished_at is not null)
  execute function public.mini_session_counted();

-- mini_guest(game): somebody who is not signed in has finished a round. Like
-- record_visit it believes the browser; the number is for looking at only.
create or replace function public.mini_guest(p_game text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if auth.uid() is not null
     or p_game is null or p_game not in ('match', 'brick', 'land', 'bubble', 'swap')
     or not public.hall_on('miniGamesEnabled')
     or not public.hall_on('mini' || initcap(p_game) || 'Enabled') then
    return;
  end if;
  insert into public.mini_days as d (day, game, guests)
  values ((now() at time zone 'Asia/Seoul')::date, p_game, 1)
  on conflict (day, game) do update set guests = d.guests + 1;
end;
$fn$;
revoke execute on function public.mini_guest(text) from public;
grant execute on function public.mini_guest(text) to anon, authenticated;

-- admin_mini_stats(days) → { today, since, people, days: [{ day, game, members, guests }],
--                            games: [{ game, members, guests, begun, done, people }] }
--   days    finished rounds, only days and games that have any · games   all there ever were
--   since   the first day anything was counted, null: never
--   people  different members who have finished one (whose account still exists)
create or replace function public.admin_mini_stats(p_days integer default 10)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  return jsonb_build_object(
    'today', v_today,
    'since', (select min(d.day) from public.mini_days d),
    'people', (select count(distinct m.user_id) from public.mini_sessions m where m.finished_at is not null),
    'days', (select coalesce(jsonb_agg(jsonb_build_object('day', d.day, 'game', d.game, 'members', d.done + d.earlier, 'guests', d.guests) order by d.day, d.game), '[]'::jsonb)
             from public.mini_days d
             where d.day > v_today - least(greatest(coalesce(p_days, 10), 1), 90)),
    'games', (select coalesce(jsonb_agg(jsonb_build_object('game', g.game, 'members', g.members, 'guests', g.guests, 'begun', g.begun, 'done', g.done, 'people', coalesce(w.people, 0)) order by g.game), '[]'::jsonb)
              from (select d.game, sum(d.done + d.earlier) as members, sum(d.guests) as guests, sum(d.begun) as begun, sum(d.done) as done
                    from public.mini_days d group by d.game) g
              left join (select m.game, count(distinct m.user_id) as people
                         from public.mini_sessions m where m.finished_at is not null group by m.game) w on w.game = g.game));
end;
$fn$;
revoke execute on function public.admin_mini_stats(integer) from public, anon;
grant execute on function public.admin_mini_stats(integer) to authenticated;

-- ── 3. Furniture for fruits ─────────────────────────────────────────────
-- atelier_sell(key, ticket) → { ok, owned, fruits, got, reason }
--   One of it goes, and half of its price comes back (rounded down, one at least).
--   ticket  a uuid made for this press of the button, as in atelier_buy
--   reason  'placed' (every one I have stands in the room as it has been saved) |
--           'free' (everybody has one of those) | 'none' (I have none) | 'off'
create or replace function public.atelier_sell(p_key text, p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_item   public.atelier_items%rowtype;
  v_got    integer := 0;
  v_used   integer;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.atelier_on() then
    v_reason := 'off';
  elsif p_ticket is null then
    v_reason := 'none';
  else
    -- The lock of atelier_save and atelier_buy: what is being put up is not sold.
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    select * into v_item from public.atelier_items i where i.key = p_key;
    v_got := greatest(1, coalesce(v_item.price, 0) / 2);
    -- (Done already: the answer had been lost on its way.)
    if not exists (select 1 from public.atelier_buys b where b.user_id = v_uid and b.ticket = p_ticket) then
      select coalesce((select count(*) from jsonb_array_elements(a.things) e where e ->> 'key' = p_key), 0)
             + case when p_key in (a.wall, a.floor) then 1 else 0 end
        into v_used from public.ateliers a where a.owner_id = v_uid;
      if v_item.key is null then
        v_reason := 'none';
      elsif v_item.price = 0 then
        v_reason := 'free';
      elsif public.atelier_has(v_uid, p_key) < 1 then
        v_reason := 'none';
      elsif public.atelier_has(v_uid, p_key) <= coalesce(v_used, 0) then
        v_reason := 'placed';
      else
        delete from public.atelier_owned o where o.user_id = v_uid and o.item_key = p_key and o.qty = 1;
        if not found then
          update public.atelier_owned o set qty = o.qty - 1 where o.user_id = v_uid and o.item_key = p_key;
        end if;
        perform public.fruit_change(v_uid, v_got, 'atelier_sell');
        delete from public.atelier_buys b where b.user_id = v_uid and b.at < now() - interval '2 days';
        insert into public.atelier_buys (user_id, ticket, item_key) values (v_uid, p_ticket, p_key);
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'owned', public.atelier_things_of(v_uid),
                            'fruits', public.fruit_change(v_uid, 0, 'ask'),
                            'got', case when v_reason is null then v_got else 0 end, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.atelier_sell(text, uuid) from public, anon;
grant execute on function public.atelier_sell(text, uuid) to authenticated;

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('miniFruitsPerDay', 20), updated_at = now()
 where id = true and not (settings ? 'miniFruitsPerDay');
