-- area: hall
-- ko: 폴라로이드에 내 고양이도 함께 찍기 — 아뜰리에에서 사진을 찍을 때 내 고양이가 함께 있으면 안은 모습이나 곁에 앉은 모습으로 같이 나옵니다
-- en: One's own cat on polaroids — taken in an atelier while it is there, it sits beside its owner or in their arms
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0106_admin_cat_adopt.sql and after the page that draws it is up. Idempotent: running
-- the whole file again changes nothing that is there.
--
-- A photo is still no picture but what stood where. New is scene.cat, only on
-- photos taken with a cat:
--
--   { pose: 'sit' | 'stand', x, z, yaw, kind, wear: { neck, head, back } }
--   { pose: 'held', kind, wear }          in the arms of whoever it belongs to
--
-- THE BROWSER SAYS ONLY HOW AND WHERE IT SITS. What kind it is and what it wears
-- is read here, of the cat that lives with whoever took the photo, as it is at
-- that moment: so nobody can put somebody else's on it, nor what they have not
-- got. Photos that hang already stay as they are; a page from before this file
-- shows the new ones without the cat.
--
-- Asked by js/hall-atelier-photo.js. Builds on 0070, 0087 (atelier_hang, which is
-- defined again here), 0071 (hall_on) and 0095 (cats_on, cat_friends). WHEN 0070
-- OR 0087 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT: they bring back an
-- atelier_hang that leaves the cat out.
--
-- IT SWITCHES ITSELF ON: the site option catPhotos, unless an admin has saved it
-- before, "off" included. TO TAKE IT BACK: switch it off there.

-- ── 1. The cat on a photo ───────────────────────────────────────────────
-- A missing key is a no.
create or replace function public.cat_photos_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.cats_on() and coalesce(
    (select (s.settings ->> 'catPhotos')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.cat_photos_on() from public, anon, authenticated;

-- cat_on_photo(whose, what the browser says, the size of the room) → scene.cat,
-- or null: none, not theirs yet, or not in the room. (atelier_num would move it
-- to the edge instead.)
create or replace function public.cat_on_photo(p_user uuid, p_cat jsonb, p_w numeric, p_d numeric)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_cat  public.cat_friends%rowtype;
  v_pose text;
  v_is   jsonb;
  v_x    numeric;
  v_z    numeric;
  v_yaw  numeric;
begin
  if p_cat is null or jsonb_typeof(p_cat) <> 'object' or not public.cat_photos_on() then
    return null;
  end if;
  v_pose := p_cat ->> 'pose';
  if v_pose is null or v_pose not in ('sit', 'stand', 'held') then
    return null;
  end if;
  select * into v_cat from public.cat_friends f where f.owner_id = p_user and f.name is not null;
  if not found then
    return null;
  end if;
  v_is := jsonb_build_object('pose', v_pose, 'kind', v_cat.kind,
    'wear', jsonb_strip_nulls(jsonb_build_object('neck', v_cat.neck, 'head', v_cat.head, 'back', v_cat.back)));
  if v_pose = 'held' then
    return v_is;
  end if;
  if jsonb_typeof(p_cat -> 'x') is distinct from 'number' or jsonb_typeof(p_cat -> 'z') is distinct from 'number'
     or jsonb_typeof(p_cat -> 'yaw') is distinct from 'number' then
    return null;
  end if;
  v_x := (p_cat ->> 'x')::numeric;
  v_z := (p_cat ->> 'z')::numeric;
  v_yaw := (p_cat ->> 'yaw')::numeric;
  if p_w is null or p_d is null or v_x not between 0 and p_w or v_z not between 0 and p_d or v_yaw not between -7 and 7 then
    return null;
  end if;
  return v_is || jsonb_build_object('x', round(v_x, 3), 'z', round(v_z, 3), 'yaw', round(v_yaw, 3));
end;
$fn$;
revoke execute on function public.cat_on_photo(uuid, jsonb, numeric, numeric) from public, anon, authenticated;

-- ── 2. Hanging one up ───────────────────────────────────────────────────
-- As in 0087, and with the cat.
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
  elsif p_scene is null or octet_length(p_scene::text) > 4000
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
      -- (Those that were taken down more than a day ago; they are empty.)
      delete from public.atelier_photos f
       where f.owner_id = p_owner and f.gone_at is not null and f.at < now() - interval '24 hours';
      insert into public.atelier_photos (owner_id, by_id, scene) values (p_owner, v_uid, v_scene)
      returning * into v_photo;
    end if;
  end if;

  if v_reason is not null then
    return jsonb_build_object('ok', false, 'photo', null, 'reason', v_reason);
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'photo', jsonb_build_object(
    'id', v_photo.id, 'by', public.atelier_person(v_uid), 'at', v_photo.at, 'scene', v_photo.scene, 'mine', true));
end;
$fn$;
revoke execute on function public.atelier_hang(uuid, jsonb) from public, anon;
grant execute on function public.atelier_hang(uuid, jsonb) to authenticated;

-- ── 3. Switched on ──────────────────────────────────────────────────────
update public.site_settings
   set settings = settings || jsonb_build_object('catPhotos', true), updated_at = now()
 where id = true and not (settings ? 'catPhotos');
