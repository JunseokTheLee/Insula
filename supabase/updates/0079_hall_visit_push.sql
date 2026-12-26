-- area: notification
-- ko: 일반 회원이 전시장에 오면 관리자에게 알림과 푸시 — 같은 회원은 10분에 한 번
-- en: Admins are notified, with a push, when a member comes into the hall — once in ten minutes for the same member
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
--   supabase_notifications.sql, supabase_push.sql, supabase_push_tokens.sql,
--   supabase_admin_broadcast.sql                  the bell, and how a row of it becomes a push
--   supabase_site_settings.sql, supabase_hall.sql hall_on, hall_number
--   0066_hall_present.sql                         the notification types there are
--
-- The hall's page says once that a signed-in member has come in
-- (js/hall-data.js); hall_visit() writes one notification for every admin, and
-- the trigger that is there already sends it to their phones and browsers.
-- claim_push is as it was.
--
-- ONCE IN TEN MINUTES (site option hallVisitMinutes) is counted from the last
-- time that was TOLD, not from the last visit: somebody who goes in and out all
-- day is told every ten minutes, not once and never again. When that was lies
-- in a table of its own, because an admin can delete notifications. One
-- statement both looks and writes, so two tabs opened at once are told once.
--
-- THE BELL KEEPS ONE per member and admin: the new row takes the place of the
-- old one, or a few visitors would push everything else out of the list.
--
-- Whoever calls it decides nothing but that they are here: who is told, about
-- whom and how often is all decided below. Nothing is answered, so a member
-- cannot find out from it whether anybody was told.
--
-- IT SWITCHES ITSELF ON. The pages ask only while the site option hallVisitPush
-- is on, and it is off until this file turns it on (§4) — not if an admin has
-- saved it before, "off" included.
--
-- TO TAKE IT BACK: switch the option off on the admin page. To remove it for
-- good, with the option off:
--   drop function if exists public.hall_visit();
--   drop table if exists public.hall_visit_told;
-- ('hall_visit' may stay in notifications_type_check; without it the
-- notifications already sent would have to be deleted first.)

-- ── 1. When the admins were last told about somebody ────────────────────
-- One row per member, overwritten: not a record of who came when.
create table if not exists public.hall_visit_told (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  told_at  timestamptz not null default now()
);
alter table public.hall_visit_told enable row level security;
revoke all on public.hall_visit_told from anon, authenticated;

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
    'medal_changed', 'pixel_complete', 'flower', 'present', 'hall_visit'
  ));

-- One of them per visitor and admin (by visitor first: that is how the old
-- ones are found).
create unique index if not exists notifications_hall_visit_uniq
  on public.notifications (actor_id, recipient_id)
  where type = 'hall_visit';

-- ── 3. Somebody has come in ─────────────────────────────────────────────
create or replace function public.hall_visit()
returns void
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
  -- hall_on() takes a missing key for "on"; hallVisitPush is off by default
  -- (SITE_SETTING_DEFAULTS in js/common.js), so it is read here.
  if not (public.hall_on('hallEnabled')
          and coalesce((select (s.settings ->> 'hallVisitPush')::boolean
                        from public.site_settings s where s.id = true), false)) then
    return;
  end if;
  -- Admins come and go unannounced, and somebody who has not finished signing
  -- up has no name to announce.
  if not exists (
    select 1 from public.profiles p
    where p.id = v_uid and not coalesce(p.is_admin, false) and btrim(coalesce(p.username, '')) <> ''
  ) then
    return;
  end if;

  -- A second call at the same moment waits here for the first one, and then
  -- finds that they have been told.
  insert into public.hall_visit_told as t (user_id, told_at) values (v_uid, now())
  on conflict (user_id) do update set told_at = excluded.told_at
    where t.told_at <= now() - make_interval(mins => public.hall_number('hallVisitMinutes', 10, 1, 240)::integer);
  if not found then
    return;
  end if;

  delete from public.notifications n where n.type = 'hall_visit' and n.actor_id = v_uid;
  -- preview is not for reading: the Edge Function makes the push replace the
  -- last one about the same person by it, whatever they are called by then.
  insert into public.notifications (recipient_id, actor_id, type, preview)
  select p.id, v_uid, 'hall_visit', v_uid::text
  from public.profiles p
  where p.is_admin;
end;
$fn$;
revoke execute on function public.hall_visit() from public, anon;
grant execute on function public.hall_visit() to authenticated;

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('hallVisitPush', true), updated_at = now()
 where id = true and not (settings ? 'hallVisitPush');
