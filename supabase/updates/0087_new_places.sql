-- area: hall
-- ko: 전시장 인형의 새 착용 자리 다섯 곳(팔찌·시계·장갑·벨트·망토)과 피부색을 계정에 저장
-- en: Five new places to dress the hall's doll (wrists, hands, waist, back) and the colour of its skin
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on 0062 (hall_save_character), 0063 (hall_me), 0066 (hall_gift),
-- 0068 (hall_welcome), 0070 (atelier_hang) and 0083 (hall_claim_item). Each of
-- these functions is defined again here, as it is in that file but for the
-- places. If one of those files is ever run again, this one has to be run
-- after it. Nothing is given out by this file: the things themselves come with
-- one of their own, after it (it needs the slots below).
--
-- hall_characters.places holds what is worn there, {"back": "cape_red", …},
-- only slots that are filled; .skin is one of ten names (H.SKINS in
-- js/hall-core.js), never a colour somebody has made up.
--
-- hall_save_character gets two more arguments. A page from before this file
-- does not send them, and both then stay as they are.
--
-- Whatever is worn is what is neither a snack nor a cat's treat: said that way
-- round, a further place needs no more than the list in §1.
--
-- Until this file has been applied the new places and the skin are kept in the
-- visitor's own browser, and everything else is saved as before.
--
-- TO TAKE IT BACK: a new file with the functions of the files above; the two
-- columns may stay, nobody else reads them.

-- ── 1. The places ───────────────────────────────────────────────────────
alter table public.hall_item_catalog drop constraint if exists hall_item_catalog_slot_check;
alter table public.hall_item_catalog add constraint hall_item_catalog_slot_check
  check (slot in ('head', 'face', 'neck', 'bracelet', 'watch', 'hands', 'waist', 'back', 'snack', 'cat'));

alter table public.hall_characters add column if not exists places jsonb not null default '{}'::jsonb;
alter table public.hall_characters drop constraint if exists hall_characters_places_check;
alter table public.hall_characters add constraint hall_characters_places_check check (jsonb_typeof(places) = 'object');
alter table public.hall_characters add column if not exists skin text not null default 'cream';
alter table public.hall_characters drop constraint if exists hall_characters_skin_check;
alter table public.hall_characters add constraint hall_characters_skin_check
  check (skin in ('milk', 'cream', 'peach', 'apricot', 'sand', 'honey', 'caramel', 'tan', 'chestnut', 'brown'));

-- ── 2. My look ──────────────────────────────────────────────────────────
-- As in 0063, with the places and the skin among the others. The page takes
-- look.skin for the sign that there is room for both.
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
      'colors',  to_jsonb(coalesce(v_look.colors, '{}'::text[])),
      'patches', to_jsonb(coalesce(v_look.patches, '{}'::text[])),
      'head',    case when v_look.user_id is null then 'sprout' else v_look.head end,
      'face',    v_look.face,
      'neck',    v_look.neck,
      'flower',  v_look.flower,
      'skin',    coalesce(v_look.skin, 'cream')
    ) || coalesce(v_look.places, '{}'::jsonb),
    'saved_at', v_look.updated_at,
    'items',    jsonb_build_array(jsonb_build_object('key', 'sprout', 'qty', 1)) || v_items,
    'flowers',  v_flowers
  );
end;
$fn$;
revoke execute on function public.hall_me() from public, anon;
grant execute on function public.hall_me() to authenticated;

-- As in 0062, and p_places, p_skin: null leaves them as they are. The new
-- places are checked like the others: a thing of mine, made for that place.
drop function if exists public.hall_save_character(text[], text, text, text);
drop function if exists public.hall_save_character(text[], text, text, text, text[]);
create or replace function public.hall_save_character(
  p_colors text[], p_head text, p_face text, p_neck text, p_patches text[] default null,
  p_places jsonb default null, p_skin text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_colors  text[] := coalesce(p_colors, '{}'::text[]);
  v_patches text[];
  v_places  jsonb;
  v_skin    text;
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

  -- The five places and nothing else that may stand in there.
  if jsonb_typeof(p_places) = 'object' then
    select coalesce(jsonb_object_agg(k.slot, p_places ->> k.slot), '{}'::jsonb) into v_places
    from unnest(array['bracelet', 'watch', 'hands', 'waist', 'back']) as k(slot)
    where p_places ->> k.slot is not null;
  end if;

  if exists (
    select 1
    from (
      select w.item, w.slot from (values (p_head, 'head'), (p_face, 'face'), (p_neck, 'neck')) as w(item, slot)
      union all
      select e.value, e.key from jsonb_each_text(coalesce(v_places, '{}'::jsonb)) as e
    ) as w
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

  -- (A colour that is not known here, of a newer page, leaves the one before.)
  if p_skin in ('milk', 'cream', 'peach', 'apricot', 'sand', 'honey', 'caramel', 'tan', 'chestnut', 'brown') then
    v_skin := p_skin;
  end if;

  -- The last five, one of an artwork, the newest at the end.
  if p_patches is not null then
    select coalesce(array_agg(k.patch order by k.n), '{}'::text[]) into v_patches
    from (
      select w.patch, w.n
      from (
        select distinct on (t.work) t.patch, t.n, t.work
        from (
          select r.patch, r.n, split_part(r.patch, '.', 1) as work
          from unnest(p_patches[greatest(1, cardinality(p_patches) - 19):]) with ordinality as r(patch, n)
          where r.patch ~ '^[1-9][0-9]{0,11}[.](100|[1-9]?[0-9])[.](100|[1-9]?[0-9])[.]([1-5][0-9]|60)$'
        ) t
        order by t.work, t.n desc
      ) w
      join public.mosaic_submissions s on s.id = w.work::bigint
      where s.parent_id is null and s.is_public and not s.pattern_opt_out
      order by w.n desc
      limit 5
    ) k;
  end if;

  insert into public.hall_characters (user_id, colors, head, face, neck, patches, places, skin, updated_at)
  values (v_uid, v_colors, p_head, p_face, p_neck, coalesce(v_patches, '{}'::text[]),
          coalesce(v_places, '{}'::jsonb), coalesce(v_skin, 'cream'), now())
  on conflict (user_id) do update
    set colors = excluded.colors, head = excluded.head, face = excluded.face, neck = excluded.neck,
        patches = coalesce(v_patches, hall_characters.patches), places = coalesce(v_places, hall_characters.places),
        skin = coalesce(v_skin, hall_characters.skin), updated_at = excluded.updated_at;
  return jsonb_build_object('ok', true, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_save_character(text[], text, text, text, text[], jsonb, text) from public, anon;
grant execute on function public.hall_save_character(text[], text, text, text, text[], jsonb, text) to authenticated;

-- ── 3. Presents ─────────────────────────────────────────────────────────
-- As in 0066: something given away comes off wherever it is worn.
create or replace function public.hall_gift(p_to uuid, p_key text, p_room boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_room   boolean := coalesce(p_room, false);
  v_slot   text;
  v_have   integer;
  v_left   integer;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  -- hall_on() takes a missing key for "on"; this option is off by default
  -- (SITE_SETTING_DEFAULTS in js/common.js), so it is read here.
  if not (public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')
          and coalesce((select (s.settings ->> 'hallGiftEnabled')::boolean
                        from public.site_settings s where s.id = true), false)) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'off');
  end if;
  if p_to = v_uid then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'own');
  end if;
  if p_to is null
     or (select count(*) from public.profiles p
         where p.id in (v_uid, p_to) and btrim(coalesce(p.username, '')) <> '') < 2
     or public.hall_blocked(v_uid, p_to)
     or (v_room and (
       select count(*) from public.mosaic_submissions s
       where s.author_id = p_to and s.parent_id is null and s.is_public and coalesce(s.image_url, '') <> ''
     ) < public.hall_number('hallArtistRoomMin', 3, 1, 1000000)) then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'error');
  end if;

  -- Both visitors' things change. The two locks of hall_give_snack in the same
  -- order, so that two people giving to each other at once do not wait for one
  -- another for ever.
  perform pg_advisory_xact_lock(hashtext('hall'), least(hashtext(v_uid::text), hashtext(p_to::text)));
  perform pg_advisory_xact_lock(hashtext('hall'), greatest(hashtext(v_uid::text), hashtext(p_to::text)));

  -- Everything is decided before anything is written.
  select c.slot, o.qty into v_slot, v_have
  from public.hall_item_catalog c
  join public.hall_items_owned o on o.item_key = c.key and o.user_id = v_uid and o.qty > 0
  where c.key = p_key and c.key <> 'sprout';

  if (select count(*) from public.hall_presents g
      where g.from_id = v_uid and g.at > now() - interval '1 minute') >= 6
     or (select count(*) from public.hall_presents g
         where g.from_id = v_uid and g.at > now() - interval '24 hours') >= 30 then
    v_reason := 'many';
  elsif v_slot is null then
    v_reason := 'none';
  elsif v_slot not in ('snack', 'cat') and exists (
    select 1 from public.hall_items_owned o where o.user_id = p_to and o.item_key = p_key and o.qty > 0
  ) then
    v_reason := 'has';
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', v_reason);
  end if;

  v_left := v_have - 1;
  if v_left = 0 and v_slot not in ('snack', 'cat') then
    -- Given away for good, so the games may give it again: hall_claim_item
    -- passes over whatever there is a row for. And nobody goes on wearing what
    -- is no longer theirs; without a hat the sprout shows.
    delete from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
    update public.hall_characters c
       set head = case when c.head = p_key then 'sprout' else c.head end,
           face = nullif(c.face, p_key),
           neck = nullif(c.neck, p_key),
           places = (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
                     from jsonb_each_text(c.places) e where e.value <> p_key)
     where c.user_id = v_uid
       and (p_key in (c.head, c.face, c.neck)
            or exists (select 1 from jsonb_each_text(c.places) e where e.value = p_key));
  else
    -- (A snack that is used up keeps its row with 0, as when it is eaten.)
    update public.hall_items_owned o set qty = v_left where o.user_id = v_uid and o.item_key = p_key;
  end if;
  insert into public.hall_items_owned (user_id, item_key) values (p_to, p_key)
  on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
  insert into public.hall_presents (to_id, from_id, item_key, by_room) values (p_to, v_uid, p_key, v_room);

  -- Somebody close by sees it happen. An artist is told, but once in ten
  -- minutes by the same visitor, however many things they put into the box.
  if v_room and not exists (
    select 1 from public.notifications n
    where n.recipient_id = p_to and n.actor_id = v_uid and n.type = 'present'
      and n.created_at > now() - interval '10 minutes'
  ) then
    insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
    values (p_to, v_uid, 'present', null, p_key);
  end if;

  return jsonb_build_object('ok', true, 'left', v_left, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_gift(uuid, text, boolean) from public, anon;
grant execute on function public.hall_gift(uuid, text, boolean) to authenticated;

-- ── 4. Handed out ───────────────────────────────────────────────────────
-- The games, as in 0083.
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
    v_cat := case when public.hall_on('hallCatEnabled') then public.hall_number('miniCatTreat', 20, 0, 100) else 0 end;
    v_roll := random() * 100;
    v_slot := case when v_roll < v_cat then 'cat' else 'snack' end;
    v_special := case v_mini
      when 'brick' then public.hall_number('miniBrickSpecial', 25, 0, 100)
      when 'land'  then public.hall_number('miniLandSpecial', 45, 0, 100)
      else 0 end;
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

-- The present for signing in, as in 0068.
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
  where c.slot not in ('snack', 'cat') and c.key <> 'sprout' and c.tier < 3 and c.season is null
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

-- ── 5. Polaroids ────────────────────────────────────────────────────────
-- As in 0070: whoever is on the picture is dressed as they were.
create or replace function public.atelier_hang(p_owner uuid, p_scene jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_state  jsonb;
  v_look   public.hall_characters%rowtype;
  v_w      numeric;
  v_d      numeric;
  v_scene  jsonb;
  v_camera jsonb;
  v_paint  jsonb;
  v_of     integer;
  v_photo  public.atelier_photos%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not (public.atelier_on() and public.hall_on('atelierPhotos')) then
    v_reason := 'off';
  elsif not public.atelier_may(p_owner, v_uid) then
    v_reason := 'closed';
  elsif p_scene is null or octet_length(p_scene::text) > 4000
        or not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'error';
  else
    -- Two people at once cannot both hang the sixtieth.
    perform pg_advisory_xact_lock(hashtext('atelier_photos'), hashtext(p_owner::text));
    if (select count(*) from public.atelier_photos f
        where f.owner_id = p_owner and f.by_id = v_uid and f.at > now() - interval '24 hours') >= 5 then
      v_reason := 'today';
    elsif (select count(*) from public.atelier_photos f where f.owner_id = p_owner and f.gone_at is null) >= 60 then
      v_reason := 'full';
    end if;
  end if;

  if v_reason is null then
    v_state := public.atelier_state(p_owner);
    select l.w, l.d into v_w, v_d from public.atelier_level((v_state ->> 'most')::integer) l;
    select * into v_look from public.hall_characters c where c.user_id = v_uid;

    v_camera := jsonb_build_object(
      'x',  public.atelier_num(p_scene #> '{camera,x}', -8, 20),
      'y',  public.atelier_num(p_scene #> '{camera,y}', 0, 6),
      'z',  public.atelier_num(p_scene #> '{camera,z}', -8, 20),
      'tx', public.atelier_num(p_scene #> '{camera,tx}', -8, 20),
      'ty', public.atelier_num(p_scene #> '{camera,ty}', 0, 6),
      'tz', public.atelier_num(p_scene #> '{camera,tz}', -8, 20));
    -- The paint one is dyed with in the garden: so many of the colours it takes.
    v_of := public.atelier_num(p_scene #> '{paint,of}', 1, 14)::integer;
    if v_of is not null and jsonb_typeof(p_scene #> '{paint,colors}') = 'array' then
      v_paint := jsonb_build_object('of', v_of, 'colors', (
        select coalesce(jsonb_agg(lower(c.color) order by c.n), '[]'::jsonb)
        from (select x.color, x.n
              from jsonb_array_elements_text(p_scene #> '{paint,colors}') with ordinality as x (color, n)
              where x.color ~* '^#[0-9a-f]{6}$'
              order by x.n
              limit v_of) c));
    end if;
    v_scene := jsonb_build_object(
      'v',      1,
      'pose',   p_scene ->> 'pose',
      'x',      public.atelier_num(p_scene -> 'x', 0, v_w),
      'z',      public.atelier_num(p_scene -> 'z', 0, v_d),
      'yaw',    public.atelier_num(p_scene -> 'yaw', -7, 7),
      'camera', v_camera,
      'look',   jsonb_build_object(
        'colors',  to_jsonb(coalesce(v_look.colors, '{}'::text[])),
        'patches', to_jsonb(coalesce(v_look.patches, '{}'::text[])),
        'head',    case when v_look.user_id is null then 'sprout' else v_look.head end,
        'face',    v_look.face,
        'neck',    v_look.neck,
        'flower',  case when (p_scene ->> 'flower') = v_look.flower then v_look.flower end,
        'paint',   v_paint,
        'skin',    coalesce(v_look.skin, 'cream')) || coalesce(v_look.places, '{}'::jsonb),
      'room',   jsonb_build_object(
        'level', v_state -> 'level', 'wall', v_state -> 'wall', 'floor', v_state -> 'floor', 'things', v_state -> 'things'));

    if coalesce(v_scene ->> 'pose', '') not in ('stand', 'wave', 'cheer', 'shy', 'sit')
       or (v_scene ->> 'x') is null or (v_scene ->> 'z') is null or (v_scene ->> 'yaw') is null
       or exists (select 1 from jsonb_each_text(v_camera) k where k.value is null) then
      v_reason := 'error';
    else
      -- (Those that were taken down more than a day ago; they are empty.)
      delete from public.atelier_photos f
       where f.owner_id = p_owner and f.gone_at is not null and f.at < now() - interval '24 hours';
      insert into public.atelier_photos (owner_id, by_id, scene) values (p_owner, v_uid, v_scene)
      returning * into v_photo;
    end if;
  end if;

  if v_reason is not null then
    return jsonb_build_object('ok', false, 'photo', null, 'reason', v_reason);
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'photo', jsonb_build_object(
    'id', v_photo.id, 'by', public.atelier_person(v_uid), 'at', v_photo.at, 'scene', v_photo.scene, 'mine', true));
end;
$fn$;
revoke execute on function public.atelier_hang(uuid, jsonb) from public, anon;
grant execute on function public.atelier_hang(uuid, jsonb) to authenticated;
