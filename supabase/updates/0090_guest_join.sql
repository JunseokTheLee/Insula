-- area: hall
-- ko: 손님의 가입 — 게임 선물 맡아 두기와 가입 효과 확인
-- en: From guest to member — a kept game gift, and which invitation works
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_site_settings.sql            the row the options are written to
--   supabase_hall.sql, 0064, 0068         hall_item_catalog with tier and season, hall_items_owned, hall_on()
--
-- 1. A guest who finishes a mini game is shown one thing to wear, which is
--    kept for them (js/guest.js, js/item-reward.js). The browser remembers its
--    key; signed up, it asks for it here. Whatever the browser says, an
--    account gets one such gift, once, and never a special thing: so there is
--    nothing to be had by asking for another key.
-- 2. How often each invitation to sign in was seen and pressed, and how many
--    new accounts came of it. Numbers per day and invitation, nobody's name:
--    like record_visit and mini_guest it believes the browser, and is there
--    to be looked at only. A new account is counted once (join_members, which
--    the database can check).
--
-- IT SWITCHES ITSELF ON (§4): the page promises the gift and sends the
-- numbers only while the options guestGift and joinStats say so, and those are
-- off until this file, which alone can keep the promise, has been applied.
--
-- TO TAKE IT BACK: switch the two options off on the admin page. For good:
--   drop function if exists public.guest_gift_pick(), public.guest_gift_claim(text),
--     public.join_note(text, text), public.join_done(text), public.admin_join_stats(integer);
--   drop table if exists public.guest_gifts, public.join_members, public.join_days;

-- ── 1. The kept gift ────────────────────────────────────────────────────
create table if not exists public.guest_gifts (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  item_key    text not null references public.hall_item_catalog(key),
  created_at  timestamptz not null default now()
);
alter table public.guest_gifts enable row level security;
revoke all on public.guest_gifts from anon, authenticated;

create or replace function public.guest_gift_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and public.hall_on('hallItemsEnabled')
     and coalesce((select (s.settings ->> 'guestGift')::boolean from public.site_settings s where s.id = true), false);
$fn$;
revoke execute on function public.guest_gift_on() from public, anon, authenticated;

-- guest_gift_pick() → the key of something to wear, or null. Nothing is
-- written down: the same guest may ask again.
create or replace function public.guest_gift_pick()
returns text
language sql
volatile
security definer
set search_path = public
as $fn$
  select c.key
  from public.hall_item_catalog c
  where public.guest_gift_on()
    and c.slot not in ('snack', 'cat') and c.key <> 'sprout' and c.tier < 3 and c.season is null
  order by random()
  limit 1;
$fn$;
revoke execute on function public.guest_gift_pick() from public;
grant execute on function public.guest_gift_pick() to anon, authenticated;

-- guest_gift_claim(key) → { ok, key, qty, reason }
--   key     what they have got: the one asked for, or another of the kind when
--           they have it already or it cannot be given
--   reason  'profile' (signing up is not finished: come back then) | 'off' |
--           'already' (this account has had one) | 'none' (they own everything)
create or replace function public.guest_gift_claim(p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_key text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    return jsonb_build_object('ok', false, 'reason', 'profile');
  end if;
  if not public.guest_gift_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;

  -- The lock of everything that hands something out in the hall.
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  if exists (select 1 from public.guest_gifts g where g.user_id = v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'already');
  end if;

  select c.key into v_key
  from public.hall_item_catalog c
  where c.slot not in ('snack', 'cat') and c.key <> 'sprout' and c.tier < 3 and c.season is null
    and not exists (select 1 from public.hall_items_owned o where o.user_id = v_uid and o.item_key = c.key and o.qty > 0)
  order by (c.key = p_key) desc nulls last, random()
  limit 1;
  if v_key is null then
    return jsonb_build_object('ok', false, 'reason', 'none');
  end if;

  insert into public.guest_gifts (user_id, item_key) values (v_uid, v_key);
  insert into public.hall_items_owned (user_id, item_key) values (v_uid, v_key)
  on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + 1;
  return jsonb_build_object('ok', true, 'key', v_key, 'qty', 1, 'reason', null::text);
end;
$fn$;
revoke execute on function public.guest_gift_claim(text) from public, anon;
grant execute on function public.guest_gift_claim(text) to authenticated;

-- ── 2. Which invitation works ───────────────────────────────────────────
create table if not exists public.join_days (
  day      date not null,
  kind     text not null,
  shown    integer not null default 0,
  pressed  integer not null default 0,
  joined   integer not null default 0,
  primary key (day, kind)
);
alter table public.join_days enable row level security;
revoke all on public.join_days from anon, authenticated;

create table if not exists public.join_members (
  user_id     uuid primary key references auth.users(id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.join_members enable row level security;
revoke all on public.join_members from anon, authenticated;

create or replace function public.join_stats_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((select (s.settings ->> 'joinStats')::boolean from public.site_settings s where s.id = true), false);
$fn$;
revoke execute on function public.join_stats_on() from public, anon, authenticated;

-- The invitations there are; the names are the admin page's (js/admin.js).
create or replace function public.join_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select coalesce(p_kind in ('top', 'other', 'game', 'inapp', 'hello', 'flower', 'view', 'garden', 'atelier', 'polaroid',
                             'letter', 'look', 'present', 'snack', 'cat', 'items', 'photo'), false);
$fn$;
revoke execute on function public.join_kind(text) from public, anon, authenticated;

-- join_note(kind, what): a guest has seen ('shown') or pressed ('pressed') one.
create or replace function public.join_note(p_kind text, p_what text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if auth.uid() is not null or not public.join_kind(p_kind)
     or p_what is null or p_what not in ('shown', 'pressed') or not public.join_stats_on() then
    return;
  end if;
  insert into public.join_days as d (day, kind, shown, pressed)
  values ((now() at time zone 'Asia/Seoul')::date, p_kind, (p_what = 'shown')::int, (p_what = 'pressed')::int)
  on conflict (day, kind) do update set shown = d.shown + excluded.shown, pressed = d.pressed + excluded.pressed;
end;
$fn$;
revoke execute on function public.join_note(text, text) from public;
grant execute on function public.join_note(text, text) to anon, authenticated;

-- join_done(kind): my account is new, and that is the invitation I came by.
-- Counted once per account, with its name chosen, within three days of its
-- making; for everybody else it does nothing.
create or replace function public.join_done(p_kind text)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null or not public.join_kind(p_kind) or not public.join_stats_on()
     or not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '')
     or not exists (select 1 from auth.users u where u.id = v_uid and u.created_at > now() - interval '3 days') then
    return;
  end if;
  insert into public.join_members (user_id) values (v_uid) on conflict (user_id) do nothing;
  if not found then
    return;
  end if;
  insert into public.join_days as d (day, kind, joined)
  values ((now() at time zone 'Asia/Seoul')::date, p_kind, 1)
  on conflict (day, kind) do update set joined = d.joined + 1;
end;
$fn$;
revoke execute on function public.join_done(text) from public, anon;
grant execute on function public.join_done(text) to authenticated;

-- ── 3. For the admin page ───────────────────────────────────────────────
-- admin_join_stats(days) → { since, gifts, kinds: [{ kind, shown, pressed, joined, all_joined }] }
--   shown, pressed, joined   within the last so many days
--   all_joined               ever · gifts   kept gifts that have been handed out
create or replace function public.admin_join_stats(p_days integer default 30)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_from date := (now() at time zone 'Asia/Seoul')::date - least(greatest(coalesce(p_days, 30), 1), 365);
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  return jsonb_build_object(
    'since', (select min(d.day) from public.join_days d),
    'gifts', (select count(*) from public.guest_gifts),
    'kinds', (select coalesce(jsonb_agg(to_jsonb(k) order by k.joined desc, k.pressed desc, k.shown desc, k.kind), '[]'::jsonb)
              from (select d.kind,
                           coalesce(sum(d.shown)   filter (where d.day > v_from), 0) as shown,
                           coalesce(sum(d.pressed) filter (where d.day > v_from), 0) as pressed,
                           coalesce(sum(d.joined)  filter (where d.day > v_from), 0) as joined,
                           sum(d.joined) as all_joined
                    from public.join_days d group by d.kind) k)
  );
end;
$fn$;
revoke execute on function public.admin_join_stats(integer) from public, anon;
grant execute on function public.admin_join_stats(integer) to authenticated;

-- ── 4. On ───────────────────────────────────────────────────────────────
-- Only while the options have never been saved: once an admin has switched
-- them off, running this file again leaves them off.
update public.site_settings
   set settings = jsonb_build_object('guestGift', true, 'joinStats', true) || settings, updated_at = now()
 where id = true and not (settings ? 'guestGift' and settings ? 'joinStats');
