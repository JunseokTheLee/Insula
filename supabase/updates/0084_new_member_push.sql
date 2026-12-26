-- area: notification
-- ko: 새 회원이 가입을 마치면 관리자에게 알림과 푸시 — 한 사람에 한 번, 작가인지 일반 회원인지도 함께
-- en: Admins are notified, with a push, when somebody finishes signing up — once each, saying whether as an artist
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- DEPLOY THE EDGE FUNCTION "push" FIRST (--no-verify-jwt), then apply this. The
-- other way round every such push says "Weavo" and nothing else until it is.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_profiles.sql, supabase_profiles_country.sql   what signing up fills in
--   supabase_member_type.sql                               artist or member
--   supabase_notifications.sql, supabase_push.sql,
--   supabase_push_tokens.sql, supabase_admin_broadcast.sql the bell, and how a row of it becomes a push
--   supabase_site_settings.sql                             the option
--   0080_new_artwork_push.sql                              the notification types there are
-- If 0066, 0079 or 0080 is ever run again, this file has to be run after it:
-- each of them makes the list of types anew, without this one.
--
-- WHEN SOMEBODY IS A NEW MEMBER. The first sign-in with Google or Apple makes
-- an empty profile; the sign-up dialog fills in the username and the country,
-- in one go. That moment is the one that counts. Whoever closes the dialog has
-- not joined and is not announced — until they come back and finish.
--
-- ONCE PER PERSON. members_announced remembers who has had their turn: changing
-- the name later, or emptying the country and choosing it again, tells nobody
-- a second time. Somebody has had it as soon as they are complete, told or not:
-- who joined while the option was off is not new any more later on. Everybody
-- with a username when this file is applied has had it too.
--
-- SIGNING UP NEVER FAILS BECAUSE OF THIS. Everything the trigger does is inside
-- one block that turns any error into a warning in the database's log; the
-- profile is saved, and the admins are not told.
--
-- IT SWITCHES ITSELF ON. The site option newMemberPush is off until this file
-- turns it on (§4) — not if an admin has saved it before, "off" included.
--
-- TO TAKE IT BACK: switch the option off on the admin page. To remove it for
-- good:
--   drop trigger if exists profiles_new_member on public.profiles;
--   drop trigger if exists profiles_new_member_done on public.profiles;
--   drop function if exists public.announce_new_member();
--   drop table if exists public.members_announced;
-- ('new_member' may stay in notifications_type_check; without it the
-- notifications already sent would have to be deleted first.)

-- ── 1. Who has had their turn ───────────────────────────────────────────
create table if not exists public.members_announced (
  user_id     uuid primary key references public.profiles(id) on delete cascade,
  created_at  timestamptz not null default now()
);
alter table public.members_announced enable row level security;
revoke all on public.members_announced from anon, authenticated;

-- Only the first time this file runs: whoever joins afterwards comes by the
-- trigger, and one that failed there is not to be hushed up by a second run.
insert into public.members_announced (user_id)
select p.id from public.profiles p
where btrim(coalesce(p.username, '')) <> ''
  and not exists (select 1 from public.members_announced)
on conflict (user_id) do nothing;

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
    'medal_changed', 'pixel_complete', 'flower', 'present', 'hall_visit', 'new_artwork',
    'new_member'
  ));

-- ── 3. Somebody has finished signing up ─────────────────────────────────
create or replace function public.announce_new_member()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  begin
    insert into public.members_announced (user_id) values (new.id)
    on conflict (user_id) do nothing;
    -- Off by default (SITE_SETTING_DEFAULTS in js/common.js): a missing key is off.
    if found
       and coalesce((select (s.settings ->> 'newMemberPush')::boolean
                     from public.site_settings s where s.id = true), false)
       and not coalesce(new.is_admin, false)
    then
      -- preview: 'artist' or 'member', worded by the page and by the push. The
      -- name is read from the profile when the push goes out (claim_push).
      insert into public.notifications (recipient_id, actor_id, type, preview)
      select p.id, new.id, 'new_member', new.member_type
      from public.profiles p
      where p.is_admin;
    end if;
  exception when others then
    raise warning 'new member notification failed for %: %', new.id, sqlerrm;
  end;
  return null; -- an AFTER trigger's answer is not read
end;
$fn$;
revoke execute on function public.announce_new_member() from public, anon, authenticated;

-- A profile that is complete from the start (a sign-in whose empty row could
-- not be made), and one that becomes so.
drop trigger if exists profiles_new_member on public.profiles;
create trigger profiles_new_member
  after insert on public.profiles
  for each row
  when (btrim(coalesce(new.username, '')) <> '' and new.country_id is not null)
  execute function public.announce_new_member();

drop trigger if exists profiles_new_member_done on public.profiles;
create trigger profiles_new_member_done
  after update of username, country_id on public.profiles
  for each row
  when (btrim(coalesce(new.username, '')) <> '' and new.country_id is not null
        and (btrim(coalesce(old.username, '')) = '' or old.country_id is null))
  execute function public.announce_new_member();

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('newMemberPush', true), updated_at = now()
 where id = true and not (settings ? 'newMemberPush');
