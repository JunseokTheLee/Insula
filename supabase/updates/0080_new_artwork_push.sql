-- area: notification
-- ko: 회원이 새 작품을 올리면 관리자에게 알림과 푸시 — 작품마다 한 번, 비공개 작품은 공개할 때
-- en: Admins are notified, with a push, when a member uploads a new artwork — once each, a private one when it is made public
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- DEPLOY THE EDGE FUNCTION "push" FIRST (--no-verify-jwt), then apply this. The
-- other way round every such push says "Weavo" and nothing else until it is.
-- One deploy is enough for this file and 0079_hall_visit_push.sql.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_mosaic_pieces.sql                    parent_id: a piece is a row of the same table
--   supabase_portfolios.sql                       is_public
--   supabase_notifications.sql, supabase_push.sql,
--   supabase_push_tokens.sql, supabase_admin_broadcast.sql
--                                                 the bell, and how a row of it becomes a push
--   supabase_site_settings.sql                    the option
--   0079_hall_visit_push.sql                      the notification types there are
--
-- AN UPLOAD NEVER FAILS BECAUSE OF THIS. Everything the trigger does is inside
-- one block that turns any error into a warning in the database's log; the
-- artwork is kept, and the admins are not told.
--
-- WHOLE ARTWORKS ONLY. An upload is cut into 49 pieces that are rows of the same
-- table; they never get as far as the function (the WHEN of the triggers).
-- Nor does any other change of an artwork: the only update that counts is
-- is_public going from false to true.
--
-- ONCE PER ARTWORK. artworks_announced remembers which have had their turn, so
-- going private and public again tells nobody a second time, whatever has been
-- deleted from the bell. An artwork has had it as soon as it is public, told or
-- not: what was uploaded by an admin or while the option was off is not new any
-- more later on. What is public already when this file is applied has had it too.
--
-- The one who uploaded it learns nothing of this, and who is told about what is
-- decided here alone: nobody can call the function.
--
-- IT SWITCHES ITSELF ON. The site option newArtworkPush is off until this file
-- turns it on (§4) — not if an admin has saved it before, "off" included.
--
-- TO TAKE IT BACK: switch the option off on the admin page. To remove it for
-- good:
--   drop trigger if exists mosaic_submissions_new_artwork on public.mosaic_submissions;
--   drop trigger if exists mosaic_submissions_made_public on public.mosaic_submissions;
--   drop function if exists public.announce_new_artwork();
--   drop table if exists public.artworks_announced;
-- ('new_artwork' may stay in notifications_type_check; without it the
-- notifications already sent would have to be deleted first.)

-- ── 1. The artworks that have had their turn ────────────────────────────
create table if not exists public.artworks_announced (
  submission_id  bigint primary key references public.mosaic_submissions(id) on delete cascade,
  created_at     timestamptz not null default now()
);
alter table public.artworks_announced enable row level security;
revoke all on public.artworks_announced from anon, authenticated;

insert into public.artworks_announced (submission_id)
select s.id from public.mosaic_submissions s where s.parent_id is null and s.is_public
on conflict (submission_id) do nothing;

-- ── 2. A notification type for it ───────────────────────────────────────
-- Found by what it contains, not by name — see supabase_admin_broadcast.sql.
-- From here on this is the list that counts; a new type goes into a new file,
-- with all of these in it.
do $mig$
declare
  v_name text;
begin
  for v_name in
    select conname from pg_constraint
    where conrelid = 'public.notifications'::regclass
      and contype = 'c'
      and pg_get_constraintdef(oid) like '%submission_like%'
  loop
    execute format('alter table public.notifications drop constraint %I', v_name);
  end loop;
end
$mig$;

alter table public.notifications add constraint notifications_type_check
  check (type in (
    'submission_like', 'submission_comment', 'submission_reply', 'follow', 'announcement',
    'medal_changed', 'pixel_complete', 'flower', 'present', 'hall_visit', 'new_artwork'
  ));

-- ── 3. An artwork is there for everybody to see ─────────────────────────
create or replace function public.announce_new_artwork()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  begin
    insert into public.artworks_announced (submission_id) values (new.id)
    on conflict (submission_id) do nothing;
    -- Off by default (SITE_SETTING_DEFAULTS in js/common.js): a missing key is off.
    if found
       and coalesce((select (s.settings ->> 'newArtworkPush')::boolean
                     from public.site_settings s where s.id = true), false)
       and not exists (select 1 from public.profiles p where p.id = new.author_id and p.is_admin)
    then
      -- The title is read from the artwork when the push goes out (claim_push).
      insert into public.notifications (recipient_id, actor_id, type, submission_id)
      select p.id, new.author_id, 'new_artwork', new.id
      from public.profiles p
      where p.is_admin;
    end if;
  exception when others then
    raise warning 'new artwork notification failed for artwork %: %', new.id, sqlerrm;
  end;
  return null; -- an AFTER trigger's answer is not read
end;
$fn$;
revoke execute on function public.announce_new_artwork() from public, anon, authenticated;

drop trigger if exists mosaic_submissions_new_artwork on public.mosaic_submissions;
create trigger mosaic_submissions_new_artwork
  after insert on public.mosaic_submissions
  for each row
  when (new.parent_id is null and new.is_public)
  execute function public.announce_new_artwork();

drop trigger if exists mosaic_submissions_made_public on public.mosaic_submissions;
create trigger mosaic_submissions_made_public
  after update of is_public on public.mosaic_submissions
  for each row
  when (new.parent_id is null and new.is_public and not old.is_public)
  execute function public.announce_new_artwork();

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('newArtworkPush', true), updated_at = now()
 where id = true and not (settings ? 'newArtworkPush');
