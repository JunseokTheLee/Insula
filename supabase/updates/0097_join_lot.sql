-- area: hall
-- ko: 가입 효과에 "마을에 집 짓기"와 "고양이 찜하기" 권유를 따로 세기
-- en: Count the invitations to build a house in the village and to choose a cat on their own under "sign-ups"
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing.
--
-- Builds on 0090_guest_join.sql: two more kinds of invitation, 'lot' (a guest
-- stands before a free lot of the village, js/hall-village.js) and 'claim' (a
-- guest would like to choose a cat, js/hall-cat-life.js). Until this is applied
-- they are not counted at all; nothing else changes. If 0090 is ever run again,
-- run this one after it.

create or replace function public.join_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select coalesce(p_kind in ('top', 'other', 'game', 'inapp', 'hello', 'flower', 'view', 'garden', 'atelier', 'polaroid',
                             'letter', 'look', 'present', 'snack', 'cat', 'items', 'photo', 'lot', 'claim'), false);
$fn$;
revoke execute on function public.join_kind(text) from public, anon, authenticated;
