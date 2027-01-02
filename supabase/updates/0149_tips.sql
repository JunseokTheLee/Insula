-- area: hall
-- ko: 오늘의 팁 — 전시장에 들어온 회원에게 아직 안 해 본 기능을 하루에 한 장씩 그림 카드로 알려 주기
-- en: The tip of the day: one picture card a day tells members in the hall of something they have not tried yet
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0148_yard_replant.sql and after the page that shows the cards is up. Idempotent:
-- running the whole file again changes nothing that is there. What the tips are:
-- js/hall-tips-plan.js. Asked by js/hall-tips-data.js. Until this has been applied
-- there are no cards, and it is asked for once a visit at most.
--
-- Needs, applied before (the admin page applies them in the order of their numbers,
-- and refuses this one while an earlier one is missing):
--   supabase_hall.sql       hall_on, hall_number
--   0140_monster.sql        monster_member (signing up is finished)
--   and the tables tips_known() looks into: 0063, 0069, 0076, 0093, 0095, 0099, 0110, 0111, 0113,
--   0125, 0128, 0129, 0132, 0139, 0140, 0142, 0143, 0145, 0148
-- Should one of them be missing all the same, tips_known() cannot be made, and the
-- whole file is taken back with an error: nothing half done is left.
--
-- tips_mine()     → { ok, reason, due, muted, tried: [key, …], shown: [key, …] }
--   due           a card may come by itself today: the last one was tipsEvery days ago or more (days in Korea), and they are not muted
--   tried         what this member has told of (tips_note), and what the tables of the hall know already. Once found it is
--                 written down here, so it stays tried when a row goes away: a plant out of its pot, a fight long ago
-- tips_note(p_shown, p_tried, p_muted)  → { ok, reason, card, due, muted }      whatever is null is left as it is
--   p_shown       I WANT TO SHOW THIS CARD NOW. card true: it is this one's turn, and today's card is used up with it. card
--                 false: show none (another device had one today, or this very card before; or they are muted). null: not asked.
--                 Of two devices in the same moment one gets true, the other false
--   p_tried       keys of what I have just done; 60 at a time
--   p_muted       no cards by themselves, or again
-- both            reason 'signin' (a guest, or signing up is not finished) | 'off' (tipsEnabled, the hall)
--
-- WHICH KEYS THERE ARE is not written here, only what one looks like: a new tip needs no
-- database update, except for one that an existing table can tell of (tips_known). Nobody
-- is shown anything of anybody else, and nothing is given for it.
--
-- NOTHING IS DEFINED AGAIN HERE. fruit_ledger gets one small index, for "has ever been at the shops".
--
-- IT SWITCHES ITSELF ON: the site option tipsEnabled, unless an admin has decided about it before. A
-- missing key is a no. tipsEvery has the default of js/common.js. TO TAKE IT BACK: switch it off on the admin page.

-- ── 1. What is remembered ───────────────────────────────────────────────
-- One row a member, from the first thing worth writing down on.
create or replace function public.tips_keys_ok(p_keys text[])
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select p_keys is not null and cardinality(p_keys) <= 100
     and not exists (select 1 from unnest(p_keys) k where k is null or k !~ '^[a-z]{2,20}$');
$fn$;
-- (The table's own check calls it, as whoever writes: only the functions below do.)
revoke execute on function public.tips_keys_ok(text[]) from public, anon, authenticated;

create table if not exists public.member_tips (
  user_id   uuid primary key references auth.users(id) on delete cascade,
  shown     text[] not null default '{}'::text[] check (public.tips_keys_ok(shown)),
  tried     text[] not null default '{}'::text[] check (public.tips_keys_ok(tried)),
  muted     boolean not null default false,
  shown_on  date                              -- the day of the last card, in Korea; null: there has been none
);
alter table public.member_tips enable row level security;
revoke all on public.member_tips from anon, authenticated;

-- Else every row of a member's ledger would be looked at, for as long as they have not been at the shops.
create index if not exists fruit_ledger_shops_idx on public.fruit_ledger (user_id) where why in ('shop_buy', 'shop_sell');

-- ── 2. Small helpers, for the functions below only ──────────────────────
-- A missing key is a no.
create or replace function public.tips_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and coalesce(
    (select (s.settings ->> 'tipsEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.tips_on() from public, anon, authenticated;

-- p_have, and behind it what is new in p_more. What is no key is left out, and so is what would be more than a hundred.
create or replace function public.tips_join(p_have text[], p_more text[])
returns text[]
language sql
immutable
set search_path = public
as $fn$
  select p_have || coalesce(array(
    select m.k from (select distinct u.k from unnest(p_more) as u (k)) m
    where m.k ~ '^[a-z]{2,20}$' and m.k <> all (p_have)
    order by m.k limit greatest(0, 100 - cardinality(p_have))), '{}'::text[]);
$fn$;
revoke execute on function public.tips_join(text[], text[]) from public, anon, authenticated;

-- May a card come by itself today?
create or replace function public.tips_due(p_row public.member_tips)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select not coalesce(p_row.muted, false) and (p_row.shown_on is null
    or (now() at time zone 'Asia/Seoul')::date - p_row.shown_on >= round(public.hall_number('tipsEvery', 1, 1, 14)));
$fn$;
revoke execute on function public.tips_due(public.member_tips) from public, anon, authenticated;

-- What the tables know this member has done, without what is in p_have: that is not even looked for. Every question is
-- answered out of an index by the member, and stops at the first row.
create or replace function public.tips_known(p_user uuid, p_have text[])
returns text[]
language sql
stable
security definer
set search_path = public
as $fn$
  select array_remove(array[
    case when 'lot'      <> all (p_have) and exists (select 1 from public.village_lots v where v.owner_id = p_user) then 'lot' end,
    case when 'grow'     <> all (p_have) and exists (select 1 from public.village_yards y where y.owner_id = p_user and y.size > 0) then 'grow' end,
    case when 'gate'     <> all (p_have) and exists (select 1 from public.village_yards y where y.owner_id = p_user and y.house ? 'gate') then 'gate' end,
    case when 'replant'  <> all (p_have) and exists (select 1 from public.village_yards y where y.owner_id = p_user and y.spots is not null) then 'replant' end,
    case when 'draw'     <> all (p_have) and (exists (select 1 from public.drawings d where d.author_id = p_user)
                                           or exists (select 1 from public.drawing_drafts d where d.user_id = p_user)) then 'draw' end,
    -- by_id: who took it. (A photo somebody has given me is theirs.)
    case when 'album'    <> all (p_have) and exists (select 1 from public.photo_album a where a.by_id = p_user) then 'album' end,
    case when 'folk'     <> all (p_have) and exists (select 1 from public.folk_bonds b where b.user_id = p_user) then 'folk' end,
    -- (There is a row from the first material on.)
    case when 'workshop' <> all (p_have) and exists (select 1 from public.workshops w where w.user_id = p_user and w.things <> '{}'::text[]) then 'workshop' end,
    -- back: it could not be laid out after all.
    case when 'picnic'   <> all (p_have) and exists (select 1 from public.picnics p where p.user_id = p_user and not p.back) then 'picnic' end,
    case when 'tend'     <> all (p_have) and exists (select 1 from public.garden_plants g where g.owner_id = p_user and g.tended > 0) then 'tend' end,
    case when 'pot'      <> all (p_have) and exists (select 1 from public.garden_plants g where g.owner_id = p_user and g.potted_at is not null) then 'pot' end,
    case when 'blot'     <> all (p_have) and exists (select 1 from public.blot_catches b where b.user_id = p_user) then 'blot' end,
    -- hits 0: they have washed a stain afterwards, nothing more.
    case when 'monster'  <> all (p_have) and exists (select 1 from public.monster_players m where m.user_id = p_user and m.hits > 0) then 'monster' end,
    case when 'water'    <> all (p_have) and exists (select 1 from public.water_players w where w.user_id = p_user) then 'water' end,
    case when 'goods'    <> all (p_have) and exists (select 1 from public.fruit_ledger l where l.user_id = p_user and l.why in ('shop_buy', 'shop_sell')) then 'goods' end,
    case when 'give'     <> all (p_have) and exists (select 1 from public.furniture_presents f where f.from_id = p_user) then 'give' end,
    -- (To have chosen a cat is enough, whether or not it lives with them yet.)
    case when 'adopt'    <> all (p_have) and exists (select 1 from public.cat_friends c where c.owner_id = p_user) then 'adopt' end,
    case when 'commons'  <> all (p_have) and exists (select 1 from public.village_gifts v where v.owner_id = p_user) then 'commons' end
  ], null);
$fn$;
revoke execute on function public.tips_known(uuid, text[]) from public, anon, authenticated;

-- ── 3. Mine ─────────────────────────────────────────────────────────────
create or replace function public.tips_mine()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_row  public.member_tips%rowtype;
  v_more text[];
begin
  if not public.monster_member(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  elsif not public.tips_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  select * into v_row from public.member_tips t where t.user_id = v_uid;
  v_more := public.tips_known(v_uid, coalesce(v_row.tried, '{}'::text[]));
  if cardinality(v_more) > 0 and cardinality(coalesce(v_row.tried, '{}'::text[])) < 100 then
    insert into public.member_tips as t (user_id, tried) values (v_uid, v_more)
    on conflict (user_id) do update set tried = public.tips_join(t.tried, excluded.tried)
    returning * into v_row;
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'due', public.tips_due(v_row), 'muted', coalesce(v_row.muted, false),
    'tried', to_jsonb(coalesce(v_row.tried, '{}'::text[])), 'shown', to_jsonb(coalesce(v_row.shown, '{}'::text[])));
end;
$fn$;
revoke execute on function public.tips_mine() from public, anon;
grant execute on function public.tips_mine() to authenticated;

-- ── 4. What I tell of ───────────────────────────────────────────────────
create or replace function public.tips_note(p_shown text default null, p_tried text[] default null, p_muted boolean default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_row  public.member_tips%rowtype;
  v_card boolean;
begin
  if not public.monster_member(v_uid) then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  elsif not public.tips_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  insert into public.member_tips (user_id) values (v_uid) on conflict (user_id) do nothing;
  select * into v_row from public.member_tips t where t.user_id = v_uid for update;      -- (from here on one after the other)

  v_row.muted := coalesce(p_muted, v_row.muted);
  v_row.tried := public.tips_join(v_row.tried, p_tried[1:60]);
  if p_shown is not null then
    v_card := p_shown ~ '^[a-z]{2,20}$' and p_shown <> all (v_row.shown) and public.tips_due(v_row);
    if v_card then
      v_row.shown := public.tips_join(v_row.shown, array[p_shown]);
      v_row.shown_on := (now() at time zone 'Asia/Seoul')::date;
    end if;
  end if;
  update public.member_tips t
     set shown = v_row.shown, tried = v_row.tried, muted = v_row.muted, shown_on = v_row.shown_on
   where t.user_id = v_uid;
  return jsonb_build_object('ok', true, 'reason', null, 'card', v_card, 'due', public.tips_due(v_row), 'muted', v_row.muted);
end;
$fn$;
revoke execute on function public.tips_note(text, text[], boolean) from public, anon;
grant execute on function public.tips_note(text, text[], boolean) to authenticated;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('tipsEnabled', true), updated_at = now()
 where id = true and not (settings ? 'tipsEnabled');
