-- area: hall
-- ko: 크리스마스 — 크리스마스 소품 16가지, 계정마다 선물 하나, 게임 보상에도 섞기
-- en: Christmas — 16 Christmas items, one present per account, and some of them from the games
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_site_settings.sql    the row the options are written to
--   supabase_hall.sql             the items, who owns them, hall_on(), hall_number()
--   0060_hall_welcome.sql, 0064_mini_games.sql    hall_welcome(), hall_claim_item(), tier
--
-- Christmas in the exhibition hall and its garden (2026-12-25): a tree in the
-- garden (js/hall-xmas.js, nothing of it in here), sixteen things to wear, to
-- eat and for the cats (js/hall-catalog.js), and two ways to get them:
--   * one present per account, for a member's first visit from now on
--     (hall_christmas below; js/hall-data.js, js/hall.js)
--   * the games give them now and then, like everything else
-- Only while it is Christmas: hall_christmas_on(). Whatever somebody has got
-- by then stays theirs, and can be given away, for good.
--
-- IT SWITCHES ITSELF ON. The site option hallChristmas is off until this file
-- turns it on (§6), the day the tree goes up. It does so only while the option
-- has never been saved: after an admin has switched it off, running the file
-- leaves it off. The last day is the option hallChristmasUntil; as long as
-- nobody has saved one it is 2027-01-06, here as in js/common.js
-- (SITE_SETTING_DEFAULTS).
--
-- TO TAKE IT BACK: switch the option off on the admin page. Nothing else is
-- needed; what has been given stays with its owners. The table is the only
-- record of who has had their present: created anew, everybody gets a second.

-- ── 1. Is it Christmas? ─────────────────────────────────────────────────
-- Switched on, and today, in Korea, is not later than the last day. A date
-- that is none means no: a slip on the admin page must not keep the games from
-- giving anything at all. The page asks the same: Hall.christmas, js/hall-core.js.
create or replace function public.hall_christmas_on()
returns boolean
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_set    jsonb;
  v_until  text;
begin
  select s.settings into v_set from public.site_settings s where s.id = true;
  if coalesce((v_set ->> 'hallChristmas')::boolean, false) is not true then
    return false;
  end if;
  v_until := btrim(coalesce(v_set ->> 'hallChristmasUntil', '2027-01-06'));
  if v_until !~ '^[0-9]{4}-[0-9]{2}-[0-9]{2}$' then
    return false;
  end if;
  return (now() at time zone 'Asia/Seoul')::date <= v_until::date;
exception when others then
  return false;
end;
$fn$;
revoke execute on function public.hall_christmas_on() from public, anon, authenticated;

-- ── 2. The things ───────────────────────────────────────────────────────
-- season: what is only given at that time of the year; null = always.
-- tier as in 0064: 3 only from the two hardest games, 2 in between, 1 the rest.
alter table public.hall_item_catalog add column if not exists season text;
insert into public.hall_item_catalog (key, slot, tier, season) values
  ('antlers', 'head', 2, 'xmas'), ('tree_hat', 'head', 3, 'xmas'), ('snowman_hat', 'head', 3, 'xmas'),
  ('elf_hat', 'head', 2, 'xmas'), ('gift_bow', 'head', 2, 'xmas'),
  ('glasses_snow', 'face', 2, 'xmas'), ('glasses_star', 'face', 2, 'xmas'),
  ('scarf_xmas', 'neck', 2, 'xmas'), ('wreath_collar', 'neck', 2, 'xmas'),
  ('gingerbread', 'snack', 1, 'xmas'), ('candy_cane', 'snack', 3, 'xmas'), ('yule_log', 'snack', 1, 'xmas'),
  ('cocoa_marsh', 'snack', 1, 'xmas'),
  ('cat_snowman', 'cat', 1, 'xmas'), ('cat_stocking', 'cat', 1, 'xmas'), ('cat_tree', 'cat', 1, 'xmas')
on conflict (key) do update set slot = excluded.slot, tier = excluded.tier, season = excluded.season;

-- ── 3. One present for everybody ────────────────────────────────────────
-- Who has had theirs and what it was. seen_at null: the page has not said yet
-- that the card was on the screen.
create table if not exists public.hall_christmas_gifts (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  item_key    text not null references public.hall_item_catalog(key),
  created_at  timestamptz not null default now(),
  seen_at     timestamptz
);
alter table public.hall_christmas_gifts enable row level security;
revoke all on public.hall_christmas_gifts from anon, authenticated;

-- hall_christmas() → { ok, items: [{ key, qty }], reason }
--   items   the one thing that was given
--   reason  when not ok: 'profile' (no username yet: signing up is not
--           finished) | 'off' (not Christmas, hallEnabled or hallItemsEnabled) |
--           'already'
-- It is given once. But until the page has said, with p_seen => true, that it
-- was shown, the same answer comes again (nothing is given again): an answer
-- that got lost on its way would otherwise be a present nobody ever hears of.
-- Not if it has been eaten or given away meanwhile.
create or replace function public.hall_christmas(p_seen boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_key  text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if coalesce(p_seen, false) then
    update public.hall_christmas_gifts g set seen_at = now() where g.user_id = v_uid and g.seen_at is null;
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'already');
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> ''
  ) then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'profile');
  end if;
  if not (public.hall_christmas_on() and public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')) then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'off');
  end if;

  -- The same lock as every other function that hands something out: two tabs
  -- cannot collect it twice (nor could they past the primary key).
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  if exists (select 1 from public.hall_christmas_gifts g where g.user_id = v_uid) then
    select g.item_key into v_key
    from public.hall_christmas_gifts g
    join public.hall_items_owned o on o.user_id = g.user_id and o.item_key = g.item_key and o.qty > 0
    where g.user_id = v_uid and g.seen_at is null;
    if v_key is null then
      return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'already');
    end if;
  else
    -- Any of them with the same chance, but nothing to wear they have already,
    -- and nothing for the cats where there are none.
    select c.key into v_key
    from public.hall_item_catalog c
    where c.season = 'xmas'
      and (c.slot <> 'cat' or public.hall_on('hallCatEnabled'))
      and (c.slot in ('snack', 'cat')
           or not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key))
    order by random()
    limit 1;
    insert into public.hall_christmas_gifts (user_id, item_key) values (v_uid, v_key);
    insert into public.hall_items_owned (user_id, item_key) values (v_uid, v_key)
    on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
  end if;

  return jsonb_build_object(
    'ok',     true,
    'items',  jsonb_build_array(jsonb_build_object('key', v_key, 'qty', 1)),
    'reason', null::text
  );
end;
$fn$;
revoke execute on function public.hall_christmas(boolean) from public, anon;
grant execute on function public.hall_christmas(boolean) to authenticated;

-- ── 4. The present for signing in ───────────────────────────────────────
-- As in 0064, but without anything of a season: Christmas has a present of
-- its own, on the same visit.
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
  where c.slot in ('head', 'face', 'neck') and c.key <> 'sprout' and c.tier < 3 and c.season is null
    and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key)
  order by random()
  limit 1;

  select array_agg(t.key) into v_keys
  from (
    select c.key
    from public.hall_item_catalog c
    where c.slot = 'snack' and c.tier < 3 and c.season is null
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

-- ── 5. From the games ───────────────────────────────────────────────────
-- As in 0064, with the things of a season among the others while it lasts,
-- each in its tier. A round that has been paid out answers with the same thing
-- as before, whatever day it is by then.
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
  v_xmas    boolean := public.hall_christmas_on();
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

-- ── 6. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('hallChristmas', true), updated_at = now()
 where id = true and not (settings ? 'hallChristmas');
