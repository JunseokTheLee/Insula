-- area: hall
-- ko: 관리자가 지금 찜해 둔 고양이를 바로 식구로 — 이름은 우선 '나비'이고 언제든 바꿀 수 있음
-- en: The cats that admins have claimed move in at once — called Nabi for now, and can be given another name any time
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: a cat that has moved in already keeps its name and everything else.
--
-- Builds on 0095_cats.sql: cat_friends, cat_need(). Changes rows only, no
-- function, and only those of admins (profiles.is_admin) as they are at this
-- moment: whoever claims a cat afterwards wins it over as everybody does.
--
-- WHAT IT DOES. It stands as if the cat had been given all the treats and
-- strokes it takes: it trusts its owner, and has the name with which a cat
-- moves in. (A cat without a name has not: see cat_seen. The name is only a
-- first one; cat_name gives another whenever its owner likes.) The atelier does
-- not have to be of the second size for it. What it can do is learnt from here on,
-- like that of any cat that has just moved in, and care stays as it is.
--
-- FROM THEN ON it is the cat they have: cat_claim gives nobody who has one
-- another ('mine'). TO TAKE IT BACK, for one of them:
--   update public.cat_friends set name = null, named_at = null, trusted_at = null where owner_id = '…';

update public.cat_friends f
   set treats     = greatest(f.treats, public.cat_need()),
       pets       = greatest(f.pets, 2),
       trusted_at = coalesce(f.trusted_at, now()),
       name       = 'nabi',
       named_at   = now()
  from public.profiles p
 where p.id = f.owner_id and p.is_admin and f.name is null;
