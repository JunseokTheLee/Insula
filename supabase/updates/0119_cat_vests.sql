-- area: hall
-- ko: 고양이 조끼 12가지 추가 — 빨강부터 초코까지 단색 10가지(열매 18개)와 무지개·꽃무늬(열매 24개)
-- en: Twelve more vests for the cats — ten in one colour (18 fruits), a rainbow and a flowery one (24 fruits)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that has the vests is up. Idempotent: running the whole file again
-- changes nothing that is there.
--
-- Only the list of what a cat can wear: cat_wears() of 0096_cat_walks.sql with the
-- twelve vest_… of js/hall-cat-plan.js, written by tools/cat-lists.js. cat_buy and
-- cat_wear read it; what is bought is booked as 'cat_wear:vest_…', which
-- fruit_flow_kind counts as clothes for a cat like the rest. Before this file the
-- vests are shown, but cannot be had: cat_buy answers 'kind' and takes no fruits.
--
-- IF 0096 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT: it brings the old list back,
-- and nobody could change into a vest any more (those that are worn stay on).
--
-- TO TAKE IT BACK: run that function of 0096 again. Vests somebody has bought
-- already stay theirs, in cat_friends.own.
create or replace function public.cat_wears()
returns table (key text, place text, price integer)
language sql
immutable
security definer
set search_path = public
as $fn$
  select w.key, w.place, w.price from (values
    ('bell', 'neck', 0), ('ribbon', 'neck', 8), ('bowtie', 'neck', 10), ('scarf', 'neck', 12),
    ('garland', 'neck', 14), ('pearls', 'neck', 20), ('citrus', 'neck', 16), ('chime', 'neck', 14),
    ('pendant', 'neck', 18), ('muffler', 'neck', 16), ('tag', 'neck', 0), ('artscarf', 'neck', 0),
    ('beret', 'head', 14), ('straw', 'head', 14), ('wreath', 'head', 16), ('crown', 'head', 40),
    ('tangerine', 'head', 18), ('goggles', 'head', 20), ('santa', 'head', 16), ('bow', 'head', 8),
    ('sprout', 'head', 0), ('mushroom', 'head', 16), ('beewings', 'back', 24), ('angel', 'back', 30),
    ('backpack', 'back', 22), ('cape', 'back', 20), ('raincoat', 'back', 22), ('ladybird', 'back', 24),
    ('fishbag', 'back', 22), ('vest', 'back', 18), ('vest_red', 'back', 18), ('vest_orange', 'back', 18),
    ('vest_yellow', 'back', 18), ('vest_green', 'back', 18), ('vest_sky', 'back', 18), ('vest_navy', 'back', 18),
    ('vest_purple', 'back', 18), ('vest_pink', 'back', 18), ('vest_cream', 'back', 18), ('vest_choco', 'back', 18),
    ('vest_rainbow', 'back', 24), ('vest_flower', 'back', 24)
  ) as w (key, place, price);
$fn$;
revoke execute on function public.cat_wears() from public, anon, authenticated;
