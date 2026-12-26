-- area: hall
-- ko: 제주 아이템 — 해녀 물수건·정동벌립·오메기떡 등 14가지와 아뜰리에 제주 가구 9가지
-- en: Things from Jeju — 14 items (a haenyeo's headcloth, a woven hat, omegi-tteok and more) and 9 pieces for the atelier
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_hall.sql, 0064_mini_games.sql, 0068_christmas.sql    hall_item_catalog, its tier and season
--   0070_atelier.sql                                              atelier_items
--
-- Rows, and nothing else: what the games give (hall_claim_item), the welcome
-- present (hall_welcome) and what the atelier sells (atelier_buy) all draw from
-- these two tables, so none of the functions has to be told. Applied after the
-- page that knows the things is up (js/hall-catalog.js, js/hall-atelier-catalog.js):
-- a page opened before that shows no card for something it has not heard of, and
-- has it there after the next visit.
--
-- TO TAKE IT BACK: a new file that deletes a row here nobody owns yet; a key
-- that has been given stays for good. (hall_item_catalog.season, set to a word
-- no function asks for, keeps a thing from being given without deleting it.)

-- ── 1. To wear, to eat, for the cats ────────────────────────────────────
-- Always, not only at some time of the year: season null. tier as in 0064:
-- 3 only from the two hardest games, 2 in between, 1 the rest.
insert into public.hall_item_catalog (key, slot, tier, season) values
  ('haenyeo_scarf', 'head', 2, null), ('jeongdong_hat', 'head', 2, null), ('hareubang_hat', 'head', 3, null), ('camellia_pin', 'head', 2, null),
  ('mask_haenyeo', 'face', 2, null),
  ('tewak_neck', 'neck', 2, null), ('galcheon_scarf', 'neck', 2, null),
  ('omegi_tteok', 'snack', 1, null), ('bing_tteok', 'snack', 1, null), ('gwajeul', 'snack', 1, null),
  ('bori_gaeyeok', 'snack', 1, null), ('dangyuja_tea', 'snack', 1, null),
  ('cat_okdom', 'cat', 1, null), ('cat_jaridom', 'cat', 1, null)
on conflict (key) do update set slot = excluded.slot, tier = excluded.tier, season = excluded.season;

-- ── 2. For the atelier ──────────────────────────────────────────────────
-- What the page's list says (js/hall-atelier-catalog.js; written by
-- node tools/atelier-items.js --sql). Bought with picture fruits, like the rest.
insert into public.atelier_items (key, kind, price) values
  ('mulheobeok',      'floor',   18),
  ('aegi_gudeok',     'floor',   34),
  ('jeju_gwe',        'floor',   38),
  ('nambange',        'floor',   36),
  ('maetdol',         'floor',   16),
  ('hareubang_mini',  'floor',   24),
  ('teu_model',       'floor',   20),
  ('tewak_wall',      'wall',    15),
  ('galcheon_rug',    'rug',     24)
on conflict (key) do update set kind = excluded.kind, price = excluded.price;
