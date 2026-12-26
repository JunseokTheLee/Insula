-- area: hall
-- ko: 놀러 간 아뜰리에의 고양이에게 간식 주기 — 한 사람이 같은 고양이에게 하루 한 번, 주인의 고양이 카드에 준 사람 이름
-- en: Treats for the cat of an atelier one visits — once a day for each visitor, and its owner reads on its card who did
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0095_cats.sql and after the page that asks for it is up. Idempotent: running
-- the whole file again changes nothing that is there.
--
-- Whoever is in somebody's atelier may give the cat that is at home there one
-- treat out of their own bag, once a day (a day in Korea). Its owner reads on its
-- card who did. NOTHING ABOUT THE CAT CHANGES: not what it trusts, not what it
-- has learnt, not how much its owner may still give it today. No notification is
-- written and no push goes out. Stroking somebody's cat asks no database.
--
-- Asked by js/hall-cat-data.js. Builds on 0095 (cats_on, cat_begin, cat_day,
-- cat_friends), 0070 and 0085 (atelier_may, which also knows who has blocked
-- whom) and supabase_hall.sql (hall_blocked, hall_items_owned). It defines
-- nothing again that is there already.
--
--   cat_guest_treat(owner, key)   a treat for the cat in that atelier
--   cat_guests()                  who has given mine one since I last looked
--
-- IT SWITCHES ITSELF ON: the site option catGuestTreats, unless an admin has
-- saved it before, "off" included. TO TAKE IT BACK: switch it off there.

-- ── 1. Who gave whose cat a treat ───────────────────────────────────────
-- One row for each two of them, however often they come: the next day it is the
-- same row again. After thirty days without a visit it is taken away (§2).
-- seen_at: when the owner read it; null: not yet.
create table if not exists public.cat_guest_treats (
  owner_id  uuid not null references auth.users(id) on delete cascade,
  by_id     uuid not null references auth.users(id) on delete cascade,
  day       date not null,
  given_at  timestamptz not null default now(),
  seen_at   timestamptz,
  primary key (owner_id, by_id),
  check (owner_id <> by_id)
);
create index if not exists cat_guest_treats_by on public.cat_guest_treats (by_id);
alter table public.cat_guest_treats enable row level security;
revoke all on public.cat_guest_treats from anon, authenticated;

-- A missing key is a no.
create or replace function public.cat_guests_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.cats_on() and coalesce(
    (select (s.settings ->> 'catGuestTreats')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.cat_guests_on() from public, anon, authenticated;

-- ── 2. A treat for somebody's cat ───────────────────────────────────────
-- cat_guest_treat(owner, key) → { ok, reason, left }
--   left    treats of that sort I have now
--   reason  'off' | 'signin' (signing up is not finished) | 'closed' (no cat at
--           home there, mine, or I may not go in: nobody is told which) |
--           'full' (it has had one of me today) | 'none' (no such treat left)
-- Pressed twice, the second one is 'full' and takes nothing.
create or replace function public.cat_guest_treat(p_owner uuid, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_left    integer;
begin
  -- (The lock in there is the one everybody takes who hands out or takes items of mine: one after the other.)
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not public.cat_guests_on() then
    v_reason := 'off';
  end if;
  if v_reason is null and (
    p_owner is null or p_owner = v_uid
    -- (One that set out an hour ago has long been at home again, whatever its owner's page forgot to say: see cat_of.)
    or not exists (select 1 from public.cat_friends f where f.owner_id = p_owner and f.name is not null
                   and coalesce(f.out_at <= now() - interval '1 hour', true))
    or not public.atelier_may(p_owner, v_uid)
  ) then
    v_reason := 'closed';
  end if;
  if v_reason is null and exists (
    select 1 from public.cat_guest_treats t where t.owner_id = p_owner and t.by_id = v_uid and t.day >= public.cat_day()
  ) then
    v_reason := 'full';
  end if;
  if v_reason is null then
    update public.hall_items_owned o set qty = o.qty - 1
     where o.user_id = v_uid and o.item_key = p_key and o.qty > 0
       and exists (select 1 from public.hall_item_catalog c where c.key = o.item_key and c.slot = 'cat')
    returning o.qty into v_left;
    if v_left is null then
      v_reason := 'none';
    else
      insert into public.cat_guest_treats (owner_id, by_id, day) values (p_owner, v_uid, public.cat_day())
      on conflict (owner_id, by_id) do update set day = excluded.day, given_at = now(), seen_at = null;
      -- What nobody will ask for any more.
      delete from public.cat_guest_treats t
       where (t.owner_id, t.by_id) in (
         select o.owner_id, o.by_id from public.cat_guest_treats o
          where o.day < public.cat_day() - 30 for update skip locked);
    end if;
  end if;
  return jsonb_build_object(
    'ok', v_reason is null, 'reason', v_reason,
    'left', coalesce((select o.qty from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key), 0));
end;
$fn$;
revoke execute on function public.cat_guest_treat(uuid, text) from public, anon;
grant execute on function public.cat_guest_treat(uuid, text) to authenticated;

-- ── 3. Who has been here ────────────────────────────────────────────────
-- cat_guests() → { ok, reason, who: [{ id, username, name_en }], more }
--   who    the last two whose treat I have not read of yet, and those of today;
--          what I have read stays for an hour, should the answer get lost
--   more   there were others. How many is not told
-- Whoever I have blocked, or who has blocked me since, is left out.
create or replace function public.cat_guests()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_all   jsonb;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  elsif not public.cat_guests_on() then
    return jsonb_build_object('ok', false, 'reason', 'off', 'who', '[]'::jsonb, 'more', false);
  end if;
  update public.cat_guest_treats t set seen_at = now() where t.owner_id = v_uid and t.seen_at is null;
  select coalesce(jsonb_agg(w.one order by w.given_at desc), '[]'::jsonb) into v_all
  from (
    select t.given_at, jsonb_build_object('id', p.id, 'username', p.username, 'name_en', p.name_en) as one
    from public.cat_guest_treats t
    join public.profiles p on p.id = t.by_id and btrim(coalesce(p.username, '')) <> ''
    where t.owner_id = v_uid
      and (t.day >= public.cat_day() or t.seen_at > now() - interval '1 hour')
      and not public.hall_blocked(v_uid, t.by_id)
    order by t.given_at desc
    limit 3
  ) w;
  return jsonb_build_object('ok', true, 'reason', null, 'who', v_all - 2, 'more', jsonb_array_length(v_all) > 2);
end;
$fn$;
revoke execute on function public.cat_guests() from public, anon;
grant execute on function public.cat_guests() to authenticated;

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('catGuestTreats', true), updated_at = now()
 where id = true and not (settings ? 'catGuestTreats');
