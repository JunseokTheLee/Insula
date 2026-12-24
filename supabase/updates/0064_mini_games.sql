-- area: game
-- ko: 미니 게임을 끝내면 전시장 아이템 하나 주기 (특별 아이템은 어려운 두 게임에서만, 기존 두 게임의 기록은 그대로 둠)
-- en: One hall item for a finished mini game, the special ones only from the two hardest (former records stay)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_mosaic_pieces.sql, supabase_portfolios.sql    parent_id, is_public
--   supabase_game.sql, supabase_pixel_levels.sql           what hall_claim_item reads for the two former games
--   supabase_hall.sql                                      hall_on, hall_number, hall_item_claims, hall_claim_item
--
-- Five short games are played on the artworks (js/mini-core.js, 2026-12-24).
-- They keep no times and no ranks. All the server knows of a round is that it
-- was begun and that it was finished, so that a finished one can give an item,
-- once:
--     mini_start(game, artwork)    → the id of the round, or null
--     mini_finish(round)           → {ok}
--     hall_claim_item('mini', round)
-- The harder the game, the better what it gives: 'match' always a treat for the
-- hall's cats, 'swap' and 'bubble' plainer things, and only 'brick' and 'land'
-- the special ones (section 3).
--
-- WHAT THE SERVER CANNOT KNOW is whether the round was really played: the site
-- is static and it is the browser that says so. What it can do is keep that
-- from being worth much. A round has to last five seconds, only miniItemsPerDay
-- (20) of them give something in 24 hours, and there is nobody to be ahead of.
--
-- Until this file has been applied the games can be played as they are; there
-- is no item at the end.
--
-- TO TAKE IT BACK: switch miniGamesEnabled off on the admin page.

-- ── 1. Rounds ───────────────────────────────────────────────────────────
create table if not exists public.mini_sessions (
  id           uuid primary key default gen_random_uuid(),
  user_id      uuid not null references auth.users(id) on delete cascade,
  game         text not null check (game in ('match', 'brick', 'land', 'bubble', 'swap')),
  artwork_id   bigint references public.mosaic_submissions(id) on delete set null,
  started_at   timestamptz not null default now(),
  finished_at  timestamptz
);
create index if not exists mini_sessions_user_idx on public.mini_sessions (user_id, started_at desc);
create index if not exists mini_sessions_artwork_idx on public.mini_sessions (artwork_id);
alter table public.mini_sessions enable row level security;
revoke all on public.mini_sessions from anon, authenticated;

-- A round begins. null: this one will not give anything (the game is off, the
-- artwork is not a public one, or far too many rounds today) — the browser
-- plays on all the same.
create or replace function public.mini_start(p_game text, p_artwork bigint)
returns uuid
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_id  uuid;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if p_game is null or p_game not in ('match', 'brick', 'land', 'bubble', 'swap')
     or not public.hall_on('miniGamesEnabled')
     or not public.hall_on('mini' || initcap(p_game) || 'Enabled') then
    return null;
  end if;
  if not exists (
    select 1 from public.mosaic_submissions s
    where s.id = p_artwork and s.parent_id is null and s.is_public
  ) then
    return null;
  end if;

  perform pg_advisory_xact_lock(hashtext('mini'), hashtext(v_uid::text));
  -- Rounds of one's own that were begun and left.
  delete from public.mini_sessions m
  where m.user_id = v_uid and m.finished_at is null and m.started_at < now() - interval '1 day';
  if (select count(*) from public.mini_sessions m
      where m.user_id = v_uid and m.started_at > now() - interval '24 hours') >= 300 then
    return null;
  end if;

  insert into public.mini_sessions (user_id, game, artwork_id)
  values (v_uid, p_game, p_artwork)
  returning id into v_id;
  return v_id;
end;
$fn$;
revoke execute on function public.mini_start(text, bigint) from public, anon;
grant execute on function public.mini_start(text, bigint) to authenticated;

-- A round is finished. Asking twice changes nothing.
create or replace function public.mini_finish(p_session uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  update public.mini_sessions m
  set finished_at = now()
  where m.id = p_session and m.user_id = v_uid and m.finished_at is null
    and m.started_at <= now() - interval '5 seconds';
  return jsonb_build_object('ok', exists (
    select 1 from public.mini_sessions m
    where m.id = p_session and m.user_id = v_uid and m.finished_at is not null
  ));
end;
$fn$;
revoke execute on function public.mini_finish(uuid) from public, anon;
grant execute on function public.mini_finish(uuid) to authenticated;

-- ── 2. What is worth more ───────────────────────────────────────────────
-- 3: the special ones, only from the two hardest games (brick, land) — among
--    the snacks, those the doll has a reaction of its own to (js/hall-treats.js)
-- 2: in between · 1: the rest, and whatever a later file adds
alter table public.hall_item_catalog add column if not exists tier smallint not null default 1;
update public.hall_item_catalog c
   set tier = case
  when c.key in (
    'crown', 'wizard_hat', 'top_hat', 'gat', 'jobawi', 'flower_crown',
    'frog_hat', 'mushroom_hat', 'bunny_ears', 'cat_ears', 'shades_rainbow', 'shades_heart',
    'monocle', 'camera', 'pearls', 'flower_lei', 'cotton_candy', 'cookie',
    'soda', 'popcorn', 'ice_cream', 'donut'
  ) then 3
  when c.key in (
    'santa_hat', 'grad_cap', 'chef_hat', 'sailor_hat', 'party_hat', 'beanie_pom',
    'baby_bonnet', 'headphones', 'earmuffs', 'bear_ears', 'clover', 'hairpin_cherry',
    'sprout_bloom', 'glasses_cat', 'glasses_3d', 'glasses_gold', 'goggles', 'mustache',
    'lace_collar', 'bell_collar'
  ) then 2
  else 1 end;

-- The present for signing in (0060) gives none of the special ones either.
-- Everything else in it is as it was.
create or replace function public.hall_welcome()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_wear  text;
  v_keys  text[];
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> ''
  ) then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'profile');
  end if;
  -- hall_on() takes a missing key for "on"; this option is off by default
  -- (SITE_SETTING_DEFAULTS in js/common.js), so it is read here.
  if not (public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')
          and coalesce((select (s.settings ->> 'hallWelcomeGift')::boolean
                        from public.site_settings s where s.id = true), false)) then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'off');
  end if;

  -- The same lock as every other function that hands something out; the
  -- primary key would stop a second present even without it.
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  insert into public.hall_welcome_gifts (user_id) values (v_uid) on conflict (user_id) do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'already');
  end if;

  select c.key into v_wear
  from public.hall_item_catalog c
  where c.slot in ('head', 'face', 'neck') and c.key <> 'sprout' and c.tier < 3
    and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key)
  order by random()
  limit 1;

  select array_agg(t.key) into v_keys
  from (
    select c.key
    from public.hall_item_catalog c
    where c.slot = 'snack' and c.tier < 3
    order by random()
    limit case when v_wear is null then 4 else 3 end
  ) t;
  if v_wear is not null then
    v_keys := array_append(v_keys, v_wear);
  end if;

  insert into public.hall_items_owned (user_id, item_key)
  select v_uid, t.key from unnest(v_keys) as t(key)
  on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;

  return jsonb_build_object(
    'ok',     true,
    'items',  (select jsonb_agg(jsonb_build_object('key', t.key, 'qty', 1) order by t.n)
               from unnest(v_keys) with ordinality as t(key, n)),
    'reason', null::text
  );
end;
$fn$;
revoke execute on function public.hall_welcome() from public, anon;
grant execute on function public.hall_welcome() to authenticated;

-- ── 3. One item for each ────────────────────────────────────────────────
alter table public.hall_item_claims drop constraint if exists hall_item_claims_what_check;
alter table public.hall_item_claims add constraint hall_item_claims_what_check check (
  (game in ('find', 'mini') and session_id is not null)
  or (game = 'color' and artwork_id is not null and level is not null and board_version is not null)
);
create unique index if not exists hall_item_claims_mini_uniq
  on public.hall_item_claims (user_id, session_id) where game = 'mini';

-- hall_claim_item() as in supabase_hall.sql, with the mini games in it. The
-- two former games stay in it too: a round finished before they went away can
-- still be asked for.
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
  v_roll    numeric;
  v_tier    integer;
  v_mini    text;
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
    select m.game into v_mini
    from public.mini_sessions m
    where m.id = p_session and m.user_id = v_uid and m.finished_at is not null;
    if v_mini is null then
      return jsonb_build_object('ok', false, 'already', false, 'reason', 'none');
    end if;
    select c.item_key into v_key
    from public.hall_item_claims c
    where c.user_id = v_uid and c.game = 'mini' and c.session_id = p_session;
    -- A round takes a minute: enough of them is enough for a day.
    if v_key is null and (
      select count(*) from public.hall_item_claims c
      where c.user_id = v_uid and c.game = 'mini' and c.created_at > now() - interval '24 hours'
    ) >= public.hall_number('miniItemsPerDay', 0, 0, 100) then
      return jsonb_build_object('ok', false, 'already', false, 'reason', 'none');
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
    -- 'match' is the game to play for the cats: it always gives one of their
    -- treats. (With the cats switched off there is nobody to give it to.)
    if v_mini = 'match' and not public.hall_on('hallCatEnabled') then
      v_mini := 'swap';
    end if;

    -- What the game gives, by how hard it is. The chance of a special thing is
    -- a site option; what is left of the hundred is shared out in the
    -- proportions below. v_tier stays null for a snack.
    v_slot := case when v_mini = 'match' then 'cat' else 'snack' end;
    v_special := case v_mini
      when 'brick' then public.hall_number('miniBrickSpecial', 25, 0, 100)
      when 'land'  then public.hall_number('miniLandSpecial', 45, 0, 100)
      else 0 end;
    if v_slot = 'snack' then
      if random() * 100 < v_special then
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
      where c.slot in ('head', 'face', 'neck') and c.key <> 'sprout' and c.tier <= v_tier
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

-- ── 4. Items from now on ────────────────────────────────────────────────
-- The site option is 0 until this file has been applied, so that the pages do
-- not promise anything before. Not if an admin has set it already.
update public.site_settings
   set settings = settings || jsonb_build_object('miniItemsPerDay', 20), updated_at = now()
 where id = true and not (settings ? 'miniItemsPerDay');
