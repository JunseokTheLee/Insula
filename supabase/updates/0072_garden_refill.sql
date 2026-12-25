-- area: hall
-- ko: 다 자란 내 식물에 물감을 주면 열매가 바로 다시 열리고, 나무 자리가 거의 차면 다음 정원 구역이 열림
-- en: Paint on a grown plant brings its fruits back at once; a new zone opens when the tree plots are nearly full
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on 0063_garden.sql (garden_zones and garden_water are defined again
-- here: if 0063 is ever run again, this file has to be run after it) and
-- 0069_garden_fruits.sql (garden_fruit_on, garden_fruit_plants).
--
-- WHY. Whoever had grown a plant to the end could do nothing with the next
-- filling but plant another one, so the plots of a zone went to a few busy
-- people. And a zone has 11 plots for trees among its 70: they were all gone
-- long before the next zone opened.
--
-- A GROWN PLANT takes a filling once its fruits have been picked: the next full
-- crop hangs there at once, instead of gardenFruitHours later. The plant looks
-- as it did, its colours and the artworks on its card stay. How many can be
-- picked within a day (gardenFruitDaily) is unchanged. While any fruit still
-- hangs there the paint is not taken ('ripe').
--
-- IT SWITCHES ITSELF ON: the site option gardenFruitRefill, unless an admin has
-- saved it before, "off" included. TO TAKE IT BACK: switch it off there. The
-- zones need no option; one in which somebody has planted stays.

-- ── 1. When the next zone opens ─────────────────────────────────────────
-- Up to the last zone with a plant in it, and one more once four fifths are
-- planted: of all its plots, or of its flower beds (a first plant can only go
-- into a bed), or of its plots for trees, small and big ones together. Worked
-- out on every reading rather than kept (see 0063).
create or replace function public.garden_zones()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select least(99, l.zone + case when exists (
    select 1
    from (
      select count(*) as plots, count(p.id) as taken,
             count(*) filter (where q.size = 'flower') as beds,
             count(p.id) filter (where q.size = 'flower') as beds_taken,
             count(*) filter (where q.size in ('tree', 'big')) as trees,
             count(p.id) filter (where q.size in ('tree', 'big')) as trees_taken
      from public.garden_plots q
      left join public.garden_plants p on p.zone = l.zone and p.plot = q.n
    ) c
    where c.taken * 5 >= c.plots * 4 or c.beds_taken * 5 >= c.beds * 4 or c.trees_taken * 5 >= c.trees * 4
  ) then 1 else 0 end)
  from (select coalesce(max(p.zone), 1) as zone from public.garden_plants p) l;
$fn$;
revoke execute on function public.garden_zones() from public, anon, authenticated;

-- ── 2. Paint on a grown plant ───────────────────────────────────────────
create or replace function public.garden_refill_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_fruit_on() and coalesce(
    (select (s.settings ->> 'gardenFruitRefill')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.garden_refill_on() from public, anon, authenticated;

-- garden_water as in 0063, with one more thing it can do and one more reason:
--   a plant of mine that is grown and has no fruit on it: ok, and it bears a
--   full crop again
--   'ripe'    there still is fruit on it, to be picked first
--   'grown'   only while the option, or the fruits altogether, are switched off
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
  v_fed    boolean := false;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  -- Everybody's own row first: whoever sends the same pour twice waits here,
  -- and then finds it recorded.
  select * into v_paint from public.garden_paint g where g.user_id = v_uid for update;
  select w.plant_id into v_id from public.garden_waterings w where w.charge = p_charge and w.user_id = v_uid;
  if v_id is not null then
    return public.garden_state(v_uid)
      || jsonb_build_object('ok', true, 'plant', public.garden_plant_json(v_id), 'reason', null::text);
  end if;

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
      if not public.garden_refill_on() then
        v_reason := 'grown';
      else
        -- In line with garden_pick: nobody picks from it while it is being fed.
        perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
        if coalesce((select g.n from public.garden_fruit_plants(v_uid) g where g.plant_id = v_plant.id), 0) > 0 then
          v_reason := 'ripe';
        else
          delete from public.garden_fruit_picks f where f.plant_id = v_plant.id;
          v_id := v_plant.id;
          v_fed := true;
        end if;
      end if;
    else
      update public.garden_plants p
         set stage = p.stage + 1,
             colors = (p.colors || v_paint.colors)[greatest(1, cardinality(p.colors) + cardinality(v_paint.colors) - 13):],
             grown_at = case when p.stage + 1 >= p.max_stage then now() end
       where p.id = v_plant.id
      returning p.id, p.stage into v_id, v_step;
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
      v_step := 1;
      insert into public.garden_plants (owner_id, zone, plot, x, z, kind, stage, max_stage, colors, seed)
      values (
        v_uid, p_zone, v_plot.n, v_plot.x, v_plot.z, v_kind, v_step,
        round(case v_size
          when 'small' then public.hall_number('gardenStepsSmall', 2, 2, 12)
          when 'large' then public.hall_number('gardenStepsLarge', 3, 2, 12)
          when 'bush'  then public.hall_number('gardenStepsBush', 4, 2, 12)
          when 'tree'  then public.hall_number('gardenStepsTree', 5, 2, 12)
          else              public.hall_number('gardenStepsBig', 7, 2, 12)
        end)::integer,
        v_paint.colors[greatest(1, cardinality(v_paint.colors) - 13):], v_seed
      )
      on conflict (zone, plot) do nothing
      returning id into v_id;
      if v_id is null then
        v_reason := 'taken';
      end if;
    end if;
  end if;

  if v_id is not null then
    -- Held while they are written down ("for key share"): an artwork that is
    -- being removed at this very moment is left out instead of failing the pour.
    -- (What only makes a grown plant bear again does not become part of it.)
    if not v_fed then
      insert into public.garden_plant_works (plant_id, submission_id, step, n)
      select v_id, s.id, v_step, t.n
      from unnest(v_paint.works) with ordinality as t(id, n)
      join public.mosaic_submissions s on s.id = t.id
      for key share of s
      on conflict (plant_id, submission_id) do update set step = excluded.step, n = excluded.n;
    end if;
    insert into public.garden_waterings (charge, user_id, plant_id) values (v_paint.charge, v_uid, v_id);
    update public.garden_paint g set works = '{}', colors = '{}', charge = gen_random_uuid() where g.user_id = v_uid;
  end if;

  return public.garden_state(v_uid) || jsonb_build_object(
    'ok', v_id is not null,
    'plant', case when v_id is not null then public.garden_plant_json(v_id) end,
    'reason', v_reason
  );
end;
$fn$;
revoke execute on function public.garden_water(uuid, integer, integer, bigint) from public, anon;
grant execute on function public.garden_water(uuid, integer, integer, bigint) to authenticated;

-- ── 3. Switch it on ─────────────────────────────────────────────────────
update public.site_settings
   set settings = settings || jsonb_build_object('gardenFruitRefill', true), updated_at = now()
 where id = true and not (settings ? 'gardenFruitRefill');
