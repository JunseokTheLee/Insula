-- area: hall
-- ko: 옷에 붙인 그림 조각 저장, 작가가 자기 작품을 옷 무늬에서 빼는 선택
-- en: Saving pieces of pictures worn on clothes, and an artist's choice to leave an artwork out
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on supabase_hall.sql (the characters), supabase_portfolios.sql
-- (is_public) and supabase_mosaic_pieces.sql (parent_id).
--
-- In the exhibition hall a visitor presses a spot of an artwork and wears it,
-- sewn onto the clothes (js/hall-patches.js, 2026-12-24). What is kept is the
-- artwork and the spot, 'artwork.x.y.size' in hundredths, never a picture:
-- everybody's browser cuts it out of the public thumbnail again. So nobody can
-- wear anything but an artwork of this site, and one that is deleted, made
-- private or left out by its artist disappears from every body.
--
-- hall_save_character gets a fifth argument. A page from before this file does
-- not send it, and the pieces then stay as they are.
--
-- Until this file has been applied the pieces are kept in the visitor's own
-- browser and the artist's choice does not show in the artwork editor.
--
-- TO TAKE IT BACK: switch hallPatternEnabled off on the admin page.

-- ── 1. The artist's choice ──────────────────────────────────────────────
alter table public.mosaic_submissions
  add column if not exists pattern_opt_out boolean not null default false;
grant update (pattern_opt_out) on public.mosaic_submissions to authenticated;

-- ── 2. What is worn ─────────────────────────────────────────────────────
alter table public.hall_characters
  add column if not exists patches text[] not null default '{}'::text[];
alter table public.hall_characters drop constraint if exists hall_characters_patches_check;
alter table public.hall_characters add constraint hall_characters_patches_check check (cardinality(patches) <= 5);

-- hall_me() as in supabase_hall.sql, with the pieces in the look.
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
      'neck',    v_look.neck
    ),
    'saved_at', v_look.updated_at,
    'items',    jsonb_build_array(jsonb_build_object('key', 'sprout', 'qty', 1)) || v_items,
    'flowers',  v_flowers
  );
end;
$fn$;
revoke execute on function public.hall_me() from public, anon;
grant execute on function public.hall_me() to authenticated;

-- hall_save_character(…) as in supabase_hall.sql, and p_patches: null leaves
-- them as they are. A piece that is not written properly, or of an artwork
-- that may not be worn, is left out rather than refused: an artwork may be
-- made private while somebody wears it, and the clothes must go on being saved.
drop function if exists public.hall_save_character(text[], text, text, text);
create or replace function public.hall_save_character(
  p_colors text[], p_head text, p_face text, p_neck text, p_patches text[] default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_colors  text[] := coalesce(p_colors, '{}'::text[]);
  v_patches text[];
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;

  if cardinality(v_colors) > 14
     or exists (select 1 from unnest(v_colors) as t(c) where t.c is null or t.c !~ '^#[0-9a-fA-F]{6}$') then
    return jsonb_build_object('ok', false, 'reason', 'colors');
  end if;
  select coalesce(array_agg(lower(t.c) order by t.n), '{}'::text[]) into v_colors
  from unnest(v_colors) with ordinality as t(c, n);

  if exists (
    select 1
    from (values (p_head, 'head'), (p_face, 'face'), (p_neck, 'neck')) as w(item, slot)
    where w.item is not null
      and not exists (
        select 1 from public.hall_item_catalog c
        where c.key = w.item and c.slot = w.slot
          and (c.key = 'sprout'
               or exists (select 1 from public.hall_items_owned o
                          where o.user_id = v_uid and o.item_key = c.key and o.qty > 0))
      )
  ) then
    return jsonb_build_object('ok', false, 'reason', 'item');
  end if;

  -- The last five, one of an artwork, the newest at the end.
  if p_patches is not null then
    select coalesce(array_agg(k.patch order by k.n), '{}'::text[]) into v_patches
    from (
      select w.patch, w.n
      from (
        select distinct on (t.work) t.patch, t.n, t.work
        from (
          select r.patch, r.n, split_part(r.patch, '.', 1) as work
          from unnest(p_patches[greatest(1, cardinality(p_patches) - 19):]) with ordinality as r(patch, n)
          where r.patch ~ '^[1-9][0-9]{0,11}[.](100|[1-9]?[0-9])[.](100|[1-9]?[0-9])[.]([1-5][0-9]|60)$'
        ) t
        order by t.work, t.n desc
      ) w
      join public.mosaic_submissions s on s.id = w.work::bigint
      where s.parent_id is null and s.is_public and not s.pattern_opt_out
      order by w.n desc
      limit 5
    ) k;
  end if;

  insert into public.hall_characters (user_id, colors, head, face, neck, patches, updated_at)
  values (v_uid, v_colors, p_head, p_face, p_neck, coalesce(v_patches, '{}'::text[]), now())
  on conflict (user_id) do update
    set colors = excluded.colors, head = excluded.head, face = excluded.face, neck = excluded.neck,
        patches = coalesce(v_patches, hall_characters.patches), updated_at = excluded.updated_at;
  return jsonb_build_object('ok', true, 'reason', null::text);
end;
$fn$;
revoke execute on function public.hall_save_character(text[], text, text, text, text[]) from public, anon;
grant execute on function public.hall_save_character(text[], text, text, text, text[]) to authenticated;
