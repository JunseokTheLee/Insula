-- area: hall
-- ko: 가발 — 모자 대신 쓰는 단발머리·포니테일·댕기머리·무지개 모히칸 등 16가지
-- en: Wigs — 16 to wear instead of a hat: a bob, a ponytail, a daenggi braid, a rainbow mohawk and more
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_hall.sql, 0064_mini_games.sql, 0068_christmas.sql    hall_item_catalog, its tier and season
--
-- Rows, and nothing else: what the games give (hall_claim_item) and the welcome
-- present (hall_welcome) draw from this table, so none of the functions has to
-- be told. A wig is worn on the head, one thing at a time, like the hats: slot
-- 'head'. Applied after the page that knows the wigs is up
-- (js/hall-catalog.js): a page opened before that shows no card for something
-- it has not heard of, and has it there after the next visit.
--
-- TO TAKE IT BACK: a new file that deletes a row here nobody owns yet; a key
-- that has been given stays for good. (hall_item_catalog.season, set to a word
-- no function asks for, keeps a thing from being given without deleting it.)

-- Always, not only at some time of the year: season null. tier as in 0064:
-- 3 only from the two hardest games, 2 in between, 1 the rest.
insert into public.hall_item_catalog (key, slot, tier, season) values
  ('wig_bob', 'head', 1, null), ('wig_bowl', 'head', 1, null), ('wig_side', 'head', 1, null), ('wig_spiky', 'head', 1, null),
  ('wig_curly', 'head', 1, null), ('wig_pony', 'head', 1, null), ('wig_bun', 'head', 1, null),
  ('wig_braids', 'head', 2, null), ('wig_buns', 'head', 2, null), ('wig_perm', 'head', 2, null), ('wig_wave', 'head', 2, null),
  ('wig_silver', 'head', 2, null), ('wig_daenggi', 'head', 2, null), ('wig_sangtu', 'head', 2, null),
  ('wig_mohawk', 'head', 3, null), ('wig_cloud', 'head', 3, null)
on conflict (key) do update set slot = excluded.slot, tier = excluded.tier, season = excluded.season;
