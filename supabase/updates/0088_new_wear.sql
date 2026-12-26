-- area: hall
-- ko: 새 착용 아이템 37가지 — 팔찌 7, 시계 6, 장갑 9, 벨트 7, 망토 8
-- en: 37 new things to wear — 7 bracelets, 6 watches, 9 pairs of gloves, 7 belts and 8 capes
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_hall.sql, 0064_mini_games.sql, 0068_christmas.sql    hall_item_catalog, its tier and season
--   0087_new_places.sql    the five new places on the doll; before it a row with
--                          one of them as its slot would be refused
--
-- Rows, and nothing else: what the games give (hall_claim_item) and the welcome
-- present (hall_welcome) draw from this table, so none of the functions has to
-- be told. One thing at a time in each place, like the hats. Applied after the
-- page that knows them is up (js/hall-catalog.js): a page opened before that
-- shows no card for something it has not heard of, and has it there after the
-- next visit.
--
-- TO TAKE IT BACK: a new file that deletes a row here nobody owns yet; a key
-- that has been given stays for good. (hall_item_catalog.season, set to a word
-- no function asks for, keeps a thing from being given without deleting it.)

-- Always, not only at some time of the year: season null. tier as in 0064:
-- 3 only from the two hardest games, 2 in between, 1 the rest.
insert into public.hall_item_catalog (key, slot, tier, season) values
  -- bracelet: the right wrist
  ('bracelet_beads', 'bracelet', 1, null), ('bracelet_wish', 'bracelet', 1, null), ('bracelet_daisy', 'bracelet', 1, null), ('bracelet_pearl', 'bracelet', 2, null),
  ('bracelet_shell', 'bracelet', 2, null), ('bracelet_bangle', 'bracelet', 2, null), ('bracelet_star', 'bracelet', 3, null),
  -- watch: the left wrist
  ('watch_brown', 'watch', 1, null), ('watch_yellow', 'watch', 1, null), ('watch_digital', 'watch', 1, null), ('watch_flower', 'watch', 2, null),
  ('watch_cat', 'watch', 2, null), ('watch_gold', 'watch', 3, null),
  -- hands: both hands
  ('gloves_white', 'hands', 1, null), ('mittens_red', 'hands', 1, null), ('gloves_garden', 'hands', 1, null), ('gloves_rubber', 'hands', 1, null),
  ('mittens_snow', 'hands', 2, null), ('gloves_oven', 'hands', 2, null), ('gloves_lace', 'hands', 2, null), ('gloves_boxing', 'hands', 2, null),
  ('gloves_paws', 'hands', 3, null),
  -- waist: round the waist
  ('belt_brown', 'waist', 1, null), ('belt_rope', 'waist', 1, null), ('belt_ribbon', 'waist', 1, null), ('belt_flower', 'waist', 2, null),
  ('belt_star', 'waist', 2, null), ('belt_brush', 'waist', 2, null), ('belt_champion', 'waist', 3, null),
  -- back: capes
  ('cape_red', 'back', 1, null), ('cape_check', 'back', 1, null), ('cape_rain', 'back', 1, null), ('cape_knit', 'back', 2, null),
  ('cape_leaf', 'back', 2, null), ('cape_star', 'back', 3, null), ('cape_royal', 'back', 3, null), ('cape_butterfly', 'back', 3, null)
on conflict (key) do update set slot = excluded.slot, tier = excluded.tier, season = excluded.season;
