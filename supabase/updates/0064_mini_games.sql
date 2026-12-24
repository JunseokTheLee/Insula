-- area: game
-- ko: 미니 게임 다섯 가지를 끝냈을 때 전시장 아이템 하나 주기 (기존 두 게임의 기록은 그대로 둠)
-- en: One exhibition-hall item for a finished mini game (the records of the two former games stay as they are)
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
-- A finished 'match' always gives a treat for the hall's cats; the other four
-- draw from everything there is.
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

-- ── 2. One item for each ────────────────────────────────────────────────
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
  v_cat     numeric;
  v_snack   numeric;
  v_roll    numeric;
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
    ) >= public.hall_number('miniItemsPerDay', 20, 0, 100) then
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

    -- One roll: the first stretch of it is the cat's, the next one is for
    -- snacks, and what is left for something to wear (v_slot null).
    v_cat   := case when public.hall_on('hallCatEnabled') then public.hall_number('hallCatSnackChance', 15, 0, 100) else 0 end;
    v_snack := public.hall_number('hallSnackChance', 35, 0, 100);
    v_roll  := random() * 100;
    v_slot  := case when v_roll < v_cat then 'cat' when v_roll < v_cat + v_snack then 'snack' end;
    -- 'match' is the game to play for the cats: it always gives one of their
    -- treats, whatever the chances say. (With the cats switched off there is
    -- nobody to give it to, and it is a game like the others.)
    if v_mini = 'match' and public.hall_on('hallCatEnabled') then
      v_slot := 'cat';
    end if;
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
      case when p_game in ('find', 'mini') then p_session end,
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
