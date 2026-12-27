-- area: hall
-- ko: 아뜰리에에서 찍은 사진에도 주변 고양이들이 함께 나오기 (전시실·정원·마을에서는 이 업데이트 없이도 나옵니다)
-- en: Other cats on photos taken in ateliers, too (elsewhere they are on them without this)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0111_photo_album.sql and after the page that draws them is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- Whichever cats are there when somebody takes a photo of themselves are on it. In the hall,
-- the garden and the village they are part of the place, of which the database only sees to it
-- that it is numbers and short keys (0111, photo_plain). A scene from an atelier is put
-- together here piece by piece, and what is not known is left out: hence this file.
--
--     scene.cats    [[kind, pose, x, y, z, yaw, neck, head, back], …], 8 at most;
--                   written and read by js/hall-atelier-still.js (rows, cleanCats)
--
-- NOBODY'S NAME is among it, nor whose cat it is: only its kind, how it sat and
-- what it wore. Whether there is such a hat every browser sees for itself, as with the
-- place; here it can only be a kind there is, and numbers and short keys.
--
-- Defined again here, as it is in 0111_photo_album.sql but for the cats:
--   photo_scene. No table is changed; old photos stay as they are.
-- WHEN 0111 IS RUN AGAIN, RUN THIS FILE AGAIN AFTER IT.
--
-- IT SWITCHES ITSELF ON: the site option atelierPhotoCats, unless an admin has saved
-- it before, "off" included. TO TAKE IT BACK: switch it off there.

-- ── 1. The cats of a scene ──────────────────────────────────────────────
-- What is kept of them, or null: none, switched off, or not in that form. A photo is
-- never refused because of them.
create or replace function public.photo_cats(p_cats jsonb)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if p_cats is null or jsonb_typeof(p_cats) <> 'array' or jsonb_array_length(p_cats) not between 1 and 8
     or not public.cat_photos_on()
     or not coalesce((select (s.settings ->> 'atelierPhotoCats')::boolean from public.site_settings s where s.id = true), false)
     or not public.photo_plain(p_cats, 1024) then
    return null;
  end if;
  if exists (
    select 1 from jsonb_array_elements(p_cats) as c(cat)
    where case when jsonb_typeof(c.cat) <> 'array' then true
      else jsonb_array_length(c.cat) <> 9 or not coalesce((c.cat ->> 0) = any (public.cat_kinds()), false)
        or exists (select 1 from jsonb_array_elements(c.cat) with ordinality as k(v, n)
                   where jsonb_typeof(k.v) <> all (case when k.n <= 2 then array['string'] when k.n <= 6 then array['number'] else array['string', 'number'] end)) end) then
    return null;
  end if;
  return p_cats;
end;
$fn$;
revoke execute on function public.photo_cats(jsonb) from public, anon, authenticated;

-- ── 2. A scene as it is kept ────────────────────────────────────────────
create or replace function public.photo_scene(p_user uuid, p_scene jsonb, p_atelier uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_two    boolean := p_atelier is null;
  v_look   public.hall_characters%rowtype;
  v_state  jsonb;
  v_w      numeric := 90;
  v_d      numeric := 90;
  v_low    numeric := -90;
  v_of     integer;
  v_paint  jsonb;
  v_cat    jsonb;
  v_cats   jsonb;
  v_scene  jsonb;
begin
  if p_scene is null or jsonb_typeof(p_scene) <> 'object' or octet_length(p_scene::text) > 10240 then
    return null;
  end if;
  if v_two then
    if (p_scene -> 'v') is distinct from to_jsonb(2)
       or coalesce(jsonb_typeof(p_scene -> 'place'), '') <> 'object'
       or coalesce(p_scene #>> '{place,kind}', '') not in ('hall', 'garden', 'village')
       or not public.photo_plain(p_scene -> 'place', 4096) then
      return null;
    end if;
  else
    v_state := public.atelier_state(p_atelier);
    if v_state is null then
      return null;
    end if;
    v_low := 0;
    select l.w, l.d into v_w, v_d from public.atelier_level((v_state ->> 'most')::integer) l;
  end if;

  select * into v_look from public.hall_characters c where c.user_id = p_user;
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
  -- My cat (0107). That function counts from the corner of a room, a scene of v 2 from the middle of the world.
  v_cat := p_scene -> 'cat';
  if jsonb_typeof(v_cat) = 'object' and to_regprocedure('public.cat_on_photo(uuid, jsonb, numeric, numeric)') is not null then
    if v_two and jsonb_typeof(v_cat -> 'x') = 'number' and jsonb_typeof(v_cat -> 'z') = 'number' then
      v_cat := v_cat || jsonb_build_object('x', (v_cat ->> 'x')::numeric + v_w, 'z', (v_cat ->> 'z')::numeric + v_d);
    end if;
    execute 'select public.cat_on_photo($1, $2, $3, $4)' into v_cat
      using p_user, v_cat, case when v_two then 2 * v_w else v_w end, case when v_two then 2 * v_d else v_d end;
    if v_two and v_cat ? 'x' then
      v_cat := v_cat || jsonb_build_object('x', (v_cat ->> 'x')::numeric - v_w, 'z', (v_cat ->> 'z')::numeric - v_d);
    end if;
  else
    v_cat := null;
  end if;

  v_scene := jsonb_build_object(
    'v',      case when v_two then 2 else 1 end,
    'pose',   p_scene -> 'pose',
    'x',      public.atelier_num(p_scene -> 'x', v_low, v_w),
    'z',      public.atelier_num(p_scene -> 'z', v_low, v_d),
    'yaw',    public.atelier_num(p_scene -> 'yaw', -7, 7),
    'camera', jsonb_build_object(
      'x',  public.atelier_num(p_scene #> '{camera,x}',  v_low - 8, v_w + 10),
      'y',  public.atelier_num(p_scene #> '{camera,y}',  case when v_two then -4 else 0 end, case when v_two then 24 else 6 end),
      'z',  public.atelier_num(p_scene #> '{camera,z}',  v_low - 8, v_d + 10),
      'tx', public.atelier_num(p_scene #> '{camera,tx}', v_low - 8, v_w + 10),
      'ty', public.atelier_num(p_scene #> '{camera,ty}', case when v_two then -4 else 0 end, case when v_two then 24 else 6 end),
      'tz', public.atelier_num(p_scene #> '{camera,tz}', v_low - 8, v_d + 10)),
    'look',   jsonb_build_object(
      'colors',  to_jsonb(coalesce(v_look.colors, '{}'::text[])),
      'patches', to_jsonb(coalesce(v_look.patches, '{}'::text[])),
      'head',    case when v_look.user_id is null then 'sprout' else v_look.head end,
      'face',    v_look.face,
      'neck',    v_look.neck,
      'flower',  case when (p_scene ->> 'flower') = v_look.flower then v_look.flower end,
      'paint',   v_paint,
      'skin',    coalesce(v_look.skin, 'cream')) || coalesce(v_look.places, '{}'::jsonb));
  if v_cat is not null then
    v_scene := v_scene || jsonb_build_object('cat', v_cat);
  end if;
  if v_two then
    v_scene := v_scene || jsonb_build_object(
      'seat',  coalesce(public.atelier_num(p_scene -> 'seat', 0, 3), 0),
      'place', p_scene -> 'place');
  else
    v_scene := v_scene || jsonb_build_object('room', jsonb_build_object(
      'level', v_state -> 'level', 'wall', v_state -> 'wall', 'floor', v_state -> 'floor', 'things', v_state -> 'things'));
    -- The other cats that were there. (Anywhere else they are in the place, which is kept as it is.)
    -- Not where there would be no room for them: a wall takes 8 KB (0070).
    v_cats := public.photo_cats(p_scene -> 'cats');
    if v_cats is not null and octet_length(v_scene::text) + octet_length(v_cats::text) < 8100 then
      v_scene := v_scene || jsonb_build_object('cats', v_cats);
    end if;
  end if;

  if coalesce(p_scene ->> 'pose', '') not in ('stand', 'wave', 'cheer', 'shy', 'sit')
     or jsonb_typeof(v_scene -> 'x') <> 'number' or jsonb_typeof(v_scene -> 'z') <> 'number' or jsonb_typeof(v_scene -> 'yaw') <> 'number'
     or exists (select 1 from jsonb_each(v_scene -> 'camera') k where jsonb_typeof(k.value) <> 'number')
     or octet_length(v_scene::text) > 12288 then
    return null;
  end if;
  return v_scene;
end;
$fn$;
revoke execute on function public.photo_scene(uuid, jsonb, uuid) from public, anon, authenticated;

-- ── 3. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('atelierPhotoCats', true), updated_at = now()
 where id = true and not (settings ? 'atelierPhotoCats');
