-- area: hall
-- ko: 피크닉 도시락을 만들어 고양이와 먹기, 그리고 새 주민(소포·별똥·물결·돌이)이 우편을 알려 주기
-- en: A picnic lunch from the workshop, eaten with one's cat, and four more villagers, one of whom brings word of the mail
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0128_workshop.sql and after the page that has all this is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- What it is all about: js/hall-picnic-plan.js. Asked by js/hall-workshop-data.js, js/hall-neighbour-data.js and js/hall-folk-data.js.
-- Builds on supabase_hall.sql, 0066_hall_present.sql, 0069_garden_fruits.sql, 0085_atelier_letters.sql, 0095_cats.sql, 0111_photo_album.sql,
-- 0125_folk.sql, 0127_neighbours.sql and 0128_workshop.sql.
--
--   workshop_make(ticket, 'lunch')    as anything else that is made there (0128): cloth, paper, twig and three picture fruits; 'full': five are ready · 'off'
--   State (0128) has                  lunch: how many of them are ready
--   picnic_open(ticket) → { ok, workshop, cat, learnt, reason }      the mat is spread: takes one lunch.  'none' | 'error' | 'off' | 'signin'
--             cat, learnt   as with cat_play, when my cat is out with me and this has brought us closer: with the first picnic of a day; else null
--   picnic_back(ticket) → { ok, workshop, reason }                   nobody knows what has become of that ticket: if it has taken a lunch, here it is again
--   picnic_shared(cat)  → { ok, knows, reason }                      a neighbour's cat (its id as in cat_near, 0127) was there: a day more on which we have met.
--             'none' (no picnic of mine in the last 15 minutes) | 'many' (three a picnic) | 'gone' | 'off' | 'signin'
--   folk_mind()                       facts.mail: 'letter' | 'present' | 'flower' | null: what waits for me, or came since I was last told; never from whom
--   folk_mail_told() → { ok, reason }                                now I have been told
--
-- NO LUNCH IS EVER LOST. The page draws a ticket for each picnic and keeps it until the answer has come. The same ticket again opens the same picnic and takes nothing.
-- Or the page asks it back: then that ticket is over for good, whichever of the two arrives first (a late picnic_open says 'error'). A ticket is remembered for 30 days, or until there are a hundred newer ones.
-- Whoever asked a lunch back after having had the picnic would have had it for nothing; that is no more than three fruits, and brings the cat no closer.
--
-- WHAT IS NOT SHOWN ANYWHERE   how often somebody has had a picnic, with whom, and that there is a table for it at all (table picnics is there for the tickets).
-- The owner of a cat that came along is not told; the cat only knows me better, as after a treat (0127).
--
-- WHO WAITS FOR WHOM   as in 0128: line 'hall' of the member first. Nothing here stands in line 'atelier'. folk_mail_told changes one row of its own.
--
-- DEFINED AGAIN HERE, each from its newest version
--   workshop_things   0128: 'lunch'        workshop_state  0128: lunch           workshop_make   0128: 'lunch'
--   favour_take       0128: three more     folk_facts      0125: mail            fruit_flow_kind 0128: 'lunch'        join_kind   0128: 'picnic'
-- AFTER RUNNING ANY OF 0097, 0103, 0114, 0125, 0127 OR 0128 AGAIN, RUN THIS FILE AGAIN (and the others in between that they ask for).
--
-- IT SWITCHES ITSELF ON: the site options picnicEnabled and folkMore, each unless an admin has saved it before, "off" included.
-- A missing key is a no. TO TAKE IT BACK: switch them off there; lunches that are ready stay.

-- ── 1. What is kept ─────────────────────────────────────────────────────
-- (Five may be made; one more can come back.)
alter table public.workshops add column if not exists lunches smallint not null default 0;
alter table public.workshops drop constraint if exists workshops_lunches_check;
alter table public.workshops add constraint workshops_lunches_check check (lunches between 0 and 9);

-- The tickets of the last 30 days.
-- back      given back, or never to be used
-- closer    it has brought my cat and me closer · learnt: what it learnt by it
-- cats      the ids, as they are for me, of the neighbours' cats that came
create table if not exists public.picnics (
  user_id  uuid not null references auth.users(id) on delete cascade,
  ticket   uuid not null,
  at       timestamptz not null default now(),
  back     boolean not null default false,
  closer   boolean not null default false,
  learnt   text,
  cats     text[] not null default '{}'::text[],
  primary key (user_id, ticket)
);
alter table public.picnics enable row level security;
revoke all on public.picnics from anon, authenticated;

-- When somebody was last told of their mail.
create table if not exists public.folk_mail (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  told_at  timestamptz not null default now()
);
alter table public.folk_mail enable row level security;
revoke all on public.folk_mail from anon, authenticated;

-- ── 2. The options ──────────────────────────────────────────────────────
create or replace function public.picnic_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.workshop_on() and coalesce(
    (select (s.settings ->> 'picnicEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.picnic_on() from public, anon, authenticated;

create or replace function public.folk_more_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.folk_on() and coalesce(
    (select (s.settings ->> 'folkMore')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.folk_more_on() from public, anon, authenticated;

-- ── 3. The lunch is made at the workshop ────────────────────────────────
-- As in 0128, with one more thing.
create or replace function public.workshop_things()
returns table (key text, item text, sort text, takes jsonb, treats integer, fruits integer)
language sql
immutable
set search_path = public
as $fn$
  select t.key, t.item, t.sort, t.takes::jsonb, t.treats, t.fruits from (values
    ('box',  'box_paper', 'thing', '{"paper": 3}', 0, 0),
    ('ball', 'ball_wool', 'thing', '{"yarn": 3}', 0, 0),
    ('cake', 'cat_cake',  'treat', '{"paper": 1}', 2, 2),
    ('wand', null,        'wand',  '{"twig": 1, "feather": 2, "yarn": 1}', 0, 0),
    ('bed',  'bed_cat',   'thing', '{"cloth": 3, "yarn": 1, "twig": 1}', 0, 0),
    ('lunch', null,       'lunch', '{"cloth": 1, "paper": 1, "twig": 1}', 0, 3)
  ) as t (key, item, sort, takes, treats, fruits);
$fn$;
revoke execute on function public.workshop_things() from public, anon, authenticated;

-- As in 0128, and: lunch.
create or replace function public.workshop_state(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  with mine as (
    select coalesce(w.seq, 0) as seq, coalesce(w.wand, false) as wand, coalesce(w.lunches, 0) as lunches, coalesce(w.things, '{}'::text[]) as things,
           jsonb_build_object('twig', coalesce(w.twig, 0), 'feather', coalesce(w.feather, 0), 'yarn', coalesce(w.yarn, 0),
                              'cloth', coalesce(w.cloth, 0), 'paper', coalesce(w.paper, 0)) as mats,
           case when w.day = public.cat_day() then w.found else 0 end as found,
           case when w.day = public.cat_day() then w.picked else '{}'::integer[] end as picked
    from (select p_user as id) u left join public.workshops w on w.user_id = u.id
  )
  select jsonb_build_object(
    'seq',    m.seq,
    'mats',   m.mats,
    'wand',   m.wand,
    'lunch',  m.lunches,
    'made',   to_jsonb(m.things),
    'spill',  case when m.found >= public.hall_number('workshopDaily', 12, 0, 100) then '[]'::jsonb else coalesce((
                select jsonb_agg(jsonb_build_object('n', g.n, 'mat', l.mat) order by g.n)
                from generate_series(1, round(public.hall_number('workshopSpills', 3, 0, 10))::integer) as g(n)
                cross join lateral (select public.workshop_lies(p_user, public.cat_day(), g.n) as mat) l
                where not (g.n = any (m.picked)) and (m.mats ->> l.mat)::integer < 50), '[]'::jsonb) end,
    'treats', coalesce((
                select sum(o.qty) from public.hall_items_owned o join public.hall_item_catalog c on c.key = o.item_key
                where o.user_id = p_user and c.slot = 'cat' and c.season is distinct from 'made'), 0))
  from mine m;
$fn$;
revoke execute on function public.workshop_state(uuid) from public, anon, authenticated;

-- As in 0128, and: a lunch, which is only counted.
create or replace function public.workshop_make(p_ticket uuid, p_key text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text := public.workshop_why(v_uid);
  v_row    public.workshops%rowtype;
  v_thing  record;
  v_key    text;
  v_n      integer;
  v_fruits integer;
  v_treats jsonb := '{}'::jsonb;
  v_things jsonb := '{}'::jsonb;
  v_answer jsonb;
begin
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'left', null, 'workshop', null, 'reason', v_reason);
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  perform public.workshop_begin(v_uid);
  select * into v_row from public.workshops w where w.user_id = v_uid;
  if v_row.ticket = p_ticket then
    return v_row.made || jsonb_build_object('workshop', public.workshop_state(v_uid));
  end if;

  -- Everything is checked before anything is taken.
  select * into v_thing from public.workshop_things() t where t.key = p_key;
  if v_thing.key is null or p_ticket is null then
    v_reason := 'error';
  elsif v_thing.sort = 'lunch' and not public.picnic_on() then
    v_reason := 'off';
  elsif v_thing.sort = 'wand' and v_row.wand then
    v_reason := 'has';
  elsif v_thing.sort = 'lunch' and v_row.lunches >= 5 then
    v_reason := 'full';
  elsif exists (select 1 from jsonb_each_text(v_thing.takes) m where (to_jsonb(v_row) ->> m.key)::integer < m.value::integer)
        or (public.workshop_state(v_uid) ->> 'treats')::integer < v_thing.treats
        or public.fruit_change(v_uid, 0, 'ask') < v_thing.fruits then
    v_reason := 'short';
  elsif v_thing.sort = 'thing' then
    -- In line with buying, selling and putting up (0070, 0071).
    perform pg_advisory_xact_lock(hashtext('atelier'), hashtext(v_uid::text));
    if public.atelier_has(v_uid, v_thing.item) >= 6 then
      v_reason := 'full';
    end if;
  end if;
  -- The purse: somebody may just be spending what is in it (atelier_buy stands in another line).
  if v_reason is null and v_thing.fruits > 0 then
    v_fruits := public.fruit_change(v_uid, -v_thing.fruits, case when v_thing.sort = 'lunch' then 'lunch' else 'workshop' end);
    if v_fruits is null then
      v_reason := 'short';
    end if;
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'left', null, 'workshop', public.workshop_state(v_uid), 'reason', v_reason);
  end if;

  for i in 1 .. v_thing.treats loop
    select o.item_key into v_key
    from public.hall_items_owned o join public.hall_item_catalog c on c.key = o.item_key
    where o.user_id = v_uid and o.qty > 0 and c.slot = 'cat' and c.season is distinct from 'made'
    order by o.qty desc, o.item_key limit 1;
    update public.hall_items_owned o set qty = o.qty - 1 where o.user_id = v_uid and o.item_key = v_key returning o.qty into v_n;
    v_treats := v_treats || jsonb_build_object(v_key, v_n);
  end loop;
  if v_thing.sort = 'treat' then
    insert into public.hall_items_owned as o (user_id, item_key) values (v_uid, v_thing.item)
    on conflict (user_id, item_key) do update set qty = o.qty + 1
    returning o.qty into v_n;
    v_treats := v_treats || jsonb_build_object(v_thing.item, v_n);
  elsif v_thing.sort = 'thing' then
    insert into public.atelier_owned as o (user_id, item_key) values (v_uid, v_thing.item)
    on conflict (user_id, item_key) do update set qty = o.qty + 1
    returning o.qty into v_n;
    v_things := jsonb_build_object(v_thing.item, v_n);
  end if;
  v_answer := jsonb_build_object('ok', true, 'left', jsonb_build_object('treats', v_treats, 'things', v_things, 'fruits', v_fruits), 'reason', null);
  update public.workshops w
     set twig    = w.twig    - coalesce((v_thing.takes ->> 'twig')::integer, 0),
         feather = w.feather - coalesce((v_thing.takes ->> 'feather')::integer, 0),
         yarn    = w.yarn    - coalesce((v_thing.takes ->> 'yarn')::integer, 0),
         cloth   = w.cloth   - coalesce((v_thing.takes ->> 'cloth')::integer, 0),
         paper   = w.paper   - coalesce((v_thing.takes ->> 'paper')::integer, 0),
         things = case when p_key = any (w.things) then w.things else w.things || p_key end,
         lunches = w.lunches + (v_thing.sort = 'lunch')::integer,
         wand = w.wand or v_thing.sort = 'wand', seq = w.seq + 1, ticket = p_ticket, made = v_answer
   where w.user_id = v_uid;
  return v_answer || jsonb_build_object('workshop', public.workshop_state(v_uid));
end;
$fn$;
revoke execute on function public.workshop_make(uuid, text) from public, anon;
grant execute on function public.workshop_make(uuid, text) to authenticated;

-- ── 4. The picnic ───────────────────────────────────────────────────────
create or replace function public.picnic_open(p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text := public.workshop_why(v_uid);
  v_row    public.picnics%rowtype;
begin
  if v_reason is null and not public.picnic_on() then
    v_reason := 'off';
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'workshop', null, 'cat', null, 'learnt', null, 'reason', v_reason);
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select * into v_row from public.picnics p where p.user_id = v_uid and p.ticket = p_ticket;
  if v_row.ticket is null and p_ticket is not null then
    update public.workshops w set lunches = w.lunches - 1, seq = w.seq + 1 where w.user_id = v_uid and w.lunches > 0;
    if found then
      -- Once a day it brings my cat and me closer, as much as a treat does.
      if public.cats_on()
         and exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.name is not null and f.out_at is not null)
         and not exists (select 1 from public.picnics p
                         where p.user_id = v_uid and p.closer and (p.at at time zone 'Asia/Seoul')::date = public.cat_day()) then
        v_row.closer := true;
        v_row.learnt := public.cat_care(v_uid, 2);
      end if;
      -- (No more than some hundred rows each, however often somebody opens one and asks it back.)
      delete from public.picnics p where p.user_id = v_uid and (p.at < now() - interval '30 days' or (not p.closer and p.at < (
        select q.at from public.picnics q where q.user_id = v_uid order by q.at desc offset 100 limit 1)));
      insert into public.picnics (user_id, ticket, closer, learnt) values (v_uid, p_ticket, coalesce(v_row.closer, false), v_row.learnt)
      returning * into v_row;
    else
      v_reason := 'none';
    end if;
  elsif p_ticket is null or v_row.back then
    v_reason := 'error';
  end if;
  return jsonb_build_object('ok', v_reason is null, 'workshop', public.workshop_state(v_uid), 'reason', v_reason,
    'cat',    case when v_reason is null and v_row.closer then public.cat_mine(v_uid) end,
    'learnt', case when v_reason is null then v_row.learnt end);
end;
$fn$;
revoke execute on function public.picnic_open(uuid) from public, anon;
grant execute on function public.picnic_open(uuid) to authenticated;

-- (Also while there are no picnics: it is mine.)
create or replace function public.picnic_back(p_ticket uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text := public.workshop_why(v_uid);
begin
  if v_reason is null and p_ticket is null then
    v_reason := 'error';
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'workshop', null, 'reason', v_reason);
  end if;
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  update public.picnics p set back = true where p.user_id = v_uid and p.ticket = p_ticket and not p.back;
  if found then
    update public.workshops w set lunches = w.lunches + 1, seq = w.seq + 1 where w.user_id = v_uid and w.lunches < 9;
  elsif (select count(*) from public.picnics p where p.user_id = v_uid) < 200 then
    insert into public.picnics (user_id, ticket, back) values (v_uid, p_ticket, true) on conflict (user_id, ticket) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'workshop', public.workshop_state(v_uid), 'reason', null);
end;
$fn$;
revoke execute on function public.picnic_back(uuid) from public, anon;
grant execute on function public.picnic_back(uuid) to authenticated;

-- Whose cat it is, is found out as in cat_near_treat (0127), and is told as little.
create or replace function public.picnic_shared(p_cat text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_row     public.picnics%rowtype;
  v_cat     uuid;
  v_knows   text;
begin
  v_reason := public.cat_near_begin(v_uid);
  if v_reason is null and not public.picnic_on() then
    v_reason := 'off';
  end if;
  if v_reason is null then
    perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
    select * into v_row from public.picnics p
    where p.user_id = v_uid and not p.back and p.at > now() - interval '15 minutes'
    order by p.at desc limit 1;
    if v_row.ticket is null then
      v_reason := 'none';
    elsif not coalesce(p_cat = any (v_row.cats), false) and cardinality(v_row.cats) >= 3 then
      v_reason := 'many';
    else
      select s.owner_id into v_cat from public.cat_strollers(v_uid) s where public.cat_near_id(s.stroll_id, v_uid) = p_cat;
      if v_cat is null then
        v_reason := 'gone';
      else
        v_knows := public.cat_near_met(v_uid, v_cat);
        update public.picnics p set cats = p.cats || p_cat
         where p.user_id = v_uid and p.ticket = v_row.ticket and not (p_cat = any (p.cats));
      end if;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'knows', v_knows, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.picnic_shared(text) from public, anon;
grant execute on function public.picnic_shared(text) to authenticated;

-- ── 5. Word of the mail ─────────────────────────────────────────────────
-- letter    an invitation to an atelier that I have not looked at and that still holds (as in atelier_letters, 0085)
-- present   something to wear, a snack, fruits or a photograph, from anybody but me. Most of them are opened on the way in: that it has come is what is said
-- flower    on an artwork of mine
create or replace function public.folk_mail_of(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  with since as (
    select greatest(now() - interval '14 days',
                    coalesce((select m.told_at from public.folk_mail m where m.user_id = p_user), '-infinity'::timestamptz)) as at
  )
  select case
    when public.atelier_letters_on() and exists (
      select 1 from public.atelier_letters l, since s
      where l.to_id = p_user and l.seen_at is null and l.gone_at is null and l.taken_at is null and l.left_at > s.at
        and public.activity_member(l.from_id) and public.atelier_may(l.from_id, p_user)) then 'letter'
    when exists (
      select 1 from public.hall_presents g, since s
      where g.to_id = p_user and g.at > s.at and g.from_id is distinct from p_user)
      or exists (
      select 1 from public.fruit_presents g, since s
      where g.to_id = p_user and g.at > s.at and g.from_id is distinct from p_user)
      or (public.photos_on() and exists (
      select 1 from public.photo_album a, since s
      where a.owner_id = p_user and a.by_id <> p_user and a.gone_at is null and a.got_at > s.at
        and not public.hall_blocked(p_user, a.by_id))) then 'present'
    when exists (
      select 1 from public.mosaic_submissions w join public.hall_flowers f on f.artwork_id = w.id, since s
      where w.author_id = p_user and w.parent_id is null and f.placed_at > s.at and f.user_id is distinct from p_user
        and (f.user_id is null or not public.hall_blocked(p_user, f.user_id))) then 'flower' end;
$fn$;
revoke execute on function public.folk_mail_of(uuid) from public, anon, authenticated;

create or replace function public.folk_mail_told()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := case when not public.folk_more_on() then 'off' when not public.activity_member(v_uid) then 'signin' end;
  if v_reason is null then
    insert into public.folk_mail as m (user_id, told_at) values (v_uid, now())
    on conflict (user_id) do update set told_at = excluded.told_at;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.folk_mail_told() from public, anon;
grant execute on function public.folk_mail_told() to authenticated;

-- As in 0125, and: mail.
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
    'mail',  case when public.folk_more_on() then public.folk_mail_of(p_user) end,
    'fresh', coalesce((select u.created_at > now() - interval '7 days' from auth.users u where u.id = p_user), false)
  );
$fn$;
revoke execute on function public.folk_facts(uuid) from public, anon, authenticated;

-- ── 6. The new villagers may ask for a favour, too ──────────────────────
-- As in 0128, and: Sopo, Byeol and Mulgyeol, what anybody may ask (favour_kinds, 0127). Dori says one sentence and asks for nothing.
create or replace function public.favour_take(p_folk text, p_key text, p_what text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_row     public.folk_favours%rowtype;
begin
  v_reason := public.favour_begin(v_uid);
  if v_reason is null then
    select * into v_row from public.folk_favours f where f.user_id = v_uid;
    v_reason := case
      when not coalesce(p_folk = any (array['saesun', 'yeobaek', 'salgu', 'bopul'])
                        or (p_folk = any (array['sopo', 'byeol', 'mulgyeol']) and public.folk_more_on()), false)
        or not exists (select 1 from public.favour_kinds() k where k.key = p_key and coalesce(k.folk, p_folk) = p_folk)
        or (p_what is not null and p_what !~ '^[A-Za-z0-9_-]{1,24}$') then 'kind'
      -- (The same once more, after a lost answer: that is a yes.)
      when v_row.key is not null and not (v_row.key = p_key and v_row.folk = p_folk) then 'has'
      when v_row.key is null and v_row.asked_on >= public.folk_day() then 'asked'
      when not exists (select 1 from public.folk_bonds b where b.user_id = v_uid and b.folk = p_folk) then 'new' end;
    if v_reason is null and v_row.key is null then
      update public.folk_favours f
         set folk = p_folk, key = p_key, what = p_what, taken_at = now(), done_at = null, asked_on = public.folk_day(),
             gave = null, gave_at = null, gave_by = null
       where f.user_id = v_uid;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'favour', public.favour_of(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.favour_take(text, text, text) from public, anon;
grant execute on function public.favour_take(text, text, text) to authenticated;

-- ── 7. Lines in the tables of the admin page ────────────────────────────
-- As in 0128, with one more word: 'lunch'.
create or replace function public.fruit_flow_kind(p_why text, p_by integer)
returns text
language sql
immutable
set search_path = public
as $fn$
  select case when p_by > 0 then
    case p_why
      when 'pick' then 'pick'                    -- 0069
      when 'mini' then 'game'                    -- 0071, 0075
      when 'treasure' then 'treasure'            -- 0089
      when 'cat_walk' then 'walk'                -- 0096
      when 'level' then 'level'                  -- 0101
      when 'stay' then 'stay'                    -- 0114
      when 'folk_gift' then 'folk'               -- 0127
      when 'welcome' then 'welcome'              -- 0100
      when 'atelier_gift' then 'atelier'         -- 0070, the first ten
      when 'atelier_sell' then 'sell'            -- 0071
      when 'present' then 'present'              -- 0069
      when 'admin' then 'admin'                  -- 0074
      else 'other' end
  else
    case
      when p_why = 'atelier_buy' then 'buy'      -- 0070, 0099
      when p_why like 'cat\_wear%' then 'catwear' -- 0096: with the thing itself behind a colon
      when p_why = 'workshop' then 'workshop'    -- 0128, a cake
      when p_why = 'lunch' then 'lunch'          -- 0129
      when p_why = 'gift' then 'gift'            -- 0069, 0091
      else 'other' end
  end;
$fn$;
revoke execute on function public.fruit_flow_kind(text, integer) from public, anon, authenticated;

-- As in 0128 (KINDS in js/guest.js), with one more word: 'picnic'.
create or replace function public.join_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select coalesce(p_kind in ('top', 'other', 'game', 'inapp', 'hello', 'flower', 'view', 'garden', 'atelier', 'polaroid',
                             'letter', 'look', 'present', 'snack', 'cat', 'items', 'photo', 'lot', 'claim', 'make', 'picnic'), false);
$fn$;
revoke execute on function public.join_kind(text) from public, anon, authenticated;

-- ── 8. Switch it on ─────────────────────────────────────────────────────
-- Each only while nobody has decided about it (see the header): what is there already wins.
update public.site_settings
   set settings = '{"picnicEnabled": true, "folkMore": true}'::jsonb || settings, updated_at = now()
 where id = true and not (settings ?& array['picnicEnabled', 'folkMore']);
