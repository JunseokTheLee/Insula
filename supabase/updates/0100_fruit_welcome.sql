-- area: hall
-- ko: 그림열매 선물 — 아직 받은 적이 없는 회원이 로그인하고 전시장에 들어오면 그림열매 100개를 계정마다 한 번 선물
-- en: A present of picture fruits, 100 of them, once for every account, when a member comes into the hall
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- WHO GETS IT. Every member, those who have been here for long as well as new
-- ones, once: when they come into the hall signed in. An account that has not
-- finished signing up (no username, no country) gets it when it has. It has
-- nothing to do with the welcome present (0060) or the first ten fruits of the
-- atelier (0070); both stay as they are.
--
-- !! WHO HAS HAD IT IS KNOWN FROM THE TABLE fruit_welcomes AND NOTHING ELSE.
-- !! Drop it, or empty it, and EVERYBODY GETS ALL THE FRUITS ONCE MORE. To
-- !! stop giving them, set the site option to 0 on the admin page instead.
--
-- NOTHING IS ASKED FOR IT. hall_me(), which the hall calls anyway, says how
-- many are waiting (fruit_gift: 0 for whoever has had them); only then the page
-- calls fruit_welcome(), and again with true once their card is up. Until that
-- has been heard the same card comes again, on the next visit, without any more
-- fruits: an answer that got lost costs nobody anything.
--
-- THE FRUITS go through fruit_change (0069), written down as 'welcome': they
-- count neither towards what may be picked in a day ('pick') nor given ('gift').
--
-- hall_me() is defined again here as it is in 0087_new_places.sql, but for
-- fruit_gift. THIS FILE HAS THE NEWEST OF IT: if 0062, 0063 or 0087 is ever run
-- again, this one has to be run after it.
--
-- THE SITE OPTION fruitWelcome says how many (0 to 1000; 0: none are given). It
-- is set to 100 here, unless an admin has saved it before. While the fruits
-- themselves (gardenFruitEnabled) are switched off nobody is given any, and
-- nobody counts as having had them.

-- ── 1. Who has had them ─────────────────────────────────────────────────
-- seen_at: when their card was up; null: it has to be shown yet.
create table if not exists public.fruit_welcomes (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  qty      integer not null check (qty > 0),
  at       timestamptz not null default now(),
  seen_at  timestamptz
);
alter table public.fruit_welcomes enable row level security;
revoke all on public.fruit_welcomes from anon, authenticated;

-- ── 2. How many are waiting for somebody ────────────────────────────────
-- 0: none. Those that have been given and whose card has not been seen count.
create or replace function public.fruit_welcome_due(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select case
    when not (public.hall_on('hallEnabled') and public.garden_fruit_on()) then 0
    when not exists (select 1 from public.profiles p
                     where p.id = p_user and btrim(coalesce(p.username, '')) <> '' and p.country_id is not null) then 0
    else coalesce(
      (select case when w.seen_at is null then w.qty else 0 end from public.fruit_welcomes w where w.user_id = p_user),
      floor(public.hall_number('fruitWelcome', 0, 0, 1000))::integer)
  end;
$fn$;
revoke execute on function public.fruit_welcome_due(uuid) from public, anon, authenticated;

-- ── 3. Giving them ──────────────────────────────────────────────────────
-- fruit_welcome()     → { ok, n, have, reason }   n: how many it was; have: how many I have now
--                       reason 'already' | 'off' | 'signin' (signing up is not finished)
-- fruit_welcome(true) the card is up: do not show it again
create or replace function public.fruit_welcome(p_seen boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_n      integer := 0;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if coalesce(p_seen, false) then
    update public.fruit_welcomes w set seen_at = now() where w.user_id = v_uid and w.seen_at is null;
    v_reason := 'already';
  else
    -- The lock of every other function that hands something out: whoever comes
    -- at the same time waits here, and then finds the row (the primary key
    -- would stop a second present even without it).
    perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
    v_n := public.fruit_welcome_due(v_uid);
    if v_n > 0 then
      insert into public.fruit_welcomes (user_id, qty) values (v_uid, v_n) on conflict (user_id) do nothing;
      if found then
        perform public.fruit_change(v_uid, v_n, 'welcome');
      end if;
    elsif exists (select 1 from public.fruit_welcomes w where w.user_id = v_uid and w.seen_at is not null) then
      v_reason := 'already';
    elsif not exists (select 1 from public.profiles p
                      where p.id = v_uid and btrim(coalesce(p.username, '')) <> '' and p.country_id is not null) then
      v_reason := 'signin';
    else
      v_reason := 'off';
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'n', v_n, 'have', public.fruit_change(v_uid, 0, 'ask'), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.fruit_welcome(boolean) from public, anon;
grant execute on function public.fruit_welcome(boolean) to authenticated;

-- ── 4. The hall says so ─────────────────────────────────────────────────
-- As in 0087_new_places.sql, and fruit_gift: so many are waiting for me.
create or replace function public.hall_me()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_look    public.hall_characters%rowtype;
  v_items   jsonb;
  v_flowers bigint;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  select * into v_look from public.hall_characters c where c.user_id = v_uid;

  select coalesce(
           jsonb_agg(jsonb_build_object('key', o.item_key, 'qty', o.qty) order by o.first_at, o.item_key),
           '[]'::jsonb)
    into v_items
  from public.hall_items_owned o
  where o.user_id = v_uid and o.qty > 0 and o.item_key <> 'sprout';

  select count(*) into v_flowers
  from public.hall_flowers f
  join public.mosaic_submissions s on s.id = f.artwork_id
  where s.author_id = v_uid and s.parent_id is null;

  return jsonb_build_object(
    'look', jsonb_build_object(
      'colors',  to_jsonb(coalesce(v_look.colors, '{}'::text[])),
      'patches', to_jsonb(coalesce(v_look.patches, '{}'::text[])),
      'head',    case when v_look.user_id is null then 'sprout' else v_look.head end,
      'face',    v_look.face,
      'neck',    v_look.neck,
      'flower',  v_look.flower,
      'skin',    coalesce(v_look.skin, 'cream')
    ) || coalesce(v_look.places, '{}'::jsonb),
    'saved_at', v_look.updated_at,
    'items',    jsonb_build_array(jsonb_build_object('key', 'sprout', 'qty', 1)) || v_items,
    'flowers',  v_flowers,
    'fruit_gift', public.fruit_welcome_due(v_uid)
  );
end;
$fn$;
revoke execute on function public.hall_me() from public, anon;
grant execute on function public.hall_me() to authenticated;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- What an admin has saved wins, 0 included.
update public.site_settings
   set settings = jsonb_build_object('fruitWelcome', 100) || settings, updated_at = now()
 where id = true and not (settings ? 'fruitWelcome');
