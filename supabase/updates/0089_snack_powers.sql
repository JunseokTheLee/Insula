-- area: hall
-- ko: 간식을 먹으면 5분 동안 힘이 생김 — 음료는 물감을 담는 속도 2배, 과자·빵·과일은 숨은 보물, 단것은 식물 성장 2배
-- en: For five minutes a snack helps: a drink paints twice as fast, a bite shows treasures, a sweet lets plants grow twice
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on (defined again here, so if one of them is ever run again, this file
-- has to be run after it):
--   supabase_hall.sql       hall_eat_snack
--   0063_garden.sql         garden_collect
--   0076_garden_tend.sql    garden_water
-- and uses fruit_change and garden_fruit_on (0069), atelier_items, atelier_on
-- and atelier_has (0070), hall_christmas_on and the catalogue's season (0068),
-- its tier (0064).
--
-- WHICH SNACK HELPS WITH WHAT is the kind of snack alone (hall_item_catalog.type,
-- the same as in js/hall-catalog.js), so that the page can say it beforehand:
--
--     drink   'paint'      garden_collect takes the next artwork after half the time
--     bite    'treasure'   up to hallTreasurePerSnack (3) little parcels turn up in the
--                          rooms, for this visitor alone; hall_treasure opens one
--     sweet   'grow'       a filling lets a plant grow by two steps, and leaves two wild
--                          flowers beside a grown one. It is still one filling
--
-- WHAT THE DATABASE KNOWS. That the snack was eaten, and when: hall_eat_snack
-- writes it down (hall_snack_powers). Where a parcel lies and whether somebody
-- has walked there only the browser knows, so everything is bounded here: a
-- snack is spent for every three, four seconds lie between two of them, they
-- end with the time, and hallTreasureDaily (15) is all there is in 24 hours.
-- A snack is never in a parcel, nor a treat for the cats: eating would
-- pay for itself.
--
-- TWO WHO SHARE A SNACK both get what it gives. Only one of them asks the
-- database, so that one names the other (p_with): the other gets nothing taken
-- away by it, and one whom either has blocked gets nothing, without a word
-- about it. Every such call costs a snack, or the one share of the snack that
-- is just being eaten (p_half). Shared, there is one treasure more for each.
--
-- HOW LONG: the site options hallTreatSeconds and hallTreatTogether, 300 if
-- never saved, whichever is longer, after the sixteen seconds of eating. The
-- page ends it by its own clock; here it is only the latest moment. With
-- hallTreatSeconds 0 there are no powers.
--
-- IT SWITCHES ITSELF ON: the site option hallTreatPowers, unless an admin has
-- saved it before, "off" included. A missing key is a no. TO TAKE IT BACK:
-- switch it off there; everybody keeps what they have found.

-- ── 1. What kind of snack it is ─────────────────────────────────────────
alter table public.hall_item_catalog add column if not exists type text;
alter table public.hall_item_catalog drop constraint if exists hall_item_catalog_type_check;
alter table public.hall_item_catalog add constraint hall_item_catalog_type_check
  check (type is null or (slot = 'snack' and type in ('drink', 'bite', 'sweet')));
update public.hall_item_catalog c
   set type = t.type
  from (values
    ('drink', array['juice_orange', 'milk_banana', 'milk_strawberry', 'cocoa', 'soda', 'barley_tea',
                    'cocoa_marsh', 'bori_gaeyeok', 'dangyuja_tea']),
    ('bite',  array['cookie', 'chips', 'popcorn', 'pretzel', 'donut', 'bungeoppang',
                    'tangerine', 'gingerbread', 'omegi_tteok', 'bing_tteok']),
    ('sweet', array['macaron', 'lollipop', 'candy', 'cotton_candy', 'jelly', 'chocolate',
                    'ice_cream', 'candy_cane', 'yule_log', 'gwajeul'])
  ) as t (type, keys)
 where c.key = any(t.keys) and c.slot = 'snack' and c.type is distinct from t.type;

-- ── 2. What is written down ─────────────────────────────────────────────
-- One row for each power somebody has, or has had. until: the latest moment it
-- can be used; shared: eaten with somebody; found: treasures so far, last_at:
-- the last of them.
create table if not exists public.hall_snack_powers (
  user_id   uuid not null references auth.users(id) on delete cascade,
  power     text not null check (power in ('paint', 'treasure', 'grow')),
  eaten_at  timestamptz not null default now(),
  until     timestamptz not null,
  shared    boolean not null default false,
  found     integer not null default 0 check (found >= 0),
  last_at   timestamptz,
  primary key (user_id, power)
);
alter table public.hall_snack_powers enable row level security;
revoke all on public.hall_snack_powers from anon, authenticated;

-- What has been found, under the ticket of the browser: asked again after a
-- lost answer, the same one is only told again. Kept for two days, then swept
-- out with the owner's next one.
create table if not exists public.hall_treasures (
  user_id   uuid not null references auth.users(id) on delete cascade,
  ticket    uuid not null,
  kind      text not null check (kind in ('fruit', 'item', 'atelier')),
  item_key  text,
  n         integer not null default 1 check (n > 0),
  at        timestamptz not null default now(),
  primary key (user_id, ticket)
);
create index if not exists hall_treasures_user_idx on public.hall_treasures (user_id, at desc);
alter table public.hall_treasures enable row level security;
revoke all on public.hall_treasures from anon, authenticated;

-- Whether a filling counted twice: told again with the same ticket.
alter table public.garden_waterings add column if not exists twice boolean not null default false;

-- ── 3. Small helpers, for the functions below only ──────────────────────
-- How long a power can be used at the most, in seconds; 0: there are none.
create or replace function public.hall_power_seconds()
returns numeric
language sql
stable
security definer
set search_path = public
as $fn$
  select case
    when public.hall_on('hallEnabled')
         and coalesce((select (s.settings ->> 'hallTreatPowers')::boolean from public.site_settings s where s.id = true), false)
         and public.hall_number('hallTreatSeconds', 300, 0, 600) > 0
    then greatest(public.hall_number('hallTreatSeconds', 300, 0, 600), public.hall_number('hallTreatTogether', 300, 0, 600))
    else 0 end;
$fn$;
revoke execute on function public.hall_power_seconds() from public, anon, authenticated;

-- Does somebody have this power now?
create or replace function public.hall_power_now(p_user uuid, p_power text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_power_seconds() > 0 and exists (
    select 1 from public.hall_snack_powers w where w.user_id = p_user and w.power = p_power and w.until > now());
$fn$;
revoke execute on function public.hall_power_now(uuid, text) from public, anon, authenticated;

-- How many more treasures somebody can find now.
create or replace function public.hall_treasures_left(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select case when public.hall_power_now(p_user, 'treasure') then greatest(0, least(
    (select case when m.n > 0 then m.n + case when w.shared then 1 else 0 end else 0 end - w.found
     from public.hall_snack_powers w, (select public.hall_number('hallTreasurePerSnack', 3, 0, 10)::integer as n) m
     where w.user_id = p_user and w.power = 'treasure'),
    public.hall_number('hallTreasureDaily', 15, 0, 100)::integer
      - (select count(*) from public.hall_treasures t where t.user_id = p_user and t.at > now() - interval '24 hours')::integer
  )) else 0 end;
$fn$;
revoke execute on function public.hall_treasures_left(uuid) from public, anon, authenticated;

-- Somebody has eaten this snack: its power begins, or begins anew. Sixteen
-- seconds of eating (Hall.MEAL in js/hall-core.js) and ten for a slow network
-- come on top. → the power, or null
create or replace function public.hall_power_give(p_user uuid, p_key text, p_shared boolean)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_seconds numeric := public.hall_power_seconds();
  v_power   text;
begin
  select case c.type when 'drink' then 'paint' when 'bite' then 'treasure' when 'sweet' then 'grow' end into v_power
  from public.hall_item_catalog c where c.key = p_key and c.slot = 'snack';
  if v_seconds <= 0 or v_power is null then
    return null;
  end if;
  insert into public.hall_snack_powers as w (user_id, power, eaten_at, until, shared)
  values (p_user, v_power, now(), now() + make_interval(secs => (v_seconds + 26)::double precision), p_shared)
  on conflict (user_id, power) do update
    set eaten_at = excluded.eaten_at, until = excluded.until, shared = excluded.shared, found = 0;
  return v_power;
end;
$fn$;
revoke execute on function public.hall_power_give(uuid, text, boolean) from public, anon, authenticated;

-- ── 4. Eating ───────────────────────────────────────────────────────────
-- hall_eat_snack(key, with, half) → { ok, left, reason, power, treasures }
--   with       the member I am sharing it with, or null
--   half       true: it is the snack I am eating already; nothing more is
--              taken from me. Once for a snack, within a minute
--   power      what it helps with from now on, or null: with nothing
--   treasures  how many can be found with it
--   reason     'none' | 'off'
-- (With one argument, as the pages before this file call it, it is what it was.)
drop function if exists public.hall_eat_snack(text);
create or replace function public.hall_eat_snack(p_key text, p_with uuid default null, p_half boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_with  uuid := nullif(p_with, auth.uid());
  v_left  integer;
  v_power text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.hall_on('hallEnabled') then
    return jsonb_build_object('ok', false, 'left', 0, 'reason', 'off');
  end if;
  if v_with is not null and not exists (select 1 from public.profiles p where p.id = v_with and btrim(coalesce(p.username, '')) <> '') then
    v_with := null;
  end if;
  -- Two who share with one another at the same moment take the two locks in
  -- the same order (as in hall_give_snack).
  perform pg_advisory_xact_lock(hashtext('hall'), least(hashtext(v_uid::text), hashtext(coalesce(v_with, v_uid)::text)));
  perform pg_advisory_xact_lock(hashtext('hall'), greatest(hashtext(v_uid::text), hashtext(coalesce(v_with, v_uid)::text)));

  if coalesce(p_half, false) then
    update public.hall_snack_state t
       set shared = true
     where t.user_id = v_uid and t.open_key = p_key and not t.shared and v_with is not null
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
    insert into public.hall_snack_state (user_id, open_key, opened_at, shared)
    values (v_uid, p_key, now(), v_with is not null)
    on conflict (user_id) do update
      set open_key = excluded.open_key, opened_at = excluded.opened_at, shared = excluded.shared;
  end if;

  v_power := public.hall_power_give(v_uid, p_key, v_with is not null);
  if v_with is not null and not public.hall_blocked(v_uid, v_with) then
    perform public.hall_power_give(v_with, p_key, true);
  end if;
  return jsonb_build_object('ok', true, 'left', v_left, 'reason', null::text, 'power', v_power,
                            'treasures', case when v_power = 'treasure' then public.hall_treasures_left(v_uid) else 0 end);
end;
$fn$;
revoke execute on function public.hall_eat_snack(text, uuid, boolean) from public, anon;
grant execute on function public.hall_eat_snack(text, uuid, boolean) to authenticated;

-- hall_powers() → { powers: ['paint', …], treasures }
-- What I have just now: asked by whoever has been given a share of a snack.
create or replace function public.hall_powers()
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'powers', coalesce((select jsonb_agg(w.power order by w.eaten_at desc) from public.hall_snack_powers w
                        where w.user_id = auth.uid() and public.hall_power_now(auth.uid(), w.power)), '[]'::jsonb),
    'treasures', public.hall_treasures_left(auth.uid()));
$fn$;
revoke execute on function public.hall_powers() from public, anon;
grant execute on function public.hall_powers() to authenticated;

-- ── 5. Treasures ────────────────────────────────────────────────────────
-- hall_treasure(ticket) → { ok, kind, key, n, have, left, already, reason }
--   ticket  a uuid made for this parcel
--   kind    'fruit' (n picture fruits) | 'item' (key: something to wear, never
--           one I have) | 'atelier' (key: a piece of furniture for 20 fruits or
--           less, rather one I do not have yet)
--   have    how many picture fruits I have now
--   left    how many more this snack still has for me
--   reason  'late' (the time is over) | 'done' (all of this snack are found) |
--           'many' (enough for a day) | 'soon' (less than four seconds after the
--           last one, or than eight after the first bite) | 'signin' | 'off' |
--           'none' (there is nothing to give) | 'error'
-- Out of a hundred: 60 fruits, 25 something to wear (of the simplest kind 60,
-- of the middle one 35, a special one 5), 15 furniture. What is switched off,
-- or all there already, gives way to the next.
create or replace function public.hall_treasure(p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_power  public.hall_snack_powers%rowtype;
  v_it     public.hall_treasures%rowtype;
  v_most   integer;
  v_roll   numeric;
  v_tier   integer;
  v_kind   text;
  v_key    text;
  v_n      integer := 1;
  v_reason text;
  v_xmas   boolean;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select * into v_it from public.hall_treasures t where t.user_id = v_uid and t.ticket = p_ticket;
  if v_it.ticket is not null then
    return jsonb_build_object('ok', true, 'kind', v_it.kind, 'key', v_it.item_key, 'n', v_it.n,
      'have', public.fruit_change(v_uid, 0, 'ask'), 'left', public.hall_treasures_left(v_uid), 'already', true, 'reason', null::text);
  end if;

  select * into v_power from public.hall_snack_powers w where w.user_id = v_uid and w.power = 'treasure' for update;
  v_most := public.hall_number('hallTreasurePerSnack', 3, 0, 10)::integer;
  if v_most > 0 and v_power.shared then
    v_most := v_most + 1;
  end if;
  if p_ticket is null then
    v_reason := 'error';
  elsif public.hall_power_seconds() <= 0 then
    v_reason := 'off';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif v_power.user_id is null or v_power.until <= now() then
    v_reason := 'late';
  elsif v_power.found >= v_most then
    v_reason := 'done';
  elsif (select count(*) from public.hall_treasures t where t.user_id = v_uid and t.at > now() - interval '24 hours')
        >= public.hall_number('hallTreasureDaily', 15, 0, 100) then
    v_reason := 'many';
  -- (last_at outlives the snack: eating again does not get round the pause.)
  elsif v_power.last_at > now() - interval '4 seconds' or v_power.eaten_at > now() - interval '8 seconds' then
    v_reason := 'soon';
  else
    v_roll := random() * 100;
    v_xmas := public.hall_christmas_on();
    foreach v_kind in array case when v_roll < 60 then array['fruit', 'item', 'atelier']
                                 when v_roll < 85 then array['item', 'atelier', 'fruit']
                                 else array['atelier', 'item', 'fruit'] end loop
      if v_kind = 'fruit' then
        if public.garden_fruit_on() then
          v_n := 1 + floor(random() * 2)::integer;
          perform public.fruit_change(v_uid, v_n, 'treasure');
          exit;
        end if;
      elsif v_kind = 'item' then
        if public.hall_on('hallItemsEnabled') then
          v_roll := random() * 100;
          v_tier := case when v_roll < 60 then 1 when v_roll < 95 then 2 else 3 end;
          -- Of that kind, or the next below it; whoever has all of the simplest
          -- gets one of the middle kind. A special one only by that chance.
          select c.key into v_key
          from public.hall_item_catalog c
          where c.slot not in ('snack', 'cat') and c.key <> 'sprout' and c.tier <= greatest(v_tier, 2)
            and (c.season is null or (c.season = 'xmas' and v_xmas))
            and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key)
          order by c.tier <= v_tier desc, c.tier desc, random()
          limit 1;
          if v_key is not null then
            insert into public.hall_items_owned (user_id, item_key) values (v_uid, v_key)
            on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
            exit;
          end if;
        end if;
      elsif public.atelier_on() then
        -- In line with buying, selling and putting up (0070, 0071).
        perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
        select i.key into v_key
        from public.atelier_items i, lateral (select public.atelier_has(v_uid, i.key) as n) h
        where i.price between 1 and 20 and h.n < case when i.kind in ('paper', 'boards') then 1 else 6 end
        order by h.n = 0 desc, random()
        limit 1;
        if v_key is not null then
          insert into public.atelier_owned as o (user_id, item_key) values (v_uid, v_key)
          on conflict (user_id, item_key) do update set qty = o.qty + 1;
          exit;
        end if;
      end if;
      v_kind := null;
    end loop;
    if v_kind is null then
      v_reason := 'none';
    else
      delete from public.hall_treasures t where t.user_id = v_uid and t.at < now() - interval '2 days';
      insert into public.hall_treasures (user_id, ticket, kind, item_key, n) values (v_uid, p_ticket, v_kind, v_key, v_n);
      update public.hall_snack_powers w set found = w.found + 1, last_at = now() where w.user_id = v_uid and w.power = 'treasure';
    end if;
  end if;

  return jsonb_build_object(
    'ok',      v_reason is null,
    'kind',    case when v_reason is null then v_kind end,
    'key',     v_key,
    'n',       case when v_reason is null then v_n else 0 end,
    'have',    public.fruit_change(v_uid, 0, 'ask'),
    'left',    public.hall_treasures_left(v_uid),
    'already', false,
    'reason',  v_reason
  );
end;
$fn$;
revoke execute on function public.hall_treasure(uuid) from public, anon;
grant execute on function public.hall_treasure(uuid) to authenticated;

-- ── 6. Paint, twice as fast ─────────────────────────────────────────────
-- garden_collect as in 0063, but after a drink the next artwork may follow after
-- half the time.
create or replace function public.garden_collect(p_work bigint, p_colors text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_paint  public.garden_paint%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  if not public.garden_on() then
    v_reason := 'off';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif coalesce(cardinality(p_colors), 0) not between 1 and 3
        or exists (select 1 from unnest(p_colors) as t(c) where t.c is null or t.c !~ '^#[0-9a-fA-F]{6}$') then
    v_reason := 'colors';
  elsif not exists (
    select 1 from public.mosaic_submissions s where s.id = p_work and s.parent_id is null and s.is_public
  ) then
    v_reason := 'work';
  else
    insert into public.garden_paint (user_id) values (v_uid) on conflict (user_id) do nothing;
    select * into v_paint from public.garden_paint g where g.user_id = v_uid for update;
    if p_work = any(v_paint.works) then
      v_reason := 'already';
    elsif cardinality(v_paint.works) >= public.garden_need() then
      v_reason := 'full';
    elsif v_paint.last_at > now() - make_interval(secs => (case when public.hall_power_now(v_uid, 'paint') then 0.4 else 0.8 end
                                                           * public.hall_number('gardenSeconds', 5, 1, 60))::double precision) then
      v_reason := 'soon';
    else
      update public.garden_paint g
         set works = g.works || p_work,
             colors = g.colors || (select array_agg(lower(t.c) order by t.n) from unnest(p_colors) with ordinality as t(c, n) where t.n <= 2),
             last_at = now()
       where g.user_id = v_uid;
    end if;
  end if;

  return public.garden_state(v_uid) || jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.garden_collect(bigint, text[]) from public, anon;
grant execute on function public.garden_collect(bigint, text[]) to authenticated;

-- ── 7. Growing, twice as fast ───────────────────────────────────────────
-- garden_water as in 0076. After a sweet a filling lets a plant grow by two steps,
-- never past the last one, and a new one comes up a step further, but never
-- grown; beside a grown one two wild flowers open. In the answer also
--   twice   it has counted twice
create or replace function public.garden_water(p_charge uuid, p_zone integer, p_plot integer, p_plant bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_paint  public.garden_paint%rowtype;
  v_plant  public.garden_plants%rowtype;
  v_plot   public.garden_plots%rowtype;
  v_id     bigint;
  v_step   integer;
  v_first  boolean;
  v_seed   integer;
  v_kind   text;
  v_size   text;
  v_reason text;
  v_gave   text;
  v_max    integer;
  v_grow   boolean;            -- a sweet: this filling counts twice, as far as there is room for it
  v_twice  boolean := false;   -- and it has
  v_half   integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  -- Everybody's own row first: whoever sends the same pour twice waits here,
  -- and then finds it recorded.
  select * into v_paint from public.garden_paint g where g.user_id = v_uid for update;
  select w.plant_id, w.gave, w.twice into v_id, v_gave, v_twice from public.garden_waterings w where w.charge = p_charge and w.user_id = v_uid;
  if v_id is not null then
    return public.garden_state(v_uid)
      || jsonb_build_object('ok', true, 'plant', public.garden_plant_json(v_id), 'reason', null::text, 'gave', v_gave, 'twice', v_twice);
  end if;
  v_twice := false;
  v_grow := public.hall_power_now(v_uid, 'grow');

  if not public.garden_on() then
    v_reason := 'off';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  elsif v_paint.user_id is null or p_charge is distinct from v_paint.charge
        or cardinality(v_paint.works) < public.garden_need() then
    v_reason := 'paint';
  elsif (select count(*) from public.garden_waterings w
         where w.user_id = v_uid and w.created_at > now() - interval '24 hours') >= 100 then
    v_reason := 'error';

  elsif p_plant is not null then
    -- ("no key": garden_pick, in line before this, may just be writing down that
    -- it has been picked, which holds the plant's key.)
    select * into v_plant from public.garden_plants p where p.id = p_plant for no key update;
    if v_plant.id is null then
      v_reason := 'place';
    elsif v_plant.owner_id <> v_uid then
      v_reason := 'notmine';
    elsif v_plant.stage >= v_plant.max_stage then
      -- In line with garden_pick: nobody picks from it while it is being fed.
      perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
      if not public.garden_refill_on() then
        v_reason := 'grown';
      elsif coalesce((select g.n from public.garden_fruit_plants(v_uid) g where g.plant_id = v_plant.id), 0) > 0 then
        v_reason := 'ripe';
      else
        delete from public.garden_fruit_picks f where f.plant_id = v_plant.id;
        v_id := v_plant.id;
        v_gave := 'fruits';
      end if;
      -- Whatever became of its fruit: a wild flower in the next place round it,
      -- or two, each in the colours of one half of the pictures.
      if public.garden_tend_on() then
        v_reason := null;
        v_half := cardinality(v_paint.colors) / 2;
        for v_place in v_plant.tended .. v_plant.tended + case when v_grow then 1 else 0 end loop
          v_plant.posies[v_place % 12 + 1] := public.garden_posy(case
            when not v_grow or v_half < 2 then v_paint.colors
            when v_place = v_plant.tended then v_paint.colors[:v_half]
            else v_paint.colors[v_half + 1:] end);
        end loop;
        v_twice := v_grow;
        update public.garden_plants p set tended = p.tended + case when v_grow then 2 else 1 end, posies = v_plant.posies where p.id = v_plant.id;
        v_id := v_plant.id;
        v_gave := coalesce(v_gave, 'posy');
      end if;
    else
      v_twice := v_grow and v_plant.stage + 1 < v_plant.max_stage;
      v_step := v_plant.stage + case when v_twice then 2 else 1 end;
      update public.garden_plants p
         set stage = v_step,
             colors = (p.colors || v_paint.colors)[greatest(1, cardinality(p.colors) + cardinality(v_paint.colors) - 13):],
             grown_at = case when v_step >= p.max_stage then now() end
       where p.id = v_plant.id
      returning p.id into v_id;
      v_gave := 'step';
    end if;

  else
    select * into v_plot from public.garden_plots q where q.n = p_plot;
    v_first := not exists (select 1 from public.garden_plants p where p.owner_id = v_uid);
    if v_plot.n is null or p_zone is null or p_zone < 1 or p_zone > public.garden_zones()
       or (v_first and v_plot.size <> 'flower') then
      v_reason := 'place';
    else
      -- A first plant is a small flower: finished with the second filling.
      v_seed := floor(random() * 2147483647)::integer;
      v_kind := public.garden_pick_kind(
        case when v_plot.size <> 'flower' then array[v_plot.size] when v_first then array['small'] else array['small', 'large'] end,
        v_paint.colors, v_seed);
      select k.size into v_size from public.garden_kinds k where k.key = v_kind;
      v_max := round(case v_size
        when 'small' then public.hall_number('gardenStepsSmall', 2, 2, 12)
        when 'large' then public.hall_number('gardenStepsLarge', 3, 2, 12)
        when 'bush'  then public.hall_number('gardenStepsBush', 4, 2, 12)
        when 'tree'  then public.hall_number('gardenStepsTree', 5, 2, 12)
        else              public.hall_number('gardenStepsBig', 7, 2, 12)
      end)::integer;
      -- (Never grown at once: what it is stays a surprise until the next filling.)
      v_twice := v_grow and v_max > 2;
      v_step := case when v_twice then 2 else 1 end;
      insert into public.garden_plants (owner_id, zone, plot, x, z, kind, stage, max_stage, colors, seed)
      values (
        v_uid, p_zone, v_plot.n, v_plot.x, v_plot.z, v_kind, v_step, v_max,
        v_paint.colors[greatest(1, cardinality(v_paint.colors) - 13):], v_seed
      )
      on conflict (zone, plot) do nothing
      returning id into v_id;
      if v_id is null then
        v_reason := 'taken';
      else
        v_gave := 'plant';
      end if;
    end if;
  end if;

  if v_id is not null then
    -- Held while they are written down ("for key share"): an artwork that is
    -- being removed at this very moment is left out instead of failing the pour.
    -- (What is poured over a grown plant does not become part of it.)
    if v_gave in ('plant', 'step') then
      insert into public.garden_plant_works (plant_id, submission_id, step, n)
      select v_id, s.id, v_step, t.n
      from unnest(v_paint.works) with ordinality as t(id, n)
      join public.mosaic_submissions s on s.id = t.id
      for key share of s
      on conflict (plant_id, submission_id) do update set step = excluded.step, n = excluded.n;
    end if;
    insert into public.garden_waterings (charge, user_id, plant_id, gave, twice) values (v_paint.charge, v_uid, v_id, v_gave, v_twice);
    update public.garden_paint g set works = '{}', colors = '{}', charge = gen_random_uuid() where g.user_id = v_uid;
  end if;

  return public.garden_state(v_uid) || jsonb_build_object(
    'ok', v_id is not null,
    'plant', case when v_id is not null then public.garden_plant_json(v_id) end,
    'reason', v_reason,
    'gave', case when v_id is not null then v_gave end,
    'twice', v_id is not null and v_twice
  );
end;
$fn$;
revoke execute on function public.garden_water(uuid, integer, integer, bigint) from public, anon;
grant execute on function public.garden_water(uuid, integer, integer, bigint) to authenticated;

-- ── 8. Switch it on ─────────────────────────────────────────────────────
update public.site_settings
   set settings = settings || jsonb_build_object('hallTreatPowers', true), updated_at = now()
 where id = true and not (settings ? 'hallTreatPowers');
