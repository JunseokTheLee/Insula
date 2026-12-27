-- area: hall
-- ko: 손님이 게임을 끝낼 때마다 맡아 둔 선물이 하나씩 늘어남 — 최대 5개, 가입하면 모두 받음
-- en: Every game a guest finishes keeps one more gift for them — up to 5, all of them theirs on signing up
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that keeps several is up. Idempotent: running the whole file again
-- changes nothing that is there, and nobody gets a second present by it.
--
-- WHAT CHANGES. 0090_guest_join.sql keeps one thing to wear for a guest who has
-- finished a mini game. Now each further game keeps one more, all different, up
-- to the site option guestGiftMax (1 to 10); signed up, they get them all at
-- once. Which things can be kept is as it was: never a snack, a cat's treat, the
-- sprout, a special thing or one of a season.
--
-- WHATEVER THE BROWSER SAYS, an account gets one such parcel, once, with no more
-- in it than the option allows. How many games were played the server cannot
-- know (nobody is signed in); so a made-up list brings what that many games
-- would have brought, and nothing else.
--
-- Builds on 0090_guest_join.sql: guest_gift_on(), and the table guest_gifts whose
-- primary key is the account. ITS TWO FUNCTIONS STAY AS THEY ARE, for pages that
-- were opened before: guest_gift_pick() and guest_gift_claim(text). The new ones
-- have names of their own, and use the same row and the same lock: an account
-- that has had its gift the old way has had it, and the other way round.
--
-- IT SWITCHES ITSELF ON: the site option guestGiftMax, to 5, unless an admin has
-- saved it before. TO TAKE IT BACK: set it to 1 there; the page then asks the
-- two old functions again. For good, after that:
--   drop function if exists public.guest_gift_more(text[]), public.guest_gifts_claim(text[]), public.guest_gift_may(text), public.guest_gift_max();
--   alter table public.guest_gifts drop column if exists item_keys;

-- ── 1. What may be kept, and how many ───────────────────────────────────
-- item_key stays the first of them (null here: given by the old function).
alter table public.guest_gifts add column if not exists item_keys text[];

create or replace function public.guest_gift_max()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select round(public.hall_number('guestGiftMax', 1, 1, 10))::integer;
$fn$;
revoke execute on function public.guest_gift_max() from public, anon, authenticated;

create or replace function public.guest_gift_may(p_key text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (select 1 from public.hall_item_catalog c
                 where c.key = p_key and c.slot not in ('snack', 'cat') and c.key <> 'sprout' and c.tier < 3 and c.season is null);
$fn$;
revoke execute on function public.guest_gift_may(text) from public, anon, authenticated;

-- ── 2. One more ─────────────────────────────────────────────────────────
-- guest_gift_more(have) → the key of one more thing to wear, none of those
-- that are kept already; null when they are as many as can be kept, or there
-- is nothing else. Nothing is written down, as in guest_gift_pick().
create or replace function public.guest_gift_more(p_have text[])
returns text
language sql
volatile
security definer
set search_path = public
as $fn$
  with have as (
    select distinct h.key from (select u.key from unnest(p_have) as u(key) limit 50) h where public.guest_gift_may(h.key)
  )
  select c.key
  from public.hall_item_catalog c
  where public.guest_gift_on()
    and (select count(*) from have) < public.guest_gift_max()
    and public.guest_gift_may(c.key)
    and not exists (select 1 from have h where h.key = c.key)
  order by random()
  limit 1;
$fn$;
revoke execute on function public.guest_gift_more(text[]) from public;
grant execute on function public.guest_gift_more(text[]) to anon, authenticated;

-- ── 3. All of them, on signing up ───────────────────────────────────────
-- guest_gifts_claim(keys) → { ok, items: [{ key, qty }], reason }
--   keys    what the browser has kept, in that order. Keys that are not known,
--           cannot be given or come twice do not count; of the rest the first
--           guestGiftMax do. One at least, as before: whoever asks here has
--           been promised something.
--   items   what they have got: those, and another of the kind for each that
--           they own already (fewer only when they own nearly everything)
--   reason  as in guest_gift_claim: 'profile' | 'off' | 'already' | 'none'
create or replace function public.guest_gifts_claim(p_keys text[])
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_want text[];
  v_keys text[];
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'profile');
  end if;
  if not public.guest_gift_on() then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'off');
  end if;

  -- The lock of everything that hands something out in the hall.
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  if exists (select 1 from public.guest_gifts g where g.user_id = v_uid) then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'already');
  end if;

  select array_agg(w.key order by w.at) into v_want
  from (select h.key, min(h.at) as at
        from (select u.key, u.at from unnest(p_keys) with ordinality as u(key, at) order by u.at limit 50) h
        where public.guest_gift_may(h.key)
        group by h.key order by min(h.at) limit public.guest_gift_max()) w;

  -- What was kept comes first, in its order, then anything else of the kind.
  select array_agg(n.key order by n.at nulls last, n.r) into v_keys
  from (select c.key, array_position(v_want, c.key) as at, random() as r
        from public.hall_item_catalog c
        where public.guest_gift_may(c.key)
          and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key and o.qty > 0)
        order by 2 nulls last, 3
        limit greatest(1, coalesce(cardinality(v_want), 0))) n;
  if v_keys is null then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'none');
  end if;

  insert into public.guest_gifts (user_id, item_key, item_keys) values (v_uid, v_keys[1], v_keys);
  insert into public.hall_items_owned (user_id, item_key) select v_uid, k from unnest(v_keys) as k
  on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
  return jsonb_build_object('ok', true, 'reason', null::text,
    'items', (select jsonb_agg(jsonb_build_object('key', u.key, 'qty', 1) order by u.at) from unnest(v_keys) with ordinality as u(key, at)));
end;
$fn$;
revoke execute on function public.guest_gifts_claim(text[]) from public, anon;
grant execute on function public.guest_gifts_claim(text[]) to authenticated;

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('guestGiftMax', 5), updated_at = now()
 where id = true and not (settings ? 'guestGiftMax');
