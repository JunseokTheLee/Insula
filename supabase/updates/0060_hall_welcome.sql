-- area: hall
-- ko: 첫 로그인 선물 — 간식 3개와 꾸미기 아이템 1개
-- en: First sign-in present — 3 snacks and 1 item to wear
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_site_settings.sql    the row the option is written to
--   supabase_hall.sql             the items, who owns them, hall_on()
--
-- The welcome present of the exhibition hall (/{lang}/hall — js/hall-data.js,
-- Hall.data.welcome, 2026-12-24): three different snacks and one thing to
-- wear, once per account, for a member's first visit. Members who have been
-- here for years get theirs too, the next time they walk in.
--
-- IT SWITCHES ITSELF ON. Guests are promised the present before they sign in,
-- so the site option hallWelcomeGift is off until this file, which alone can
-- keep the promise, turns it on (§3). It does so only while the option has
-- never been saved: the admin page stores what the switch says, "off"
-- included (it never removes the key), so after an admin has switched it off
-- — even before this file was first run — running the file leaves it off.
-- Then the switch on the admin page is the way to turn it on.
--
-- Closed off like the rest of the hall (see supabase_hall.sql): the browser
-- has no privileges on the table, hall_welcome() looks only at auth.uid() and
-- locks the visitor first, so two tabs cannot collect the present twice.
--
-- TO TAKE IT BACK: switch the option off on the admin page. Nothing else is
-- needed; what has been given stays with its owners. To remove it for good:
--   drop function if exists public.hall_welcome();
--   drop table if exists public.hall_welcome_gifts;
-- — with the option off, and knowing that the table is the only record of who
-- has had theirs: created anew, everybody gets a second one.

-- ── 1. Who has had theirs ───────────────────────────────────────────────
create table if not exists public.hall_welcome_gifts (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.hall_welcome_gifts enable row level security;
revoke all on public.hall_welcome_gifts from anon, authenticated;

-- ── 2. The present ──────────────────────────────────────────────────────
-- hall_welcome() → { ok, items: [{ key, qty }], reason }
--   items   what was given just now, the snacks first; qty is how many of it
--           were given (1), not how many the visitor has by now
--   reason  when not ok: 'profile' (no username yet: signing up is not
--           finished, come back then) | 'off' (hallEnabled, hallItemsEnabled
--           or hallWelcomeGift) | 'already'
-- Somebody who owns everything there is to wear gets a fourth snack instead.
create or replace function public.hall_welcome()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_wear  text;
  v_keys  text[];
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not exists (
    select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> ''
  ) then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'profile');
  end if;
  -- hall_on() takes a missing key for "on"; this option is off by default
  -- (SITE_SETTING_DEFAULTS in js/common.js), so it is read here.
  if not (public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')
          and coalesce((select (s.settings ->> 'hallWelcomeGift')::boolean
                        from public.site_settings s where s.id = true), false)) then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'off');
  end if;

  -- The same lock as every other function that hands something out; the
  -- primary key would stop a second present even without it.
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  insert into public.hall_welcome_gifts (user_id) values (v_uid) on conflict (user_id) do nothing;
  if not found then
    return jsonb_build_object('ok', false, 'items', '[]'::jsonb, 'reason', 'already');
  end if;

  select c.key into v_wear
  from public.hall_item_catalog c
  where c.slot in ('head', 'face', 'neck') and c.key <> 'sprout'
    and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key)
  order by random()
  limit 1;

  select array_agg(t.key) into v_keys
  from (
    select c.key
    from public.hall_item_catalog c
    where c.slot = 'snack'
    order by random()
    limit case when v_wear is null then 4 else 3 end
  ) t;
  if v_wear is not null then
    v_keys := array_append(v_keys, v_wear);
  end if;

  insert into public.hall_items_owned (user_id, item_key)
  select v_uid, t.key from unnest(v_keys) as t(key)
  on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;

  return jsonb_build_object(
    'ok',     true,
    'items',  (select jsonb_agg(jsonb_build_object('key', t.key, 'qty', 1) order by t.n)
               from unnest(v_keys) with ordinality as t(key, n)),
    'reason', null::text
  );
end;
$fn$;
revoke execute on function public.hall_welcome() from public, anon;
grant execute on function public.hall_welcome() to authenticated;

-- ── 3. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('hallWelcomeGift', true), updated_at = now()
 where id = true and not (settings ? 'hallWelcomeGift');

-- ── 4. Did it all arrive? ───────────────────────────────────────────────
-- Only for somebody who runs this file in the SQL editor, on another
-- database: the admin page does not show the answer. Expected:
--   snacks 20 · wearables 73 (or what js/hall-catalog.js has by now) ·
--   members_can_ask true · guests_can_ask false · table_is_closed true ·
--   switched_on true (false: an admin has switched it off, see the header)
select
  (select count(*) from public.hall_item_catalog where slot = 'snack') as snacks,
  (select count(*) from public.hall_item_catalog where slot in ('head', 'face', 'neck') and key <> 'sprout') as wearables,
  has_function_privilege('authenticated', 'public.hall_welcome()', 'execute') as members_can_ask,
  has_function_privilege('anon', 'public.hall_welcome()', 'execute') as guests_can_ask,
  not has_table_privilege('anon', 'public.hall_welcome_gifts', 'select, insert, update, delete')
    and not has_table_privilege('authenticated', 'public.hall_welcome_gifts', 'select, insert, update, delete') as table_is_closed,
  (select coalesce((s.settings ->> 'hallWelcomeGift')::boolean, false) from public.site_settings s where s.id = true) as switched_on;
