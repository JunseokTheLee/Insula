-- Run this once in the Supabase SQL editor (Project → SQL Editor → New query).
-- Idempotent, but applied and not to be run again: items that js/hall-catalog.js
-- gains go into a new file in supabase/updates/ (CLAUDE.md §6). The editor
-- warns about "destructive operations" because of the drop … if exists lines;
-- nothing is lost by them.
--
-- Run AFTER:
--   supabase_mosaic_pieces.sql, supabase_portfolios.sql    parent_id, is_public
--   supabase_site_settings.sql                             the hall… options
--   supabase_user_blocks.sql                               who has blocked whom
--   supabase_game.sql, supabase_game_medal_rules.sql       game_sessions
--   supabase_pixel_game.sql, supabase_pixel_levels.sql     pixel_progress with a level
--   supabase_notifications.sql, supabase_admin_broadcast.sql
--
-- ONE LIST IN FOUR FILES. notifications_type_check is re-created by
-- supabase_game.sql, supabase_admin_broadcast.sql, supabase_pixel_game.sql
-- AND by §8 here, and whichever file ran LAST wins. Since 2026-12-24 all four
-- carry the same list, so any of them can be run again at any time; a new
-- type goes into all four (and into its own file in updates/: 'present',
-- 2026-12-25, came with 0066). (A copy from before that day lacks 'flower'. Once
-- there is a flower notification such a copy stops with error 23514 and
-- changes nothing. Before the first one it goes through, and from then on
-- placing a flower fails for everybody — the notification is refused, and the
-- flower with it — until this file is run again.) claim_push needs no new
-- version: the one in supabase_admin_broadcast.sql hands over the artwork's
-- title for every type.
--
-- The exhibition hall (/{lang}/hall — js/hall-data.js, js/hall-net.js,
-- 2026-12-24): what a visitor's character wears and owns, one item for every
-- finished game, snacks that are eaten and shared, treats for the cat, flowers
-- under artworks, and who may join the live channel of a room.
--
-- HOW IT IS CLOSED OFF. The browser gets no privileges on any table here, not
-- even select: everything goes through the functions in §4–§7, which are
-- security definer and look only at auth.uid(). So a visitor cannot read who
-- left which flower, what somebody else owns, or whether somebody blocked
-- them, and cannot give themselves anything.
--
-- WHAT THE SERVER CANNOT KNOW. Both games are played in the browser, and
-- "I finished" is the browser's word (see the headers of supabase_game.sql
-- and supabase_pixel_game.sql). A forged finish earns a hat for a doll —
-- nothing here is ranked, sold or paid for. What the server does guarantee
-- is ONE item per finish it has on record, and no more than a hundred a day.
--
-- ONE AT A TIME. Every function that hands out or takes away first locks the
-- visitor (pg_advisory_xact_lock). Two clicks, two tabs or a script cannot
-- claim the same game twice, eat the same snack twice or leave two flowers
-- under one artwork.
--
-- REMOVING AN ACCOUNT stays possible: every reference to auth.users below is
-- "on delete cascade", except the person who left a flower ("set null" — the
-- artist keeps the count).

-- ── 1. What there is to own ─────────────────────────────────────────────
-- The keys and slots of js/hall-catalog.js; names and pictures live there.
-- 'head', 'face' and 'neck' are worn, a 'snack' is for the visitors, 'cat' is
-- what only the hall's cat eats. 'sprout' is what everybody starts with:
-- nobody is given it, and nobody has a row for it.
create table if not exists public.hall_item_catalog (
  key   text primary key,
  slot  text not null
);
-- (Apart from the table, so that running the file again also changes it.)
alter table public.hall_item_catalog drop constraint if exists hall_item_catalog_slot_check;
alter table public.hall_item_catalog add constraint hall_item_catalog_slot_check
  check (slot in ('head', 'face', 'neck', 'snack', 'cat'));
alter table public.hall_item_catalog enable row level security;
revoke all on public.hall_item_catalog from anon, authenticated;

insert into public.hall_item_catalog (key, slot) values
  ('sprout', 'head'), ('sprout_bloom', 'head'), ('clover', 'head'), ('ribbon_red', 'head'),
  ('ribbon_pink', 'head'), ('ribbon_sky', 'head'), ('ribbon_dot', 'head'), ('hairpin_cherry', 'head'),
  ('flower_crown', 'head'), ('fedora_brown', 'head'), ('fedora_black', 'head'), ('fedora_cream', 'head'),
  ('bowler', 'head'), ('top_hat', 'head'), ('flat_cap', 'head'), ('beret_coral', 'head'),
  ('beret_navy', 'head'), ('brim_white', 'head'), ('brim_ribbon', 'head'), ('cloche', 'head'),
  ('straw_hat', 'head'), ('bucket_hat', 'head'), ('cap_blue', 'head'), ('cap_kinder', 'head'),
  ('beanie_pom', 'head'), ('beanie_mint', 'head'), ('baby_bonnet', 'head'), ('headscarf', 'head'),
  ('chef_hat', 'head'), ('sailor_hat', 'head'), ('wizard_hat', 'head'), ('party_hat', 'head'),
  ('crown', 'head'), ('gat', 'head'), ('jobawi', 'head'), ('grad_cap', 'head'), ('santa_hat', 'head'),
  ('cat_ears', 'head'), ('bunny_ears', 'head'), ('bear_ears', 'head'), ('mushroom_hat', 'head'),
  ('frog_hat', 'head'), ('headphones', 'head'), ('earmuffs', 'head'),
  ('glasses_round', 'face'), ('glasses_horn', 'face'), ('glasses_gold', 'face'), ('glasses_half', 'face'),
  ('glasses_cat', 'face'), ('shades_black', 'face'), ('shades_yellow', 'face'), ('shades_rainbow', 'face'),
  ('shades_pink', 'face'), ('shades_blue', 'face'), ('shades_heart', 'face'), ('glasses_3d', 'face'),
  ('monocle', 'face'), ('goggles', 'face'), ('mustache', 'face'),
  ('bowtie_red', 'neck'), ('bowtie_navy', 'neck'), ('bowtie_dot', 'neck'), ('bowtie_check', 'neck'),
  ('bowtie_mint', 'neck'), ('necktie', 'neck'), ('neck_ribbon', 'neck'), ('scarf_red', 'neck'),
  ('scarf_stripe', 'neck'), ('bandana', 'neck'), ('lace_collar', 'neck'), ('pearls', 'neck'),
  ('bell_collar', 'neck'), ('flower_lei', 'neck'), ('camera', 'neck'),
  ('juice_orange', 'snack'), ('milk_banana', 'snack'), ('milk_strawberry', 'snack'), ('cocoa', 'snack'),
  ('soda', 'snack'), ('barley_tea', 'snack'), ('cookie', 'snack'), ('chips', 'snack'), ('popcorn', 'snack'),
  ('pretzel', 'snack'), ('donut', 'snack'), ('bungeoppang', 'snack'), ('tangerine', 'snack'),
  ('macaron', 'snack'), ('lollipop', 'snack'), ('candy', 'snack'), ('cotton_candy', 'snack'),
  ('jelly', 'snack'), ('chocolate', 'snack'), ('ice_cream', 'snack'),
  ('cat_fish', 'cat'), ('cat_tuna', 'cat'), ('cat_cream', 'cat'), ('cat_biscuit', 'cat'), ('cat_milk', 'cat'),
  ('cat_salmon', 'cat')
on conflict (key) do update set slot = excluded.slot;

-- ── 2. What a visitor has ───────────────────────────────────────────────
-- What the character wears. The cape keeps the last fourteen colours it
-- soaked up, the newest last. No row = never dressed: hall_me says so
-- (saved_at null) and the browser may then bring along what a guest wore
-- before signing in.
create table if not exists public.hall_characters (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  colors      text[] not null default '{}',
  head        text references public.hall_item_catalog(key),
  face        text references public.hall_item_catalog(key),
  neck        text references public.hall_item_catalog(key),
  updated_at  timestamptz not null default now()
);
-- (Apart from the table, so that running the file again also changes it.)
alter table public.hall_characters drop constraint if exists hall_characters_colors_check;
alter table public.hall_characters add constraint hall_characters_colors_check check (cardinality(colors) <= 14);
alter table public.hall_characters enable row level security;
revoke all on public.hall_characters from anon, authenticated;

-- Wearables are owned once; snacks and the cat's treats are counted. What is
-- eaten up keeps its row with qty 0.
create table if not exists public.hall_items_owned (
  user_id   uuid not null references auth.users(id) on delete cascade,
  item_key  text not null references public.hall_item_catalog(key),
  qty       integer not null default 1 check (qty >= 0),
  first_at  timestamptz not null default now(),
  primary key (user_id, item_key)
);
alter table public.hall_items_owned enable row level security;
revoke all on public.hall_items_owned from anon, authenticated;

-- One row per finished game that has been paid out: a piece-finding session,
-- or one colouring board (artwork, level and the board's version — a rebuilt
-- board is a new one to finish). The session and the artwork are remembered
-- by number only, without a foreign key, so removing an artwork does not
-- touch what was earned with it.
create table if not exists public.hall_item_claims (
  id             bigint generated by default as identity primary key,
  user_id        uuid not null references auth.users(id) on delete cascade,
  game           text not null,
  session_id     uuid,
  artwork_id     bigint,
  level          integer,
  board_version  integer,
  item_key       text not null references public.hall_item_catalog(key),
  created_at     timestamptz not null default now(),
  constraint hall_item_claims_what_check check (
    (game = 'find' and session_id is not null)
    or (game = 'color' and artwork_id is not null and level is not null and board_version is not null)
  )
);
create unique index if not exists hall_item_claims_find_uniq
  on public.hall_item_claims (user_id, session_id) where game = 'find';
create unique index if not exists hall_item_claims_color_uniq
  on public.hall_item_claims (user_id, artwork_id, level, board_version) where game = 'color';
create index if not exists hall_item_claims_user_idx
  on public.hall_item_claims (user_id, created_at desc);
alter table public.hall_item_claims enable row level security;
revoke all on public.hall_item_claims from anon, authenticated;

-- What somebody is doing with snacks right now: the one they have open (it
-- can be shared once, with one person) and how many they have handed out in
-- the current minute. One row per visitor, overwritten.
create table if not exists public.hall_snack_state (
  user_id      uuid primary key references auth.users(id) on delete cascade,
  open_key     text references public.hall_item_catalog(key),
  opened_at    timestamptz,
  shared       boolean not null default false,
  gifts        integer not null default 0,
  gifts_since  timestamptz
);
alter table public.hall_snack_state enable row level security;
revoke all on public.hall_snack_state from anon, authenticated;

-- Flowers. A flower is SHOWN for hallFlowerHours after placed_at and COUNTED
-- for ever, so its row stays; how long it stands is worked out on reading,
-- and a changed option applies to the flowers already there. `notified`: this
-- one told the artist (they hear once in ten minutes from the same visitor,
-- however many of their works get one).
create table if not exists public.hall_flowers (
  id          bigint generated by default as identity primary key,
  artwork_id  bigint not null references public.mosaic_submissions(id) on delete cascade,
  user_id     uuid references auth.users(id) on delete set null,
  placed_at   timestamptz not null default now(),
  notified    boolean not null default false
);
create index if not exists hall_flowers_artwork_idx on public.hall_flowers (artwork_id, placed_at desc);
create index if not exists hall_flowers_user_idx on public.hall_flowers (user_id, placed_at desc);
alter table public.hall_flowers enable row level security;
revoke all on public.hall_flowers from anon, authenticated;

-- ── 3. Small helpers, for the functions below only ──────────────────────
-- A switch from the admin page's site options. On unless switched off, like
-- SITE_SETTING_DEFAULTS in js/common.js.
create or replace function public.hall_on(p_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(
    (select (s.settings ->> p_key)::boolean from public.site_settings s where s.id = true),
    true);
$fn$;
revoke execute on function public.hall_on(text) from public, anon, authenticated;

-- A number from the site options, kept inside sane limits.
create or replace function public.hall_number(p_key text, p_default numeric, p_min numeric, p_max numeric)
returns numeric
language sql
stable
security definer
set search_path = public
as $fn$
  select least(p_max, greatest(p_min, coalesce(
    (select (s.settings ->> p_key)::numeric from public.site_settings s where s.id = true),
    p_default)));
$fn$;
revoke execute on function public.hall_number(text, numeric, numeric, numeric) from public, anon, authenticated;

-- How long a flower stands.
create or replace function public.hall_flower_time()
returns interval
language sql
stable
security definer
set search_path = public
as $fn$
  select make_interval(hours => public.hall_number('hallFlowerHours', 24, 1, 8760)::integer);
$fn$;
revoke execute on function public.hall_flower_time() from public, anon, authenticated;

-- Has either of the two blocked the other?
create or replace function public.hall_blocked(p_a uuid, p_b uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (
    select 1 from public.user_blocks b
    where (b.blocker_id = p_a and b.blocked_id = p_b)
       or (b.blocker_id = p_b and b.blocked_id = p_a)
  );
$fn$;
revoke execute on function public.hall_blocked(uuid, uuid) from public, anon, authenticated;

-- ── 4. My character ─────────────────────────────────────────────────────
-- hall_me() → { look: { colors, head, face, neck }, saved_at, items: [{ key, qty }], flowers }
--   saved_at  when the look was last saved; null = this account has none yet
--   items     only what is there to wear, eat or feed the cat (qty > 0), oldest first
--   flowers   how many flowers all my artworks have ever been given
create or replace function public.hall_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_look    public.hall_characters%rowtype;
  v_items   jsonb;
  v_flowers bigint;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  select * into v_look from public.hall_characters c where c.user_id = v_uid;

  select coalesce(
           jsonb_agg(jsonb_build_object('key', o.item_key, 'qty', o.qty) order by o.first_at, o.item_key),
           '[]'::jsonb)
    into v_items
  from public.hall_items_owned o
  where o.user_id = v_uid and o.qty > 0 and o.item_key <> 'sprout';

  select count(*) into v_flowers
  from public.hall_flowers f
  join public.mosaic_submissions s on s.id = f.artwork_id
  where s.author_id = v_uid and s.parent_id is null;

  return jsonb_build_object(
    'look', jsonb_build_object(
      'colors', to_jsonb(coalesce(v_look.colors, '{}'::text[])),
      'head',   case when v_look.user_id is null then 'sprout' else v_look.head end,
      'face',   v_look.face,
      'neck',   v_look.neck
    ),
    'saved_at', v_look.updated_at,
    'items',    jsonb_build_array(jsonb_build_object('key', 'sprout', 'qty', 1)) || v_items,
    'flowers',  v_flowers
  );
end;
$fn$;
revoke execute on function public.hall_me() from public, anon;
grant execute on function public.hall_me() to authenticated;

-- hall_save_character(…) → { ok, reason }   reason: 'colors' | 'item'
-- Refused as a whole when a colour is not #rrggbb, when there are more than
-- fourteen, or when something is worn that the visitor does not own or that
-- belongs in another slot. Null in a slot = nothing worn there.
create or replace function public.hall_save_character(p_colors text[], p_head text, p_face text, p_neck text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_colors text[] := coalesce(p_colors, '{}'::text[]);
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  if cardinality(v_colors) > 14
     or exists (select 1 from unnest(v_colors) as t(c) where t.c is null or t.c !~ '^#[0-9a-fA-F]{6}$') then
    return jsonb_build_object('ok', false, 'reason', 'colors');
  end if;
  select coalesce(array_agg(lower(t.c) order by t.n), '{}'::text[]) into v_colors
  from unnest(v_colors) with ordinality as t(c, n);

  if exists (
    select 1
    from (values (p_head, 'head'), (p_face, 'face'), (p_neck, 'neck')) as w(item, slot)
    where w.item is not null
      and not exists (
        select 1 from public.hall_item_catalog c
        where c.key = w.item and c.slot = w.slot
          and (c.key = 'sprout'
               or exists (select 1 from public.hall_items_owned o
                          where o.user_id = v_uid and o.item_key = c.key and o.qty > 0))
      )
  ) then
    return jsonb_build_object('ok', false, 'reason', 'item');
  end if;

  insert into public.hall_characters (user_id, colors, head, face, neck, updated_at)
  values (v_uid, v_colors, p_head, p_face, p_neck, now())
  on conflict (user_id) do update
    set colors = excluded.colors, head = excluded.head, face = excluded.face, neck = excluded.neck,
        updated_at = excluded.updated_at;
  return jsonb_build_object('ok', true, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_save_character(text[], text, text, text) from public, anon;
grant execute on function public.hall_save_character(text[], text, text, text) to authenticated;

-- ── 5. One item for every finished game ─────────────────────────────────
-- hall_claim_item('find',  p_session => <game_sessions.id>)
-- hall_claim_item('color', p_artwork => <artwork id>, p_level => 1 | 2 | 3)
--   → { ok, key, qty, kind: 'wear' | 'snack' | 'cat', already, reason }
--   qty      how many of it the visitor has now
--   already  this finish had been paid out before: the same item again,
--            nothing added (the result screen was reloaded, a reply got lost)
--   reason   when not ok: 'off' (hallEnabled or hallItemsEnabled) | 'none' (no
--            such finished game of mine, or a hundred items within a day) |
--            'error' (unknown game)
-- In a hundred, hallCatSnackChance are treats for the cat (none while
-- hallCatEnabled is off) and hallSnackChance are snacks. The rest are wearables
-- the visitor does not have yet, each equally likely; once the wardrobe is
-- complete that rest goes to snacks and treats too, in the same proportion.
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
  v_cat     numeric;
  v_snack   numeric;
  v_roll    numeric;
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

    -- One roll: the first stretch of it is the cat's, the next one is for
    -- snacks, and what is left for something to wear (v_slot null).
    v_cat   := case when public.hall_on('hallCatEnabled') then public.hall_number('hallCatSnackChance', 15, 0, 100) else 0 end;
    v_snack := public.hall_number('hallSnackChance', 35, 0, 100);
    v_roll  := random() * 100;
    v_slot  := case when v_roll < v_cat then 'cat' when v_roll < v_cat + v_snack then 'snack' end;
    if v_slot is null then
      select c.key into v_key
      from public.hall_item_catalog c
      where c.slot in ('head', 'face', 'neck') and c.key <> 'sprout'
        and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key)
      order by random()
      limit 1;
    end if;
    if v_key is null then
      -- Nothing left to wear: one of the two kinds of food after all. (With
      -- both chances at 0 that is a snack: a finished game never goes empty.)
      if v_slot is null then
        v_slot := case when random() * (v_cat + v_snack) < v_cat then 'cat' else 'snack' end;
      end if;
      select c.key into v_key
      from public.hall_item_catalog c
      where c.slot = v_slot
      order by random()
      limit 1;
    end if;

    insert into public.hall_item_claims (user_id, game, session_id, artwork_id, level, board_version, item_key)
    values (
      v_uid, p_game,
      case when p_game = 'find' then p_session end,
      case when p_game = 'color' then p_artwork end,
      case when p_game = 'color' then p_level end,
      v_version, v_key
    );
    insert into public.hall_items_owned (user_id, item_key) values (v_uid, v_key)
    on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
  end if;

  select c.slot, coalesce(o.qty, 0) into v_slot, v_qty
  from public.hall_item_catalog c
  left join public.hall_items_owned o on o.item_key = c.key and o.user_id = v_uid
  where c.key = v_key;

  return jsonb_build_object(
    'ok',      true,
    'key',     v_key,
    'qty',     v_qty,
    'kind',    case when v_slot in ('snack', 'cat') then v_slot else 'wear' end,
    'already', v_already,
    'reason',  null::text
  );
end;
$fn$;
revoke execute on function public.hall_claim_item(text, uuid, bigint, integer) from public, anon;
grant execute on function public.hall_claim_item(text, uuid, bigint, integer) to authenticated;

-- ── 6. Snacks, and treats for the cat ───────────────────────────────────
-- Snacks are for the visitors and treats for the cat: no function below
-- takes the other kind ('none').
--
-- hall_eat_snack(key) → { ok, left, reason }   reason: 'none' | 'off'
-- One fewer, and "open" from now on: for a minute it can be shared.
create or replace function public.hall_eat_snack(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_left integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.hall_on('hallEnabled') then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'off');
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));

  update public.hall_items_owned o
     set qty = o.qty - 1
   where o.user_id = v_uid and o.item_key = p_key and o.qty > 0
     and exists (select 1 from public.hall_item_catalog c where c.key = o.item_key and c.slot = 'snack')
  returning o.qty into v_left;
  if v_left is null then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'none');
  end if;

  insert into public.hall_snack_state (user_id, open_key, opened_at, shared)
  values (v_uid, p_key, now(), false)
  on conflict (user_id) do update
    set open_key = excluded.open_key, opened_at = excluded.opened_at, shared = false;
  return jsonb_build_object('ok', true, 'left', v_left, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_eat_snack(text) from public, anon;
grant execute on function public.hall_eat_snack(text) to authenticated;

-- hall_give_snack(to, key, half) → { ok, left, reason }
--   half = false   one of mine becomes one of theirs
--   half = true    a share of the snack I have open: they get one, I keep
--                  mine, once per snack
--   left    how many of it I have now
--   reason  'own' (to myself) | 'none' (I have none / none open to share) |
--           'off' | 'error': nobody there, one of us blocked the other, or
--           too many in one minute. One word for all three, so that the page
--           has nothing to say about anybody having been blocked.
-- Snacks do not multiply: a whole one moves, a shared one was paid for by
-- the one that was opened.
create or replace function public.hall_give_snack(p_to uuid, p_key text, p_half boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_left integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.hall_on('hallEnabled') then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'off');
  end if;
  if p_to = v_uid then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'own');
  end if;
  if p_to is null
     or not exists (select 1 from public.profiles p where p.id = p_to)
     or public.hall_blocked(v_uid, p_to) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'error');
  end if;

  -- Both visitors' things change. Everybody takes the two locks in the same
  -- order, so two people giving to each other at once cannot wait for one
  -- another for ever.
  perform pg_advisory_xact_lock(hashtext('hall'), least(hashtext(v_uid::text), hashtext(p_to::text)));
  perform pg_advisory_xact_lock(hashtext('hall'), greatest(hashtext(v_uid::text), hashtext(p_to::text)));

  if exists (
    select 1 from public.hall_snack_state t
    where t.user_id = v_uid and t.gifts >= 6 and t.gifts_since > now() - interval '1 minute'
  ) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'error');
  end if;

  -- The first change decides; nothing has been written before it, so
  -- answering "none" here leaves everything as it was.
  if coalesce(p_half, false) then
    update public.hall_snack_state t
       set shared = true
     where t.user_id = v_uid and t.open_key = p_key and not t.shared
       and t.opened_at > now() - interval '1 minute';
    if not found then
      return jsonb_build_object('ok', false, 'left', 0, 'reason', 'none');
    end if;
    select coalesce(max(o.qty), 0) into v_left
    from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
  else
    update public.hall_items_owned o
       set qty = o.qty - 1
     where o.user_id = v_uid and o.item_key = p_key and o.qty > 0
       and exists (select 1 from public.hall_item_catalog c where c.key = o.item_key and c.slot = 'snack')
    returning o.qty into v_left;
    if v_left is null then
      return jsonb_build_object('ok', false, 'left', 0, 'reason', 'none');
    end if;
  end if;

  insert into public.hall_items_owned (user_id, item_key) values (p_to, p_key)
  on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;

  insert into public.hall_snack_state (user_id, gifts, gifts_since)
  values (v_uid, 1, now())
  on conflict (user_id) do update
    set gifts = case when public.hall_snack_state.gifts_since > now() - interval '1 minute'
                     then public.hall_snack_state.gifts + 1 else 1 end,
        gifts_since = case when public.hall_snack_state.gifts_since > now() - interval '1 minute'
                           then public.hall_snack_state.gifts_since else now() end;
  return jsonb_build_object('ok', true, 'left', v_left, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_give_snack(uuid, text, boolean) from public, anon;
grant execute on function public.hall_give_snack(uuid, text, boolean) to authenticated;

-- hall_feed_cat(key) → { ok, left, reason }   reason: 'none' | 'off'
-- One treat fewer. That is all there is to know here: what the cat does about
-- it is shown by the browsers in the room.
create or replace function public.hall_feed_cat(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_left integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.hall_on('hallEnabled') or not public.hall_on('hallCatEnabled') then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'off');
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));

  update public.hall_items_owned o
     set qty = o.qty - 1
   where o.user_id = v_uid and o.item_key = p_key and o.qty > 0
     and exists (select 1 from public.hall_item_catalog c where c.key = o.item_key and c.slot = 'cat')
  returning o.qty into v_left;
  if v_left is null then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'none');
  end if;
  return jsonb_build_object('ok', true, 'left', v_left, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_feed_cat(text) from public, anon;
grant execute on function public.hall_feed_cat(text) to authenticated;

-- ── 7. Flowers ──────────────────────────────────────────────────────────
-- hall_place_flower(artwork) → { ok, live, until, reason }
--   live    flowers standing under it now, this one included
--   until   when MY flower there wilts (null when I have none there)
--   reason  'own' | 'already' (mine still stands) | 'none' (no such public
--           artwork) | 'off'
create or replace function public.hall_place_flower(p_artwork_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_time   interval := public.hall_flower_time();
  v_author uuid;
  v_title  text;
  v_mine   timestamptz;
  v_tell   boolean;
  v_live   integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.hall_on('hallEnabled') then
    return jsonb_build_object('ok', false, 'live', 0, 'until', null::text, 'reason', 'off');
  end if;

  -- Whole artworks everybody may see: not the pieces one is cut into for a
  -- campaign, not private ones.
  select s.author_id, s.art_title into v_author, v_title
  from public.mosaic_submissions s
  where s.id = p_artwork_id and s.parent_id is null and s.is_public;
  if not found then
    return jsonb_build_object('ok', false, 'live', 0, 'until', null::text, 'reason', 'none');
  end if;
  if v_author = v_uid then
    return jsonb_build_object('ok', false, 'live', 0, 'until', null::text, 'reason', 'own');
  end if;

  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select max(f.placed_at) into v_mine
  from public.hall_flowers f
  where f.artwork_id = p_artwork_id and f.user_id = v_uid and f.placed_at > now() - v_time;

  if v_mine is null then
    -- Tell the artist, unless this visitor told them within ten minutes
    -- about another of their works, or one of the two blocked the other.
    v_tell := v_author is not null
      and not public.hall_blocked(v_uid, v_author)
      and not exists (
        select 1
        from public.hall_flowers f
        join public.mosaic_submissions s on s.id = f.artwork_id
        where f.user_id = v_uid and f.notified and f.placed_at > now() - interval '10 minutes'
          and s.author_id = v_author
      );
    insert into public.hall_flowers (artwork_id, user_id, notified) values (p_artwork_id, v_uid, v_tell);
    if v_tell then
      insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
      values (v_author, v_uid, 'flower', p_artwork_id, v_title);
    end if;
  end if;

  select count(*)::integer into v_live
  from public.hall_flowers f
  where f.artwork_id = p_artwork_id and f.placed_at > now() - v_time;

  return jsonb_build_object(
    'ok',     v_mine is null,
    'live',   v_live,
    'until',  coalesce(v_mine, now()) + v_time,
    'reason', case when v_mine is null then null else 'already' end
  );
end;
$fn$;
revoke execute on function public.hall_place_flower(bigint) from public, anon;
grant execute on function public.hall_place_flower(bigint) to authenticated;

-- hall_live_flowers(ids) → (artwork_id, live, mine, until) for the artworks
-- that have a flower standing; the others simply do not come back. Guests may
-- ask too. At most the first 200 ids; a private artwork answers only to its
-- artist.
create or replace function public.hall_live_flowers(p_ids bigint[])
returns table (artwork_id bigint, live integer, mine boolean, until timestamptz)
language sql
stable
security definer
set search_path = public
as $fn$
  select f.artwork_id,
         count(*)::integer,
         coalesce(bool_or(f.user_id = auth.uid()), false),
         max(f.placed_at) filter (where f.user_id = auth.uid()) + k.stands
  from (select public.hall_flower_time() as stands) k
  cross join public.hall_flowers f
  join public.mosaic_submissions s on s.id = f.artwork_id
  where f.artwork_id = any((p_ids)[1:200])
    and f.placed_at > now() - k.stands
    and s.parent_id is null
    and (s.is_public or s.author_id = auth.uid())
  group by f.artwork_id, k.stands;
$fn$;
revoke execute on function public.hall_live_flowers(bigint[]) from public;
grant execute on function public.hall_live_flowers(bigint[]) to anon, authenticated;

-- hall_flower_totals() → (artwork_id, total): every flower ever left under
-- each of MY artworks, wilted ones included. Nobody else is told this number.
create or replace function public.hall_flower_totals()
returns table (artwork_id bigint, total integer)
language sql
stable
security definer
set search_path = public
as $fn$
  select f.artwork_id, count(*)::integer
  from public.hall_flowers f
  join public.mosaic_submissions s on s.id = f.artwork_id
  where s.author_id = auth.uid() and s.parent_id is null
  group by f.artwork_id;
$fn$;
revoke execute on function public.hall_flower_totals() from public, anon;
grant execute on function public.hall_flower_totals() to authenticated;

-- ── 8. A notification type for flowers ──────────────────────────────────
-- Found by what it contains, not by name — see supabase_admin_broadcast.sql.
do $mig$
declare
  v_name text;
begin
  for v_name in
    select conname from pg_constraint
    where conrelid = 'public.notifications'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%submission_like%'
  loop
    execute format('alter table public.notifications drop constraint %I', v_name);
  end loop;
end
$mig$;

alter table public.notifications add constraint notifications_type_check
  check (type in (
    'submission_like', 'submission_comment', 'submission_reply', 'follow', 'announcement',
    'medal_changed', 'pixel_complete', 'flower', 'present'
  ));

-- ── 9. Who may join a room's live channel ───────────────────────────────
-- The channels ('hall:<room>:<copy>', js/hall-net.js) are PRIVATE: Realtime
-- asks these two policies when somebody joins, select for hearing the others
-- and insert for being heard. Signed-in members only, only while the admin
-- option hallShareEnabled is on, and only under a name a room can have: main,
-- main-2, … or an artist's id (js/hall-data.js). The other channels of the
-- site (the notification bell) are public ones and never ask; "Allow public
-- access" in Realtime Settings therefore stays ON.
--
-- realtime.messages belongs to Supabase: policies may be added to it, nothing
-- else ("enable row level security" fails, and is on already). Nothing is
-- stored there by the hall — broadcasts from browsers only pass through. Keep
-- the list of extensions as it is: with 'persistence' allowed too, any member
-- could have the server write every message into the database.
drop policy if exists "Members hear the others in a hall room" on realtime.messages;
create policy "Members hear the others in a hall room"
  on realtime.messages for select
  to authenticated
  using (
    (select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );

drop policy if exists "Members are heard in a hall room" on realtime.messages;
create policy "Members are heard in a hall room"
  on realtime.messages for insert
  to authenticated
  with check (
    (select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );

-- ── 10. Did it all arrive? ──────────────────────────────────────────────
-- The editor shows the answer of the last statement. Expected:
--   items 100 (or what js/hall-catalog.js has by now) · policies 2 · flower_notifications true
select
  (select count(*) from public.hall_item_catalog) as items,
  (select count(*) from pg_policies
    where schemaname = 'realtime' and tablename = 'messages' and policyname like '%hall room') as policies,
  (select bool_or(pg_get_constraintdef(c.oid) like '%flower%') from pg_constraint c
    where c.conrelid = 'public.notifications'::regclass and c.contype = 'c') as flower_notifications;
