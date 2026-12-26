-- area: hall
-- ko: 고양이 키우기 — 고양이 한 마리를 찜해 간식과 쓰다듬기로 길들이고, 이름을 지어 아뜰리에에서 함께 살기
-- en: Cats to make friends with — claim one, win it over with treats and strokes, name it, and it moves in with you
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that has these cats is up. Idempotent: running the whole file again
-- changes nothing that is there.
--
-- What it is all about, and all its lists: js/hall-cat-plan.js. Asked by
-- js/hall-cat-data.js. Builds on supabase_hall.sql (hall_on, hall_number,
-- hall_items_owned), 0063 (garden_on), 0070 and 0085 (atelier_on,
-- atelier_level, atelier_may).
--
--   cat_me()          my cat, or that I have none
--   cat_claim(kind, instead)   this one shall be mine; also another one, as long as it has not moved in
--   cat_treat(key)    a treat out of my bag
--   cat_pet() · cat_play()
--   cat_name(name)    it moves in with its first name, and may be given another later
--   cat_out(on)       it goes out with me, or stays at home
--   cat_of(owner)     the cat in an atelier I may enter
--   All of them: { ok, cat, reason, … }.
--
-- ONE ROW A MEMBER, in cat_friends. Any number of people may claim the same
-- kind; each has a cat of their own. It never leaves, forgets or falls ill, and
-- no function here can take one away: only the account's end does.
--
-- WHAT IS COUNTED AND NOT TOLD. care is how much it has been cared for since it
-- began to trust its owner. The page gets the tricks it has learnt by that,
-- never the number.
--
-- A DAY is a day in Korea. What is over the day's number is refused with 'full'
-- and nothing is taken.
--
-- hall_claim_item is defined again here as it is in 0087_new_places.sql: whoever
-- has claimed a cat gets a treat out of a game twice as often (miniCatTreat).
-- THIS FILE HAS ITS NEWEST VERSION. If 0064, 0068, 0075, 0083 or 0087 is ever
-- run again, this one has to be run after it.
--
-- IT SWITCHES ITSELF ON: the site option catsEnabled, unless an admin has saved
-- it before, "off" included. hallEnabled, gardenEnabled and atelierEnabled have
-- to be on as well. TO TAKE IT BACK: switch it off there; every cat is kept.
-- catTreats and catTreatsPerDay are read here, too.

-- ── 1. The cats that belong to somebody ─────────────────────────────────
-- treats, pets   what it had been given when it began to trust its owner; until then, so far
-- trusted_at     from then on; stays, whatever becomes of catTreats
-- name           null until it has moved in
-- care           see above: 0 until trusted_at
-- out_at         when it went out with its owner; null: at home
-- walks, own, neck, head, back, day_gifts     for 0096_cat_walks.sql
-- day, day_*     how much of that day's number is used up
create table if not exists public.cat_friends (
  owner_id    uuid primary key references auth.users(id) on delete cascade,
  kind        text not null check (kind ~ '^[a-z]{2,12}$'),
  claimed_at  timestamptz not null default now(),
  treats      integer not null default 0 check (treats >= 0),
  pets        integer not null default 0 check (pets >= 0),
  trusted_at  timestamptz,
  name        text check (name ~ '^[a-z]{2,12}$'),
  named_at    timestamptz,
  care        integer not null default 0 check (care >= 0),
  out_at      timestamptz,
  walks       integer not null default 0 check (walks >= 0),
  own         text[] not null default '{}',
  neck        text,
  head        text,
  back        text,
  day         date not null default '2000-01-01',
  day_treats  integer not null default 0,
  day_pets    integer not null default 0,
  day_plays   integer not null default 0,
  day_walks   integer not null default 0,
  day_gifts   integer not null default 0,
  check (name is null or trusted_at is not null)
);
alter table public.cat_friends enable row level security;
revoke all on public.cat_friends from anon, authenticated;

-- ── 2. The lists ────────────────────────────────────────────────────────
-- Those of js/hall-cat-plan.js, written by tools/cat-lists.js. More of them: a
-- new file with the whole list. A key that has been used is never taken out.
create or replace function public.cat_kinds()
returns text[]
language sql
immutable
security definer
set search_path = public
as $fn$
  select array[
    'cheese', 'mackerel', 'calico', 'tuxedo', 'black', 'white',
    'siamese', 'persian', 'russian', 'fold', 'munchkin', 'bengal'
  ];
$fn$;
revoke execute on function public.cat_kinds() from public, anon, authenticated;

create or replace function public.cat_names()
returns text[]
language sql
immutable
security definer
set search_path = public
as $fn$
  select array[
    'nabi', 'kong', 'choco', 'mango', 'gureum', 'byeol', 'dal', 'haru', 'bori', 'tteok',
    'hodu', 'ddangkong', 'kkul', 'mint', 'coco', 'ruru', 'momo', 'toto', 'nuri', 'sol',
    'bom', 'gaeul', 'nun', 'haetsal', 'bada', 'pado', 'jeju', 'gyul', 'danchu', 'somsa',
    'pudding', 'waffle', 'cookie', 'latte', 'mocha', 'cream', 'peach', 'jadu', 'aengdu', 'daechu',
    'yuja', 'bam', 'gamja', 'goguma', 'mandu', 'hobak', 'dotori', 'kkot', 'mongsil', 'boksil',
    'bangul', 'banjjak', 'mumu', 'pipi', 'leo', 'luna', 'picasso', 'monet', 'palette', 'crayon'
  ];
$fn$;
revoke execute on function public.cat_names() from public, anon, authenticated;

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
    ('bump', 178), ('fetch', 201), ('stand', 225), ('dance', 250)
  ) as t (key, care);
$fn$;
revoke execute on function public.cat_tricks() from public, anon, authenticated;

-- ── 3. Small helpers, for the functions below only ──────────────────────
-- A missing key is a no.
create or replace function public.cats_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_on() and public.atelier_on() and coalesce(
    (select (s.settings ->> 'catsEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.cats_on() from public, anon, authenticated;

create or replace function public.cat_day()
returns date
language sql
stable
security definer
set search_path = public
as $fn$
  select (now() at time zone 'Asia/Seoul')::date;
$fn$;
revoke execute on function public.cat_day() from public, anon, authenticated;

-- How many treats until it trusts somebody, and how many count in a day. (The
-- strokes, the games and the walks: NEED and DAY in js/hall-cat-plan.js.)
create or replace function public.cat_need()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select round(public.hall_number('catTreats', 5, 1, 50))::integer;
$fn$;
revoke execute on function public.cat_need() from public, anon, authenticated;

create or replace function public.cat_most()
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('treats', round(public.hall_number('catTreatsPerDay', 3, 1, 50))::integer, 'pets', 1, 'plays', 2, 'walks', 3);
$fn$;
revoke execute on function public.cat_most() from public, anon, authenticated;

-- Is the atelier large enough? Level 2 takes five different things (atelier_level, 0070), once.
create or replace function public.cat_room(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((select l.level >= 2 from public.ateliers a cross join lateral public.atelier_level(a.most) l where a.owner_id = p_user), false);
$fn$;
revoke execute on function public.cat_room(uuid) from public, anon, authenticated;

-- What anybody may know who may enter the atelier it lives in.
create or replace function public.cat_seen(p_cat public.cat_friends)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'kind',   p_cat.kind,
    'mine',   p_cat.name is not null,
    'name',   p_cat.name,
    'tricks', (select coalesce(jsonb_agg(t.key order by t.care), '[]'::jsonb) from public.cat_tricks() t where t.care <= p_cat.care),
    'out',    p_cat.out_at is not null,
    'wear',   jsonb_strip_nulls(jsonb_build_object('neck', p_cat.neck, 'head', p_cat.head, 'back', p_cat.back)));
$fn$;
revoke execute on function public.cat_seen(public.cat_friends) from public, anon, authenticated;

-- And what only its owner is told. null: no cat.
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
    'walks',  f.walks,
    'own',    to_jsonb(f.own))
  from public.cat_friends f where f.owner_id = p_user;
$fn$;
revoke execute on function public.cat_mine(uuid) from public, anon, authenticated;

-- What every function that changes something begins with. null: go on. It holds
-- everybody else of mine back until the end (the lock is that of all functions
-- that hand out or take items), and begins a new day. (Never an old one again:
-- whoever has waited for the lock over midnight still has yesterday's clock.)
create or replace function public.cat_begin(p_user uuid)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if p_user is null then
    raise exception 'sign-in required';
  elsif not public.cats_on() then
    return 'off';
  elsif not exists (select 1 from public.profiles p where p.id = p_user and btrim(coalesce(p.username, '')) <> '') then
    return 'signin';
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(p_user::text));
  update public.cat_friends f
     set day = public.cat_day(), day_treats = 0, day_pets = 0, day_plays = 0, day_walks = 0, day_gifts = 0
   where f.owner_id = p_user and f.day < public.cat_day();
  return null;
end;
$fn$;
revoke execute on function public.cat_begin(uuid) from public, anon, authenticated;

-- Has it moved in? Else why not: 'kind' (I have claimed none) | 'trust' | 'room'.
create or replace function public.cat_home(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  select case when f.owner_id is null then 'kind' when f.name is not null then null when f.trusted_at is null then 'trust' else 'room' end
  from (select p_user as id) u left join public.cat_friends f on f.owner_id = u.id;
$fn$;
revoke execute on function public.cat_home(uuid) from public, anon, authenticated;

-- So much more care, once it trusts its owner → the trick it has just learnt, or null.
create or replace function public.cat_care(p_user uuid, p_by integer)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_care integer;
begin
  update public.cat_friends f set care = f.care + p_by
   where f.owner_id = p_user and f.trusted_at is not null
  returning f.care into v_care;
  return (select t.key from public.cat_tricks() t where t.care > v_care - p_by and t.care <= v_care order by t.care desc limit 1);
end;
$fn$;
revoke execute on function public.cat_care(uuid, integer) from public, anon, authenticated;

-- A treat ('treats') or a stroke ('pets'), counted → { trusts, learnt }.
create or replace function public.cat_given(p_user uuid, p_what text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_learnt text;
  v_trusts boolean;
begin
  v_learnt := public.cat_care(p_user, case when p_what = 'treats' then 2 else 1 end);
  update public.cat_friends f
     set day_treats = f.day_treats + (p_what = 'treats')::integer,
         day_pets   = f.day_pets + (p_what = 'pets')::integer,
         treats     = case when f.trusted_at is null and p_what = 'treats' then least(public.cat_need(), f.treats + 1) else f.treats end,
         pets       = case when f.trusted_at is null and p_what = 'pets' then least(2, f.pets + 1) else f.pets end
   where f.owner_id = p_user;
  update public.cat_friends f set trusted_at = now()
   where f.owner_id = p_user and f.trusted_at is null and f.treats >= public.cat_need() and f.pets >= 2;
  v_trusts := found;
  return jsonb_build_object('trusts', v_trusts, 'learnt', v_learnt);
end;
$fn$;
revoke execute on function public.cat_given(uuid, text) from public, anon, authenticated;

-- ── 4. Mine ─────────────────────────────────────────────────────────────
-- cat_me() → { ok, cat, reason }   cat null: I have claimed none. reason 'off'
-- What is in cat: "Cat" in js/hall-cat-plan.js and js/hall-cat-data.js.
create or replace function public.cat_me()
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
  elsif not public.cats_on() then
    return jsonb_build_object('ok', false, 'cat', null, 'reason', 'off');
  end if;
  return jsonb_build_object('ok', true, 'cat', public.cat_mine(v_uid), 'reason', null);
end;
$fn$;
revoke execute on function public.cat_me() from public, anon;
grant execute on function public.cat_me() to authenticated;

-- (All below also say 'signin', signing up is not finished, and 'off'.)
-- cat_claim(kind, instead) → { ok, cat, reason }   'kind' | 'mine' (one lives with me already) | 'has'
-- The one I have claimed already is ok: true, and nothing changes. Another one
-- begins from nothing, today's numbers too. So what the old one has been given
-- is only given up when I was asked about that very one: instead is its kind.
-- Else 'has' — a page that was opened before knows nothing of it.
create or replace function public.cat_claim(p_kind text, p_instead text default null)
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
  if v_reason is null and not coalesce(p_kind = any (public.cat_kinds()), false) then
    v_reason := 'kind';
  end if;
  if v_reason is null and not exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.kind = p_kind) then
    if exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.name is not null) then
      v_reason := 'mine';
    elsif exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.treats + f.pets > 0 and f.kind is distinct from p_instead) then
      v_reason := 'has';
    else
      delete from public.cat_friends f where f.owner_id = v_uid;
      insert into public.cat_friends (owner_id, kind, day) values (v_uid, p_kind, public.cat_day());
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_claim(text, text) from public, anon;
grant execute on function public.cat_claim(text, text) to authenticated;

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
    end if;
  end if;
  return v_more || jsonb_build_object(
    'ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason,
    'left', coalesce((select o.qty from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key), 0));
end;
$fn$;
revoke execute on function public.cat_treat(text) from public, anon;
grant execute on function public.cat_treat(text) to authenticated;

-- cat_pet() → { ok, cat, reason, trusts, learnt }   'kind' | 'full'
create or replace function public.cat_pet()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_more    jsonb := '{}'::jsonb;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null then
    v_reason := (select case when f.owner_id is null then 'kind' when f.day_pets >= (public.cat_most() ->> 'pets')::integer then 'full' end
                 from (select v_uid as id) u left join public.cat_friends f on f.owner_id = u.id);
  end if;
  if v_reason is null then
    v_more := public.cat_given(v_uid, 'pets');
  end if;
  return v_more || jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_pet() from public, anon;
grant execute on function public.cat_pet() to authenticated;

-- cat_play() → { ok, cat, reason, learnt }   'kind' | 'trust' | 'full'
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
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null then
    v_reason := (select case when f.owner_id is null then 'kind' when f.trusted_at is null then 'trust'
                             when f.day_plays >= (public.cat_most() ->> 'plays')::integer then 'full' end
                 from (select v_uid as id) u left join public.cat_friends f on f.owner_id = u.id);
  end if;
  if v_reason is null then
    update public.cat_friends f set day_plays = f.day_plays + 1 where f.owner_id = v_uid;
    v_learnt := public.cat_care(v_uid, 1);
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason, 'learnt', v_learnt);
end;
$fn$;
revoke execute on function public.cat_play() from public, anon;
grant execute on function public.cat_play() to authenticated;

-- cat_name(name) → { ok, cat, reason }   'kind' (no cat, or no such name) | 'trust' | 'room'
create or replace function public.cat_name(p_name text)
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
  if v_reason is null then
    v_reason := public.cat_home(v_uid);
    if v_reason = 'room' and public.cat_room(v_uid) then
      v_reason := null;
    end if;
  end if;
  if v_reason is null and not coalesce(p_name = any (public.cat_names()), false) then
    v_reason := 'kind';
  end if;
  if v_reason is null then
    update public.cat_friends f set name = p_name, named_at = coalesce(f.named_at, now()) where f.owner_id = v_uid;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_name(text) from public, anon;
grant execute on function public.cat_name(text) to authenticated;

-- cat_out(on) → { ok, cat, reason }   'kind' | 'trust' | 'room' (it has not moved in)
-- Out already: since when stays as it is.
create or replace function public.cat_out(p_on boolean)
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
  if v_reason is null then
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null then
    update public.cat_friends f set out_at = case when p_on then coalesce(f.out_at, now()) end where f.owner_id = v_uid;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_out(boolean) from public, anon;
grant execute on function public.cat_out(boolean) to authenticated;

-- ── 5. Somebody else's ──────────────────────────────────────────────────
-- cat_of(owner) → { ok, cat, reason }   guests, too. cat null: there is none, or
-- I may not go in there; nobody is told which. reason 'off'
-- out only for an hour after its owner set out, or last ended a walk: most people
-- just close the page, and it would never be seen at home again.
create or replace function public.cat_of(p_owner uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select case when public.cats_on() then jsonb_build_object('ok', true, 'reason', null, 'cat', (
      select public.cat_seen(f) || jsonb_build_object('out', coalesce(f.out_at > now() - interval '1 hour', false)) from public.cat_friends f
      where f.owner_id = p_owner and f.name is not null and public.atelier_may(p_owner, auth.uid())))
    else jsonb_build_object('ok', false, 'reason', 'off', 'cat', null) end;
$fn$;
revoke execute on function public.cat_of(uuid) from public;
grant execute on function public.cat_of(uuid) to anon, authenticated;

-- ── 6. Treats out of the games ──────────────────────────────────────────
-- As in 0087, but for the lines about cats.
create or replace function public.hall_claim_item(
  p_game text, p_session uuid default null, p_artwork bigint default null, p_level integer default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_version integer;
  v_key     text;
  v_slot    text;
  v_qty     integer;
  v_already boolean;
  v_special numeric;
  v_cat     numeric;
  v_roll    numeric;
  v_tier    integer;
  v_mini    text;
  v_xmas    boolean := public.hall_christmas_on();
  v_fruit   boolean;
  v_new     boolean;
  v_have    integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not (public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')) then
    return jsonb_build_object('ok', false, 'already', false, 'reason', 'off');
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));

  if p_game = 'find' then
    if not exists (
      select 1 from public.game_sessions g
      where g.id = p_session and g.user_id = v_uid and g.finished_at is not null
    ) then
      return jsonb_build_object('ok', false, 'already', false, 'reason', 'none');
    end if;
    select c.item_key into v_key
    from public.hall_item_claims c
    where c.user_id = v_uid and c.game = 'find' and c.session_id = p_session;
  elsif p_game = 'color' then
    select p.board_version into v_version
    from public.pixel_progress p
    where p.user_id = v_uid and p.artwork_id = p_artwork and p.level = p_level and p.completed_at is not null;
    if v_version is null then
      return jsonb_build_object('ok', false, 'already', false, 'reason', 'none');
    end if;
    select c.item_key into v_key
    from public.hall_item_claims c
    where c.user_id = v_uid and c.game = 'color'
      and c.artwork_id = p_artwork and c.level = p_level and c.board_version = v_version;
  elsif p_game = 'mini' then
    select m.game, m.fruit_at is not null into v_mini, v_fruit
    from public.mini_sessions m
    where m.id = p_session and m.user_id = v_uid and m.finished_at is not null;
    if v_mini is null then
      return jsonb_build_object('ok', false, 'already', false, 'reason', 'none');
    end if;
    select c.item_key into v_key
    from public.hall_item_claims c
    where c.user_id = v_uid and c.game = 'mini' and c.session_id = p_session;
    if v_key is null then
      -- A round takes a minute: enough of them is enough for a day. Then it is
      -- drawn, once: a fruit, or on to the items below. (To somebody who has
      -- not finished signing up the garden shows no fruits.)
      v_new := not v_fruit and public.mini_rewards_left(v_uid) > 0
               and random() * 100 < public.hall_number('miniFruitChance', 50, 0, 100)
               and public.garden_fruit_on()
               and exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '');
      if v_new then
        update public.mini_sessions m set fruit_at = now() where m.id = p_session;
        v_have := public.fruit_change(v_uid, 1, 'mini');
      end if;
      if v_new or v_fruit or public.mini_rewards_left(v_uid) < 1 then
        return jsonb_build_object(
          'ok', false, 'already', v_fruit, 'reason', 'none',
          'fruit', case when v_new or v_fruit then 1 else 0 end,
          'have',  coalesce(v_have, public.fruit_change(v_uid, 0, 'ask')),
          'left',  public.mini_rewards_left(v_uid),
          'daily', public.mini_rewards_daily());
      end if;
    end if;
  else
    return jsonb_build_object('ok', false, 'already', false, 'reason', 'error');
  end if;

  v_already := v_key is not null;
  if not v_already then
    -- Nobody finishes a hundred games in a day by playing. But an artist can
    -- have a board of sixteen cells made of their own artwork over and over,
    -- and each new board is a new one to finish.
    if (select count(*) from public.hall_item_claims c
        where c.user_id = v_uid and c.created_at > now() - interval '24 hours') >= 100 then
      return jsonb_build_object('ok', false, 'already', false, 'reason', 'none');
    end if;

    -- The two former games are counted with the easiest one that is left.
    v_mini := coalesce(v_mini, 'swap');

    -- One draw out of a hundred: first the treats for the cats, as many from
    -- every game (with the cats switched off there is nobody to give one to),
    -- then the special things, by how hard the game is. Both are site options;
    -- what is left of the hundred is shared out in the proportions below.
    -- v_tier stays null for a snack and for a treat.
    v_cat := case when public.hall_on('hallCatEnabled') or public.cats_on() then public.hall_number('miniCatTreat', 20, 0, 100) else 0 end;
    v_special := case v_mini
      when 'brick' then public.hall_number('miniBrickSpecial', 25, 0, 100)
      when 'land'  then public.hall_number('miniLandSpecial', 45, 0, 100)
      else 0 end;
    -- Whoever has claimed a cat finds a treat twice as often, and special things
    -- as often as before.
    if v_cat > 0 and public.cats_on() and exists (select 1 from public.cat_friends f where f.owner_id = v_uid) then
      v_cat := least(v_cat * 2, greatest(v_cat, 100 - v_special));
    end if;
    v_roll := random() * 100;
    v_slot := case when v_roll < v_cat then 'cat' else 'snack' end;
    if v_slot = 'snack' then
      if v_roll < v_cat + v_special then
        v_tier := 3;
      else
        v_roll := random();
        v_tier := case v_mini
          when 'brick'  then case when v_roll < 40 / 75.0 then 2 end
          when 'land'   then case when v_roll < 25 / 55.0 then 2 end
          when 'bubble' then case when v_roll < 0.30 then 2 when v_roll < 0.65 then 1 end
          else               case when v_roll < 0.60 then 1 end
        end;
      end if;
    end if;

    -- Something to wear the player does not have yet; when they have all of
    -- that kind, one of the next kind below.
    if v_tier is not null then
      select c.key into v_key
      from public.hall_item_catalog c
      where c.slot not in ('snack', 'cat') and c.key <> 'sprout' and c.tier <= v_tier
        and (c.season is null or (c.season = 'xmas' and v_xmas))
        and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key)
      order by c.tier desc, random()
      limit 1;
    end if;
    -- A snack, or nothing left to wear: a finished game never goes empty. The
    -- special snacks belong to the two hardest games, too.
    if v_key is null then
      select c.key into v_key
      from public.hall_item_catalog c
      where c.slot = v_slot
        and (c.season is null or (c.season = 'xmas' and v_xmas))
        and (v_slot = 'cat' or (c.tier = 3) = (v_mini in ('brick', 'land')))
      order by random()
      limit 1;
    end if;

    insert into public.hall_item_claims (user_id, game, session_id, artwork_id, level, board_version, item_key)
    values (
      v_uid, p_game,
      case when p_game in ('find', 'mini') then p_session end,
      case when p_game = 'color' then p_artwork end,
      case when p_game = 'color' then p_level end,
      v_version, v_key
    );
    insert into public.hall_items_owned (user_id, item_key) values (v_uid, v_key)
    on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
  end if;

  select c.slot, c.tier, coalesce(o.qty, 0) into v_slot, v_tier, v_qty
  from public.hall_item_catalog c
  left join public.hall_items_owned o on o.item_key = c.key and o.user_id = v_uid
  where c.key = v_key;

  return jsonb_build_object(
    'ok',      true,
    'key',     v_key,
    'qty',     v_qty,
    'kind',    case when v_slot in ('snack', 'cat') then v_slot else 'wear' end,
    'tier',    v_tier,
    'already', v_already,
    'reason',  null::text
  );
end;
$fn$;
revoke execute on function public.hall_claim_item(text, uuid, bigint, integer) from public, anon;
grant execute on function public.hall_claim_item(text, uuid, bigint, integer) to authenticated;

-- ── 7. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('catsEnabled', true), updated_at = now()
 where id = true and not (settings ? 'catsEnabled');
