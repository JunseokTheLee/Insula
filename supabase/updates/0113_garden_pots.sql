-- area: hall
-- ko: 키운 식물을 화분에 옮겨 담아 보관하고, 내 정원이나 우리의 정원에 다시 심기 — 최대 10개
-- en: Plants can be lifted into a pot, kept, and planted again in one's own yard or in Our Garden — up to 10
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that knows pots is up. Idempotent: running the whole file again
-- changes nothing that is there.
--
-- WHAT IT IS. Whoever has planted something may lift it into a pot: its place is
-- free again, for them (a yard needs room for a bench) or for anybody else, and
-- the plant waits in their box. From there it is planted again on a free place of
-- its size, in the garden or in their own yard, without paint. It stays what it
-- was: kind, steps, colours, seed, the pictures in it, how often it was tended,
-- its wild flowers, the day it was planted. Nobody can lift another's plant.
--
-- A POTTED PLANT IS A ROW WITHOUT A PLACE: zone and plot are null, potted_at says
-- since when. So whatever looks for plants by where they stand does not see it
-- and stays as it is: garden_zone(), village(), and unique (zone, plot). Defined
-- anew here are two functions that go by the owner, garden_mine() and
-- garden_fruit_plants(), which leave out what is in a pot; and garden_zones(): a
-- zone that has been open once stays open, whatever is lifted out of the ones
-- before it (garden_opened, §3).
--     AFTER RUNNING 0063_garden.sql, 0069_garden_fruits.sql, 0072_garden_refill.sql
--     OR 0093_village.sql AGAIN, RUN THIS FILE AGAIN.
--
-- NOTHING IS WON BY IT. In a pot a plant bears nothing and takes no paint (§2).
-- Fruit that hangs on it when it is lifted is gone, and planted again it begins
-- a whole wait anew: lifting never brings fruit earlier, only later. Points of
-- activity come from garden_waterings alone (0101), which nothing here writes.
-- The first plant of a member stays their first: one in a pot counts.
--
-- WHO WAITS FOR WHOM. garden_water locks my row of garden_paint, then the plant,
-- then stands in line 'hall'; garden_pick stands in that line, then touches the
-- plant. What is below does it as paint, line, plant: with the first of them it
-- cannot meet garden_water of the same member, with the second not garden_pick.
-- For a place that two want at once the unique key decides, as in garden_water.
--
-- IT SWITCHES ITSELF ON: the site option gardenPots, unless an admin has saved it
-- before. TO TAKE IT BACK: switch it off there. What is in a pot then stays in
-- it, unseen, until it is on again.

-- ── 1. Without a place ──────────────────────────────────────────────────
-- x and z stay those of its last place; nobody reads them (js/hall-garden-plan.js).
alter table public.garden_plants alter column zone drop not null;
alter table public.garden_plants alter column plot drop not null;
alter table public.garden_plants add column if not exists potted_at timestamptz;
alter table public.garden_plants drop constraint if exists garden_plants_potted_check;
alter table public.garden_plants add constraint garden_plants_potted_check
  check ((potted_at is null) = (zone is not null) and (zone is null) = (plot is null));

create or replace function public.garden_pots_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_on() and coalesce(
    (select (s.settings ->> 'gardenPots')::boolean from public.site_settings s where s.id = true), false);
$fn$;
revoke execute on function public.garden_pots_on() from public, anon, authenticated;

create or replace function public.garden_pots_max()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select round(public.hall_number('gardenPotsMax', 10, 1, 50))::integer;
$fn$;
revoke execute on function public.garden_pots_max() from public, anon, authenticated;

-- ── 2. In a pot it does not change ──────────────────────────────────────
-- garden_water finds a plant by its number. Refused here rather than there, so
-- that it holds whichever version of that function there is; the whole pour is
-- undone by it, and the paint is still in the can. The page never asks for it:
-- this is for a second tab that has not heard of the pot yet.
create or replace function public.garden_potted_rests()
returns trigger
language plpgsql
set search_path = public
as $fn$
begin
  raise exception 'plant % is in a pot', old.id using errcode = 'check_violation';
end;
$fn$;
revoke execute on function public.garden_potted_rests() from public, anon, authenticated;
drop trigger if exists garden_potted_rests on public.garden_plants;
create trigger garden_potted_rests
  before update of stage, colors, tended, posies, grown_at on public.garden_plants
  for each row when (old.potted_at is not null)
  execute function public.garden_potted_rests();

-- Where it only brings the fruit back (0072), garden_water does not touch the plant itself: so its receipt is refused as well.
create or replace function public.garden_potted_dry()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if exists (select 1 from public.garden_plants p where p.id = new.plant_id and p.potted_at is not null) then
    raise exception 'plant % is in a pot', new.plant_id using errcode = 'check_violation';
  end if;
  return new;
end;
$fn$;
revoke execute on function public.garden_potted_dry() from public, anon, authenticated;
drop trigger if exists garden_potted_dry on public.garden_waterings;
create trigger garden_potted_dry
  before insert on public.garden_waterings
  for each row execute function public.garden_potted_dry();

-- ── 3. What goes by the owner, and the zones that are open ──────────────
-- The most zones that were open when something was lifted: one row, written by garden_pot() only.
create table if not exists public.garden_opened (
  one   boolean primary key default true check (one),
  zones integer not null
);
alter table public.garden_opened enable row level security;
revoke all on public.garden_opened from anon, authenticated;

-- As in 0093, but never fewer than that.
create or replace function public.garden_zones()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select greatest(coalesce((select o.zones from public.garden_opened o), 1), least(99, l.zone + case when exists (
    select 1
    from (
      select count(*) as plots, count(p.id) as taken,
             count(*) filter (where q.size = 'flower') as beds,
             count(p.id) filter (where q.size = 'flower') as beds_taken,
             count(*) filter (where q.size in ('tree', 'big')) as trees,
             count(p.id) filter (where q.size in ('tree', 'big')) as trees_taken
      from public.garden_plots q
      left join public.garden_plants p on p.zone = l.zone and p.plot = q.n
      where q.n <= 100
    ) c
    where c.taken * 5 >= c.plots * 4 or c.beds_taken * 5 >= c.beds * 4 or c.trees_taken * 5 >= c.trees * 4
  ) then 1 else 0 end))
  from (select coalesce(max(p.zone), 1) as zone from public.garden_plants p where p.zone < 100) l;
$fn$;
revoke execute on function public.garden_zones() from public, anon, authenticated;

-- As in 0063: all of mine that stand somewhere.
create or replace function public.garden_mine()
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', m.id, 'zone', m.zone, 'plot', m.plot, 'kind', m.kind, 'stage', m.stage, 'max', m.max_stage) order by m.id desc),
         '[]'::jsonb)
  from (select p.* from public.garden_plants p where p.owner_id = auth.uid() and p.potted_at is null order by p.id desc limit 300) m;
$fn$;
revoke execute on function public.garden_mine() from public, anon;
grant execute on function public.garden_mine() to authenticated;

-- As in 0069: what bears, or will again, of what stands somewhere.
create or replace function public.garden_fruit_plants(p_user uuid)
returns table (plant_id bigint, zone integer, plot integer, crop integer, n integer, wait integer)
language sql
stable
security definer
set search_path = public
as $fn$
  select p.id, p.zone, p.plot, y.crop,
         case when f.plant_id is null or f.picked_at + h.time <= now() then y.crop else least(f.rest, y.crop) end,
         case when f.plant_id is null or f.picked_at + h.time <= now() then null
              else greatest(1, ceil(extract(epoch from f.picked_at + h.time - now())))::integer end
  from public.garden_plants p
  join public.garden_kinds k on k.key = p.kind
  cross join lateral (select case k.size when 'small' then 1 when 'large' then 2 when 'bush' then 2 when 'tree' then 3 else 5 end) as y(crop)
  cross join (select make_interval(hours => public.hall_number('gardenFruitHours', 24, 1, 720)::integer)) as h(time)
  left join public.garden_fruit_picks f on f.plant_id = p.id
  where p.owner_id = p_user and p.stage >= p.max_stage and p.potted_at is null;
$fn$;
revoke execute on function public.garden_fruit_plants(uuid) from public, anon, authenticated;

-- ── 4. The box ──────────────────────────────────────────────────────────
-- What every function below answers with:
--   pots   [the plant as from garden_plant_json, zone and plot null], the one lifted last first
--   max    so many there may be
--   first  nothing of mine grows anywhere or waits in a pot: what I plant next is a first plant again
create or replace function public.garden_pots_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'max', public.garden_pots_max(),
    'first', not exists (select 1 from public.garden_plants p where p.owner_id = p_user),
    'pots', (select coalesce(jsonb_agg(public.garden_plant_json(p.id) order by p.potted_at desc, p.id desc), '[]'::jsonb)
             from public.garden_plants p where p.owner_id = p_user and p.potted_at is not null));
$fn$;
revoke execute on function public.garden_pots_state(uuid) from public, anon, authenticated;

-- Why somebody may not, or null. 'off' | 'signin' (signing up is not finished)
create or replace function public.garden_pots_not(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  select case when not public.garden_pots_on() then 'off'
              when not exists (select 1 from public.profiles p where p.id = p_user and btrim(coalesce(p.username, '')) <> '') then 'signin' end;
$fn$;
revoke execute on function public.garden_pots_not(uuid) from public, anon, authenticated;

-- garden_pots() → { ok, …the box, reason }
create or replace function public.garden_pots()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := public.garden_pots_not(v_uid);
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;
  return public.garden_pots_state(v_uid) || jsonb_build_object('ok', true, 'reason', null::text);
end;
$fn$;
revoke execute on function public.garden_pots() from public, anon;
grant execute on function public.garden_pots() to authenticated;

-- garden_pot(plant) → { ok, …the box, reason }     lifts it
--   reason   'full' (the box is) | 'notmine' (nor is there such a plant) | 'off' | 'signin'
-- One that is in a pot already is ok: the answer to the first time was lost.
create or replace function public.garden_pot(p_plant bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_plant  public.garden_plants%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := public.garden_pots_not(v_uid);
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;

  perform 1 from public.garden_paint g where g.user_id = v_uid for update;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select * into v_plant from public.garden_plants p where p.id = p_plant and p.owner_id = v_uid for update;
  if v_plant.id is null then
    v_reason := 'notmine';
  elsif v_plant.potted_at is null then
    if (select count(*) from public.garden_plants p where p.owner_id = v_uid and p.potted_at is not null) >= public.garden_pots_max() then
      v_reason := 'full';
    else
      if v_plant.zone < 100 then
        insert into public.garden_opened as o (one, zones) values (true, public.garden_zones())
        on conflict (one) do update set zones = greatest(o.zones, excluded.zones);
      end if;
      update public.garden_plants p set zone = null, plot = null, potted_at = now() where p.id = v_plant.id;
    end if;
  end if;
  return public.garden_pots_state(v_uid) || jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.garden_pot(bigint) from public, anon;
grant execute on function public.garden_pot(bigint) to authenticated;

-- garden_replant(plant, zone, plot) → { ok, plant, …the box, reason }     plants it again
--   reason   'taken' (something stands there) | 'place' (not a place for it: no such zone, a yard that is
--            not mine, another size) | 'planted' (it stands somewhere else by now) | 'notmine' | 'off' | 'signin'
-- One that stands on that very place already is ok: the answer to the first time was lost.
create or replace function public.garden_replant(p_plant bigint, p_zone integer, p_plot integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_plant  public.garden_plants%rowtype;
  v_plot   public.garden_plots%rowtype;
  v_size   text;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := public.garden_pots_not(v_uid);
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'plant', null, 'reason', v_reason);
  end if;

  perform 1 from public.garden_paint g where g.user_id = v_uid for update;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select * into v_plant from public.garden_plants p where p.id = p_plant and p.owner_id = v_uid for update;
  select * into v_plot from public.garden_plots q where q.n = p_plot;
  select case when k.size in ('small', 'large') then 'flower' else k.size end into v_size from public.garden_kinds k where k.key = v_plant.kind;
  if v_plant.id is null then
    v_reason := 'notmine';
  elsif v_plant.potted_at is null then
    if v_plant.zone is distinct from p_zone or v_plant.plot is distinct from p_plot then
      v_reason := 'planted';
    end if;
  -- (Where one may plant: as garden_water has it.)
  elsif v_plot.n is null or p_zone is null or v_plot.size is distinct from v_size
     or (case when p_zone > 100 then not public.village_yard(v_uid, p_zone, p_plot)
             else p_zone < 1 or p_zone > public.garden_zones() or v_plot.n > 100 end) then
    v_reason := 'place';
  else
    begin
      update public.garden_plants p
         set zone = p_zone, plot = v_plot.n, x = v_plot.x, z = v_plot.z, potted_at = null
       where p.id = v_plant.id;
      if v_plant.stage >= v_plant.max_stage then
        insert into public.garden_fruit_picks as f (plant_id, picked_at, rest) values (v_plant.id, now(), 0)
        on conflict (plant_id) do update set picked_at = excluded.picked_at, rest = 0;
      end if;
    exception when unique_violation then
      v_reason := 'taken';
    end;
  end if;
  return public.garden_pots_state(v_uid) || jsonb_build_object(
    'ok', v_reason is null, 'plant', case when v_reason is null then public.garden_plant_json(v_plant.id) end, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.garden_replant(bigint, integer, integer) from public, anon;
grant execute on function public.garden_replant(bigint, integer, integer) to authenticated;

-- garden_pot_gone(plant) → { ok, …the box, reason }     away with it, for good
--   reason   'planted' (it is not in a pot) | 'notmine' | 'off' | 'signin'
-- One that is nowhere any more is ok: the answer to the first time was lost.
create or replace function public.garden_pot_gone(p_plant bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_plant  public.garden_plants%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := public.garden_pots_not(v_uid);
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;

  perform 1 from public.garden_paint g where g.user_id = v_uid for update;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  if exists (select 1 from public.garden_plants p where p.id = p_plant and p.owner_id <> v_uid) then
    v_reason := 'notmine';
  else
    select * into v_plant from public.garden_plants p where p.id = p_plant for update;
    if v_plant.id is not null and v_plant.potted_at is null then
      v_reason := 'planted';
    elsif v_plant.id is not null then
      delete from public.garden_plants p where p.id = v_plant.id;
    end if;
  end if;
  return public.garden_pots_state(v_uid) || jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.garden_pot_gone(bigint) from public, anon;
grant execute on function public.garden_pot_gone(bigint) to authenticated;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('gardenPots', true), updated_at = now()
 where id = true and not (settings ? 'gardenPots');
