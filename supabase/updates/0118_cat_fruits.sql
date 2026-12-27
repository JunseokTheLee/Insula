-- area: hall
-- ko: 반려고양이의 열매 따 오기 — 함께 나가면 하루 한 번, 내 식물에 익은 그림열매를 1~3개 물어다 줌
-- en: One's cat fetches fruit — out together, once a day it brings one to three ripe picture fruits from one's own plants
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0117_cat_hungry.sql and after the page that shows it is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- WHAT IT IS. Once a day (a day in Korea) a cat that is out with its owner goes
-- to a plant of theirs by itself and comes back with ripe fruit. NOTHING IS MADE
-- HERE: it picks what hangs there already, for its owner, by the rules of
-- garden_pick (0069): what it leaves on a plant stays there (rest), the clock of
-- the next crop starts as it does by hand, and it counts for the same daily
-- gardenFruitDaily. In the ledger it says 'pick' like any other, for that is what
-- garden_fruit_state counts by; so fruit_flow_kind (0114) need not know of it.
--
-- HOW MANY: 1 as soon as they live together, 2 with 5 tricks, 3 with 10
-- (FRUITS in js/hall-cat-plan.js says the same: change both).
--
--   cat_fruits(ticket, plant) → { ok, got: [{ id, n }], sum, reason } and all of garden_fruit_state
--     plant    the one it has gone to: from there first, then from others in the same zone, then from
--              anywhere. Only an order: one that is not mine changes nothing
--     'done'   it has been today · 'none' nothing is ripe · 'many' I have picked my day's share: neither uses up the day
--     'busy'   it is not out · 'kind' | 'trust' | 'room'  it does not live with me · 'signin' | 'off' | 'error' (no ticket)
--   Asked by js/hall-garden-fruits.js (fetched), for js/hall-cat-fruits.js. A
--   ticket is a uuid as in 0069: handed in again it repeats its answer.
--
-- It builds on 0069, 0075 and 0113 (garden_fruit_on, garden_fruit_plants,
-- garden_fruit_state, garden_fruit_picks, fruit_tickets, fruit_change), 0095 and
-- 0096 (cat_begin, cat_home, cat_may, cat_day, cat_tricks), and DEFINES NOTHING
-- AGAIN that is there already.
--
-- IT SWITCHES ITSELF ON: the site option catFruits, unless an admin has saved it
-- before, "off" included. TO TAKE IT BACK: switch it off there.

-- ── 1. The day it last brought some ─────────────────────────────────────
alter table public.cat_friends add column if not exists fruits_on date;

-- ── 2. It has been to my plants ─────────────────────────────────────────
create or replace function public.cat_fruits(p_ticket uuid, p_plant bigint default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_answer  jsonb;
  v_tricks  integer;
  v_most    integer;
  v_left    integer;
  v_take    integer;
  v_zone    integer;
  v_sum     integer := 0;
  v_got     jsonb := '[]'::jsonb;
  v_ripe    boolean := false;
  r         record;
begin
  -- (One after the other for the same visitor, in the line garden_pick stands in, too.)
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not (public.cat_may('catFruits') and public.garden_fruit_on()) then
    v_reason := 'off';
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'got', v_got, 'sum', 0, 'reason', v_reason);
  end if;

  select t.answer into v_answer from public.fruit_tickets t where t.user_id = v_uid and t.ticket = p_ticket;
  if v_answer is not null then
    return public.garden_fruit_state(v_uid) || v_answer;
  end if;

  if p_ticket is null then
    v_reason := 'error';
  else
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null then
    select case when f.out_at is null then 'busy' when f.fruits_on >= public.cat_day() then 'done' end,
           (select count(*) from public.cat_tricks() t where t.care <= f.care)
      into v_reason, v_tricks
      from public.cat_friends f where f.owner_id = v_uid;
  end if;

  if v_reason is null then
    v_most := case when v_tricks >= 10 then 3 when v_tricks >= 5 then 2 else 1 end;
    v_left := (public.garden_fruit_state(v_uid) ->> 'left')::integer;
    v_zone := (select g.zone from public.garden_fruit_plants(v_uid) g where g.plant_id = p_plant);
    for r in
      select g.* from public.garden_fruit_plants(v_uid) g
      where g.n > 0
      order by (g.plant_id is not distinct from p_plant) desc, (g.zone is not distinct from v_zone) desc, g.zone, g.plot, g.plant_id
    loop
      v_ripe := true;
      if least(v_left, v_most) < 1 then
        exit;
      end if;
      v_take := least(r.n, v_left, v_most);
      -- As in garden_pick (0069): the rest of a crop does not start the clock again.
      insert into public.garden_fruit_picks as f (plant_id, picked_at, rest) values (r.plant_id, now(), r.n - v_take)
      on conflict (plant_id) do update
         set rest = excluded.rest,
             picked_at = case when r.wait is null then excluded.picked_at else f.picked_at end;
      v_left := v_left - v_take;
      v_most := v_most - v_take;
      v_sum := v_sum + v_take;
      v_got := v_got || jsonb_build_object('id', r.plant_id, 'n', v_take);
    end loop;
    if v_sum = 0 then
      v_reason := case when v_ripe then 'many' else 'none' end;
    end if;
  end if;

  v_answer := jsonb_build_object('ok', v_sum > 0, 'got', v_got, 'sum', v_sum, 'reason', v_reason);
  if v_sum > 0 then
    perform public.fruit_change(v_uid, v_sum, 'pick');
    update public.cat_friends f set fruits_on = public.cat_day() where f.owner_id = v_uid;
    delete from public.fruit_tickets t where t.user_id = v_uid and t.at < now() - interval '2 days';
    insert into public.fruit_tickets (user_id, ticket, answer) values (v_uid, p_ticket, v_answer);
  end if;
  return public.garden_fruit_state(v_uid) || v_answer;
end;
$fn$;
revoke execute on function public.cat_fruits(uuid, bigint) from public, anon;
grant execute on function public.cat_fruits(uuid, bigint) to authenticated;

-- ── 3. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('catFruits', true), updated_at = now()
 where id = true and not (settings ? 'catFruits');
