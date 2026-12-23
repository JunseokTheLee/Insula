-- Run this once in the Supabase SQL editor (Project → SQL Editor → New query).
-- Removes the database half of the constellation feature (2026-12-24, user
-- instruction): the triggers that lit a star for every finished game, their
-- functions, the user_stars table, profiles.stars_hidden and the feature's
-- keys in site_settings. The pages and scripts went with the same commit.
--
-- THIS IS NOT REVERSIBLE — dropping the table drops every star the players
-- have earned (61 rows on 2026-12-24). To keep a copy, export user_stars
-- from the Table Editor (CSV) BEFORE running this.
--
-- What stays exactly as it was: the games' own records (game_sessions,
-- game_best_records, pixel_progress), medals, profiles and artworks. The
-- stars were only a second copy the triggers wrote beside them.
--
-- Run it AFTER the site without the page is live: the pages from before that
-- deployment still read the table and the column. Otherwise independent of
-- every other file: supabase_hall.sql may run before or after it. Until it is
-- run nothing breaks either — the triggers go on writing stars that no page
-- reads.
--
-- supabase_stars.sql was deleted from the repository together with this (it
-- is in git history up to commit f6f3711). Do not run it again: it would
-- bring the triggers and the table back.
--
-- `if exists` everywhere, so running it twice is harmless.

-- ── 1. the triggers on the games' tables ─────────────────────────────────
-- First, so that no finished game can call a function that is already gone.
drop trigger if exists award_star_on_find on public.game_best_records;
drop trigger if exists award_star_on_color on public.pixel_progress;

-- ── 2. functions ─────────────────────────────────────────────────────────
drop function if exists public.award_star_find();
drop function if exists public.award_star_color();
drop function if exists public.award_star(uuid, bigint, text, integer);
drop function if exists public.user_star_list(uuid, integer);
drop function if exists public.artwork_star_counts(bigint[]);
drop function if exists public.whale_stars(integer);

-- ── 3. the stars themselves ──────────────────────────────────────────────
-- Its policy reads profiles.stars_hidden, so the table goes before the column.
drop table if exists public.user_stars;
alter table public.profiles drop column if exists stars_hidden;

-- ── 4. options that belonged to it ───────────────────────────────────────
update public.site_settings
   set settings = settings - 'starsEnabled' - 'starsShowWhale' - 'whaleStarsPerPlayer'
 where id = true;

-- Check: both should answer nothing / null.
--   select tgname from pg_trigger where tgname like 'award_star%';
--   select to_regclass('public.user_stars');
