-- area: hall
-- ko: 고양이를 처음 찜한 회원에게 고양이 간식 선물 — 계정마다 한 번, 이미 찜한 회원도 다음에 들어올 때 한 번
-- en: Treats for whoever makes friends with a cat for the first time — once an account, and once for those who already have
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that tells of it is up. Idempotent: running the whole file again
-- changes nothing that is there, and nobody gets a second present by it.
--
-- WHY. A cat takes five treats until it trusts somebody (catTreats), and a treat
-- comes out of about every fifth game. So the first day would only be games.
--
-- WHO: a member with a cat in cat_friends, claimed or living with them, once an
-- account. Whoever has just claimed one gets them with that answer (cat_claim);
-- whoever had one before gets them the next time they come (cat_me, which is
-- asked once a visit). Another cat instead brings no more of them.
-- WHAT: as many as the site option catFirstTreats says (0 to 10), of different
-- sorts as far as there are, none out of season.
-- NOT while hallItemsEnabled is off or the number is 0; that does not count as
-- having got them either.
--
-- Builds on 0095_cats.sql. The two functions defined again here are as they are
-- there, with two more words in their answers:
--   first   what has been given and not been told yet: { n, items: [{ key, qty, left }] }, or null
--           left: how many of that sort I have now
--   may     how many I would get if I claimed one now; 0: none, or I have had them
-- THIS FILE HAS THEIR NEWEST VERSION. If 0095 is ever run again, this one has to
-- be run after it (else there are two functions cat_me and neither can be asked).
--
-- A LOST ANSWER loses nothing: first is said again until the page says that it
-- has told (cat_me(true), which it says the next time it asks anyway), for a month.
--
-- IT SWITCHES ITSELF ON: the site option catFirstTreats, to 3, unless an admin
-- has saved it before, 0 included. TO TAKE IT BACK: set it to 0 there.

-- ── 1. Who has had them ─────────────────────────────────────────────────
-- Not in cat_friends: that row goes when another cat is claimed.
create table if not exists public.cat_first_gifts (
  owner_id  uuid primary key references auth.users(id) on delete cascade,
  items     text[] not null,
  given_at  timestamptz not null default now(),
  told_at   timestamptz
);
alter table public.cat_first_gifts enable row level security;
revoke all on public.cat_first_gifts from anon, authenticated;

-- ── 2. The present ──────────────────────────────────────────────────────
-- How many there are at present. A missing key is none.
create or replace function public.cat_first_number()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select case when public.hall_on('hallItemsEnabled') then round(public.hall_number('catFirstTreats', 0, 0, 10))::integer else 0 end;
$fn$;
revoke execute on function public.cat_first_number() from public, anon, authenticated;

-- Gives them if they are due → { first, may }, see above. p_told: they know.
-- The lock is that of all functions that hand out or take items; it is only
-- asked for by somebody who has not had them. (Until PostgREST has noticed that
-- cat_me writes now it runs it read-only: then nothing is given this time.)
create or replace function public.cat_first(p_user uuid, p_told boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_gift   public.cat_first_gifts;
  v_n      integer := public.cat_first_number();
  v_write  boolean := current_setting('transaction_read_only') = 'off';
  v_xmas   boolean := public.hall_christmas_on();
  v_keys   text[];
  v_first  jsonb;
begin
  select * into v_gift from public.cat_first_gifts g where g.owner_id = p_user;
  if v_gift.owner_id is null and v_n > 0 and v_write
     and exists (select 1 from public.cat_friends f where f.owner_id = p_user) then
    perform pg_advisory_xact_lock(hashtext('hall'), hashtext(p_user::text));
    -- Every sort once, then all of them once more, and so on.
    select array_agg(t.key order by t.n) into v_keys
    from (
      select c.key, row_number() over (order by g.round, c.chance) as n
      from (
        select i.key, random() as chance from public.hall_item_catalog i
        where i.slot = 'cat' and (i.season is null or (i.season = 'xmas' and v_xmas))
      ) c
      cross join generate_series(1, 10) as g(round)
    ) t
    where t.n <= v_n;
    if v_keys is not null then
      insert into public.cat_first_gifts (owner_id, items) values (p_user, v_keys) on conflict (owner_id) do nothing;
      if found then
        insert into public.hall_items_owned (user_id, item_key, qty)
        select p_user, k.key, count(*) from unnest(v_keys) as k(key) group by k.key
        on conflict (user_id, item_key) do update set qty = public.hall_items_owned.qty + excluded.qty;
      end if;
      select * into v_gift from public.cat_first_gifts g where g.owner_id = p_user;
    end if;
  elsif p_told and v_gift.told_at is null and v_gift.owner_id is not null and v_write then
    update public.cat_first_gifts g set told_at = now() where g.owner_id = p_user returning * into v_gift;
  end if;

  if v_gift.owner_id is not null and v_gift.told_at is null and v_gift.given_at > now() - interval '30 days' then
    select jsonb_build_object('n', cardinality(v_gift.items), 'items', jsonb_agg(jsonb_build_object(
             'key', k.key, 'qty', k.qty,
             'left', coalesce((select o.qty from public.hall_items_owned o where o.user_id = p_user and o.item_key = k.key), 0)) order by k.key))
      into v_first
    from (select u.key, count(*) as qty from unnest(v_gift.items) as u(key) group by u.key) k;
  end if;
  return jsonb_build_object('first', v_first, 'may', case when v_gift.owner_id is null then v_n else 0 end);
end;
$fn$;
revoke execute on function public.cat_first(uuid, boolean) from public, anon, authenticated;

-- ── 3. The two that tell of it ──────────────────────────────────────────
-- cat_me(told) → { ok, cat, reason, first, may }   reason 'off'
-- No longer stable: it may give. told: this page has told what first said.
drop function if exists public.cat_me();
create or replace function public.cat_me(p_told boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'sign-in required';
  elsif not public.cats_on() then
    return jsonb_build_object('ok', false, 'cat', null, 'reason', 'off');
  end if;
  return jsonb_build_object('ok', true, 'cat', public.cat_mine(v_uid), 'reason', null) || public.cat_first(v_uid, coalesce(p_told, false));
end;
$fn$;
revoke execute on function public.cat_me(boolean) from public, anon;
grant execute on function public.cat_me(boolean) to authenticated;

-- cat_claim(kind, instead) → { ok, cat, reason, first, may }   as in 0095
create or replace function public.cat_claim(p_kind text, p_instead text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  v_reason := public.cat_begin(v_uid);
  if v_reason is null and not coalesce(p_kind = any (public.cat_kinds()), false) then
    v_reason := 'kind';
  end if;
  if v_reason is null and not exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.kind = p_kind) then
    if exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.name is not null) then
      v_reason := 'mine';
    elsif exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.treats + f.pets > 0 and f.kind is distinct from p_instead) then
      v_reason := 'has';
    else
      delete from public.cat_friends f where f.owner_id = v_uid;
      insert into public.cat_friends (owner_id, kind, day) values (v_uid, p_kind, public.cat_day());
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason)
    || case when v_reason is null then public.cat_first(v_uid) else '{}'::jsonb end;
end;
$fn$;
revoke execute on function public.cat_claim(text, text) from public, anon;
grant execute on function public.cat_claim(text, text) to authenticated;

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('catFirstTreats', 3), updated_at = now()
 where id = true and not (settings ? 'catFirstTreats');
