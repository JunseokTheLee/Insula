-- area: member
-- ko: 프로필에 영어 이름과 영어 소개 추가 — 영어 페이지에 보임
-- en: English name and English bio on profiles, shown on the English pages
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- Builds on supabase_profiles.sql, supabase_mosaic.sql (which took the
-- table-wide insert and update away from authenticated) and
-- supabase_profiles_username_rules.sql.
--
-- Two optional fields a member fills in on the Korean pages (js/auth.js) and
-- everybody reads on the English ones (shownName() and shownBio() in
-- js/common.js). They are for show only: profiles.username stays the name in
-- the address of a profile, the search key and what author_name is copied
-- from. Two people may well have the same English name, so name_en is not
-- unique; an English profile shows the username beside it.
--
-- Until this file has been applied the site asks once for the columns, is
-- told that they are not there and carries on without them.
--
-- TO TAKE IT BACK (what people have written is lost with the columns):
--   alter table public.profiles drop column if exists name_en, drop column if exists bio_en;

alter table public.profiles
  add column if not exists name_en text,
  add column if not exists bio_en  text;

-- The reserved words are those of profiles_username_format.
alter table public.profiles drop constraint if exists profiles_name_en_format;
alter table public.profiles add constraint profiles_name_en_format check (
  name_en is null or (
    char_length(name_en) between 2 and 50
    and name_en = btrim(name_en)
    and lower(name_en) not in ('me', 'admin', 'null', 'undefined', 'anonymous', 'weavo')
  )
);
alter table public.profiles drop constraint if exists profiles_bio_en_length;
alter table public.profiles add constraint profiles_bio_en_length check (
  bio_en is null or char_length(bio_en) <= 1000
);

-- The table is written column by column (supabase_mosaic.sql). Reading needs
-- nothing: select is granted on the whole table.
grant insert (name_en, bio_en), update (name_en, bio_en) on public.profiles to authenticated;
