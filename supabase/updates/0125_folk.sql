-- area: hall
-- ko: 마을 주민 — 새순·여백·살구가 회원마다 만난 날과 나눈 이야기를 기억하고, 내 고양이·식물·집 이야기를 할 수 있게 함
-- en: The people of the village — they remember each member and what was said, and may speak of their cat, plants and home
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0124_cat_ways.sql and after the page that has these people is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- Who they are, and what they may never do: js/hall-folk-plan.js. Asked by
-- js/hall-folk-data.js. Builds on supabase_hall.sql, 0063_garden.sql, 0070_atelier.sql,
-- 0093_village.sql, 0095_cats.sql, 0101_activity.sql, 0113_garden_pots.sql and
-- 0124_cat_ways.sql. NO FUNCTION OF THEIRS IS DEFINED AGAIN HERE.
--
--   folk_mind() → { ok, reason, of, facts }      what they know of whoever asks. It only reads
--     of       { saesun: { warm, days, heard, told }, … }     only those one has talked with
--              warm    'new' | 'known' | 'friend' | 'close', from the days on which we have talked
--              days    whole days since the last time
--              heard   keys of the lines they have told me, the newest last, 40 at most
--              told    { line: answer }, 30 at most
--     facts    { cat, plant, plants, flower, home, walked, pots, fresh }, see §3
--     reason   'off' | 'signin' (signing up is not finished)
--   folk_talk(folk, line, answer) → { ok, reason, warm }     that line has been said to me, and what I
--              answered, or null. The same one twice is one line
--     reason   'off' | 'signin' | 'kind' (not a key) | 'full' (enough for today)
--
-- NOTHING ABOUT ANYBODY ELSE. Both ask auth.uid() who it is and take nobody's id,
-- and what they read is one's own: an artwork one has given a flower to is only its
-- title and its number, without its artist, and only while everybody may see it.
-- What is still a secret stays one: a plant's kind until it is grown, a cat's
-- hidden side until it has been found out.
--
-- KEYS ARE CHECKED FOR THEIR SHAPE, NOT AGAINST A LIST, so that lines and people can
-- be added without the database. They are words of the page's own code; nothing that
-- is written by hand is kept. A browser could still make some up, hence the limits:
-- so many talks a day, so many people, so many keys. They only fill its own rows.
--
-- NO POINTS, no rank, no fruit: warm is how somebody speaks to me, and it never
-- goes down by staying away. Nobody is told how often anybody comes.
--
-- IT SWITCHES ITSELF ON: the site option folkEnabled, unless an admin has saved it
-- before, "off" included. A missing key is a no. TO TAKE IT BACK: switch it off on
-- the admin page; what they remember stays.

-- ── 1. What each of them remembers ──────────────────────────────────────
-- met_at      the first talk
-- last_on     the day of the last one, in Korea
-- day_count   on how many days there has been one
-- day_talks   how many there have been on last_on
-- heard       keys of lines, the newest last
-- told        [[line, answer], …], the newest last: an object would not keep its order
create table if not exists public.folk_bonds (
  user_id    uuid not null references auth.users(id) on delete cascade,
  folk       text not null check (folk ~ '^[a-z]{2,20}$'),
  met_at     timestamptz not null default now(),
  last_on    date not null,
  day_count  integer not null default 1 check (day_count > 0),
  day_talks  integer not null default 1 check (day_talks > 0),
  heard      text[] not null default '{}' check (cardinality(heard) <= 40),
  told       jsonb not null default '[]'::jsonb check (jsonb_typeof(told) = 'array'),
  primary key (user_id, folk)
);
alter table public.folk_bonds enable row level security;
revoke all on public.folk_bonds from anon, authenticated;

-- ── 2. Small helpers, for the functions below only ──────────────────────
create or replace function public.folk_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and coalesce(
    (select (s.settings ->> 'folkEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.folk_on() from public, anon, authenticated;

create or replace function public.folk_day()
returns date
language sql
stable
security definer
set search_path = public
as $fn$
  select (now() at time zone 'Asia/Seoul')::date;
$fn$;
revoke execute on function public.folk_day() from public, anon, authenticated;

-- WARM in js/hall-folk-plan.js, for guests: change both.
create or replace function public.folk_warm(p_days integer)
returns text
language sql
immutable
security definer
set search_path = public
as $fn$
  select case when p_days >= 10 then 'close' when p_days >= 4 then 'friend' when p_days >= 1 then 'known' else 'new' end;
$fn$;
revoke execute on function public.folk_warm(integer) from public, anon, authenticated;

-- ── 3. What they may speak of ───────────────────────────────────────────
-- cat      { kind, name, nature, trick }     mine, once it lives with me; keys, not words. trick: the last it has learnt
-- plant    { kind, stage, max, grown, days }     the one of mine I have watered or planted last, unless it is in a pot. days: since then
-- plants   how many of mine are grown, 3 for more as well
-- flower   { work, title }     the last public artwork I gave one to that has a title, by nobody I have blocked
-- home     'village' | 'atelier' | null
-- walked   I have been for a walk with my cat today or yesterday. No table keeps that: the counts of a day are
--          emptied by the next one. So it is seen by any of three things that a walk leaves behind, and a walk
--          of yesterday can be missed. It is never said that there was none
-- pots     something of mine is in a pot
-- fresh    this account is not older than a week
create or replace function public.folk_facts(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'cat', (
      select jsonb_build_object(
               'kind', f.kind, 'name', f.name,
               'nature', case when public.cat_ways_on() and 'nature' = any (f.found) then f.nature end,
               'trick', (select t.key from public.cat_tricks() t where t.care <= f.care order by t.care desc limit 1))
      from public.cat_friends f
      where f.owner_id = p_user and f.name is not null and public.cats_on()),
    'plant', (
      select jsonb_build_object(
               'kind', case when p.stage >= p.max_stage then p.kind end,
               'stage', p.stage, 'max', p.max_stage, 'grown', p.stage >= p.max_stage,
               'days', greatest(0, public.folk_day() - (w.created_at at time zone 'Asia/Seoul')::date))
      from public.garden_waterings w
      join public.garden_plants p on p.id = w.plant_id
      where w.user_id = p_user and p.owner_id = p_user and p.potted_at is null and public.garden_on()
      order by w.created_at desc
      limit 1),
    'plants', (
      select count(*)
      from (select 1 from public.garden_plants p
            where p.owner_id = p_user and p.stage >= p.max_stage and public.garden_on() limit 3) g),
    'flower', (
      select jsonb_build_object('work', s.id, 'title', btrim(s.art_title))
      from public.hall_flowers f
      join public.mosaic_submissions s on s.id = f.artwork_id
      where f.user_id = p_user and s.parent_id is null and s.is_public and btrim(coalesce(s.art_title, '')) <> ''
        and not exists (select 1 from public.user_blocks b where b.blocker_id = p_user and b.blocked_id = s.author_id)
      order by f.placed_at desc
      limit 1),
    'home', case
      when public.village_on() and exists (select 1 from public.village_lots l where l.owner_id = p_user) then 'village'
      when public.atelier_on() and exists (select 1 from public.ateliers a where a.owner_id = p_user) then 'atelier' end,
    'walked', public.cats_on() and (
      exists (select 1 from public.cat_friends f
              where f.owner_id = p_user and f.day >= public.folk_day() - 1 and f.day_walks > 0)
      or exists (select 1 from public.member_activity a
                 where a.user_id = p_user and a.day >= public.folk_day() - 1 and coalesce((a.counts ->> 'walk')::integer, 0) > 0)
      or exists (select 1 from public.fruit_ledger l
                 where l.user_id = p_user and l.why = 'cat_walk'
                   and l.at >= (public.folk_day() - 1)::timestamp at time zone 'Asia/Seoul')),
    'pots', public.garden_pots_on() and exists (
      select 1 from public.garden_plants p where p.owner_id = p_user and p.potted_at is not null),
    'fresh', coalesce((select u.created_at > now() - interval '7 days' from auth.users u where u.id = p_user), false)
  );
$fn$;
revoke execute on function public.folk_facts(uuid) from public, anon, authenticated;

-- ── 4. What the page asks ───────────────────────────────────────────────
create or replace function public.folk_mind()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := case when not public.folk_on() then 'off' when not public.activity_member(v_uid) then 'signin' end;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;
  return jsonb_build_object(
    'ok', true,
    'reason', null,
    'of', (
      select coalesce(jsonb_object_agg(b.folk, jsonb_build_object(
               'warm',  public.folk_warm(b.day_count),
               'days',  greatest(0, public.folk_day() - b.last_on),
               'heard', to_jsonb(b.heard),
               'told',  (select coalesce(jsonb_object_agg(t.pair ->> 0, t.pair ->> 1), '{}'::jsonb)
                         from jsonb_array_elements(b.told) as t(pair)))), '{}'::jsonb)
      from public.folk_bonds b
      where b.user_id = v_uid),
    'facts', public.folk_facts(v_uid));
end;
$fn$;
revoke execute on function public.folk_mind() from public, anon;
grant execute on function public.folk_mind() to authenticated;

create or replace function public.folk_talk(p_folk text, p_line text, p_answer text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_today   date := public.folk_day();
  v_most    constant integer := 100;       -- talks a day, with all of them together
  v_people  constant integer := 20;
  v_reason  text;
  v_row     public.folk_bonds%rowtype;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := case
    when not public.folk_on() then 'off'
    when not public.activity_member(v_uid) then 'signin'
    when not coalesce(p_folk ~ '^[a-z]{2,20}$' and p_line ~ '^[A-Za-z0-9_-]{1,40}$', false) then 'kind'
    when p_answer is not null and p_answer !~ '^[A-Za-z0-9_-]{1,24}$' then 'kind' end;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;

  perform pg_advisory_xact_lock(hashtext('folk'), hashtext(v_uid::text));
  if (select coalesce(sum(b.day_talks), 0) from public.folk_bonds b where b.user_id = v_uid and b.last_on = v_today) >= v_most
     or (not exists (select 1 from public.folk_bonds b where b.user_id = v_uid and b.folk = p_folk)
         and (select count(*) from public.folk_bonds b where b.user_id = v_uid) >= v_people) then
    return jsonb_build_object('ok', false, 'reason', 'full');
  end if;

  select * into v_row from public.folk_bonds b where b.user_id = v_uid and b.folk = p_folk;
  v_row.heard := array_remove(coalesce(v_row.heard, '{}'::text[]), p_line) || p_line;
  v_row.heard := v_row.heard[greatest(1, cardinality(v_row.heard) - 39):];
  v_row.told := coalesce(v_row.told, '[]'::jsonb);
  if p_answer is not null then
    select jsonb_agg(l.pair order by l.n) into v_row.told
    from (
      select t.pair, t.n
      from jsonb_array_elements(v_row.told || jsonb_build_array(jsonb_build_array(p_line, p_answer))) with ordinality as t(pair, n)
      where t.pair ->> 0 <> p_line or t.n > jsonb_array_length(v_row.told)
      order by t.n desc
      limit 30
    ) l;
  end if;

  insert into public.folk_bonds as b (user_id, folk, last_on, heard, told)
  values (v_uid, p_folk, v_today, v_row.heard, v_row.told)
  on conflict (user_id, folk) do update
     set day_count = b.day_count + (b.last_on < v_today)::integer,
         day_talks = case when b.last_on = v_today then b.day_talks + 1 else 1 end,
         last_on   = v_today,
         heard     = excluded.heard,
         told      = excluded.told
  returning b.day_count into v_row.day_count;
  return jsonb_build_object('ok', true, 'reason', null, 'warm', public.folk_warm(v_row.day_count));
end;
$fn$;
revoke execute on function public.folk_talk(text, text, text) from public, anon;
grant execute on function public.folk_talk(text, text, text) to authenticated;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('folkEnabled', true), updated_at = now()
 where id = true and not (settings ? 'folkEnabled');
