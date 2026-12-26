-- area: hall
-- ko: 정원 가운데 왼쪽 큰 나무 자리(1번)를 2m 바깥으로 옮긴 좌표 맞추기 — 심긴 나무는 그대로 자기 자리에
-- en: The great tree's place by the middle of the garden (1) moved two metres outwards — what is planted there stays
-- irreversible: yes
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing.
--
-- Builds on 0063_garden.sql (garden_plots, garden_plants). If that one is ever
-- run again, run 0081, 0092 and this one after it.
--
-- NOTHING LOOKS DIFFERENT AFTER THIS. The page draws a plant where its plot is
-- in js/hall-garden-plan.js, by the plot's number; x and z of these two tables
-- are never sent to it, and no function asks for them. They are kept right for
-- whoever reads the tables: the page may be deployed before this is applied or
-- after it.
--
-- WHOSE PLANT IS WHERE DOES NOT CHANGE: no number, no size, no owner, no zone;
-- no row is added or removed. Marked irreversible because coordinates are
-- overwritten; the former one is in 0063_garden.sql: 1 (-5.5, 0.7).

-- As in the plan (node tools/garden-plots.js writes this row).
update public.garden_plots
   set x = -7.3, z = -0.2
 where n = 1 and size = 'big' and (x, z) is distinct from (-7.3, -0.2);

-- What grows on it already, in every zone: garden_water copied the place of
-- the plot when it was planted.
update public.garden_plants p
   set x = q.x, z = q.z
  from public.garden_plots q
 where q.n = p.plot and q.n = 1 and (p.x, p.z) is distinct from (q.x, q.z);
