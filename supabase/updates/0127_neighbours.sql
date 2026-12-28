-- area: hall
-- ko: 이웃 고양이, 조각 이야기, 주민의 작은 부탁과 고마움
-- en: Neighbours' cats, tales in two halves and small favours in the gallery and the garden
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0126_deploy_push.sql and after the page that has all this is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- What it is all about: js/hall-tale-plan.js. Asked by js/hall-neighbour-data.js.
-- Builds on supabase_hall.sql, supabase_admin_moderation.sql, 0069_garden_fruits.sql,
-- 0095_cats.sql, 0101_activity.sql, 0114_stay_gifts.sql, 0124_cat_ways.sql and
-- 0125_folk.sql.
--
--   cat_near() → { ok, cats: [Near], buddy: Near | null, reason }      guests, too. Those I may meet just now, five at the most
--     Near    { id, kind, name, wear, knows }      knows: 'new' | 'knows' | 'friend', from the days on which I have stroked or fed it
--     reason  'off'
--   cat_near_stroke(cat) → { ok, knows, reason }      'gone' | 'off' | 'signin'
--   cat_near_treat(cat, key) → { ok, left, knows, reason }      a treat out of my bag, as many as I like: 'gone' | 'none' | 'off' | 'signin'
--   cat_roams(on) → { ok, cat, reason }      whether mine strolls by itself; on null: only asked. 'kind' | 'trust' | 'room' | 'off' | 'signin'
--   tale_begin(key, folk, work) → { ok, tales, reason }      my cat comes with its half: 'soon' (the last one is not three hours old) | 'work' (not to be shown) | …
--   tale_heard(key) → { ok, reason }      I have been told the other half
--   favour_take(folk, key, what) → { ok, favour, reason }      'has' (there is one) | 'asked' (today) | 'kind' | 'new' (we do not know each other) | …
--   favour_done() → { ok, reason }      'none' | 'soon' (less than twenty seconds)
--   favour_thanks(folk) → { ok, gift: { fruits } | { treat } | null, have, left, reason }      'none'
--   favour_drop() → { ok, reason }      "next time", also when none has been taken
--
-- WHOSE A CAT IS, NOBODY IS TOLD, whichever way they ask.
--   id       made for one cat and whoever asks, out of a secret of that cat (stroll_id) and who I am. The same cat has another id for
--            somebody else, so two people cannot find out by it that they have met the same one; a guest's is another one every hour. The
--            secret itself is in no answer. An id can only be used by whom it was made for
--   gone     the one answer for: its owner has come, has switched it off, has gone from Weavo, has blocked me, I have blocked them, there
--            never was one
--   order    those that know me first, then by chance, another one every hour
--   number   five at the most, never how many there are
--   There is no owner, no time and no trick in any of them. What does show is what the owner has agreed to: its kind, its name, what it wears.
--   Whoever may enter that owner's atelier sees the same cat there and may recognize it: that atelier is open to them anyway.
--
-- WHO IS LEFT OUT   mine; one that has not moved in; one whose owner has switched it off; whose owner has not finished signing up or has been
-- shut out from uploading by an admin; whose owner has blocked me or I them; and one whose owner is about, by any sign of the last hour that
-- there is (they have it along, have come in, or are doing something): it cannot be in two places.
--
-- NOTHING ABOUT A CAT CHANGES by a stranger's hand: neither trust nor hunger nor tricks. Its owner hears, on coming back, that somebody has
-- stroked its head: one of the things it has been doing (cat_back), only if that is true, without who, how often or when: the hour it is
-- given is drawn, like that of everything else it tells.
--
-- WHETHER A FAVOUR HAS REALLY BEEN DONE nobody here can know. So there is one a day, twenty seconds at least, and folkGiftsPerDay presents.
-- PRESSED TWICE: everything of a favour stands in line 'hall'. The present is given with the row that says so, and whoever asks once more
-- within ten minutes is told the same again and given nothing. After two days a favour that was taken is as if it had never been.
--
-- WHO WAITS FOR WHOM   A stranger's cat is only written to by cat_near_stroke, which holds nothing of its own that others wait for.
--
-- DEFINED AGAIN HERE, each from its newest version
--   cat_back          0124: the word 'petted', and tales in the answer
--   cat_mine          0124: roams
--   fruit_flow_kind   0114: 'folk_gift'
--   folk_mind         0125: tales, favour and asked in the answer
-- AFTER RUNNING ANY OF 0095, 0103, 0114, 0117, 0124 OR 0125 AGAIN, RUN THIS FILE AGAIN (and the others in between that they ask for).
--
-- IT SWITCHES ITSELF ON: the site options catNeighbours, folkTales and folkFavours, and folkGiftsPerDay (1), each unless an admin has saved it
-- before, "off" included. A missing key is a no. TO TAKE IT BACK: switch them off there; what is remembered stays.

-- ── 1. What is kept ─────────────────────────────────────────────────────
-- roams      its owner lets it stroll by itself
-- stroll_id  a secret, see above
-- buddy      a neighbour's cat it has made friends with (its owner's id: in no answer)
-- petted     somebody has stroked it, and its owner has not been told yet
-- tales      [{ key, folk, work, at, heard }], the newest first, twelve at the most (the page tells none of them again while there are others)
alter table public.cat_friends add column if not exists roams     boolean not null default true;
alter table public.cat_friends add column if not exists stroll_id uuid not null default gen_random_uuid();
alter table public.cat_friends add column if not exists buddy     uuid references public.cat_friends(owner_id) on delete set null;
alter table public.cat_friends add column if not exists petted    boolean not null default false;
alter table public.cat_friends add column if not exists tales     jsonb not null default '[]'::jsonb;
create index if not exists cat_friends_buddy on public.cat_friends (buddy) where buddy is not null;
revoke all on public.cat_friends from anon, authenticated;

-- On how many days somebody has stroked or fed a neighbour's cat.
create table if not exists public.cat_knows (
  member_id  uuid not null references auth.users(id) on delete cascade,
  cat        uuid not null references public.cat_friends(owner_id) on delete cascade,
  days       integer not null default 1 check (days > 0),
  last_on    date not null,
  primary key (member_id, cat)
);
create index if not exists cat_knows_cat on public.cat_knows (cat);
alter table public.cat_knows enable row level security;
revoke all on public.cat_knows from anon, authenticated;

-- One row a member. folk, key, what, taken_at, done_at: the favour I have said yes to, or all null.
-- asked_on   the day somebody has asked me one, whatever I said
-- gift_on, gifts   so many presents on that day
-- gave, gave_at, gave_by   what the last thanks brought, should that answer get lost
create table if not exists public.folk_favours (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  folk      text check (folk ~ '^[a-z]{2,20}$'),
  key       text check (key ~ '^[a-z]{2,20}$'),
  what      text check (what ~ '^[A-Za-z0-9_-]{1,24}$'),
  taken_at  timestamptz,
  done_at   timestamptz,
  asked_on  date,
  gift_on   date,
  gifts     integer not null default 0 check (gifts >= 0),
  gave      jsonb,
  gave_at   timestamptz,
  gave_by   text,
  check ((folk is null) = (key is null) and (key is null) = (taken_at is null))
);
alter table public.folk_favours enable row level security;
revoke all on public.folk_favours from anon, authenticated;

-- ── 2. The options ──────────────────────────────────────────────────────
create or replace function public.neighbours_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and public.cat_may('catNeighbours');
$fn$;
revoke execute on function public.neighbours_on() from public, anon, authenticated;

create or replace function public.tales_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.folk_on() and public.cat_ways_on() and public.cat_may('folkTales');
$fn$;
revoke execute on function public.tales_on() from public, anon, authenticated;

create or replace function public.favours_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.folk_on() and coalesce(
    (select (s.settings ->> 'folkFavours')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.favours_on() from public, anon, authenticated;

-- ── 3. The neighbours' cats ─────────────────────────────────────────────
-- KNOWS in js/hall-tale-plan.js.
create or replace function public.cat_knows_word(p_days integer)
returns text
language sql
immutable
security definer
set search_path = public
as $fn$
  select case when p_days >= 4 then 'friend' when p_days >= 1 then 'knows' else 'new' end;
$fn$;
revoke execute on function public.cat_knows_word(integer) from public, anon, authenticated;

-- The word a cat has for somebody; p_user null: for guests, this hour.
create or replace function public.cat_near_id(p_stroll uuid, p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  select md5(p_stroll::text || ' ' || coalesce(p_user::text, 'guest ' || floor(extract(epoch from now()) / 3600)::text));
$fn$;
revoke execute on function public.cat_near_id(uuid, uuid) from public, anon, authenticated;

-- Those somebody (null: a guest) may meet at all. p_about: also those whose owner is about just now.
create or replace function public.cat_strollers(p_user uuid, p_about boolean default false)
returns setof public.cat_friends
language sql
stable
security definer
set search_path = public
as $fn$
  select f.*
  from public.cat_friends f
  join public.profiles p on p.id = f.owner_id
  where f.name is not null and f.roams
    and f.owner_id is distinct from p_user
    and public.activity_member(f.owner_id) and not p.upload_blocked
    and (p_user is null or not public.hall_blocked(p_user, f.owner_id))
    and (p_about or not (
      coalesce(greatest(f.out_at, f.seen_at) > now() - interval '1 hour', false)
      or exists (select 1 from public.hall_stays s where s.user_id = f.owner_id and s.last_at > now() - interval '1 hour')));
$fn$;
revoke execute on function public.cat_strollers(uuid, boolean) from public, anon, authenticated;

create or replace function public.cat_near_seen(p_cat public.cat_friends, p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'id',    public.cat_near_id(p_cat.stroll_id, p_user),
    'kind',  p_cat.kind,
    'name',  p_cat.name,
    'wear',  jsonb_strip_nulls(jsonb_build_object('neck', p_cat.neck, 'head', p_cat.head, 'back', p_cat.back)),
    'knows', public.cat_knows_word((select k.days from public.cat_knows k where k.member_id = p_user and k.cat = p_cat.owner_id)));
$fn$;
revoke execute on function public.cat_near_seen(public.cat_friends, uuid) from public, anon, authenticated;

-- Three of those that know me are sure of a place, the others are drawn: so there is always room for somebody new.
create or replace function public.cat_near()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_cats   jsonb;
  v_buddy  uuid;
  v_seen   jsonb;
begin
  if not public.neighbours_on() then
    return jsonb_build_object('ok', false, 'cats', '[]'::jsonb, 'buddy', null, 'reason', 'off');
  end if;
  if v_uid is not null and not public.activity_member(v_uid) then
    v_uid := null;                 -- (signing up is not finished: as a guest)
  end if;

  with all_of as (
    select s as cat,
           exists (select 1 from public.cat_knows k where k.member_id = v_uid and k.cat = s.owner_id) as met,
           md5(s.stroll_id::text || coalesce(v_uid::text, '') || floor(extract(epoch from now()) / 3600)::text) as chance
    from public.cat_strollers(v_uid) s
  ), turns as (
    select a.*, row_number() over (partition by a.met order by a.chance) as no from all_of a
  ), five as (
    select t.cat, t.met, t.chance from turns t
    order by (t.met and t.no <= 3) desc, t.chance
    limit 5
  )
  select coalesce(jsonb_agg(public.cat_near_seen(f.cat, v_uid) order by f.met desc, f.chance), '[]'::jsonb) into v_cats
  from five f;

  -- A friend for my own cat: of itself, one I know, one time in three. One that is
  -- not to be met any more (not only because its owner is about) makes room for another.
  if v_uid is not null then
    select f.buddy into v_buddy from public.cat_friends f where f.owner_id = v_uid;
    if v_buddy is not null and not exists (select 1 from public.cat_strollers(v_uid, true) s where s.owner_id = v_buddy) then
      update public.cat_friends f set buddy = null where f.owner_id = v_uid;
      v_buddy := null;
    end if;
    if v_buddy is null and random() < 1.0 / 3 then
      select s.owner_id into v_buddy
      from public.cat_strollers(v_uid) s
      join public.cat_knows k on k.member_id = v_uid and k.cat = s.owner_id
      where exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.name is not null)
      order by random() limit 1;
      if v_buddy is not null then
        update public.cat_friends f set buddy = v_buddy where f.owner_id = v_uid;
      end if;
    end if;
    select public.cat_near_seen(s, v_uid) into v_seen from public.cat_strollers(v_uid) s where s.owner_id = v_buddy;
  end if;
  return jsonb_build_object('ok', true, 'cats', v_cats, 'buddy', v_seen, 'reason', null);
end;
$fn$;
revoke execute on function public.cat_near() from public;
grant execute on function public.cat_near() to anon, authenticated;

-- What both functions below begin with: why not, or null.
create or replace function public.cat_near_begin(p_user uuid)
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
  return case when not public.neighbours_on() then 'off' when not public.activity_member(p_user) then 'signin' end;
end;
$fn$;
revoke execute on function public.cat_near_begin(uuid) from public, anon, authenticated;

-- We have met today → how it knows me now.
create or replace function public.cat_near_met(p_user uuid, p_cat uuid)
returns text
language sql
security definer
set search_path = public
as $fn$
  insert into public.cat_knows as k (member_id, cat, last_on) values (p_user, p_cat, public.cat_day())
  on conflict (member_id, cat) do update
     set days = k.days + (k.last_on < public.cat_day())::integer, last_on = greatest(k.last_on, public.cat_day())
  returning public.cat_knows_word(k.days);
$fn$;
revoke execute on function public.cat_near_met(uuid, uuid) from public, anon, authenticated;

create or replace function public.cat_near_stroke(p_cat text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_cat     uuid;
  v_knows   text;
begin
  v_reason := public.cat_near_begin(v_uid);
  if v_reason is null then
    select s.owner_id into v_cat from public.cat_strollers(v_uid) s where public.cat_near_id(s.stroll_id, v_uid) = p_cat;
    if v_cat is null then
      v_reason := 'gone';
    else
      v_knows := public.cat_near_met(v_uid, v_cat);
      update public.cat_friends f set petted = true where f.owner_id = v_cat and not f.petted;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'knows', v_knows, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_near_stroke(text) from public, anon;
grant execute on function public.cat_near_stroke(text) to authenticated;

create or replace function public.cat_near_treat(p_cat text, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_cat     uuid;
  v_knows   text;
begin
  v_reason := public.cat_near_begin(v_uid);
  if v_reason is null then
    perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
    select s.owner_id into v_cat from public.cat_strollers(v_uid) s where public.cat_near_id(s.stroll_id, v_uid) = p_cat;
    if v_cat is null then
      v_reason := 'gone';
    else
      update public.hall_items_owned o set qty = o.qty - 1
       where o.user_id = v_uid and o.item_key = p_key and o.qty > 0
         and exists (select 1 from public.hall_item_catalog c where c.key = o.item_key and c.slot = 'cat');
      if found then
        v_knows := public.cat_near_met(v_uid, v_cat);
      else
        v_reason := 'none';
      end if;
    end if;
  end if;
  return jsonb_build_object(
    'ok', v_reason is null, 'knows', v_knows, 'reason', v_reason,
    'left', coalesce((select o.qty from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key), 0));
end;
$fn$;
revoke execute on function public.cat_near_treat(text, text) from public, anon;
grant execute on function public.cat_near_treat(text, text) to authenticated;

create or replace function public.cat_roams(p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not public.neighbours_on() then
    v_reason := 'off';
  end if;
  if v_reason is null then
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null and p_on is not null then
    update public.cat_friends f set roams = p_on where f.owner_id = v_uid and f.roams <> p_on;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_roams(boolean) from public, anon;
grant execute on function public.cat_roams(boolean) to authenticated;

-- As in 0124, and roams for one that has moved in, while the neighbours' cats are on.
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
    || case when f.name is not null and public.neighbours_on()
            then jsonb_build_object('roams', f.roams)
            else '{}'::jsonb end
  from public.cat_friends f where f.owner_id = p_user;
$fn$;
revoke execute on function public.cat_mine(uuid) from public, anon, authenticated;

-- ── 4. Tales ────────────────────────────────────────────────────────────
-- [] while they are off. One about an artwork that is not to be shown (any more) is left out, as in cat_days_seen.
create or replace function public.tales_of(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((
    select jsonb_agg(t.tale order by t.n)
    from public.cat_friends f, jsonb_array_elements(f.tales) with ordinality as t(tale, n)
    where f.owner_id = p_user and f.name is not null and public.tales_on()
      and (t.tale ->> 'work' is null or public.cat_may_see(p_user, (t.tale ->> 'work')::bigint))), '[]'::jsonb);
$fn$;
revoke execute on function public.tales_of(uuid) from public, anon, authenticated;

-- Keys are checked for their shape, not against a list, as in 0125.
create or replace function public.tale_begin(p_key text, p_folk text, p_work bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_tales   jsonb;
  v_fresh   boolean;               -- the newest is not three hours old
begin
  v_reason := public.cat_ways_begin(v_uid);
  if v_reason is null then
    select f.tales into v_tales from public.cat_friends f where f.owner_id = v_uid;
    v_fresh := coalesce((v_tales -> 0 ->> 'at')::bigint > (extract(epoch from now() - interval '3 hours') * 1000)::bigint, false);
    v_reason := case
      when not public.tales_on() then 'off'
      when not coalesce(p_key ~ '^[A-Za-z0-9_-]{1,40}$' and p_folk ~ '^[a-z]{2,20}$', false) then 'kind'
      -- (The same once more, after a lost answer: that one has begun already.)
      when v_fresh and not (v_tales -> 0 ->> 'key' = p_key and v_tales -> 0 ->> 'folk' = p_folk) then 'soon'
      when p_work is not null and not public.cat_may_see(v_uid, p_work) then 'work' end;
    if v_reason is null and not v_fresh then
      v_tales := jsonb_build_array(jsonb_build_object(
        'key', p_key, 'folk', p_folk, 'work', p_work, 'at', floor(extract(epoch from now()) * 1000)::bigint, 'heard', false)) || v_tales;
      update public.cat_friends f
         set tales = (select jsonb_agg(t.tale order by t.n) from jsonb_array_elements(v_tales) with ordinality as t(tale, n) where t.n <= 12)
       where f.owner_id = v_uid;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'tales', public.tales_of(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.tale_begin(text, text, bigint) from public, anon;
grant execute on function public.tale_begin(text, text, bigint) to authenticated;

create or replace function public.tale_heard(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  v_reason := public.cat_ways_begin(v_uid);
  if v_reason is null and not public.tales_on() then
    v_reason := 'off';
  end if;
  if v_reason is null then
    update public.cat_friends f set tales = jsonb_set(f.tales, '{0,heard}', 'true'::jsonb)
     where f.owner_id = v_uid and f.tales -> 0 ->> 'key' = p_key;
    if not found then
      v_reason := 'none';
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.tale_heard(text) from public, anon;
grant execute on function public.tale_heard(text) to authenticated;

-- As in 0124, and: that somebody has stroked it is the first thing it tells, when
-- that is so; and its tales come along.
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
  return jsonb_build_object('ok', true, 'reason', null,
    'news',  public.cat_days_seen(v_uid, v_cat.days, v_cat.news),
    'days',  public.cat_days_seen(v_uid, v_cat.days, 12),
    'tales', public.tales_of(v_uid));
end;
$fn$;
revoke execute on function public.cat_back(bigint) from public, anon;
grant execute on function public.cat_back(bigint) to authenticated;

-- ── 5. Small favours ────────────────────────────────────────────────────
-- FAVOURS in js/hall-tale-plan.js: which there are, and who asks for it (null: all three).
create or replace function public.favour_kinds()
returns table (key text, folk text)
language sql
immutable
security definer
set search_path = public
as $fn$
  select f.key, f.folk from (values
    ('look', null), ('sea', null), ('stroke', 'salgu'), ('walkcat', 'salgu'), ('water', 'saesun'),
    ('smell', 'saesun'), ('bench', 'yeobaek'), ('room', 'yeobaek'), ('game', null)
  ) as f (key, folk);
$fn$;
revoke execute on function public.favour_kinds() from public, anon, authenticated;

-- The one that is still true: { folk, key, what, done }, or null.
create or replace function public.favour_of(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('folk', f.folk, 'key', f.key, 'what', f.what, 'done', f.done_at is not null)
  from public.folk_favours f
  where f.user_id = p_user and f.key is not null and f.taken_at > now() - interval '2 days';
$fn$;
revoke execute on function public.favour_of(uuid) from public, anon, authenticated;

-- What each of the four begins with: why not, or null; then I am alone, there is my row, and what is over is gone from it.
create or replace function public.favour_begin(p_user uuid)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if p_user is null then
    raise exception 'sign-in required';
  elsif not public.favours_on() then
    return 'off';
  elsif not public.activity_member(p_user) then
    return 'signin';
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(p_user::text));
  insert into public.folk_favours (user_id) values (p_user) on conflict (user_id) do nothing;
  update public.folk_favours f set folk = null, key = null, what = null, taken_at = null, done_at = null
   where f.user_id = p_user and f.taken_at <= now() - interval '2 days';
  return null;
end;
$fn$;
revoke execute on function public.favour_begin(uuid) from public, anon, authenticated;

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
      when not coalesce(p_folk = any (array['saesun', 'yeobaek', 'salgu']), false)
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

create or replace function public.favour_done()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  v_reason := public.favour_begin(v_uid);
  if v_reason is null then
    update public.folk_favours f set done_at = coalesce(f.done_at, now())
     where f.user_id = v_uid and f.key is not null and f.taken_at <= now() - interval '20 seconds';
    if not found then
      v_reason := case when exists (select 1 from public.folk_favours f where f.user_id = v_uid and f.key is not null) then 'soon' else 'none' end;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.favour_done() from public, anon;
grant execute on function public.favour_done() to authenticated;

create or replace function public.favour_drop()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  v_reason := public.favour_begin(v_uid);
  if v_reason is null then
    update public.folk_favours f
       set folk = null, key = null, what = null, taken_at = null, done_at = null, asked_on = public.folk_day()
     where f.user_id = v_uid;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.favour_drop() from public, anon;
grant execute on function public.favour_drop() to authenticated;

-- GIFT in js/hall-tale-plan.js: three fruits, or one treat, at even chances where there are both.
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
    if public.cats_on() and public.hall_on('hallItemsEnabled') and (not public.garden_fruit_on() or random() < 0.5) then
      select c.key into v_key from public.hall_item_catalog c where c.slot = 'cat' and c.season is null order by random() limit 1;
    end if;
    if v_key is not null then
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

-- As in 0125, and three more in its answer, so that the page need not ask for them:
--   tales · favour   as above · asked: somebody has asked me one today
create or replace function public.folk_mind()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := case when not public.folk_on() then 'off' when not public.activity_member(v_uid) then 'signin' end;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;
  return jsonb_build_object(
    'ok', true,
    'reason', null,
    'of', (
      select coalesce(jsonb_object_agg(b.folk, jsonb_build_object(
               'warm',  public.folk_warm(b.day_count),
               'days',  greatest(0, public.folk_day() - b.last_on),
               'heard', to_jsonb(b.heard),
               'told',  (select coalesce(jsonb_object_agg(t.pair ->> 0, t.pair ->> 1), '{}'::jsonb)
                         from jsonb_array_elements(b.told) as t(pair)))), '{}'::jsonb)
      from public.folk_bonds b
      where b.user_id = v_uid),
    'facts',  public.folk_facts(v_uid),
    'tales',  public.tales_of(v_uid),
    'favour', case when public.favours_on() then public.favour_of(v_uid) end,
    'asked',  coalesce((select f.asked_on >= public.folk_day() from public.folk_favours f where f.user_id = v_uid), false));
end;
$fn$;
revoke execute on function public.folk_mind() from public, anon;
grant execute on function public.folk_mind() to authenticated;

-- ── 6. Its line in the table of picture fruits (admin page) ─────────────
-- As in 0114, with one more word: 'folk_gift'.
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
      when p_why = 'gift' then 'gift'            -- 0069, 0091
      else 'other' end
  end;
$fn$;
revoke execute on function public.fruit_flow_kind(text, integer) from public, anon, authenticated;

-- ── 7. Switch it on ─────────────────────────────────────────────────────
-- Each only while nobody has decided about it (see the header): what is there already wins.
update public.site_settings
   set settings = '{"catNeighbours": true, "folkTales": true, "folkFavours": true, "folkGiftsPerDay": 1}'::jsonb || settings, updated_at = now()
 where id = true and not (settings ?& array['catNeighbours', 'folkTales', 'folkFavours', 'folkGiftsPerDay']);
