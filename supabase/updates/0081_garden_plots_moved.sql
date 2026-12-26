-- area: hall
-- ko: 정원 입구 앞을 트기 위해 옮긴 심을 자리 3곳(4·10·13번)의 좌표 맞추기 — 심긴 식물은 그대로 자기 자리에
-- en: Three places to plant (4, 10, 13) moved out of the view from the garden's entrance — what is planted there stays
-- irreversible: yes
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing.
--
-- Builds on 0063_garden.sql (garden_plots, garden_plants).
--
-- NOTHING LOOKS DIFFERENT AFTER THIS. The page draws a plant where its plot is
-- in js/hall-garden-plan.js, by the plot's number; x and z of these two tables
-- are never sent to it, and no function asks for them. They are kept right for
-- whoever reads the tables: the page may be deployed before this is applied or
-- after it.
--
-- WHOSE PLANT IS WHERE DOES NOT CHANGE: no number, no size, no owner, no zone;
-- no row is added or removed. Marked irreversible because coordinates are
-- overwritten; the former ones are in 0063_garden.sql:
--   4 (3.34, 4.89), 10 (-2.83, 10.7), 13 (3.31, 10.78).

-- As in the plan (node tools/garden-plots.js writes these rows).
update public.garden_plots q
   set x = m.x, z = m.z
  from (values (4, 'tree', 6, -0.2), (10, 'tree', -11.8, 5.2), (13, 'bush', 10.6, 12.4)) as m(n, size, x, z)
 where q.n = m.n and q.size = m.size and (q.x, q.z) is distinct from (m.x, m.z);

-- What grows on them already, in every zone: garden_water copied the place of
-- the plot when it was planted.
update public.garden_plants p
   set x = q.x, z = q.z
  from public.garden_plots q
 where q.n = p.plot and q.n in (4, 10, 13) and (p.x, p.z) is distinct from (q.x, q.z);
