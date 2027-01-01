-- area: admin
-- ko: 관리자 화면에서 회원에게 관리자 권한을 주고 지우기(최고관리자만)
-- en: Make members admins and take it back from the admin page (the owner only)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing.
--
-- Builds on supabase_mosaic.sql (profiles.is_admin), supabase_admin_moderation.sql
-- (admin_log_action, upload_blocked) and 0061 (name_en). It defines none of the
-- functions that were there before.
--
--     admin_owner()                       who the owner is, and whether that is me
--     admin_role_members(search, skip)    members to choose from (the owner only)
--     admin_set_admin(user, on)           makes one member an admin, or takes it back (the owner only)
--
-- THE OWNER is one account, known by its id: a username can be changed, and then
-- be taken by somebody else. Only the owner makes admins and unmakes them, so
-- that admins can neither add to their number nor put each other out. The owner
-- is always an admin: nobody takes that away, the owner included (§3).
--
-- BEFORE ANYTHING IS CHANGED this file looks whether that id still is the
-- account it is meant to be. If not it stops, and nothing of it is applied. That
-- is asked once only: later the owner may be called whatever they like.
--
-- ANOTHER OWNER can only be named in the SQL editor:
--     update public.profiles set is_admin = true where id = '<new id>';
--     update public.admin_owner set user_id = '<new id>';
-- When the owner deletes their own account there is no owner any more, and
-- nobody can change admins from the page until one has been named there
-- (insert into public.admin_owner (user_id) values ('<id>')).
--
-- ONE AT A TIME. There is no function for several members at once, and none is
-- to be made. Every change is written down in the admins' own log in the same
-- transaction ('admin_grant', 'admin_revoke').
--
-- TAKING IT BACK WORKS AT ONCE: every admin function and policy looks at
-- profiles.is_admin when it is called; nothing about it is kept in the sign-in.
--
-- TO TAKE THIS FILE BACK: drop the two triggers, the functions and the table.

-- ── 1. Is that the right account? ───────────────────────────────────────
create table if not exists public.admin_owner (
  only_one boolean primary key default true check (only_one),
  user_id  uuid not null references auth.users(id) on delete cascade
);
alter table public.admin_owner enable row level security;
revoke all on public.admin_owner from public, anon, authenticated;

do $do$
declare
  c_owner constant uuid := '55e38228-3b0e-463f-bd8a-3308a19746a9';
begin
  if exists (select 1 from public.admin_owner) then
    return;
  end if;
  if not exists (select 1 from public.profiles p where p.id = c_owner and lower(btrim(p.username)) = 'ofalv') then
    raise exception 'the account % is not the one that was meant to be the owner: nothing has been changed', c_owner;
  end if;
  update public.profiles set is_admin = true where id = c_owner and not is_admin;
  insert into public.admin_owner (user_id) values (c_owner);
end;
$do$;

-- ── 2. No browser writes is_admin ───────────────────────────────────────
-- The rights of supabase_mosaic.sql §1, 0061 and supabase_member_type.sql in one
-- place, and with the id: js/auth.js saves the profile with an upsert, and an
-- upsert writes every column it is given.
--
-- First nothing of the table, and then exactly what the pages write (js/auth.js,
-- js/hall-closet.js), with the id. That row level security lets nobody write
-- another row, nor give their own another id, stays as it is. Not among them, for
-- only the database's own functions write them: is_admin, upload_blocked,
-- ranking_excluded, created_at, updated_at. A new column that members may write
-- needs a grant of its own, for insert and for update.
revoke insert, update on public.profiles from public, anon, authenticated;
grant insert (id, name, avatar_url, username, bio, disabilities, links, country_id, city, member_type, name_en, bio_en),
      update (id, name, avatar_url, username, bio, disabilities, links, country_id, city, member_type, name_en, bio_en)
  on public.profiles to authenticated;

do $do$
declare
  v_role   text;
  v_what   text;
  v_column text;
begin
  foreach v_role in array array['anon', 'authenticated'] loop
    foreach v_what in array array['INSERT', 'UPDATE'] loop
      foreach v_column in array array['is_admin', 'upload_blocked', 'ranking_excluded'] loop
        if has_column_privilege(v_role, 'public.profiles', v_column, v_what) then
          raise exception '% may still % profiles.%: somebody else than the owner of the table has granted it', v_role, lower(v_what), v_column;
        end if;
      end loop;
    end loop;
  end loop;
end;
$do$;

-- ── 3. And if a later file should hand out that right by mistake ────────
-- As whoever writes (not "security definer"): inside the functions of this
-- database that is their owner, from a browser it is anon or authenticated.
create or replace function public.guard_admin_flag()
returns trigger
language plpgsql
set search_path = public
as $fn$
begin
  if current_user in ('anon', 'authenticated')
     and new.is_admin is distinct from (case when tg_op = 'UPDATE' then old.is_admin else false end) then
    raise exception 'is_admin cannot be changed here' using errcode = '42501';
  end if;
  return new;
end;
$fn$;
revoke execute on function public.guard_admin_flag() from public, anon, authenticated;

-- The owner is an admin whatever anybody writes, this database's own functions
-- and the SQL editor included: first name another one.
create or replace function public.keep_owner_admin()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if tg_op = 'UPDATE' then
    if exists (select 1 from public.admin_owner o where o.user_id = old.id)
       and (new.id <> old.id or new.is_admin is not true) then
      raise exception 'the owner stays an admin' using errcode = '42501';
    end if;
  elsif exists (select 1 from public.admin_owner o where o.user_id = new.id) then
    new.is_admin := true;
  end if;
  return new;
end;
$fn$;
revoke execute on function public.keep_owner_admin() from public, anon, authenticated;

-- (They run in the order of their names.)
drop trigger if exists trg_profiles_admin_1_guard on public.profiles;
create trigger trg_profiles_admin_1_guard
  before insert or update of is_admin on public.profiles
  for each row execute function public.guard_admin_flag();
drop trigger if exists trg_profiles_admin_2_owner on public.profiles;
create trigger trg_profiles_admin_2_owner
  before insert or update of is_admin, id on public.profiles
  for each row execute function public.keep_owner_admin();

-- ── 4. Who the owner is ─────────────────────────────────────────────────
-- admin_owner() → { owner, mine }        for admins. owner null: there is none
create or replace function public.admin_owner()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_owner uuid;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  select o.user_id into v_owner from public.admin_owner o;
  return jsonb_build_object('owner', v_owner, 'mine', coalesce(v_owner = auth.uid(), false));
end;
$fn$;
revoke execute on function public.admin_owner() from public, anon, authenticated;
grant execute on function public.admin_owner() to authenticated;

-- ── 5. Members to choose from ───────────────────────────────────────────
-- admin_role_members(search, skip)
--   → { more, members: [{ id, username, name_en, name, avatar_url, member_type, upload_blocked, created_at }] }
--   Those who have finished signing up (a username and a country) and are not admins. search, skip, more: as
--   admin_fruit_members of 0108 has them.
create or replace function public.admin_role_members(p_search text default '', p_skip integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  c_page   constant integer := 12;
  v_search text := lower(left(btrim(coalesce(p_search, '')), 60));
  v_rows   jsonb;
begin
  if not exists (select 1 from public.admin_owner o where o.user_id = auth.uid()) then
    raise exception 'owner only';
  end if;
  -- (strpos, not like: a % somebody types is a %)
  select coalesce(jsonb_agg(to_jsonb(r) - 'nr' order by r.nr), '[]'::jsonb) into v_rows
  from (
    select row_number() over (order by (v_search <> '' and strpos(lower(p.username), v_search) = 1) desc, p.created_at desc, p.id) as nr,
           p.id, p.username, p.name_en, p.name, p.avatar_url, p.member_type, p.upload_blocked, p.created_at
    from public.profiles p
    where not p.is_admin and btrim(coalesce(p.username, '')) <> '' and p.country_id is not null
      and (v_search = '' or strpos(lower(p.username), v_search) > 0
           or strpos(lower(coalesce(p.name_en, '')), v_search) > 0
           or strpos(lower(coalesce(p.name, '')), v_search) > 0)
    order by nr
    offset greatest(0, least(coalesce(p_skip, 0), 1000000)) limit c_page + 1
  ) r;
  return jsonb_build_object('more', jsonb_array_length(v_rows) > c_page, 'members', v_rows - c_page);
end;
$fn$;
revoke execute on function public.admin_role_members(text, integer) from public, anon, authenticated;
grant execute on function public.admin_role_members(text, integer) to authenticated;

-- ── 6. Making an admin, and taking it back ──────────────────────────────
-- admin_set_admin(user, on) → { ok, reason, user, on, again }
--   reason  'denied'  whoever asks is not the owner (other admins, members, visitors)
--           'owner'   that is the owner, who stays an admin
--           'nobody'  no such member (any more), or one to be made an admin who has not finished signing up
--           'error'   user or on is missing
--   again   true: it was so already, nothing has been changed or written down. So pressing twice, or once more
--           because the answer was lost, does no harm
create or replace function public.admin_set_admin(p_user uuid, p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_member public.profiles;
begin
  if not exists (select 1 from public.admin_owner o where o.user_id = auth.uid()) then
    return jsonb_build_object('ok', false, 'reason', 'denied');
  end if;
  if p_user is null or p_on is null then
    return jsonb_build_object('ok', false, 'reason', 'error');
  end if;
  if p_user = auth.uid() then
    return jsonb_build_object('ok', false, 'reason', 'owner');
  end if;

  -- Two presses at once: the second waits here, and then finds it done.
  perform pg_advisory_xact_lock(hashtext('admin_roles'));
  select * into v_member from public.profiles p where p.id = p_user for update;
  if not found or (p_on and (btrim(coalesce(v_member.username, '')) = '' or v_member.country_id is null)) then
    return jsonb_build_object('ok', false, 'reason', 'nobody');
  end if;
  if v_member.is_admin = p_on then
    return jsonb_build_object('ok', true, 'reason', null::text, 'user', p_user, 'on', p_on, 'again', true);
  end if;

  update public.profiles set is_admin = p_on where id = p_user;
  perform public.admin_log_action(case when p_on then 'admin_grant' else 'admin_revoke' end, 'profile', p_user::text,
    jsonb_build_object('name', coalesce(nullif(btrim(v_member.username), ''), v_member.name)));
  return jsonb_build_object('ok', true, 'reason', null::text, 'user', p_user, 'on', p_on, 'again', false);
end;
$fn$;
revoke execute on function public.admin_set_admin(uuid, boolean) from public, anon, authenticated;
grant execute on function public.admin_set_admin(uuid, boolean) to authenticated;
