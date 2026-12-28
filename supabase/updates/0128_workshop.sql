-- area: hall
-- ko: 정원의 작은 공방 — 재료를 모아 고양이 물건과 케이크, 깃털 장난감 만들기
-- en: The little workshop in the garden: materials, things for one's cat, a cake and a feather toy
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0127_neighbours.sql and after the page that has all this is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- What it is all about: js/hall-workshop-plan.js. Asked by js/hall-workshop-data.js.
-- Builds on supabase_hall.sql, 0068_christmas.sql (season), 0069_garden_fruits.sql,
-- 0070_atelier.sql, 0095_cats.sql, 0096_cat_walks.sql, 0099_yards.sql,
-- 0101_activity.sql, 0116_yard_gate.sql and 0127_neighbours.sql.
--
--   workshop_mine() → { ok, workshop: State | null, reason }      only reads. 'off' | 'signin'
--     State   { seq, mats: { twig, feather, yarn, cloth, paper }, wand, spill: [{ n, mat }], treats, made: [key, …] }
--             seq      grows with every change: of two answers the one with the larger is the newer one
--             spill    what still lies in the grass today and could be kept
--             treats   all my cat treats together, but the cake
--             made     what I have made at least once, in that order, whether or not I still have it
--   workshop_make(ticket, key) → { ok, left: { treats: { key: n }, things: { key: n }, fruits } | null, workshop, reason }
--             key      'box' | 'ball' | 'bed' | 'cake' | 'wand'; left: how many I have now of whatever has changed
--             reason   'short' | 'has' (the wand) | 'full' (six of them, as of everything for the atelier) | 'error' | 'off' | 'signin'
--   workshop_pick(n) → { ok, mat, workshop, reason }      'none'
--   and in the answers of cat_walked, cat_play and cat_back:  mats: { feather: 1, … }, what this has brought ({}: nothing) · workshop: State
--       in that of favour_thanks, once in four:               gift: { mats: { … } } · workshop
--
-- WHERE MATERIALS COME FROM      a walk with one's cat, one or two, for as many walks a day as bring presents (catWalkGifts) · the first two
-- games with it a day · what it brings home from its own day: as many as things it tells, so one to three, however long one was away · what
-- Bopul has dropped (workshopSpills pieces a day; that needs no cat) · now and then the thanks for a favour. workshopDaily of all of them
-- together a day (in Korea), and fifty of a kind. What would be too much is simply not found: a piece that could not be kept is not shown.
-- Which it is, is drawn, and what one has few of comes more often. The pieces of a day follow from the member and the day: no row for them.
--
-- MAKING   never waits, never fails, is never a matter of luck. Everything is checked before anything is taken. The treats for a cake are those one
-- has most of. PRESSED TWICE: the page draws a ticket for every press; the answer to the last ticket is kept and given again.
--
-- WHAT IS MADE CAN NEITHER BE BOUGHT NOR SOLD, AND COMES FROM NOWHERE ELSE
--   atelier_items.made   box_paper, ball_wool and bed_cat. atelier_buy and atelier_sell refuse them. Their price is never asked for, but it is not
--                        null, not 0 (that means that everybody has one) and more than 20: hall_treasure (0099) and hall_stay_open (0114) hand
--                        out what costs 1 to 20. Not for the village's common ground (commons null). Like all others they stand in the
--                        atelier or in the yard, never in both at once: atelier_save and yard_save count them with the rest
--   season 'made'        cat_cake. Everything that hands something out takes what has no season, or that of Christmas while it is Christmas:
--                        hall_claim_item, hall_welcome, hall_christmas, hall_treasure, hall_stay_open, cat_present, cat_first, favour_thanks and the
--                        guests' gifts. Eating is not asked for a season: cat_treat, cat_guest_treat, cat_near_treat and hall_feed_cat take it as any
--                        treat, and it may be given to somebody as a present (hall_gift)
--
-- WHO WAITS FOR WHOM   Everything here stands in line 'hall' of its member, as all that changes one's bag; for a thing of the atelier after that in line
-- 'atelier', as hall_treasure and cat_present do. Nothing takes 'atelier' first and 'hall' then. The purse comes last.
--
-- DEFINED AGAIN HERE, each from its newest version
--   cat_walked        0096: mats           cat_play        0095: mats            cat_back        0127: mats
--   favour_take       0127: Bopul may ask  favour_thanks   0127: mats            fruit_flow_kind 0127: 'workshop'
--   atelier_buy       0116: made           atelier_sell    0099: made            join_kind       0097: 'make'
-- AFTER RUNNING ANY OF 0095, 0096, 0097, 0099, 0103, 0114, 0116, 0124 OR 0127 AGAIN, RUN THIS FILE AGAIN (and the others in between that they ask for).
--
-- IT SWITCHES ITSELF ON: the site options workshopEnabled, workshopSpills (3) and workshopDaily (12), unless an admin has saved one of them before,
-- "off" included. A missing key is a no. TO TAKE IT BACK: switch it off there; what has been collected and made stays.

-- ── 1. What is kept ─────────────────────────────────────────────────────
-- One row a member, from the first thing on.
-- day, found, picked   on that day so many have been found, and these pieces been picked up
-- away, away_at        what the cat has brought home, and with which news (cat_friends.news_at)
-- things               the keys of what has been made at least once
-- ticket, made         the last ticket, and what was answered
create table if not exists public.workshops (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  twig     smallint not null default 0 check (twig between 0 and 50),
  feather  smallint not null default 0 check (feather between 0 and 50),
  yarn     smallint not null default 0 check (yarn between 0 and 50),
  cloth    smallint not null default 0 check (cloth between 0 and 50),
  paper    smallint not null default 0 check (paper between 0 and 50),
  wand     boolean not null default false,
  day      date not null default (now() at time zone 'Asia/Seoul')::date,
  found    integer not null default 0 check (found >= 0),
  picked   integer[] not null default '{}'::integer[],
  things   text[] not null default '{}'::text[],
  seq      integer not null default 1,
  away     jsonb,
  away_at  timestamptz,
  ticket   uuid,
  made     jsonb
);
alter table public.workshops add column if not exists things text[] not null default '{}'::text[];
alter table public.workshops enable row level security;
revoke all on public.workshops from anon, authenticated;

alter table public.atelier_items add column if not exists made boolean not null default false;
insert into public.atelier_items (key, kind, price, outdoors, made) values
  ('box_paper', 'floor', 21, true, true), ('ball_wool', 'floor', 21, true, true), ('bed_cat', 'floor', 21, true, true)
on conflict (key) do update set kind = excluded.kind, price = excluded.price, outdoors = excluded.outdoors, made = true;

insert into public.hall_item_catalog (key, slot, tier, season) values ('cat_cake', 'cat', 1, 'made')
on conflict (key) do update set slot = excluded.slot, tier = excluded.tier, season = excluded.season;

-- ── 2. The option, the lists ────────────────────────────────────────────
create or replace function public.workshop_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_on() and coalesce(
    (select (s.settings ->> 'workshopEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.workshop_on() from public, anon, authenticated;

-- THINGS in js/hall-workshop-plan.js: the same. sort: what becomes of it.
create or replace function public.workshop_things()
returns table (key text, item text, sort text, takes jsonb, treats integer, fruits integer)
language sql
immutable
set search_path = public
as $fn$
  select t.key, t.item, t.sort, t.takes::jsonb, t.treats, t.fruits from (values
    ('box',  'box_paper', 'thing', '{"paper": 3}', 0, 0),
    ('ball', 'ball_wool', 'thing', '{"yarn": 3}', 0, 0),
    ('cake', 'cat_cake',  'treat', '{"paper": 1}', 2, 2),
    ('wand', null,        'wand',  '{"twig": 1, "feather": 2, "yarn": 1}', 0, 0),
    ('bed',  'bed_cat',   'thing', '{"cloth": 3, "yarn": 1, "twig": 1}', 0, 0)
  ) as t (key, item, sort, takes, treats, fruits);
$fn$;
revoke execute on function public.workshop_things() from public, anon, authenticated;

-- What piece number n is on that day.
create or replace function public.workshop_lies(p_user uuid, p_day date, p_n integer)
returns text
language sql
immutable
set search_path = public
as $fn$
  select (array['twig', 'feather', 'yarn', 'cloth', 'paper'])[
    1 + (('x' || substr(md5(p_user::text || ' ' || (p_day - date '2020-01-01') || ' ' || p_n), 1, 7))::bit(28)::integer % 5)];
$fn$;
revoke execute on function public.workshop_lies(uuid, date, integer) from public, anon, authenticated;

-- State, see above; also for somebody without a row.
create or replace function public.workshop_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  with mine as (
    select coalesce(w.seq, 0) as seq, coalesce(w.wand, false) as wand, coalesce(w.things, '{}'::text[]) as things,
           jsonb_build_object('twig', coalesce(w.twig, 0), 'feather', coalesce(w.feather, 0), 'yarn', coalesce(w.yarn, 0),
                              'cloth', coalesce(w.cloth, 0), 'paper', coalesce(w.paper, 0)) as mats,
           case when w.day = public.cat_day() then w.found else 0 end as found,
           case when w.day = public.cat_day() then w.picked else '{}'::integer[] end as picked
    from (select p_user as id) u left join public.workshops w on w.user_id = u.id
  )
  select jsonb_build_object(
    'seq',    m.seq,
    'mats',   m.mats,
    'wand',   m.wand,
    'made',   to_jsonb(m.things),
    'spill',  case when m.found >= public.hall_number('workshopDaily', 12, 0, 100) then '[]'::jsonb else coalesce((
                select jsonb_agg(jsonb_build_object('n', g.n, 'mat', l.mat) order by g.n)
                from generate_series(1, round(public.hall_number('workshopSpills', 3, 0, 10))::integer) as g(n)
                cross join lateral (select public.workshop_lies(p_user, public.cat_day(), g.n) as mat) l
                where not (g.n = any (m.picked)) and (m.mats ->> l.mat)::integer < 50), '[]'::jsonb) end,
    'treats', coalesce((
                select sum(o.qty) from public.hall_items_owned o join public.hall_item_catalog c on c.key = o.item_key
                where o.user_id = p_user and c.slot = 'cat' and c.season is distinct from 'made'), 0))
  from mine m;
$fn$;
revoke execute on function public.workshop_state(uuid) from public, anon, authenticated;

-- ── 3. Finding something ────────────────────────────────────────────────
-- What everything that writes begins with, in line 'hall' already: there is a row, and it is of today.
create or replace function public.workshop_begin(p_user uuid)
returns void
language sql
security definer
set search_path = public
as $fn$
  insert into public.workshops as w (user_id, day) values (p_user, public.cat_day())
  on conflict (user_id) do update set day = excluded.day, found = 0, picked = '{}'::integer[], seq = w.seq + 1 where w.day < excluded.day;
$fn$;
revoke execute on function public.workshop_begin(uuid) from public, anon, authenticated;

-- One more of something: of p_only, or drawn. → which, or null: enough for today, or full.
create or replace function public.workshop_find(p_user uuid, p_only text default null)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_mat text;
begin
  select m.key into v_mat
  from public.workshops w
  cross join lateral (values ('twig', w.twig), ('feather', w.feather), ('yarn', w.yarn), ('cloth', w.cloth), ('paper', w.paper)) as m (key, n)
  where w.user_id = p_user and w.found < public.hall_number('workshopDaily', 12, 0, 100)
    and m.n < 50 and (p_only is null or m.key = p_only)
  order by -ln(1 - random()) * (1 + m.n)
  limit 1;
  if v_mat is not null then
    update public.workshops w
       set twig    = w.twig    + (v_mat = 'twig')::integer,
           feather = w.feather + (v_mat = 'feather')::integer,
           yarn    = w.yarn    + (v_mat = 'yarn')::integer,
           cloth   = w.cloth   + (v_mat = 'cloth')::integer,
           paper   = w.paper   + (v_mat = 'paper')::integer,
           found = w.found + 1, seq = w.seq + 1
     where w.user_id = p_user;
  end if;
  return v_mat;
end;
$fn$;
revoke execute on function public.workshop_find(uuid, text) from public, anon, authenticated;

-- So many, for an answer of somebody else's, who stands in line 'hall': { mats, workshop }, or {} while there is no workshop.
create or replace function public.workshop_brings(p_user uuid, p_n integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_mat  text;
  v_mats jsonb := '{}'::jsonb;
begin
  if not public.workshop_on() then
    return '{}'::jsonb;
  end if;
  perform public.workshop_begin(p_user);
  for i in 1 .. p_n loop
    v_mat := public.workshop_find(p_user);
    exit when v_mat is null;
    v_mats := v_mats || jsonb_build_object(v_mat, coalesce((v_mats ->> v_mat)::integer, 0) + 1);
  end loop;
  return jsonb_build_object('mats', v_mats, 'workshop', public.workshop_state(p_user));
end;
$fn$;
revoke execute on function public.workshop_brings(uuid, integer) from public, anon, authenticated;

-- ── 4. The three the page asks ──────────────────────────────────────────
create or replace function public.workshop_why(p_user uuid)
returns text
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if p_user is null then
    raise exception 'sign-in required';
  end if;
  return case when not public.workshop_on() then 'off' when not public.activity_member(p_user) then 'signin' end;
end;
$fn$;
revoke execute on function public.workshop_why(uuid) from public, anon, authenticated;

create or replace function public.workshop_mine()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text := public.workshop_why(v_uid);
begin
  return jsonb_build_object('ok', v_reason is null, 'workshop', case when v_reason is null then public.workshop_state(v_uid) end, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.workshop_mine() from public, anon;
grant execute on function public.workshop_mine() to authenticated;

create or replace function public.workshop_pick(p_n integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text := public.workshop_why(v_uid);
  v_mat    text;
begin
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'mat', null, 'workshop', null, 'reason', v_reason);
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  perform public.workshop_begin(v_uid);
  if exists (select 1 from public.workshops w where w.user_id = v_uid and p_n = any (w.picked)) then
    v_mat := public.workshop_lies(v_uid, public.cat_day(), p_n);      -- (the answer got lost: it is mine)
  elsif p_n between 1 and round(public.hall_number('workshopSpills', 3, 0, 10)) then
    v_mat := public.workshop_find(v_uid, public.workshop_lies(v_uid, public.cat_day(), p_n));
    if v_mat is not null then
      update public.workshops w set picked = w.picked || p_n where w.user_id = v_uid;
    end if;
  end if;
  return jsonb_build_object('ok', v_mat is not null, 'mat', v_mat, 'workshop', public.workshop_state(v_uid), 'reason', case when v_mat is null then 'none' end);
end;
$fn$;
revoke execute on function public.workshop_pick(integer) from public, anon;
grant execute on function public.workshop_pick(integer) to authenticated;

create or replace function public.workshop_make(p_ticket uuid, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text := public.workshop_why(v_uid);
  v_row    public.workshops%rowtype;
  v_thing  record;
  v_key    text;
  v_n      integer;
  v_fruits integer;
  v_treats jsonb := '{}'::jsonb;
  v_things jsonb := '{}'::jsonb;
  v_answer jsonb;
begin
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'left', null, 'workshop', null, 'reason', v_reason);
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  perform public.workshop_begin(v_uid);
  select * into v_row from public.workshops w where w.user_id = v_uid;
  if v_row.ticket = p_ticket then
    return v_row.made || jsonb_build_object('workshop', public.workshop_state(v_uid));
  end if;

  -- Everything is checked before anything is taken.
  select * into v_thing from public.workshop_things() t where t.key = p_key;
  if v_thing.key is null or p_ticket is null then
    v_reason := 'error';
  elsif v_thing.sort = 'wand' and v_row.wand then
    v_reason := 'has';
  elsif exists (select 1 from jsonb_each_text(v_thing.takes) m where (to_jsonb(v_row) ->> m.key)::integer < m.value::integer)
        or (public.workshop_state(v_uid) ->> 'treats')::integer < v_thing.treats
        or public.fruit_change(v_uid, 0, 'ask') < v_thing.fruits then
    v_reason := 'short';
  elsif v_thing.sort = 'thing' then
    -- In line with buying, selling and putting up (0070, 0071).
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    if public.atelier_has(v_uid, v_thing.item) >= 6 then
      v_reason := 'full';
    end if;
  end if;
  -- The purse: somebody may just be spending what is in it (atelier_buy stands in another line).
  if v_reason is null and v_thing.fruits > 0 then
    v_fruits := public.fruit_change(v_uid, -v_thing.fruits, 'workshop');
    if v_fruits is null then
      v_reason := 'short';
    end if;
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'left', null, 'workshop', public.workshop_state(v_uid), 'reason', v_reason);
  end if;

  for i in 1 .. v_thing.treats loop
    select o.item_key into v_key
    from public.hall_items_owned o join public.hall_item_catalog c on c.key = o.item_key
    where o.user_id = v_uid and o.qty > 0 and c.slot = 'cat' and c.season is distinct from 'made'
    order by o.qty desc, o.item_key limit 1;
    update public.hall_items_owned o set qty = o.qty - 1 where o.user_id = v_uid and o.item_key = v_key returning o.qty into v_n;
    v_treats := v_treats || jsonb_build_object(v_key, v_n);
  end loop;
  if v_thing.sort = 'treat' then
    insert into public.hall_items_owned as o (user_id, item_key) values (v_uid, v_thing.item)
    on conflict (user_id, item_key) do update set qty = o.qty + 1
    returning o.qty into v_n;
    v_treats := v_treats || jsonb_build_object(v_thing.item, v_n);
  elsif v_thing.sort = 'thing' then
    insert into public.atelier_owned as o (user_id, item_key) values (v_uid, v_thing.item)
    on conflict (user_id, item_key) do update set qty = o.qty + 1
    returning o.qty into v_n;
    v_things := jsonb_build_object(v_thing.item, v_n);
  end if;
  v_answer := jsonb_build_object('ok', true, 'left', jsonb_build_object('treats', v_treats, 'things', v_things, 'fruits', v_fruits), 'reason', null);
  update public.workshops w
     set twig    = w.twig    - coalesce((v_thing.takes ->> 'twig')::integer, 0),
         feather = w.feather - coalesce((v_thing.takes ->> 'feather')::integer, 0),
         yarn    = w.yarn    - coalesce((v_thing.takes ->> 'yarn')::integer, 0),
         cloth   = w.cloth   - coalesce((v_thing.takes ->> 'cloth')::integer, 0),
         paper   = w.paper   - coalesce((v_thing.takes ->> 'paper')::integer, 0),
         things = case when p_key = any (w.things) then w.things else w.things || p_key end,
         wand = w.wand or v_thing.sort = 'wand', seq = w.seq + 1, ticket = p_ticket, made = v_answer
   where w.user_id = v_uid;
  return v_answer || jsonb_build_object('workshop', public.workshop_state(v_uid));
end;
$fn$;
revoke execute on function public.workshop_make(uuid, text) from public, anon;
grant execute on function public.workshop_make(uuid, text) to authenticated;

-- ── 5. Where one finds something ────────────────────────────────────────
-- As in 0096, and: one or two materials for as many walks a day as bring presents.
create or replace function public.cat_walked()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_learnt  text;
  v_today   integer;
  v_more    jsonb := '{}'::jsonb;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not public.cat_may('catWalksEnabled') then
    v_reason := 'off';
  end if;
  if v_reason is null then
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null then
    update public.cat_friends f set walks = f.walks + 1, day_walks = f.day_walks + 1, out_at = now()
     where f.owner_id = v_uid and f.out_at <= now() - interval '60 seconds'
    returning f.day_walks into v_today;
    if v_today is null then
      v_reason := 'busy';
    else
      if v_today <= (public.cat_most() ->> 'walks')::integer then
        v_learnt := public.cat_care(v_uid, 3);
      end if;
      v_more := public.cat_present(v_uid);
      if v_today <= public.hall_number('catWalkGifts', 2, 0, 20) then
        v_more := v_more || public.workshop_brings(v_uid, 1 + floor(random() * 2)::integer);
      end if;
    end if;
  end if;
  return v_more || jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason, 'learnt', v_learnt);
end;
$fn$;
revoke execute on function public.cat_walked() from public, anon;
grant execute on function public.cat_walked() to authenticated;

-- As in 0095, and: one for each of the first two games a day.
create or replace function public.cat_play()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_learnt  text;
  v_today   integer;
  v_more    jsonb := '{}'::jsonb;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null then
    v_reason := (select case when f.owner_id is null then 'kind' when f.trusted_at is null then 'trust'
                             when f.day_plays >= (public.cat_most() ->> 'plays')::integer then 'full' end
                 from (select v_uid as id) u left join public.cat_friends f on f.owner_id = u.id);
  end if;
  if v_reason is null then
    update public.cat_friends f set day_plays = f.day_plays + 1 where f.owner_id = v_uid returning f.day_plays into v_today;
    v_learnt := public.cat_care(v_uid, 1);
    if v_today <= 2 then
      v_more := public.workshop_brings(v_uid, 1);
    end if;
  end if;
  return v_more || jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason, 'learnt', v_learnt);
end;
$fn$;
revoke execute on function public.cat_play() from public, anon;
grant execute on function public.cat_play() to authenticated;

-- As in 0127, and: as many as things it tells.
create or replace function public.cat_back(p_told bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_cat     public.cat_friends%rowtype;
  v_gone    interval;
  v_most    integer;
  v_span    double precision;
  v_taken   text[];
  v_new     jsonb := '[]'::jsonb;
  v_key     text;
  v_work    bigint;
  v_who     text;
  v_petted  boolean := false;
  v_more    jsonb := '{}'::jsonb;
begin
  v_reason := public.cat_ways_begin(v_uid);
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'news', '[]'::jsonb, 'days', '[]'::jsonb, 'reason', v_reason);
  end if;
  select * into v_cat from public.cat_friends f where f.owner_id = v_uid;
  v_gone := now() - coalesce(v_cat.seen_at, now());
  v_most := case when v_gone >= interval '20 hours' then 3 when v_gone >= interval '8 hours' then 2 when v_gone >= interval '3 hours' then 1 else 0 end;

  if v_most > 0 then
    -- However long it was, it is the last of it that is told, and not the same
    -- as the time before.
    v_span   := least(extract(epoch from v_gone), 20 * 3600);
    v_petted := v_cat.petted;
    v_taken  := array(select d.day ->> 'key' from jsonb_array_elements(v_cat.days) with ordinality as d (day, n) where d.n <= 3);
    if not exists (select 1 from public.mosaic_submissions s
                   where s.parent_id is null and s.is_public
                     and not exists (select 1 from public.user_blocks b where b.blocker_id = v_uid and b.blocked_id = s.author_id)) then
      v_taken := v_taken || 'art'::text;           -- (no picture it could have seen)
    end if;
    for i in 1 .. v_most loop
      if i = 1 and v_petted then
        v_key := 'petted';
      else
        select d.key into v_key
        from public.cat_doings() d
        where not (d.key = any (v_taken))
        order by -ln(1 - random()) / (d.share * case when d.likes in (v_cat.nature, v_cat.place, v_cat.toy, v_cat.sky) then 3 else 1 end)
        limit 1;
      end if;
      v_work := null;
      v_who  := null;
      if v_key = 'art' then
        select s.id into v_work
        from public.mosaic_submissions s
        where s.parent_id is null and s.is_public
          and not exists (select 1 from public.user_blocks b where b.blocker_id = v_uid and b.blocked_id = s.author_id)
        order by random() limit 1;
      elsif v_key in ('friend', 'napwith') then
        select k into v_who from unnest(public.cat_kinds()) k where k <> v_cat.kind order by random() limit 1;
      end if;
      v_taken := v_taken || v_key;
      v_new := v_new || jsonb_build_array(jsonb_build_object(
        'at',   floor((extract(epoch from now()) - v_span * (i - 1 + 0.15 + 0.7 * random()) / v_most) * 1000)::bigint,
        'key',  v_key, 'who', v_who, 'work', v_work));
    end loop;
    v_cat.days := (select jsonb_agg(d.day order by d.n) from jsonb_array_elements(v_new || v_cat.days) with ordinality as d (day, n) where d.n <= 12);
    v_cat.news := v_most;
    v_cat.news_at := now();
  elsif v_cat.news > 0 and (p_told >= (v_cat.days -> (v_cat.news - 1) ->> 'at')::bigint or v_cat.news_at < now() - interval '3 hours') then
    v_cat.news := 0;
  end if;

  update public.cat_friends f
     set seen_at = now(), days = v_cat.days, news = v_cat.news, news_at = v_cat.news_at, petted = f.petted and not v_petted
   where f.owner_id = v_uid;
  if v_most > 0 then
    v_more := public.workshop_brings(v_uid, v_most);
    update public.workshops w set away = v_more -> 'mats', away_at = v_cat.news_at where w.user_id = v_uid;
  elsif v_cat.news > 0 and public.workshop_on() then
    -- (Told again, for nobody has heard it: this as well, though it is mine already.)
    v_more := jsonb_build_object('mats', coalesce((select w.away from public.workshops w where w.user_id = v_uid and w.away_at = v_cat.news_at), '{}'::jsonb),
                                 'workshop', public.workshop_state(v_uid));
  end if;
  return v_more || jsonb_build_object('ok', true, 'reason', null,
    'news',  public.cat_days_seen(v_uid, v_cat.days, v_cat.news),
    'days',  public.cat_days_seen(v_uid, v_cat.days, 12),
    'tales', public.tales_of(v_uid));
end;
$fn$;
revoke execute on function public.cat_back(bigint) from public, anon;
grant execute on function public.cat_back(bigint) to authenticated;

-- As in 0127, and: Bopul may ask, too, what anybody may ask (favour_kinds).
create or replace function public.favour_take(p_folk text, p_key text, p_what text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_row     public.folk_favours%rowtype;
begin
  v_reason := public.favour_begin(v_uid);
  if v_reason is null then
    select * into v_row from public.folk_favours f where f.user_id = v_uid;
    v_reason := case
      when not coalesce(p_folk = any (array['saesun', 'yeobaek', 'salgu', 'bopul']), false)
        or not exists (select 1 from public.favour_kinds() k where k.key = p_key and coalesce(k.folk, p_folk) = p_folk)
        or (p_what is not null and p_what !~ '^[A-Za-z0-9_-]{1,24}$') then 'kind'
      -- (The same once more, after a lost answer: that is a yes.)
      when v_row.key is not null and not (v_row.key = p_key and v_row.folk = p_folk) then 'has'
      when v_row.key is null and v_row.asked_on >= public.folk_day() then 'asked'
      when not exists (select 1 from public.folk_bonds b where b.user_id = v_uid and b.folk = p_folk) then 'new' end;
    if v_reason is null and v_row.key is null then
      update public.folk_favours f
         set folk = p_folk, key = p_key, what = p_what, taken_at = now(), done_at = null, asked_on = public.folk_day(),
             gave = null, gave_at = null, gave_by = null
       where f.user_id = v_uid;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'favour', public.favour_of(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.favour_take(text, text, text) from public, anon;
grant execute on function public.favour_take(text, text, text) to authenticated;

-- As in 0127, and: once in four, instead of anything else, two materials.
create or replace function public.favour_thanks(p_folk text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_row     public.folk_favours%rowtype;
  v_answer  jsonb;
  v_key     text;
  v_left    integer;
  v_today   integer;
  v_more    jsonb := '{}'::jsonb;
begin
  v_reason := public.favour_begin(v_uid);
  if v_reason is null then
    select * into v_row from public.folk_favours f where f.user_id = v_uid;
    if v_row.key is null and v_row.gave is not null and v_row.gave_by = p_folk and v_row.gave_at > now() - interval '10 minutes' then
      return v_row.gave;           -- pressed twice, or the answer got lost
    elsif v_row.key is null or v_row.done_at is null or v_row.folk is distinct from p_folk then
      v_reason := 'none';
    end if;
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'gift', null, 'have', null, 'left', null, 'reason', v_reason);
  end if;

  v_answer := jsonb_build_object('ok', true, 'gift', null, 'have', null, 'left', null, 'reason', null);
  v_today  := case when v_row.gift_on = public.folk_day() then v_row.gifts else 0 end;
  if v_today < round(public.hall_number('folkGiftsPerDay', 1, 0, 10)) then
    if random() < 0.25 then
      v_more := public.workshop_brings(v_uid, 2);         -- (empty while there is no workshop, or when it is enough for today)
    end if;
    if coalesce(v_more -> 'mats', '{}'::jsonb) <> '{}'::jsonb then
      v_answer := v_answer || jsonb_build_object('gift', jsonb_build_object('mats', v_more -> 'mats'), 'workshop', v_more -> 'workshop');
    elsif public.cats_on() and public.hall_on('hallItemsEnabled') and (not public.garden_fruit_on() or random() < 0.5) then
      select c.key into v_key from public.hall_item_catalog c where c.slot = 'cat' and c.season is null order by random() limit 1;
    end if;
    if v_answer -> 'gift' <> 'null'::jsonb then
      null;
    elsif v_key is not null then
      insert into public.hall_items_owned as o (user_id, item_key) values (v_uid, v_key)
      on conflict (user_id, item_key) do update set qty = o.qty + 1
      returning o.qty into v_left;
      v_answer := v_answer || jsonb_build_object('gift', jsonb_build_object('treat', v_key), 'left', v_left);
    elsif public.garden_fruit_on() then
      v_answer := v_answer || jsonb_build_object('gift', jsonb_build_object('fruits', 3), 'have', public.fruit_change(v_uid, 3, 'folk_gift'));
    end if;
  end if;
  update public.folk_favours f
     set folk = null, key = null, what = null, taken_at = null, done_at = null,
         gift_on = public.folk_day(), gifts = v_today + (v_answer -> 'gift' <> 'null'::jsonb)::integer,
         gave = v_answer, gave_at = now(), gave_by = p_folk
   where f.user_id = v_uid;
  return v_answer;
end;
$fn$;
revoke execute on function public.favour_thanks(text) from public, anon;
grant execute on function public.favour_thanks(text) to authenticated;

-- ── 6. Neither bought nor sold ──────────────────────────────────────────
-- As in 0116, and: nothing that is made.
create or replace function public.atelier_buy(p_key text, p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_item   public.atelier_items%rowtype;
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
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    -- (Done already: the answer had been lost on its way.)
    if not exists (select 1 from public.atelier_buys b where b.user_id = v_uid and b.ticket = p_ticket) then
      select * into v_item from public.atelier_items i where i.key = p_key;
      if v_item.key is null or v_item.made or (v_item.kind in ('yard', 'fence', 'steps', 'gate') and not public.yards_on()) then
        v_reason := 'none';
      elsif v_item.price = 0
            or public.atelier_has(v_uid, p_key) >= (case when v_item.kind in ('paper', 'boards', 'fence', 'steps', 'gate') then 1 else 6 end) then
        v_reason := 'full';
      elsif public.fruit_change(v_uid, -v_item.price, 'atelier_buy') is null then
        v_reason := 'fruits';
      else
        insert into public.atelier_owned as o (user_id, item_key) values (v_uid, p_key)
        on conflict (user_id, item_key) do update set qty = o.qty + 1;
        delete from public.atelier_buys b where b.user_id = v_uid and b.at < now() - interval '2 days';
        insert into public.atelier_buys (user_id, ticket, item_key) values (v_uid, p_ticket, p_key);
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'ok',     v_reason is null,
    'owned',  public.atelier_things_of(v_uid),
    'fruits', public.fruit_change(v_uid, 0, 'ask'),
    'reason', v_reason
  );
end;
$fn$;
revoke execute on function public.atelier_buy(text, uuid) from public, anon;
grant execute on function public.atelier_buy(text, uuid) to authenticated;

-- As in 0099, and: nothing that is made.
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
      v_used := coalesce(v_used, 0) + public.yard_count(public.yard_now(v_uid), p_key);
      if v_item.key is null or v_item.made then
        v_reason := 'none';
      elsif v_item.price = 0 then
        v_reason := 'free';
      elsif public.atelier_has(v_uid, p_key) < 1 then
        v_reason := 'none';
      elsif public.atelier_has(v_uid, p_key) <= v_used then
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

-- ── 7. Its line in the table of picture fruits (admin page) ─────────────
-- As in 0127, with one more word: 'workshop'.
create or replace function public.fruit_flow_kind(p_why text, p_by integer)
returns text
language sql
immutable
set search_path = public
as $fn$
  select case when p_by > 0 then
    case p_why
      when 'pick' then 'pick'                    -- 0069
      when 'mini' then 'game'                    -- 0071, 0075
      when 'treasure' then 'treasure'            -- 0089
      when 'cat_walk' then 'walk'                -- 0096
      when 'level' then 'level'                  -- 0101
      when 'stay' then 'stay'                    -- 0114
      when 'folk_gift' then 'folk'               -- 0127
      when 'welcome' then 'welcome'              -- 0100
      when 'atelier_gift' then 'atelier'         -- 0070, the first ten
      when 'atelier_sell' then 'sell'            -- 0071
      when 'present' then 'present'              -- 0069
      when 'admin' then 'admin'                  -- 0074
      else 'other' end
  else
    case
      when p_why = 'atelier_buy' then 'buy'      -- 0070, 0099
      when p_why like 'cat\_wear%' then 'catwear' -- 0096: with the thing itself behind a colon
      when p_why = 'workshop' then 'workshop'    -- 0128, a cake
      when p_why = 'gift' then 'gift'            -- 0069, 0091
      else 'other' end
  end;
$fn$;
revoke execute on function public.fruit_flow_kind(text, integer) from public, anon, authenticated;

-- And its line among what brings somebody to sign up (KINDS in js/guest.js): as in 0097, with one more word.
create or replace function public.join_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select coalesce(p_kind in ('top', 'other', 'game', 'inapp', 'hello', 'flower', 'view', 'garden', 'atelier', 'polaroid',
                             'letter', 'look', 'present', 'snack', 'cat', 'items', 'photo', 'lot', 'claim', 'make'), false);
$fn$;
revoke execute on function public.join_kind(text) from public, anon, authenticated;

-- ── 8. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header): what is there already wins.
update public.site_settings
   set settings = '{"workshopEnabled": true, "workshopSpills": 3, "workshopDaily": 12}'::jsonb || settings, updated_at = now()
 where id = true and not (settings ?& array['workshopEnabled', 'workshopSpills', 'workshopDaily']);
