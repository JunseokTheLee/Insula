-- area: hall
-- ko: 가입 효과에 "마을에 집 짓기" 권유를 따로 세기
-- en: Count the invitation to build a house in the village on its own under "sign-ups"
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing.
--
-- Builds on 0090_guest_join.sql: one more kind of invitation, 'lot' (a guest
-- stands before a free lot of the village, js/hall-village.js). Until this is
-- applied such an invitation is not counted at all; nothing else changes. If
-- 0090 is ever run again, run this one after it.

create or replace function public.join_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select coalesce(p_kind in ('top', 'other', 'game', 'inapp', 'hello', 'flower', 'view', 'garden', 'atelier', 'polaroid',
                             'letter', 'look', 'present', 'snack', 'cat', 'items', 'photo', 'lot'), false);
$fn$;
revoke execute on function public.join_kind(text) from public, anon, authenticated;
