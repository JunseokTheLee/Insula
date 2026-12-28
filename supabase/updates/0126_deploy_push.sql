-- area: notification
-- ko: 사이트에 새로 배포하면 관리자에게 알림과 푸시 — 배포마다 한 번, 바뀐 내용과 적용할 DB 업데이트를 정리해서
-- en: Admins are notified, with a push, of every deploy of the site — once each, with what changed and what is to be applied
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing that
-- is there.
--
-- DEPLOY THE EDGE FUNCTION "push" FIRST (--no-verify-jwt): it is what calls
-- this. Until both are there a deploy goes as it always has, and the script that
-- asks for the notification is told so (424 "not_ready").
--
-- Builds on (all with a lower number, so they are there):
--   supabase_notifications.sql, supabase_push.sql,
--   supabase_push_tokens.sql, supabase_admin_broadcast.sql the bell, and how a row of it becomes a push
--   supabase_site_settings.sql                             the option
--   0120_art_cheer.sql                                     the notification types there are
--
-- WHO SAYS THAT THERE WAS A DEPLOY. Anybody may ask "push" to tell of one, by its
-- id and nothing else. The function reads https://weavo.art/deploys/index.json
-- itself and only goes on if that id is the newest in it and less than a day old:
-- what is told is what has been deployed. Then it calls deploy_tell(), which no
-- browser can, and which remembers the id. So whoever else asks can bring about
-- one thing only: that the admins hear once of what is already there, which they
-- are to hear anyway.
--
-- ONCE PER DEPLOY. deploys_told has the id as its key, and it is written in the
-- transaction that writes the notifications: of two who ask at the same moment
-- the second waits for the first and then finds it done; if anything fails,
-- neither is there and it can be asked again. While the option is off nothing is
-- remembered.
--
-- The words are made by the function, in both languages, and kept in preview as
-- {"id", "ko": {"title", "body"}, "en": {"title", "body"}}: the bell and the push
-- read the same ones (js/notifications.js, functions/push/index.ts).
--
-- IT SWITCHES ITSELF ON: the site option deployPush, unless an admin has saved it
-- before, "off" included. TO TAKE IT BACK: switch it off. To remove it for good:
--   drop function if exists public.deploy_tell(text, jsonb);
--   drop table if exists public.deploys_told;
-- ('deploy' may stay in notifications_type_check; without it the notifications
-- already sent would have to be deleted first.)

-- ── 1. What has been told ───────────────────────────────────────────────
create table if not exists public.deploys_told (
  id       text primary key check (id ~ '^\d{8}-\d{6}$'),
  told_at  timestamptz not null default now()
);
alter table public.deploys_told enable row level security;
revoke all on public.deploys_told from anon, authenticated;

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
    'new_member', 'atelier_letter', 'art_cheer', 'deploy'
  ));

-- ── 3. Telling ──────────────────────────────────────────────────────────
-- deploy_tell(id, words) → 'told' | 'already' | 'off'
create or replace function public.deploy_tell(p_id text, p_words jsonb)
returns text
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if p_id is null or p_id !~ '^\d{8}-\d{6}$' or p_words is null
     or p_words ->> 'id' is distinct from p_id or length(p_words::text) > 4000 then
    raise exception 'not a deploy';
  end if;
  -- Off by default (SITE_SETTING_DEFAULTS in js/common.js): a missing key is off.
  if not coalesce((select (s.settings ->> 'deployPush')::boolean from public.site_settings s where s.id = true), false) then
    return 'off';
  end if;
  insert into public.deploys_told (id) values (p_id) on conflict (id) do nothing;
  if not found then
    return 'already';
  end if;
  -- No actor: nobody in particular has deployed it.
  insert into public.notifications (recipient_id, actor_id, type, preview)
  select p.id, null, 'deploy', p_words::text
  from public.profiles p
  where p.is_admin;
  return 'told';
end;
$fn$;
revoke execute on function public.deploy_tell(text, jsonb) from public, anon, authenticated;
grant execute on function public.deploy_tell(text, jsonb) to service_role;

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('deployPush', true), updated_at = now()
 where id = true and not (settings ? 'deployPush');

-- IF 0066, 0079, 0080, 0084, 0085 OR 0120 IS EVER RUN AGAIN, this file has to be
-- run after it: each of them makes the list of types anew, without this one.
