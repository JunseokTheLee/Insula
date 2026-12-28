-- area: hall
-- ko: 우리 고양이의 하루 — 함께 사는 고양이마다 숨은 성격과 좋아하는 간식·곳·장난감·하늘이 생기고, 자리를 비운 사이 무엇을 했는지 알려 줌
-- en: The days of one's own cat — a hidden side, favourite things, and what it has been doing while one was away
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that has these ways is up. Idempotent: running the whole file again
-- changes nothing that is there.
--
-- What it is all about, and all its lists: js/hall-cat-ways.js. Asked by
-- js/hall-cat-data.js. Builds on 0095_cats.sql, 0117_cat_hungry.sql and
-- supabase_user_blocks.sql.
--
-- FIVE THINGS OF ITS OWN are drawn for a cat when it moves in, and never change
-- after that; for those that live with somebody already they are drawn by this
-- file. A trigger does it, so that it does not matter who gives the name (its
-- owner, cat_name; an admin, 0106). They go with the row.
--
--   cat_notice(what) → { ok, cat, new, reason }     one of them has just been seen
--     what     'nature' | 'place' | 'toy' | 'sky'. The treat is noticed by cat_treat
--     new      it has been found by this. false: it was known, or today's was another one
--     reason   'kind' (no such thing, or no cat) | 'trust' | 'room' | 'signin' | 'off'
--   NOBODY HERE CAN KNOW whether it was really seen; nothing is given for it, and
--   one day finds one of them.
--
--   cat_back(told) → { ok, news, days, reason }     what it has been doing
--     news     what its owner has not been told yet, the newest first; [] mostly
--     days     the last twelve, the same way, for the card
--     each     { at, key, who, work }     at: ms; who, work: null for most keys
--     told     the at of the last one this browser has told its owner of; the others
--              that came with it are known then, too
--   No clock runs for it: how long its owner has been away is only looked at when
--   they are back, and then up to three things are drawn, however long it was.
--   LOST ANSWERS: what has been drawn is said again until told says that it was
--   heard, for as long as it takes until something new may be drawn. So asking
--   again draws nothing twice, and nothing is gone. An artwork that is no longer
--   public, or by somebody its owner has blocked, is left out of every answer.
--
-- NOTHING IS LOST by staying away, nothing is given for coming, nobody else is
-- told: cat_of and cat_seen are as they were.
--
-- DEFINED AGAIN HERE
--   cat_mine     as in 0117, and ways: { nature, treat, place, toy, sky, found, open }
--                for a cat that has moved in; without it while this is switched off.
--                open: one more may be found today
--   cat_treat    as in 0095, and it notices the favourite treat
--   cat_tricks   as in 0095, and eight more, far apart
-- THIS FILE HAS THEIR NEWEST VERSIONS. If 0095 or 0117 is ever run again, this
-- one has to be run after it (and 0102, as it says there).
--
-- IT SWITCHES ITSELF ON: the site option catDay, unless an admin has saved it
-- before, "off" included. catsEnabled has to be on as well. TO TAKE IT BACK:
-- switch it off there; what has been found stays.

-- ── 1. What is kept of each ─────────────────────────────────────────────
-- nature … sky   null until it has moved in
-- found          which of them its owner knows
-- found_on       the day the last one was found, the treat not counted
-- seen_at        when its owner was last here
-- days           what it has been doing, the newest first (cat_back)
-- news, news_at  so many of days its owner has not been told of, drawn then
alter table public.cat_friends add column if not exists nature   text;
alter table public.cat_friends add column if not exists treat    text;
alter table public.cat_friends add column if not exists place    text;
alter table public.cat_friends add column if not exists toy      text;
alter table public.cat_friends add column if not exists sky      text;
alter table public.cat_friends add column if not exists found    text[] not null default '{}';
alter table public.cat_friends add column if not exists found_on date;
alter table public.cat_friends add column if not exists seen_at  timestamptz;
alter table public.cat_friends add column if not exists days     jsonb not null default '[]'::jsonb;
alter table public.cat_friends add column if not exists news     integer not null default 0;
alter table public.cat_friends add column if not exists news_at  timestamptz;
revoke all on public.cat_friends from anon, authenticated;

-- ── 2. The lists ────────────────────────────────────────────────────────
-- Those of js/hall-cat-ways.js. A key that has been used is never taken out.
create or replace function public.cat_likes(p_what text)
returns text[]
language sql
immutable
security definer
set search_path = public
as $fn$
  select case p_what
    when 'nature' then array['aloof', 'shy', 'funny', 'brave', 'greedy', 'calm']
    when 'treat'  then array['cat_fish', 'cat_tuna', 'cat_cream', 'cat_biscuit', 'cat_milk', 'cat_salmon', 'cat_okdom', 'cat_jaridom']
    when 'place'  then array['window', 'high', 'sun', 'bench', 'flowers', 'shade', 'sea', 'art']
    when 'toy'    then array['feather', 'yarn', 'ball', 'bubble', 'leaf']
    when 'sky'    then array['clear', 'petals', 'rain', 'dusk', 'stars']
  end;
$fn$;
revoke execute on function public.cat_likes(text) from public, anon, authenticated;

-- What it may have been doing: how often in all, and what makes it three times
-- as often when it is one of its own.
create or replace function public.cat_doings()
returns table (key text, share integer, likes text)
language sql
immutable
security definer
set search_path = public
as $fn$
  select d.key, d.share, d.likes from (values
    ('nap', 12, 'sun'), ('window', 9, 'window'), ('flowers', 9, 'flowers'), ('tree', 9, 'shade'), ('sea', 8, 'sea'),
    ('friend', 14, 'brave'), ('napwith', 8, 'calm'), ('art', 12, 'art'), ('bring', 8, null), ('ball', 7, 'ball'),
    ('tail', 5, 'funny'), ('snack', 5, 'greedy'), ('rain', 5, 'rain'), ('stars', 5, 'stars')
  ) as d (key, share, likes);
$fn$;
revoke execute on function public.cat_doings() from public, anon, authenticated;

create or replace function public.cat_tricks()
returns table (key text, care integer)
language sql
immutable
security definer
set search_path = public
as $fn$
  select t.key, t.care from (values
    ('come', 4), ('sit', 9), ('rub', 16), ('paw', 25), ('belly', 36), ('spin', 48),
    ('knead', 62), ('highfive', 78), ('lap', 96), ('bring', 115), ('jump', 135), ('hold', 156),
    ('bump', 178), ('fetch', 201), ('stand', 225), ('dance', 250),
    ('wait', 290), ('blink', 340), ('tailhug', 410), ('nuzzle', 500), ('sing', 610), ('hide', 740), ('doze', 900), ('hug', 1100)
  ) as t (key, care);
$fn$;
revoke execute on function public.cat_tricks() from public, anon, authenticated;

-- A missing key is a no.
create or replace function public.cat_ways_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.cats_on() and coalesce(
    (select (s.settings ->> 'catDay')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.cat_ways_on() from public, anon, authenticated;

-- ── 3. Drawn when it moves in ───────────────────────────────────────────
create or replace function public.cat_drawn()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_list text[];
begin
  v_list := public.cat_likes('nature'); new.nature := v_list[1 + floor(random() * cardinality(v_list))::integer];
  v_list := public.cat_likes('treat');  new.treat  := v_list[1 + floor(random() * cardinality(v_list))::integer];
  v_list := public.cat_likes('place');  new.place  := v_list[1 + floor(random() * cardinality(v_list))::integer];
  v_list := public.cat_likes('toy');    new.toy    := v_list[1 + floor(random() * cardinality(v_list))::integer];
  v_list := public.cat_likes('sky');    new.sky    := v_list[1 + floor(random() * cardinality(v_list))::integer];
  new.seen_at := now();
  return new;
end;
$fn$;
revoke execute on function public.cat_drawn() from public, anon, authenticated;

drop trigger if exists cat_drawn on public.cat_friends;
create trigger cat_drawn
  before insert or update of name on public.cat_friends
  for each row
  when (new.name is not null and new.nature is null)
  execute function public.cat_drawn();

-- Those that live with somebody already. (It is the trigger that does it.)
update public.cat_friends f set name = f.name where f.name is not null and f.nature is null;

-- Whoever looks after it is here. But not when so much time has gone by that
-- there is something to tell: cat_back has to see that first.
create or replace function public.cat_with()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  new.seen_at := now();
  return new;
end;
$fn$;
revoke execute on function public.cat_with() from public, anon, authenticated;

drop trigger if exists cat_with on public.cat_friends;
create trigger cat_with
  before update of care, out_at, walks, neck, head, back on public.cat_friends
  for each row
  when (old.seen_at > now() - interval '3 hours'
        and (new.care, new.out_at, new.walks, new.neck, new.head, new.back) is distinct from (old.care, old.out_at, old.walks, old.neck, old.head, old.back))
  execute function public.cat_with();

-- ── 4. What only its owner is told ──────────────────────────────────────
create or replace function public.cat_mine(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select public.cat_seen(f) || jsonb_build_object(
    'treats', f.treats,
    'pets',   f.pets,
    'trusts', f.trusted_at is not null,
    'room',   public.cat_room(p_user),
    'need',   jsonb_build_object('treats', public.cat_need(), 'pets', 2),
    'today',  case when f.day >= public.cat_day()
                   then jsonb_build_object('treats', f.day_treats, 'pets', f.day_pets, 'plays', f.day_plays, 'walks', f.day_walks)
                   else jsonb_build_object('treats', 0, 'pets', 0, 'plays', 0, 'walks', 0) end,
    'most',   public.cat_most(),
    'hungry', public.cat_steps(),
    'walks',  f.walks,
    'own',    to_jsonb(f.own))
    || case when f.name is not null and f.nature is not null and public.cat_ways_on()
            then jsonb_build_object('ways', jsonb_build_object(
              'nature', f.nature, 'treat', f.treat, 'place', f.place, 'toy', f.toy, 'sky', f.sky,
              'found',  to_jsonb(f.found),
              'open',   f.found_on is null or f.found_on < public.cat_day()))
            else '{}'::jsonb end
  from public.cat_friends f where f.owner_id = p_user;
$fn$;
revoke execute on function public.cat_mine(uuid) from public, anon, authenticated;

-- cat_treat(key) → { ok, cat, reason, trusts, learnt, left }
--   left    treats of that sort I have now
--   reason  'kind' (no cat) | 'full' | 'none' (no such treat left)
create or replace function public.cat_treat(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_left    integer;
  v_more    jsonb := '{}'::jsonb;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null then
    v_reason := (select case when f.owner_id is null then 'kind' when f.day_treats >= (public.cat_most() ->> 'treats')::integer then 'full' end
                 from (select v_uid as id) u left join public.cat_friends f on f.owner_id = u.id);
  end if;
  if v_reason is null then
    update public.hall_items_owned o set qty = o.qty - 1
     where o.user_id = v_uid and o.item_key = p_key and o.qty > 0
       and exists (select 1 from public.hall_item_catalog c where c.key = o.item_key and c.slot = 'cat')
    returning o.qty into v_left;
    if v_left is null then
      v_reason := 'none';
    else
      v_more := public.cat_given(v_uid, 'treats');
      -- Its favourite: found by giving it, whatever else has been found today.
      if public.cat_ways_on() then
        update public.cat_friends f set found = f.found || 'treat'::text
         where f.owner_id = v_uid and f.name is not null and f.treat = p_key and not ('treat' = any (f.found));
      end if;
    end if;
  end if;
  return v_more || jsonb_build_object(
    'ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason,
    'left', coalesce((select o.qty from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key), 0));
end;
$fn$;
revoke execute on function public.cat_treat(text) from public, anon;
grant execute on function public.cat_treat(text) to authenticated;

-- What a function about its ways begins with: as cat_begin, and it has to live with me.
create or replace function public.cat_ways_begin(p_user uuid)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_reason text := public.cat_begin(p_user);
begin
  if v_reason is not null then
    return v_reason;
  elsif not public.cat_ways_on() then
    return 'off';
  end if;
  return public.cat_home(p_user);
end;
$fn$;
revoke execute on function public.cat_ways_begin(uuid) from public, anon, authenticated;

-- ── 5. One of them has been seen ────────────────────────────────────────
create or replace function public.cat_notice(p_what text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_new     boolean := false;
begin
  v_reason := public.cat_ways_begin(v_uid);
  if v_reason is null and not coalesce(p_what in ('nature', 'place', 'toy', 'sky'), false) then
    v_reason := 'kind';
  end if;
  if v_reason is null then
    update public.cat_friends f set found = f.found || p_what, found_on = public.cat_day()
     where f.owner_id = v_uid and not (p_what = any (f.found)) and (f.found_on is null or f.found_on < public.cat_day());
    v_new := found;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'new', v_new, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_notice(text) from public, anon;
grant execute on function public.cat_notice(text) to authenticated;

-- ── 6. What it has been doing ───────────────────────────────────────────
-- An artwork somebody may be shown: public, whole, and by nobody they have blocked.
create or replace function public.cat_may_see(p_user uuid, p_work bigint)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (
    select 1 from public.mosaic_submissions s
    where s.id = p_work and s.parent_id is null and s.is_public
      and not exists (select 1 from public.user_blocks b where b.blocker_id = p_user and b.blocked_id = s.author_id));
$fn$;
revoke execute on function public.cat_may_see(uuid, bigint) from public, anon, authenticated;

-- The first so many of them, without those whose artwork is not to be shown now.
create or replace function public.cat_days_seen(p_user uuid, p_days jsonb, p_most integer)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(d.day order by d.n), '[]'::jsonb)
  from jsonb_array_elements(p_days) with ordinality as d (day, n)
  where d.n <= p_most
    and (d.day ->> 'work' is null or public.cat_may_see(p_user, (d.day ->> 'work')::bigint));
$fn$;
revoke execute on function public.cat_days_seen(uuid, jsonb, integer) from public, anon, authenticated;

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
    v_span  := least(extract(epoch from v_gone), 20 * 3600);
    v_taken := array(select d.day ->> 'key' from jsonb_array_elements(v_cat.days) with ordinality as d (day, n) where d.n <= 3);
    if not exists (select 1 from public.mosaic_submissions s
                   where s.parent_id is null and s.is_public
                     and not exists (select 1 from public.user_blocks b where b.blocker_id = v_uid and b.blocked_id = s.author_id)) then
      v_taken := v_taken || 'art'::text;           -- (no picture it could have seen)
    end if;
    for i in 1 .. v_most loop
      select d.key into v_key
      from public.cat_doings() d
      where not (d.key = any (v_taken))
      order by -ln(1 - random()) / (d.share * case when d.likes in (v_cat.nature, v_cat.place, v_cat.toy, v_cat.sky) then 3 else 1 end)
      limit 1;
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

  update public.cat_friends f set seen_at = now(), days = v_cat.days, news = v_cat.news, news_at = v_cat.news_at where f.owner_id = v_uid;
  return jsonb_build_object('ok', true, 'reason', null,
    'news', public.cat_days_seen(v_uid, v_cat.days, v_cat.news),
    'days', public.cat_days_seen(v_uid, v_cat.days, 12));
end;
$fn$;
revoke execute on function public.cat_back(bigint) from public, anon;
grant execute on function public.cat_back(bigint) to authenticated;

-- ── 7. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('catDay', true), updated_at = now()
 where id = true and not (settings ? 'catDay');
