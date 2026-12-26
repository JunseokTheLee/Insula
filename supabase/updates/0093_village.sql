-- area: hall
-- ko: 아뜰리에 마을 — 회원마다 정해진 자리의 작은 집과 그 앞의 개인 정원(이미 아뜰리에가 있는 회원은 집터 자동 배정)
-- en: The ateliers' village — a small house in a fixed place for every member, with a garden of their own before it
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- What the village is, and which numbers mean what: js/hall-village-plan.js.
-- Asked by js/hall-garden-data.js. In short: village v is zone 100 + v of the
-- garden, with ten lots; the yard of lot n has the plots 101 + (n - 1) * 6 to
-- 106 + (n - 1) * 6, the same numbers in every village. What grows there are
-- plants of the garden like all others.
--
-- Builds on 0063 (garden), 0070, 0078, 0082 and 0085 (ateliers, who may come
-- in, who wants to be listed). Five things are defined again here, each as it
-- is in the file named, but for what is said beside it. THIS FILE HAS THE
-- NEWEST OF THEM; if one of those files is ever run again, this one has to be
-- run after it:
--   garden_zones        0072_garden_refill.sql    counts the garden's own zones and plots only
--   garden_zone         0063_garden.sql           also says how many villages there are and which lot is mine
--   garden_plant_json   0076_garden_tend.sql      no name in the yard of a house that is shut
--   garden_water        0089_snack_powers.sql     planting in a village: only in my own yard
--   the two policies of the live channels    0070_atelier.sql    and the villages
-- garden_plant, garden_card, garden_mine, garden_pick and garden_fruits need no
-- change: they go by the plant, or by a zone's number.
--
-- A LOT IS FOR GOOD. Nobody moves; it is free again only when the account is
-- removed ("on delete cascade", and the plants in the yard go with it). Two
-- people who want the same one at the same moment wait for each other in
-- village_settle, and unique (village, lot) stands behind that.
--
-- WHO IS TOLD WHAT. The name on a house is given to those who may go in right
-- now (atelier_may), and only if its owner has not taken the atelier off the
-- list (0082). To everybody else the house is 'shut', without a name and
-- without a reason: blocked, not opened to them, not opened to anybody, no
-- atelier yet and not listed all look the same. The plants in its yard have no
-- name on their card then, either.
--
-- WHO LIVES THERE FROM THE START (§7): everybody who has an atelier when this
-- file is applied, the oldest first. Whoever has none yet chooses a lot.
--
-- IT SWITCHES ITSELF ON: the site option villageEnabled, unless an admin has
-- saved it before, "off" included. gardenEnabled and atelierEnabled have to be
-- on as well. TO TAKE IT BACK: switch it off there. The garden is then as it
-- was; lots and plants are kept for when it is switched on again.

-- ── 1. Places ───────────────────────────────────────────────────────────
-- Those of js/hall-village-plan.js, written by tools/garden-plots.js.
insert into public.garden_plots (n, size, x, z) values
  (101, 'flower', -12.93, 8.11), (102, 'flower', -13.21, 9.03), (103, 'flower', -15.64, 7.27),
  (104, 'flower', -15.92, 8.19), (105, 'bush', -13.54, 10.1), (106, 'tree', -16.31, 9.16),
  (107, 'flower', -7.25, 9.51), (108, 'flower', -7.34, 10.46), (109, 'flower', -10.07, 9.23),
  (110, 'flower', -10.17, 10.18), (111, 'bush', -7.46, 11.58), (112, 'tree', -10.35, 11.21),
  (113, 'flower', -1.54, 10), (114, 'flower', -1.56, 10.96), (115, 'flower', -4.38, 9.94),
  (116, 'flower', -4.4, 10.9), (117, 'bush', -1.58, 12.08), (118, 'tree', -4.5, 11.94),
  (119, 'flower', 4.38, 9.94), (120, 'flower', 4.4, 10.9), (121, 'flower', 1.54, 10),
  (122, 'flower', 1.56, 10.96), (123, 'bush', 4.42, 12.02), (124, 'tree', 1.5, 12),
  (125, 'flower', 10.07, 9.23), (126, 'flower', 10.17, 10.18), (127, 'flower', 7.25, 9.51),
  (128, 'flower', 7.34, 10.46), (129, 'bush', 10.28, 11.29), (130, 'tree', 7.37, 11.51),
  (131, 'flower', 15.64, 7.27), (132, 'flower', 15.92, 8.19), (133, 'flower', 12.93, 8.11),
  (134, 'flower', 13.21, 9.03), (135, 'bush', 16.25, 9.26), (136, 'tree', 13.44, 10.05),
  (137, 'flower', 12.49, -6.66), (138, 'flower', 12.73, -7.59), (139, 'flower', 15.23, -5.93),
  (140, 'flower', 15.48, -6.86), (141, 'bush', 13.02, -8.67), (142, 'tree', 15.82, -7.85),
  (143, 'flower', 6.53, -7.83), (144, 'flower', 6.61, -8.79), (145, 'flower', 9.37, -7.6),
  (146, 'flower', 9.44, -8.56), (147, 'bush', 6.7, -9.9), (148, 'tree', 9.6, -9.59),
  (149, 'flower', -9.37, -7.6), (150, 'flower', -9.44, -8.56), (151, 'flower', -6.53, -7.83),
  (152, 'flower', -6.61, -8.79), (153, 'bush', -9.53, -9.68), (154, 'tree', -6.61, -9.83),
  (155, 'flower', -15.23, -5.93), (156, 'flower', -15.48, -6.86), (157, 'flower', -12.49, -6.66),
  (158, 'flower', -12.73, -7.59), (159, 'bush', -15.77, -7.94), (160, 'tree', -12.92, -8.62)
on conflict (n) do update set size = excluded.size, x = excluded.x, z = excluded.z;

alter table public.garden_plants drop constraint if exists garden_plants_zone_check;
alter table public.garden_plants add constraint garden_plants_zone_check check (zone between 1 and 199 and (zone > 100) = (plot > 100));

create table if not exists public.village_lots (
  owner_id  uuid primary key references auth.users(id) on delete cascade,
  village   integer not null check (village between 1 and 99),
  lot       integer not null check (lot between 1 and 10),
  at        timestamptz not null default now(),
  constraint village_lots_place_key unique (village, lot)
);
alter table public.village_lots enable row level security;
revoke all on public.village_lots from anon, authenticated;

-- ── 2. Small helpers, for the functions below only ──────────────────────
-- A missing key is a no.
create or replace function public.village_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.garden_on() and public.atelier_on() and coalesce(
    (select (s.settings ->> 'villageEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.village_on() from public, anon, authenticated;

-- How many villages there are: up to the last one somebody lives in, and one
-- more once that is full.
create or replace function public.village_count()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select least(99, l.village + case when (select count(*) from public.village_lots v where v.village = l.village) >= 10 then 1 else 0 end)
  from (select coalesce(max(v.village), 1) as village from public.village_lots v) l;
$fn$;
revoke execute on function public.village_count() from public, anon, authenticated;

-- { village, lot } where this member lives, or null.
create or replace function public.village_home(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('village', v.village, 'lot', v.lot) from public.village_lots v where v.owner_id = p_user;
$fn$;
revoke execute on function public.village_home(uuid) from public, anon, authenticated;

create or replace function public.village_brief(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('villages', public.village_count(), 'mine', public.village_home(p_user));
$fn$;
revoke execute on function public.village_brief(uuid) from public, anon, authenticated;

-- May this visitor (null: a guest) go into that house, and know whose it is?
create or replace function public.village_open(p_owner uuid, p_visitor uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.atelier_may(p_owner, p_visitor) and exists (
    select 1 from public.ateliers a
    join public.profiles p on p.id = a.owner_id and btrim(coalesce(p.username, '')) <> ''
    where a.owner_id = p_owner and a.listed is distinct from false);
$fn$;
revoke execute on function public.village_open(uuid, uuid) from public, anon, authenticated;

-- Is that place in this member's own yard?
create or replace function public.village_yard(p_user uuid, p_zone integer, p_plot integer)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.village_on() and exists (
    select 1 from public.village_lots v
    where v.owner_id = p_user and v.village = p_zone - 100 and p_plot between 101 + (v.lot - 1) * 6 and 106 + (v.lot - 1) * 6);
$fn$;
revoke execute on function public.village_yard(uuid, integer, integer) from public, anon, authenticated;

-- ── 3. The garden, beside it ────────────────────────────────────────────
-- When the next zone of the garden opens has nothing to do with the villages.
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
      where q.n <= 100
    ) c
    where c.taken * 5 >= c.plots * 4 or c.beds_taken * 5 >= c.beds * 4 or c.trees_taken * 5 >= c.trees * 4
  ) then 1 else 0 end)
  from (select coalesce(max(p.zone), 1) as zone from public.garden_plants p where p.zone < 100) l;
$fn$;
revoke execute on function public.garden_zones() from public, anon, authenticated;

-- As in 0063. While there is a village, also
--   village   { villages, mine }: so that whoever comes through the garden need not ask for it
create or replace function public.garden_zone(p_zone integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_zones integer := public.garden_zones();
  v_more  jsonb := case when public.village_on() then jsonb_build_object('village', public.village_brief(auth.uid())) else '{}'::jsonb end;
begin
  if p_zone is null or p_zone < 1 or p_zone > v_zones then
    return jsonb_build_object('ok', false, 'zone', p_zone, 'zones', v_zones, 'plants', '[]'::jsonb, 'reason', 'place') || v_more;
  end if;
  return jsonb_build_object(
    'ok', true, 'zone', p_zone, 'zones', v_zones,
    'plants', coalesce(
      (select jsonb_agg(public.garden_plant_json(p.id) order by p.plot) from public.garden_plants p where p.zone = p_zone),
      '[]'::jsonb),
    'reason', null::text
  ) || v_more;
end;
$fn$;
revoke execute on function public.garden_zone(integer) from public;
grant execute on function public.garden_zone(integer) to anon, authenticated;

-- As in 0076.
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
    -- In a yard of the village: nobody's name where the house does not tell it either.
    and case when p.zone < 100 or p.owner_id = auth.uid() then true else public.village_open(p.owner_id, auth.uid()) end
  where p.id = p_id;
$fn$;
revoke execute on function public.garden_plant_json(bigint) from public, anon, authenticated;

-- As in 0089.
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
    -- (Above 100 are the villages: there only in my own yard.)
    if v_plot.n is null or p_zone is null
       or (case when p_zone > 100 then not public.village_yard(v_uid, p_zone, p_plot)
               else p_zone < 1 or p_zone > public.garden_zones() or v_plot.n > 100 end)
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

-- ── 4. A village, for everybody ─────────────────────────────────────────
-- village(v) → { ok, village, villages, zones, lots, mine, plants, reason }
--   villages  how many there are · zones: how many zones the garden has
--   lots      the ten of them, in order: { lot, state, person }
--             state   'mine' | 'open' (I may go in now) | 'shut' | 'free'
--             person  { id, username, name_en, avatar } with 'open' and 'mine', else null
--   mine      { village, lot } | null
--   plants    all that grow there, as from garden_zone
--   reason    'place' (there is no such village) | 'off'
-- village(null) says only how many there are, and which lot is mine.
create or replace function public.village(p_village integer default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_brief jsonb;
begin
  if not public.village_on() then
    return jsonb_build_object('ok', false, 'village', p_village, 'villages', 0, 'lots', '[]'::jsonb, 'mine', null, 'plants', '[]'::jsonb, 'reason', 'off');
  end if;
  v_brief := public.village_brief(v_uid) || jsonb_build_object('village', p_village, 'zones', public.garden_zones(), 'lots', '[]'::jsonb, 'plants', '[]'::jsonb);
  if p_village is null then
    return v_brief || jsonb_build_object('ok', true, 'reason', null);
  elsif p_village < 1 or p_village > (v_brief ->> 'villages')::integer then
    return v_brief || jsonb_build_object('ok', false, 'reason', 'place');
  end if;
  return v_brief || jsonb_build_object(
    'ok', true,
    'lots', (
      select jsonb_agg(jsonb_build_object(
               'lot', l.lot, 'state', l.state,
               'person', case when l.state in ('mine', 'open') then
                 (select public.atelier_person(p.id) || jsonb_build_object('avatar', nullif(btrim(p.avatar_url), '')) from public.profiles p where p.id = l.owner_id) end)
             order by l.lot)
      from (
        select g.lot, v.owner_id,
               case when v.owner_id is null then 'free' when v.owner_id = v_uid then 'mine'
                    when public.village_open(v.owner_id, v_uid) then 'open' else 'shut' end as state
        from generate_series(1, 10) as g(lot)
        left join public.village_lots v on v.village = p_village and v.lot = g.lot
      ) l
    ),
    'plants', coalesce(
      (select jsonb_agg(public.garden_plant_json(p.id) order by p.plot) from public.garden_plants p where p.zone = 100 + p_village),
      '[]'::jsonb),
    'reason', null
  );
end;
$fn$;
revoke execute on function public.village(integer) from public;
grant execute on function public.village(integer) to anon, authenticated;

-- ── 5. Choosing a lot ───────────────────────────────────────────────────
-- village_settle(v, n) → { ok, mine, reason }
--   mine     { village, lot } | null: also when I had one already
--   reason   'signin' (signing up is not finished) | 'has' (I have another one) | 'taken' | 'place' | 'off'
-- The lot I have already is ok: true: the answer to the first time was lost.
create or replace function public.village_settle(p_village integer, p_lot integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_mine   jsonb;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.village_on() then
    v_reason := 'off';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  else
    -- One after the other, whoever it is: what is free, and how many villages
    -- there are, has to be true still when the lot is written down.
    perform pg_advisory_xact_lock(hashtext('village'));
    v_mine := public.village_home(v_uid);
    if v_mine is not null then
      if v_mine is distinct from jsonb_build_object('village', p_village, 'lot', p_lot) then
        v_reason := 'has';
      end if;
    elsif p_village is null or p_lot is null or p_village not between 1 and public.village_count() or p_lot not between 1 and 10 then
      v_reason := 'place';
    else
      insert into public.village_lots (owner_id, village, lot) values (v_uid, p_village, p_lot)
      on conflict (village, lot) do nothing;
      if not found then
        v_reason := 'taken';
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'mine', public.village_home(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.village_settle(integer, integer) from public, anon;
grant execute on function public.village_settle(integer, integer) to authenticated;

-- ── 6. Seeing each other there ──────────────────────────────────────────
-- As in 0070_atelier.sql §8 (read there and in supabase_hall.sql §9 before
-- changing them; above all, no 'persistence'), with the villages beside the
-- garden: 'hall:village:<copy>', 'hall:village-2:<copy>', …
drop policy if exists "Members hear the others in a hall room" on realtime.messages;
create policy "Members hear the others in a hall room"
  on realtime.messages for select
  to authenticated
  using (
    ((select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
     or ((select realtime.topic()) ~ '^hall:garden(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true), false))
     or ((select realtime.topic()) ~ '^hall:village(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'villageEnabled')::boolean and (s.settings ->> 'gardenEnabled')::boolean
                              and (s.settings ->> 'atelierEnabled')::boolean from public.site_settings s where s.id = true), false))
     or (select public.atelier_may_join(realtime.topic())))
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );

drop policy if exists "Members are heard in a hall room" on realtime.messages;
create policy "Members are heard in a hall room"
  on realtime.messages for insert
  to authenticated
  with check (
    ((select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
     or ((select realtime.topic()) ~ '^hall:garden(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true), false))
     or ((select realtime.topic()) ~ '^hall:village(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'villageEnabled')::boolean and (s.settings ->> 'gardenEnabled')::boolean
                              and (s.settings ->> 'atelierEnabled')::boolean from public.site_settings s where s.id = true), false))
     or (select public.atelier_may_join(realtime.topic())))
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );

-- ── 7. The first ones to live there ─────────────────────────────────────
-- The day of the first visit is when an atelier began; one that was opened, or
-- from which a letter was sent, without going in has only the day it was last
-- changed. Only while nobody lives here: whoever comes later chooses.
select pg_advisory_xact_lock(hashtext('village'));
insert into public.village_lots (owner_id, village, lot)
select r.owner_id, (r.n - 1) / 10 + 1, (r.n - 1) % 10 + 1
from (
  select a.owner_id, row_number() over (order by coalesce(a.welcomed_at, a.updated_at), a.owner_id)::integer as n
  from public.ateliers a
  join public.profiles p on p.id = a.owner_id and btrim(coalesce(p.username, '')) <> ''
) r
where r.n <= 990 and not exists (select 1 from public.village_lots)
on conflict do nothing;

-- ── 8. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('villageEnabled', true), updated_at = now()
 where id = true and not (settings ? 'villageEnabled');
