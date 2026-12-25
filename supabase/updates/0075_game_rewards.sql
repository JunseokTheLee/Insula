-- area: game
-- ko: 게임을 끝내면 아이템이나 그림열매 가운데 하나를 무작위로 주기(하루에 합쳐 60개), 열매 따기는 하루 40개까지
-- en: A finished game gives an item or a picture fruit, drawn at random (60 a day together); 40 fruits a day from the garden
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on (all with a lower number, so they are there):
--   0064_mini_games.sql       mini_sessions, mini_start, mini_finish
--   0068_christmas.sql        hall_claim_item, defined again here (§2)
--   0069_garden_fruits.sql    fruit_change(), garden_fruit_on()
--   0071_game_fruits.sql      mini_sessions.fruit_at; mini_fruit, defined again here (§3)
--   0073_admin_fruit_gift.sql garden_fruit_state, defined again here (§4)
-- If any of 0064, 0068, 0069, 0071 or 0073 is ever run again, this file has to
-- be run after it.
--
-- Until now a finished round gave an item, 20 of them within 24 hours, and
-- after those a fruit, 20 again. From here on EVERY round is drawn: a picture
-- fruit in miniFruitChance (50) of a hundred, else an item by the very rules
-- there were, which game gives what included. miniRewardsPerDay (60) is for
-- both together. Without fruits (gardenFruitEnabled) it is always an item.
--
-- ONE ROUND, ONE THING. hall_claim_item draws, under the lock it always had,
-- and what came out is kept with the round: in hall_item_claims, or as
-- mini_sessions.fruit_at. Asked again it says the same and gives nothing.
--
-- A PAGE FROM BEFORE this file asks hall_claim_item, and on 'none' mini_fruit.
-- Both still answer as it expects: a round that gave a fruit is 'none' to the
-- first and that fruit to the second. The page of today reads the fruit from
-- the first answer.
--
-- IT SWITCHES ITSELF ON (§5): the two site options, unless an admin has saved
-- them. Where the items or the fruits of the games had been set to 0 they stay
-- off. miniItemsPerDay and miniFruitsPerDay are left as they are and are read
-- by nothing in the database any more.
--
-- TO TAKE IT BACK: miniFruitChance 0 gives items only, miniRewardsPerDay 0
-- nothing at all; for the former way a new file with the functions of 0068
-- and 0071.

-- ── 1. How many a day ───────────────────────────────────────────────────
create or replace function public.mini_rewards_daily()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_number('miniRewardsPerDay', 60, 0, 100)::integer;
$fn$;
revoke execute on function public.mini_rewards_daily() from public, anon, authenticated;

-- So many the games still give somebody within 24 hours, items and fruits together.
create or replace function public.mini_rewards_left(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select greatest(0, public.mini_rewards_daily()
    - (select count(*) from public.hall_item_claims c
       where c.user_id = p_user and c.game = 'mini' and c.created_at > now() - interval '24 hours')
    - (select count(*) from public.mini_sessions m
       where m.user_id = p_user and m.fruit_at > now() - interval '24 hours'))::integer;
$fn$;
revoke execute on function public.mini_rewards_left(uuid) from public, anon, authenticated;

-- ── 2. What a finished round gives ──────────────────────────────────────
-- hall_claim_item() as in 0068; only the branch 'mini' is another. An item is
-- answered as ever. When there is none for a mini game's finished round:
--   { ok: false, reason: 'none', fruit, have, left, daily, already }
--   fruit  1: this round has given a picture fruit instead · 0: enough for a day
--   have   how many fruits I have now · left, daily  items and fruits together,
--          within 24 hours · already  it had been given before
-- Without "fruit" there is no such round.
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

-- ── 3. For pages from before this file ──────────────────────────────────
-- mini_fruit(session) → { ok, got, have, left, daily, reason }: what
-- hall_claim_item has made of a round. It gives nothing itself any more.
--   reason  'many' (the day's limit) | 'none' (no such round, or no fruit)
create or replace function public.mini_fruit(p_session uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_left   integer;
  v_daily  integer := public.mini_rewards_daily();
  v_fruit  boolean;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_left := public.mini_rewards_left(v_uid);
  select m.fruit_at is not null into v_fruit from public.mini_sessions m
   where m.id = p_session and m.user_id = v_uid and m.finished_at is not null;
  if v_fruit then
    return jsonb_build_object('ok', true, 'got', 1, 'have', public.fruit_change(v_uid, 0, 'ask'),
                              'left', v_left, 'daily', v_daily, 'reason', null::text);
  end if;
  return jsonb_build_object('ok', false, 'got', 0, 'left', v_left, 'daily', v_daily,
                            'reason', case when v_fruit is not null and v_left < 1 then 'many' else 'none' end);
end;
$fn$;
revoke execute on function public.mini_fruit(uuid) from public, anon;
grant execute on function public.mini_fruit(uuid) to authenticated;

-- ── 4. From the garden: 40 a day ────────────────────────────────────────
-- As in 0073; only gardenFruitDaily is 40 where no admin has saved another
-- number. garden_pick asks here how many are left.
create or replace function public.garden_fruit_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'have', coalesce((select w.qty from public.fruit_wallets w where w.user_id = p_user), 0),
    'daily', d.daily,
    'left', greatest(0, d.daily - l.picked),
    'again', l.again,
    'gift_left', greatest(0, public.hall_number('gardenFruitGiftDaily', 10, 0, 1000)::integer - l.given),
    'gift_free', a.free,
    'gift_last', case when a.free then (select max(g.id) from public.fruit_presents g where g.from_id = p_user) end,
    'plants', (select coalesce(jsonb_agg(jsonb_build_object('id', t.plant_id, 'n', t.n, 'crop', t.crop, 'wait', t.wait) order by t.plant_id desc), '[]'::jsonb)
               from (select * from public.garden_fruit_plants(p_user) g order by g.plant_id desc limit 300) t))
  from (select public.hall_number('gardenFruitDaily', 40, 1, 1000)::integer) as d(daily)
  cross join (
    select coalesce(sum(b.by) filter (where b.why = 'pick'), 0)::integer,
           coalesce(-sum(b.by) filter (where b.why = 'gift'), 0)::integer,
           ceil(extract(epoch from min(b.at) filter (where b.why = 'pick') + interval '24 hours' - now()))::integer
    from public.fruit_ledger b
    where b.user_id = p_user and b.why in ('pick', 'gift') and b.at > now() - interval '24 hours'
  ) as l(picked, given, again)
  cross join (select coalesce((select p.is_admin from public.profiles p where p.id = p_user), false)) as a(free);
$fn$;
revoke execute on function public.garden_fruit_state(uuid) from public, anon, authenticated;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- What an admin has saved wins over these, "off" included (see the header).
update public.site_settings
   set settings = jsonb_build_object(
         'miniRewardsPerDay', case when settings ->> 'miniItemsPerDay' = '0' then 0 else 60 end,
         'miniFruitChance',   case when settings ->> 'miniFruitsPerDay' = '0' then 0 else 50 end) || settings,
       updated_at = now()
 where id = true and not (settings ?& array['miniRewardsPerDay', 'miniFruitChance']);
