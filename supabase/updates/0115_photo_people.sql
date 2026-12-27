-- area: hall
-- ko: 단체 사진 — 사진을 찍을 때 곁에 있는 다른 회원의 캐릭터도 함께 나오기 (나까지 최대 5명, 이름은 남기지 않으며 메뉴에서 끌 수 있음)
-- en: Group photos — members close by are on a photo too (five with oneself, no names; anybody can opt out)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0112_photo_cats.sql and after the page that uses it is up. Idempotent: running
-- the whole file again changes nothing that is there.
--
-- Whoever takes a photo of themselves has the members on it who stand beside them,
-- four at most. As ever no picture is kept: of each of them only where they stood
-- and how, and what they wore, which is looked up HERE, not said by the browser.
--
--     scene.people   [{ look, pose, x, z, yaw, seat }, …], the nearest first, in the metres
--                    of the scene; written by photo_crowd, read by js/hall-atelier-still.js
--     who            uuid[], the same people in the same order: a column of photo_album and
--                    atelier_photos that no browser is ever given
--
-- NOBODY IS NAMED. Neither a name nor an id is in the scene, nor in any answer.
--
-- WHO IS ON ONE: signed up to the end, has not switched it off (photo_shy: "show me on
-- other people's photos" in the hall's menu), and neither has blocked the other. That is
-- looked at when the photo is taken AND each time it is read (photo_with): whoever deletes
-- the account, switches it off or blocks somebody later is gone from the photos there are,
-- too. One who may not be on it is left out without a word; the photo is kept.
-- That they really stood there the database cannot know: it knows no positions, as
-- with everything that is said in the hall. It sees to it that nobody is further from
-- the photographer than somebody beside them can be.
--
-- Whose photo it is, who may hang it, hand it over and take it down: as before. It is a
-- photo of whoever took it.
--
-- ROOM. A wall takes 8 KB for a scene (0070), an album 12 (0111); every photo must be able to
-- hang. When there is too much of it, first the other cats go, then the plants furthest
-- away, and only then people, the furthest first (photo_fit).
--
--   photo_people(ids) → { ok, may: [ids], reason }    which of those beside me may be on it; asked once when the
--                                       camera opens. Why one may not is not said
--   photo_shown(on) → { ok, on, reason }    whether I am on other people's photos; on null: only asked
--
-- Defined again here, each as it is in the file named but for those people:
--   photo_told, photo_take, photo_hang, photo_give, atelier_photos   0111_photo_album.sql
--   atelier_hang                                                     0107_cat_photos.sql
-- (photo_scene stays as 0112_photo_cats.sql has it.) THIS FILE HAS THE NEWEST OF THEM.
-- WHEN 0070, 0087, 0107, 0111 OR 0112 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT.
--
-- IT SWITCHES ITSELF ON: the site option photoPeople, unless an admin has saved it
-- before, "off" included. TO TAKE IT BACK: switch it off there; photos that have been
-- taken stay as they are.

-- ── 1. Tables ───────────────────────────────────────────────────────────
alter table public.photo_album    add column if not exists who uuid[];
alter table public.atelier_photos add column if not exists who uuid[];

-- Whoever is in it is on nobody else's photos.
create table if not exists public.photo_shy (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  at       timestamptz not null default now()
);
alter table public.photo_shy enable row level security;
revoke all on public.photo_shy from anon, authenticated;

-- ── 2. Who may be on one ────────────────────────────────────────────────
-- A missing key is a no.
create or replace function public.photo_people_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((select (s.settings ->> 'photoPeople')::boolean from public.site_settings s where s.id = true), false)
    and (public.photos_on() or (public.atelier_on() and public.hall_on('atelierPhotos')));
$fn$;
revoke execute on function public.photo_people_on() from public, anon, authenticated;

create or replace function public.photo_person(p_who uuid, p_by uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select p_who is not null and public.photo_member(p_who)
    and not exists (select 1 from public.photo_shy s where s.user_id = p_who)
    and not public.hall_blocked(p_who, p_by);
$fn$;
revoke execute on function public.photo_person(uuid, uuid) from public, anon, authenticated;

create or replace function public.photo_people(p_ids uuid[])
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.photo_people_on() then
    return jsonb_build_object('ok', false, 'may', '[]'::jsonb, 'reason', 'off');
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'may', (
    select coalesce(jsonb_agg(i.id), '[]'::jsonb)
    from (select distinct u.id from unnest(p_ids[1:8]) as u(id)) i
    where i.id <> v_uid and public.photo_person(i.id, v_uid)));
end;
$fn$;
revoke execute on function public.photo_people(uuid[]) from public, anon;
grant execute on function public.photo_people(uuid[]) to authenticated;

-- (Also while the option is off: nobody is ever kept from saying no.)
create or replace function public.photo_shown(p_on boolean default null)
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
  end if;
  if p_on then
    delete from public.photo_shy s where s.user_id = v_uid;
  elsif not p_on then
    insert into public.photo_shy (user_id) values (v_uid) on conflict (user_id) do nothing;
  end if;
  return jsonb_build_object('ok', true, 'reason', null,
    'on', not exists (select 1 from public.photo_shy s where s.user_id = v_uid));
end;
$fn$;
revoke execute on function public.photo_shown(boolean) from public, anon;
grant execute on function public.photo_shown(boolean) to authenticated;

-- ── 3. Into a scene, and out of it ──────────────────────────────────────
-- With them in it, and no larger than a wall takes (see ROOM). At least the photo itself.
create or replace function public.photo_fit(p_scene jsonb, p_people jsonb)
returns jsonb
language plpgsql
immutable
set search_path = public
as $fn$
declare
  v_scene  jsonb := p_scene || jsonb_build_object('people', p_people);
  v_most   constant integer := 8100;
begin
  if octet_length(v_scene::text) > v_most then
    v_scene := (v_scene - 'cats') #- '{place,cats}';
  end if;
  while octet_length(v_scene::text) > v_most and jsonb_typeof(v_scene #> '{place,pl}') = 'array'
        and jsonb_array_length(v_scene #> '{place,pl}') > 0 loop
    v_scene := v_scene #- '{place,pl,-1}';
  end loop;
  while octet_length(v_scene::text) > v_most and jsonb_array_length(v_scene -> 'people') > 0 loop
    v_scene := v_scene #- '{people,-1}';
  end loop;
  -- (Nobody could be on it: then nothing has to make room for them, either.)
  if jsonb_array_length(v_scene -> 'people') = 0 then
    return p_scene;
  end if;
  return v_scene;
end;
$fn$;
revoke execute on function public.photo_fit(jsonb, jsonb) from public, anon, authenticated;

-- photo_crowd(whose photo, what the browser says, the scene as it is kept) →
-- { scene, who }, or null: nobody else is on it. Each of them:
--   { id, pose, x, z, yaw, seat, flower, paint }    flower and paint as for oneself (0111): the flower only if it is theirs
-- Whoever is not right, or may not be on it, is left out, and only they.
create or replace function public.photo_crowd(p_user uuid, p_people jsonb, p_scene jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_two    boolean := (p_scene ->> 'v') = '2';
  v_one    jsonb;
  v_id     uuid;
  v_look   public.hall_characters%rowtype;
  v_of     integer;
  v_paint  jsonb;
  v_x      numeric;
  v_z      numeric;
  v_seat   numeric;
  v_people jsonb := '[]'::jsonb;
  v_who    uuid[] := '{}';
  v_scene  jsonb;
begin
  if p_people is null or jsonb_typeof(p_people) <> 'array' or not public.photo_people_on() then
    return null;
  end if;
  for v_one in select e.v from jsonb_array_elements(p_people) with ordinality as e(v, n) where e.n <= 12 order by e.n loop
    exit when cardinality(v_who) >= 4;
    if jsonb_typeof(v_one) <> 'object' or coalesce(v_one ->> 'id', '') !~* '^[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}$'
       or coalesce(v_one ->> 'pose', '') not in ('stand', 'wave', 'cheer', 'shy', 'sit')
       or jsonb_typeof(v_one -> 'x') is distinct from 'number' or jsonb_typeof(v_one -> 'z') is distinct from 'number'
       or jsonb_typeof(v_one -> 'yaw') is distinct from 'number' or coalesce(jsonb_typeof(v_one -> 'seat'), 'number') <> 'number' then
      continue;
    end if;
    v_id := (v_one ->> 'id')::uuid;
    v_x := (v_one ->> 'x')::numeric;
    v_z := (v_one ->> 'z')::numeric;
    v_seat := coalesce((v_one ->> 'seat')::numeric, 0);
    -- Three metres, and a step aside.
    if v_id = p_user or v_id = any (v_who) or abs(v_x) > 100 or abs(v_z) > 100
       or (v_x - (p_scene ->> 'x')::numeric) ^ 2 + (v_z - (p_scene ->> 'z')::numeric) ^ 2 > 17.64
       or (not v_two and (v_x < 0 or v_z < 0)) or v_seat not between 0 and 3
       or (v_one ->> 'yaw')::numeric not between -7 and 7
       or not public.photo_person(v_id, p_user) then
      continue;
    end if;

    v_paint := null;
    v_of := public.atelier_num(v_one #> '{paint,of}', 1, 14)::integer;
    if v_of is not null and jsonb_typeof(v_one #> '{paint,colors}') = 'array' then
      v_paint := jsonb_build_object('of', v_of, 'colors', (
        select coalesce(jsonb_agg(lower(c.color) order by c.n), '[]'::jsonb)
        from (select x.color, x.n
              from jsonb_array_elements_text(v_one #> '{paint,colors}') with ordinality as x (color, n)
              where x.color ~* '^#[0-9a-f]{6}$'
              order by x.n
              limit v_of) c));
    end if;
    select * into v_look from public.hall_characters c where c.user_id = v_id;
    v_people := v_people || jsonb_build_array(jsonb_build_object(
      'pose', v_one ->> 'pose', 'x', round(v_x, 3), 'z', round(v_z, 3), 'yaw', round((v_one ->> 'yaw')::numeric, 3), 'seat', round(v_seat, 3),
      'look', jsonb_build_object(
        'colors',  to_jsonb(coalesce(v_look.colors, '{}'::text[])),
        'patches', to_jsonb(coalesce(v_look.patches, '{}'::text[])),
        'head',    case when v_look.user_id is null then 'sprout' else v_look.head end,
        'face',    v_look.face,
        'neck',    v_look.neck,
        'flower',  case when (v_one ->> 'flower') = v_look.flower then v_look.flower end,
        'paint',   v_paint,
        'skin',    coalesce(v_look.skin, 'cream')) || coalesce(v_look.places, '{}'::jsonb)));
    v_who := v_who || v_id;
  end loop;
  if cardinality(v_who) = 0 then
    return null;
  end if;
  v_scene := public.photo_fit(p_scene, v_people);
  if not v_scene ? 'people' then
    return null;
  end if;
  return jsonb_build_object('scene', v_scene, 'who', to_jsonb(v_who[1:jsonb_array_length(v_scene -> 'people')]));
end;
$fn$;
revoke execute on function public.photo_crowd(uuid, jsonb, jsonb) from public, anon, authenticated;

-- A scene as somebody may see it now: without those who are gone, who have switched it
-- off, or who and the photographer, or who and the one looking, have blocked one another.
create or replace function public.photo_with(p_scene jsonb, p_who uuid[], p_by uuid, p_viewer uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select case when p_scene is null or not p_scene ? 'people' then p_scene
    else (p_scene - 'people') || coalesce((
      select jsonb_build_object('people', jsonb_agg(e.v order by e.n))
      from jsonb_array_elements(p_scene -> 'people') with ordinality as e(v, n)
      where public.photo_person(p_who[e.n::integer], p_by) and not public.hall_blocked(p_who[e.n::integer], p_viewer)
      having count(*) > 0), '{}'::jsonb) end;
$fn$;
revoke execute on function public.photo_with(jsonb, uuid[], uuid, uuid) from public, anon, authenticated;

-- ── 4. What was there before, with them ─────────────────────────────────
-- (As 0111 has it.)
create or replace function public.photo_told(p_photo public.photo_album)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
    'id',    p_photo.id,
    'by',    public.atelier_person(p_photo.by_id),
    'at',    p_photo.at,
    'scene', public.photo_with(p_photo.scene, p_photo.who, p_photo.by_id, p_photo.owner_id),
    'mine',  p_photo.by_id = p_photo.owner_id,
    'from',  case when p_photo.by_id <> p_photo.owner_id then public.atelier_person(p_photo.by_id) end,
    'hung',  exists (select 1 from public.atelier_photos w
                     where w.owner_id = p_photo.owner_id and w.root_id = coalesce(p_photo.root_id, p_photo.id) and w.gone_at is null));
$fn$;
revoke execute on function public.photo_told(public.photo_album) from public, anon, authenticated;

-- (As 0111 has it.)
create or replace function public.photo_take(p_ticket uuid, p_scene jsonb, p_atelier uuid default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_scene  jsonb;
  v_crowd  jsonb;
  v_who    uuid[];
  v_photo  public.photo_album%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.photos_on() or (p_atelier is not null and not (public.atelier_on() and public.hall_on('atelierPhotos'))) then
    v_reason := 'off';
  elsif p_ticket is null or not public.photo_member(v_uid) then
    v_reason := 'error';
  else
    perform pg_advisory_xact_lock(hashtext('photo_album'), hashtext(v_uid::text));
    select * into v_photo from public.photo_album a where a.owner_id = v_uid and a.ticket = p_ticket;
    if v_photo.id is not null and v_photo.gone_at is null then
      return jsonb_build_object('ok', true, 'photo', public.photo_told(v_photo), 'reason', null);
    end if;
    if v_photo.id is not null then
      v_reason := 'error';          -- (kept once and thrown away since)
    elsif p_atelier is not null and not public.atelier_may(p_atelier, v_uid) then
      v_reason := 'closed';
    elsif (select count(*) from public.photo_album a
           where a.owner_id = v_uid and a.by_id = v_uid and a.got_at > now() - interval '24 hours') >= 30 then
      v_reason := 'today';
    elsif public.photo_count(v_uid) >= 100 then
      v_reason := 'full';
    else
      v_scene := public.photo_scene(v_uid, p_scene, p_atelier);
      if v_scene is null then
        v_reason := 'error';
      else
        v_crowd := public.photo_crowd(v_uid, p_scene -> 'people', v_scene);
        if v_crowd is not null then
          v_scene := v_crowd -> 'scene';
          v_who := array(select w.id::uuid from jsonb_array_elements_text(v_crowd -> 'who') with ordinality as w(id, n) order by w.n);
        end if;
      end if;
    end if;
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'photo', null, 'reason', v_reason);
  end if;

  -- What was thrown away and no longer counts for a day.
  delete from public.photo_album a
   where a.owner_id = v_uid and a.gone_at is not null and a.got_at < now() - interval '24 hours';
  insert into public.photo_album (owner_id, by_id, ticket, scene, who) values (v_uid, v_uid, p_ticket, v_scene, v_who)
  returning * into v_photo;
  return jsonb_build_object('ok', true, 'photo', public.photo_told(v_photo), 'reason', null);
end;
$fn$;
revoke execute on function public.photo_take(uuid, jsonb, uuid) from public, anon;
grant execute on function public.photo_take(uuid, jsonb, uuid) to authenticated;

-- (As 0111 has it.)
create or replace function public.photo_hang(p_photo bigint, p_owner uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_photo  public.photo_album%rowtype;
  v_wall   public.atelier_photos%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not (public.photos_on() and public.atelier_on() and public.hall_on('atelierPhotos')) then
    v_reason := 'off';
  elsif not coalesce(public.atelier_may(p_owner, v_uid), false) then
    v_reason := 'closed';
  else
    -- The lock of atelier_hang: two people at once cannot both hang the sixtieth.
    perform pg_advisory_xact_lock(hashtext('atelier_photos'), hashtext(p_owner::text));
    select * into v_photo from public.photo_album a
     where a.id = p_photo and a.owner_id = v_uid and a.gone_at is null and not public.hall_blocked(v_uid, a.by_id);
    if v_photo.id is null or not public.photo_member(v_uid) or (p_owner <> v_uid and v_photo.by_id <> v_uid) then
      v_reason := 'error';
    elsif exists (select 1 from public.atelier_photos w
                  where w.owner_id = p_owner and w.root_id = coalesce(v_photo.root_id, v_photo.id) and w.gone_at is null) then
      v_reason := 'up';
    elsif p_owner <> v_uid and (
      select count(*) from public.atelier_photos w
      where w.owner_id = p_owner and w.by_id = v_uid and not w.by_host and w.at > now() - interval '24 hours') >= 5 then
      v_reason := 'today';
    elsif (select count(*) from public.atelier_photos w where w.owner_id = p_owner and w.gone_at is null) >= 60 then
      v_reason := 'full';
    end if;
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'photo', null, 'reason', v_reason);
  end if;

  delete from public.atelier_photos w
   where w.owner_id = p_owner and w.gone_at is not null and w.at < now() - interval '24 hours';
  insert into public.atelier_photos (owner_id, by_id, scene, who, root_id, taken_at, by_host)
  values (p_owner, v_photo.by_id, v_photo.scene, v_photo.who, coalesce(v_photo.root_id, v_photo.id), v_photo.at, p_owner = v_uid)
  returning * into v_wall;
  return jsonb_build_object('ok', true, 'reason', null, 'photo', jsonb_build_object(
    'id', v_wall.id, 'by', public.atelier_person(v_wall.by_id), 'at', v_wall.taken_at, 'scene', public.photo_with(v_wall.scene, v_wall.who, v_wall.by_id, v_uid), 'mine', v_wall.by_id = v_uid));
end;
$fn$;
revoke execute on function public.photo_hang(bigint, uuid) from public, anon;
grant execute on function public.photo_hang(bigint, uuid) to authenticated;

-- (As 0111 has it.)
create or replace function public.photo_give(p_photo bigint, p_to uuid, p_atelier boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_atelier boolean := coalesce(p_atelier, false);
  v_photo   public.photo_album%rowtype;
  v_reason  text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not (public.photos_on()
          and coalesce((select (s.settings ->> 'hallGiftEnabled')::boolean
                        from public.site_settings s where s.id = true), false)
          and (not v_atelier or public.atelier_gifts_on())) then
    v_reason := 'off';
  elsif p_to = v_uid then
    v_reason := 'own';
  elsif v_atelier and not coalesce(public.atelier_may(p_to, v_uid), false) then
    v_reason := 'closed';
  elsif p_to is null or not public.photo_member(v_uid) or not public.photo_member(p_to) or public.hall_blocked(v_uid, p_to) then
    v_reason := 'error';
  else
    -- Both albums, always in the same order: two people giving to each other at once do not wait for one another for ever.
    perform pg_advisory_xact_lock(hashtext('photo_album'), least(hashtext(v_uid::text), hashtext(p_to::text)));
    perform pg_advisory_xact_lock(hashtext('photo_album'), greatest(hashtext(v_uid::text), hashtext(p_to::text)));
    select * into v_photo from public.photo_album a
     where a.id = p_photo and a.owner_id = v_uid and a.by_id = v_uid and a.gone_at is null;
    if v_photo.id is null then
      v_reason := 'error';
    elsif exists (select 1 from public.photo_album a
                  where a.owner_id = p_to and coalesce(a.root_id, a.id) = v_photo.id and a.gone_at is null) then
      v_reason := 'has';
    elsif (select count(*) from public.photo_album a
           where a.by_id = v_uid and a.owner_id <> v_uid and a.got_at > now() - interval '24 hours') >= 20 then
      v_reason := 'many';
    elsif public.photo_count(p_to) >= 100 then
      v_reason := 'full';
    end if;
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;

  insert into public.photo_album (owner_id, by_id, root_id, scene, who, at, by_atelier)
  values (p_to, v_uid, v_photo.id, v_photo.scene, v_photo.who, v_photo.at, v_atelier);
  -- As hall_gift tells of what has been left in an atelier: once in ten minutes by the same visitor.
  if v_atelier and not exists (
    select 1 from public.notifications n
    where n.recipient_id = p_to and n.actor_id = v_uid and n.type = 'present'
      and n.created_at > now() - interval '10 minutes'
  ) then
    insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
    values (p_to, v_uid, 'present', null, 'atelier:photo');
  end if;
  return jsonb_build_object('ok', true, 'reason', null);
end;
$fn$;
revoke execute on function public.photo_give(bigint, uuid, boolean) from public, anon;
grant execute on function public.photo_give(bigint, uuid, boolean) to authenticated;

-- (As 0111 has it.)
create or replace function public.atelier_photos(p_owner uuid, p_all boolean default false)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_agg(jsonb_build_object(
           'id', f.id, 'by', public.atelier_person(f.by_id), 'at', f.at,
           'scene', public.photo_with(f.scene, f.who, f.by_id, auth.uid()),
           'mine', coalesce(f.by_id = auth.uid(), false)) order by f.id desc), '[]'::jsonb)
  from (
    select p.id, p.by_id, coalesce(p.taken_at, p.at) as at, p.scene, p.who
    from public.atelier_photos p
    where p.owner_id = p_owner and p.gone_at is null
      and (select public.atelier_may(p_owner, auth.uid()))
      and not public.hall_blocked(p.owner_id, p.by_id)
      and not public.hall_blocked(auth.uid(), p.by_id)
    order by p.id desc
    limit case when p_all then 60 else 13 end
  ) f;
$fn$;
revoke execute on function public.atelier_photos(uuid, boolean) from public;
grant execute on function public.atelier_photos(uuid, boolean) to anon, authenticated;

-- (As 0107 has it: a photo that hangs at once, while there are no albums.)
create or replace function public.atelier_hang(p_owner uuid, p_scene jsonb)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_state  jsonb;
  v_look   public.hall_characters%rowtype;
  v_w      numeric;
  v_d      numeric;
  v_scene  jsonb;
  v_camera jsonb;
  v_paint  jsonb;
  v_of     integer;
  v_cat    jsonb;
  v_crowd  jsonb;
  v_who    uuid[];
  v_photo  public.atelier_photos%rowtype;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not (public.atelier_on() and public.hall_on('atelierPhotos')) then
    v_reason := 'off';
  elsif not public.atelier_may(p_owner, v_uid) then
    v_reason := 'closed';
  elsif p_scene is null or octet_length(p_scene::text) > 6000
        or not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'error';
  else
    -- Two people at once cannot both hang the sixtieth.
    perform pg_advisory_xact_lock(hashtext('atelier_photos'), hashtext(p_owner::text));
    if (select count(*) from public.atelier_photos f
        where f.owner_id = p_owner and f.by_id = v_uid and f.at > now() - interval '24 hours') >= 5 then
      v_reason := 'today';
    elsif (select count(*) from public.atelier_photos f where f.owner_id = p_owner and f.gone_at is null) >= 60 then
      v_reason := 'full';
    end if;
  end if;

  if v_reason is null then
    v_state := public.atelier_state(p_owner);
    select l.w, l.d into v_w, v_d from public.atelier_level((v_state ->> 'most')::integer) l;
    select * into v_look from public.hall_characters c where c.user_id = v_uid;

    v_camera := jsonb_build_object(
      'x',  public.atelier_num(p_scene #> '{camera,x}', -8, 20),
      'y',  public.atelier_num(p_scene #> '{camera,y}', 0, 6),
      'z',  public.atelier_num(p_scene #> '{camera,z}', -8, 20),
      'tx', public.atelier_num(p_scene #> '{camera,tx}', -8, 20),
      'ty', public.atelier_num(p_scene #> '{camera,ty}', 0, 6),
      'tz', public.atelier_num(p_scene #> '{camera,tz}', -8, 20));
    -- The paint one is dyed with in the garden: so many of the colours it takes.
    v_of := public.atelier_num(p_scene #> '{paint,of}', 1, 14)::integer;
    if v_of is not null and jsonb_typeof(p_scene #> '{paint,colors}') = 'array' then
      v_paint := jsonb_build_object('of', v_of, 'colors', (
        select coalesce(jsonb_agg(lower(c.color) order by c.n), '[]'::jsonb)
        from (select x.color, x.n
              from jsonb_array_elements_text(p_scene #> '{paint,colors}') with ordinality as x (color, n)
              where x.color ~* '^#[0-9a-f]{6}$'
              order by x.n
              limit v_of) c));
    end if;
    v_scene := jsonb_build_object(
      'v',      1,
      'pose',   p_scene ->> 'pose',
      'x',      public.atelier_num(p_scene -> 'x', 0, v_w),
      'z',      public.atelier_num(p_scene -> 'z', 0, v_d),
      'yaw',    public.atelier_num(p_scene -> 'yaw', -7, 7),
      'camera', v_camera,
      'look',   jsonb_build_object(
        'colors',  to_jsonb(coalesce(v_look.colors, '{}'::text[])),
        'patches', to_jsonb(coalesce(v_look.patches, '{}'::text[])),
        'head',    case when v_look.user_id is null then 'sprout' else v_look.head end,
        'face',    v_look.face,
        'neck',    v_look.neck,
        'flower',  case when (p_scene ->> 'flower') = v_look.flower then v_look.flower end,
        'paint',   v_paint,
        'skin',    coalesce(v_look.skin, 'cream')) || coalesce(v_look.places, '{}'::jsonb),
      'room',   jsonb_build_object(
        'level', v_state -> 'level', 'wall', v_state -> 'wall', 'floor', v_state -> 'floor', 'things', v_state -> 'things'));

    -- Their own cat, if it was with them. One that is not right is left out, and
    -- the photo hangs all the same.
    v_cat := public.cat_on_photo(v_uid, p_scene -> 'cat', v_w, v_d);
    if v_cat is not null then
      v_scene := v_scene || jsonb_build_object('cat', v_cat);
    end if;

    if coalesce(v_scene ->> 'pose', '') not in ('stand', 'wave', 'cheer', 'shy', 'sit')
       or (v_scene ->> 'x') is null or (v_scene ->> 'z') is null or (v_scene ->> 'yaw') is null
       or exists (select 1 from jsonb_each_text(v_camera) k where k.value is null) then
      v_reason := 'error';
    else
      v_crowd := public.photo_crowd(v_uid, p_scene -> 'people', v_scene);
      if v_crowd is not null then
        v_scene := v_crowd -> 'scene';
        v_who := array(select w.id::uuid from jsonb_array_elements_text(v_crowd -> 'who') with ordinality as w(id, n) order by w.n);
      end if;
      -- (Those that were taken down more than a day ago; they are empty.)
      delete from public.atelier_photos f
       where f.owner_id = p_owner and f.gone_at is not null and f.at < now() - interval '24 hours';
      insert into public.atelier_photos (owner_id, by_id, scene, who) values (p_owner, v_uid, v_scene, v_who)
      returning * into v_photo;
    end if;
  end if;

  if v_reason is not null then
    return jsonb_build_object('ok', false, 'photo', null, 'reason', v_reason);
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'photo', jsonb_build_object(
    'id', v_photo.id, 'by', public.atelier_person(v_uid), 'at', v_photo.at,
    'scene', public.photo_with(v_photo.scene, v_photo.who, v_uid, v_uid), 'mine', true));
end;
$fn$;
revoke execute on function public.atelier_hang(uuid, jsonb) from public, anon;
grant execute on function public.atelier_hang(uuid, jsonb) to authenticated;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('photoPeople', true), updated_at = now()
 where id = true and not (settings ? 'photoPeople');
