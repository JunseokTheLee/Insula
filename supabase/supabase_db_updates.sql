-- Run this once in the Supabase SQL editor (Project → SQL Editor → New query).
-- Idempotent: running it again changes nothing that is there.
--
-- Run AFTER supabase_admin_moderation.sql (admin_audit_log, where every
-- applied update is logged as well).
--
-- THE LAST FILE TO BE RUN BY HAND. It is the record behind "DB updates" on
-- the admin page (/{lang}/admin#db, js/admin-db.js): which of the numbered
-- SQL files have been applied to this database, when and by whom. From here
-- on a change to the database is a file in supabase/updates/ that an admin
-- applies from that page (CLAUDE.md §6, tools/db-updates.js); the Edge
-- Function supabase/functions/db-update runs it and writes its row here in
-- the same transaction, so the record and the database cannot disagree.
--
-- It only registers the 59 files from before: they are taken for applied
-- and are never run again. Several define the same function, so running an
-- old one would bring an old function back.
--
-- Until this has been run the page shows what to do instead of the list.
-- Nothing else on the site depends on it.
--
-- TO TAKE IT BACK (the database itself is not touched by it):
--   drop function if exists public.admin_db_updates();
--   drop table if exists public.db_updates;

-- ── 1. The record ───────────────────────────────────────────────────────
-- Written by the Edge Function over its own connection, read through the
-- function below. Nobody else has any business here: no policy, no grant.
create table if not exists public.db_updates (
  number           integer primary key check (number between 1 and 9999),
  name             text not null check (name ~ '^[a-z][a-z0-9_]{0,59}$'),
  -- of the file as it was applied. This and the rest is null for the files
  -- that were run by hand before this table existed.
  sha256           text check (sha256 ~ '^[0-9a-f]{64}$'),
  applied_at       timestamptz,
  applied_by       uuid references auth.users(id) on delete set null,
  applied_by_name  text,
  duration_ms      integer
);
alter table public.db_updates enable row level security;
revoke all on public.db_updates from anon, authenticated;

-- ── 2. What the admin page reads ────────────────────────────────────────
-- admin_db_updates() → { running, rows: [{ number, name, sha256?, applied_at?, by?, ms? }] }
--   running  an update is being applied right now: the Edge Function holds
--            this advisory lock (LOCK in its index.ts) until its transaction
--            ends. A page that lost the answer waits for that.
create or replace function public.admin_db_updates()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  return jsonb_build_object(
    'running', exists (
      select 1 from pg_catalog.pg_locks l
      where l.locktype = 'advisory' and l.granted
        and l.classid = 20261224 and l.objid = 1 and l.objsubid = 2
        and l.database = (select d.oid from pg_catalog.pg_database d where d.datname = current_database())
    ),
    'rows', coalesce((
      select jsonb_agg(jsonb_strip_nulls(jsonb_build_object(
               'number',     u.number,
               'name',       u.name,
               'sha256',     u.sha256,
               'applied_at', u.applied_at,
               'by',         u.applied_by_name,
               'ms',         u.duration_ms)) order by u.number)
      from public.db_updates u), '[]'::jsonb)
  );
end;
$fn$;
revoke execute on function public.admin_db_updates() from public, anon;
grant execute on function public.admin_db_updates() to authenticated;

-- ── 3. The files from before ────────────────────────────────────────────
-- Same numbers and names as supabase/updates/before.json; tools/db-updates.js
-- compares the two.
insert into public.db_updates (number, name) values
  (1, 'profiles'),
  (2, 'profiles_country'),
  (3, 'likes'),
  (4, 'cell_comments'),
  (5, 'mosaic'),
  (6, 'mosaic_comments'),
  (7, 'mosaic_likes'),
  (8, 'mosaic_rearrange'),
  (9, 'mosaic_versions'),
  (10, 'mosaic_reshape'),
  (11, 'mosaic_stats'),
  (12, 'mosaic_pixel_autoreset'),
  (13, 'delete_account'),
  (14, 'backfill_author_names'),
  (15, 'mosaic_thumbnails'),
  (16, 'delete_account_storage'),
  (17, 'mosaic_profile_pool'),
  (18, 'user_saves'),
  (19, 'mosaic_art_details'),
  (20, 'mosaic_collections'),
  (21, 'mosaic_submissions_rate_limit'),
  (22, 'migrate_saves_into_likes'),
  (23, 'mosaic_collections_publish'),
  (24, 'reports'),
  (25, 'mosaic_project_delete'),
  (26, 'mosaic_edit_art_details'),
  (27, 'mosaic_rematch'),
  (28, 'notifications'),
  (29, 'user_blocks'),
  (30, 'profiles_username_rules'),
  (31, 'mosaic_grid_image'),
  (32, 'mosaic_server_matching'),
  (33, 'site_settings'),
  (34, 'mosaic_micro_thumbs'),
  (35, 'mosaic_like_count'),
  (36, 'mosaic_preview_image'),
  (37, 'visit_stats'),
  (38, 'mosaic_sponsor'),
  (39, 'mosaic_pieces'),
  (40, 'mosaic_pieces_retry'),
  (41, 'admin_moderation'),
  (42, 'push'),
  (43, 'mosaic_sponsor_drop'),
  (44, 'push_tokens'),
  (45, 'admin_broadcast'),
  (46, 'game'),
  (47, 'pixel_game'),
  (48, 'game_medal_rules'),
  (49, 'portfolios'),
  (50, 'pixel_levels'),
  (51, 'pixel_progress_drop'),
  (52, 'admin_delete_incomplete'),
  (53, 'mosaic_art_process'),
  (54, 'mosaic_display_image'),
  (55, 'mosaic_drop_archives'),
  (56, 'game_admin_recent'),
  (57, 'member_type'),
  (58, 'stars_drop'),
  (59, 'hall')
on conflict (number) do nothing;

-- The first file of the new kind was written just before this one. If it has
-- been run by hand in the meantime, it is not to wait on the page.
insert into public.db_updates (number, name)
select 60, 'hall_welcome' where to_regprocedure('public.hall_welcome()') is not null
on conflict (number) do nothing;

-- ── 4. Did it all arrive? ───────────────────────────────────────────────
-- The editor shows the answer of the last statement. Expected:
--   from_before 59 (60: hall_welcome had been run by hand) ·
--   admins_can_ask true · guests_can_ask false · table_is_closed true
select
  (select count(*) from public.db_updates where applied_at is null) as from_before,
  has_function_privilege('authenticated', 'public.admin_db_updates()', 'execute') as admins_can_ask,
  has_function_privilege('anon', 'public.admin_db_updates()', 'execute') as guests_can_ask,
  not has_table_privilege('anon', 'public.db_updates', 'select, insert, update, delete')
    and not has_table_privilege('authenticated', 'public.db_updates', 'select, insert, update, delete') as table_is_closed;
