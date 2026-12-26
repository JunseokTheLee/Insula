-- area: game
-- ko: 고양이 간식을 다섯 게임에서 똑같이 나오게 — 아이템 100개 가운데 20개, 확률은 사이트 옵션
-- en: Treats for the cats come from all five games alike — 20 of a hundred items, a site option
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on 0075_game_rewards.sql, whose hall_claim_item is defined again here.
-- If 0064, 0068 or 0075 is ever run again, this file has to be run after it.
--
-- Until now an item from Same Pictures ('match') was always a treat for the
-- cats, and no other game gave one. From here on an item of ANY game is one in
-- miniCatTreat (20) of a hundred. The others are what that game gives: Same
-- Pictures now the same as Change Places ('swap'), the rest as before. The
-- chance of a special thing from the two hardest games stays what the admin
-- page says it is; only the shares below it get smaller.
--
-- Whether a round gives an item or a picture fruit is decided before all this,
-- as ever (miniFruitChance): with 50 there, a treat comes out of about one
-- round in ten.
--
-- TO TAKE IT BACK: miniCatTreat 0 gives none at all (admin page, site options,
-- mini games); for the former way a new file with the function of 0075.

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
