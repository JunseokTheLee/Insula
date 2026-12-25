-- area: hall
-- ko: 다 자란 내 식물에 언제나 물감을 줄 수 있고, 줄 때마다 그 그림들 색의 작은 들꽃이 곁에 남음
-- en: A grown plant takes paint at any time, and every can leaves a small wild flower beside it in those pictures' colours
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on 0063_garden.sql (garden_plant_json is defined again here),
-- 0069_garden_fruits.sql and 0072_garden_refill.sql (garden_water is defined
-- again here): if 0063 or 0072 is ever run again, this file has to be run
-- after it.
--
-- WHY. 0072 let a grown plant take paint only once it had been picked, and only
-- the fruit came of it. Now it takes a filling whenever there is one, and
-- something always stays (js/hall-garden-plan.js, "TENDING"):
--
--     garden_plants.tended   how often it has been given paint since it was grown
--     garden_plants.posies   the wild flowers round it, 'rrggbb.rrggbb': petals and
--                            centre, two colours of the pictures of that filling. Pour
--                            number t is the flower in place (t - 1) % 12, so from the
--                            thirteenth on the oldest one gives way
--
-- The pebbles, the butterfly, the bird house and the petals that come with the
-- count are drawn by the page from "tended" alone. If the plant has been picked
-- bare it bears again as well, as in 0072 and with the option of 0072, whether
-- or not its owner may still pick today. The plant itself, its colours and the
-- artworks on its card stay as they are.
--
-- ONCE FOR ONE TICKET, as before. What a filling brought is kept with its
-- ticket (garden_waterings.gave), so that asking again after a lost answer is
-- answered the same.
--
-- IT SWITCHES ITSELF ON: the site option gardenTendEnabled, unless an admin has
-- saved it before, "off" included. TO TAKE IT BACK: switch it off there, and all
-- is as in 0072; the flowers are kept for when it is switched on again.

-- ── 1. What stays ───────────────────────────────────────────────────────
alter table public.garden_plants add column if not exists tended integer not null default 0;
alter table public.garden_plants add column if not exists posies text[] not null default '{}';
alter table public.garden_plants drop constraint if exists garden_plants_tended_check;
alter table public.garden_plants add constraint garden_plants_tended_check
  check (tended >= 0 and cardinality(posies) = least(tended, 12) and array_position(posies, null) is null
         and char_length(array_to_string(posies, ' ')) = greatest(0, cardinality(posies) * 14 - 1)
         and array_to_string(posies, ' ') ~ '^(([0-9a-f]{6}[.][0-9a-f]{6})( [0-9a-f]{6}[.][0-9a-f]{6})*)?$');

-- 'plant', 'step', 'fruits' or 'posy'; null for those from before this file.
alter table public.garden_waterings add column if not exists gave text;

-- ── 2. Small helpers, for the functions below only ──────────────────────
-- A missing key is a no, as for the garden itself.
create or replace function public.garden_tend_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(
    (select (s.settings ->> 'gardenTendEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.garden_tend_on() from public, anon, authenticated;

-- A flower out of a filling's colours, 'petals.centre': the petals have the
-- liveliest of them, the centre the one that differs most from it. If they are
-- all but the same, the centre is made lighter, or darker below light petals.
create or replace function public.garden_posy(p_colors text[])
returns text
language sql
immutable
set search_path = public
as $fn$
  with rgb as (
    select t.n, get_byte(t.b, 0) as r, get_byte(t.b, 1) as g, get_byte(t.b, 2) as b
    from (select u.n, decode(substr(u.c, 2), 'hex') as b
          from unnest(p_colors) with ordinality as u(c, n) where u.c ~ '^#[0-9a-fA-F]{6}$') t
  ), petals as (
    select * from rgb order by greatest(r, g, b) - least(r, g, b) desc, n limit 1
  ), other as (
    select c.r, c.g, c.b, (c.r - p.r) ^ 2 + (c.g - p.g) ^ 2 + (c.b - p.b) ^ 2 as off
    from rgb c, petals p order by off desc, c.n limit 1
  ), pair as (
    select p.r, p.g, p.b,
           case when o.off >= 3600 then o.r when p.r + p.g + p.b < 480 then p.r + (255 - p.r) * 7 / 10 else p.r / 2 end as r2,
           case when o.off >= 3600 then o.g when p.r + p.g + p.b < 480 then p.g + (255 - p.g) * 7 / 10 else p.g / 2 end as g2,
           case when o.off >= 3600 then o.b when p.r + p.g + p.b < 480 then p.b + (255 - p.b) * 7 / 10 else p.b / 2 end as b2
    from petals p, other o
  )
  select coalesce((select lpad(to_hex(r * 65536 + g * 256 + b), 6, '0') || '.' || lpad(to_hex(r2 * 65536 + g2 * 256 + b2), 6, '0') from pair),
                  'f6c6d4.f2c14e');
$fn$;
revoke execute on function public.garden_posy(text[]) from public, anon, authenticated;

-- As in 0063, with tended and posies. Left out while there are none: a zone is
-- read with all of its plants, and most of them are still growing.
create or replace function public.garden_plant_json(p_id bigint)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'id',     p.id,
    'zone',   p.zone,
    'plot',   p.plot,
    'kind',   p.kind,
    'stage',  p.stage,
    'max',    p.max_stage,
    'colors', to_jsonb(p.colors),
    'seed',   p.seed,
    'mine',   coalesce(p.owner_id = auth.uid(), false),
    'owner',  jsonb_build_object('id', o.id, 'username', nullif(btrim(o.username), ''), 'name_en', o.name_en),
    'count',  (select count(*) from public.garden_plant_works w where w.plant_id = p.id)
  ) || case when p.tended > 0 then jsonb_build_object('tended', p.tended, 'posies', to_jsonb(p.posies)) else '{}'::jsonb end
  from public.garden_plants p
  -- Only whom I have blocked myself is nameless: a missing name must not tell anybody that they have been blocked.
  left join public.profiles o on o.id = p.owner_id
    and not exists (select 1 from public.user_blocks b where b.blocker_id = auth.uid() and b.blocked_id = p.owner_id)
  where p.id = p_id;
$fn$;
revoke execute on function public.garden_plant_json(bigint) from public, anon, authenticated;

-- ── 3. Pouring ──────────────────────────────────────────────────────────
-- garden_water as in 0072. While gardenTendEnabled is on, a grown plant of mine
-- takes every filling: 'ripe' and 'grown' are not answered then. In the answer
-- also
--   gave   'plant' (a new one) | 'step' (it grew) | 'fruits' (it bears again, and
--          a flower if the option is on) | 'posy' (a flower); null when not ok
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
  v_place  integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  -- Everybody's own row first: whoever sends the same pour twice waits here,
  -- and then finds it recorded.
  select * into v_paint from public.garden_paint g where g.user_id = v_uid for update;
  select w.plant_id, w.gave into v_id, v_gave from public.garden_waterings w where w.charge = p_charge and w.user_id = v_uid;
  if v_id is not null then
    return public.garden_state(v_uid)
      || jsonb_build_object('ok', true, 'plant', public.garden_plant_json(v_id), 'reason', null::text, 'gave', v_gave);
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
      -- Whatever became of its fruit: a wild flower in the next place round it.
      if public.garden_tend_on() then
        v_reason := null;
        v_place := v_plant.tended % 12 + 1;
        v_plant.posies[v_place] := public.garden_posy(v_paint.colors);
        update public.garden_plants p set tended = p.tended + 1, posies = v_plant.posies where p.id = v_plant.id;
        v_id := v_plant.id;
        v_gave := coalesce(v_gave, 'posy');
      end if;
    else
      update public.garden_plants p
         set stage = p.stage + 1,
             colors = (p.colors || v_paint.colors)[greatest(1, cardinality(p.colors) + cardinality(v_paint.colors) - 13):],
             grown_at = case when p.stage + 1 >= p.max_stage then now() end
       where p.id = v_plant.id
      returning p.id, p.stage into v_id, v_step;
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
    insert into public.garden_waterings (charge, user_id, plant_id, gave) values (v_paint.charge, v_uid, v_id, v_gave);
    update public.garden_paint g set works = '{}', colors = '{}', charge = gen_random_uuid() where g.user_id = v_uid;
  end if;

  return public.garden_state(v_uid) || jsonb_build_object(
    'ok', v_id is not null,
    'plant', case when v_id is not null then public.garden_plant_json(v_id) end,
    'reason', v_reason,
    'gave', case when v_id is not null then v_gave end
  );
end;
$fn$;
revoke execute on function public.garden_water(uuid, integer, integer, bigint) from public, anon;
grant execute on function public.garden_water(uuid, integer, integer, bigint) to authenticated;

-- ── 4. What has been poured since 0072 ──────────────────────────────────
-- Grown plants that have been given paint already get their flowers for it. What
-- those pictures looked like is no longer known, so the flowers have colours of
-- the plant. Only where nothing has been counted yet: never twice.
update public.garden_plants p
   set tended = c.n,
       posies = (select array_agg(public.garden_posy(array[
                   p.colors[t % cardinality(p.colors) + 1], p.colors[(t + 1) % cardinality(p.colors) + 1],
                   p.colors[(t * 2 + 3) % cardinality(p.colors) + 1]]) order by t)
                 from generate_series(0, least(c.n, 12) - 1) as t)
  from (select w.plant_id, count(*)::integer as n
        from public.garden_waterings w join public.garden_plants g on g.id = w.plant_id
        where g.grown_at is not null and w.created_at > g.grown_at
        group by w.plant_id) c
 where p.id = c.plant_id and p.tended = 0 and p.stage >= p.max_stage and cardinality(p.colors) > 0;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
update public.site_settings
   set settings = settings || jsonb_build_object('gardenTendEnabled', true), updated_at = now()
 where id = true and not (settings ? 'gardenTendEnabled');
