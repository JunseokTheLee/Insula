-- area: hall
-- ko: 그림 그리기 — 아뜰리에 이젤에서 그린 그림을 간직하고, 내 아뜰리에 벽과 마을 전시장에 걸고, 신고된 그림은 숨기기
-- en: Drawings — made at the easel, kept, hung in one's atelier and in the village's gallery; reported ones are hidden
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0141_admin_roles.sql. Idempotent: running the whole file again changes nothing that is
-- there. What it all is: js/hall-draw-plan.js. Asked by js/hall-draw-data.js and, for
-- admins, js/admin-drawings.js.
--
-- THE ORDER: the pages first, then the Edge Function "push" (--no-verify-jwt), then this
-- file. A "push" from before does not know the two new types: its push says "Weavo" and nothing else.
--
-- Needs, applied before:
--   supabase_notifications.sql, supabase_push.sql, supabase_push_tokens.sql,
--   supabase_admin_broadcast.sql             the bell, and how a row of it becomes a push
--   supabase_admin_moderation.sql            profiles.upload_blocked, admin_audit_log, admin_log_action
--   supabase_user_blocks.sql, supabase_hall.sql     hall_on, hall_number, hall_blocked
--   0061 (name_en), 0070, 0085, 0093, 0099   ateliers, who may come in, the village, the furniture
--   0123_hall_guests.sql                     hall_open_may
--   0140_monster.sql                         the notification types there are before this one
--
-- A DRAWING IS ITS STROKES, never a picture file. The database cannot look at them: it checks the alphabet, the length, the version and the
-- number of colours ("ink" in js/hall-draw-plan.js). Whoever draws them checks the rest, and draws nothing at all of what does not fit.
-- Kept as bytes, which is a quarter less than the text the browsers send and get.
--
-- WHO SEES WHAT. One function decides it for everything that leaves here, drawing_seen():
--   mine            I, always, also when it is hidden
--   somebody's      while it is shown in the gallery or hangs in an atelier that I may enter now (atelier_may), and is not hidden, and I have not reported
--                   it, and neither of us has blocked the other, and its artist has a name and is not blocked from uploading
--   where it hangs  (hung) is said to its artist, and to whoever asks for the walls of that atelier and may come in; not in the gallery
--   a draft         lies in a table of its own, which nothing but the functions for its owner reads
-- Whoever asks for a number that is not for them is told the same as for one that does not exist: 'gone', or it is simply missing in the answer.
-- So is whoever asks for the walls of an atelier that is shut to them.
--
-- THE STROKES OF A FINISHED ONE NEVER CHANGE (drawings_as_drawn): what an admin has looked at stays what it was, and a browser may keep them for good.
--
-- WHAT THE FUNCTIONS ANSWER. All { ok, reason, … }, and all of them may be asked twice: nothing is done a second time.
--   drawing_mine(have)               → { draft: { ink, at } | { at, same } | null, drawings, keep, show, showing, blocked, exhibited, now }     have: `at` of the draft the page has: its ink is not sent again
--   drawing_ink(ids)                 → { inks: [{ id, ink }] }        guests, too. The first twelve ids
--   drawing_save(ink, base)          → { at }                         'changed', with draft: { ink, at }: there is another one than that from `base`, nothing is written · 'soon': not twice within two seconds, also when it has been thrown away in between
--   drawing_drop(base)               → { left }
--   drawing_finish(ink, ticket, base) → { drawing, left }             'full' | 'empty' | 'big' | 'many' (40 in a day, of Korea). One ticket makes one drawing
--      base: `at` of the draft in here that this one has come from, null: of none. ONLY THAT ONE IS EVER WRITTEN OVER OR DELETED; left: there is another one, from another device,
--      and it stays. Which of two goes where is settled by js/hall-draw-data.js
--   drawing_remove(id)               'none'
--   drawing_hang(id, wall, u, y, size) → { drawing }                  'place' | 'many' | 'blocked' | 'hidden' | 'none' · drawing_unhang(id) → { drawing }
--   drawing_exhibit(id)              → { drawing, slot }              'many' | 'blocked' | 'full' | 'hidden' | 'none' · drawing_withdraw(id) → { drawing }
--   drawing_wall(owner)              → { drawings }                   guests, too. 'gone'
--   drawing_rooms()                  → { rooms } · drawing_hall(n) → { drawings, rooms }       guests, too
--   drawing_flower(id)               'mine' | 'already' | 'gone'
--   drawing_report(id, why)          'already' | 'mine' | 'gone' | 'many'
--   admin_drawings(done, skip)       → §8 · admin_drawing_decide(id, hide)
--      reason of all but the last two also 'off' | 'signin' | 'name' (signing up is not finished) | 'error'
--   a drawing   { id, by: { id, username, name_en }, at, hung: { wall, u, y, size } | null, slot }, and for its artist alone: hidden, stays (an admin has decided that), flowers
-- Taking down, throwing away and putting the draft away work whatever the options say.
--
-- REPORTS are about the picture: an artist's strokes, by their fingerprint (digest). Copies of it are one picture, and reported, hidden and decided about together. A report stays when the
-- drawing is thrown away: the same strokes finished once more go on with what was said about them, and nobody can report them twice.
-- The first one of a drawing tells every admin. drawHideAt (2) different members who have been here for three days (c_known in drawing_report) hide it at once; what
-- newer accounts report is on the admins' list all the same. An admin puts it back ('back': from then on reports do not hide it any more, but it is on their list again when there are
-- new ones) or keeps it hidden ('hide': it is taken down everywhere). Reports that have been decided about are `seen`: they count no more.
-- One at a time, each in admin_audit_log; no function deletes somebody else's drawing, and none is to be made (CLAUDE.md, 13).
-- When the last copy of one goes that has been reported and nobody has looked at yet, thrown away by its artist or with the whole account, that is written down there, too: who, and what
-- it was reported for (drawings_gone). Nobody is told who has reported something, admins neither. 20 reports in a day (of Korea), counted in drawing_days.
--
-- NOT BY THE BACK DOOR. drawing_marks remembers what has been hidden, also when it has been thrown away, until an admin puts it back:
--   the picture itself      is not shown or hung again, however long ago that was
--   anything else of theirs is not newly shown or hung for three days from when reports have hidden it (drawing_held), whether it has been thrown away since or not, and not longer: two
--                           members who report must not be able to keep an artist out. Putting it back ends that at once; an admin who keeps it hidden, or hides something nobody
--                           has hidden yet, makes it neither longer nor shorter
-- (A drawing changed by one dot has another fingerprint: that is what the three days and the reports are for.)
--
-- PLACES IN THE GALLERY. The lowest free number, given under one lock for everybody, so two at the same moment never get the same one; the unique index would refuse it
-- besides. It is kept while the drawing is hidden, in case it is put back. 99 rooms of 24 at most.
--
-- LOCKS   save, drop, finish and hang: the member's own line ('drawing', member). exhibit: the line of the gallery. Then the drawing's row. Whoever holds a row never waits for a line, but for flower, which
-- changes no drawing. A report and a decision lock the row, and those of its copies, by number, before they count: two at the same moment are counted as two.
--
-- NOTIFICATIONS   'drawing_report' to admins: preview is the number of the drawing. One they have not read is changed while it is younger than an hour, and after that gives way to a new one, which is pushed again: one an hour at most. It goes when nothing waits any more. 'drawing_flower' to the artist: one in a day (of Korea), with the day's first flower; the others only change
-- the number in it, preview, which the bell shows. Neither has an actor. What goes wrong with them is a warning in the log, and the rest is done all the same.
--
-- DEFINED AGAIN HERE: the list of notification types (0140); the two policies for the members' rooms in the hall (0093) and hall_open_may (0123), each with the gallery beside
-- what was there; join_kind (0136), with 'draw'. If 0063, 0070, 0093 or supabase_hall.sql (policies), 0123 (hall_open_may), 0090, 0097, 0128, 0129 or 0136 (join_kind) or any file that makes the list of types (0066, 0079, 0080, 0084, 0085, 0120, 0126, 0140) is
-- ever run again, run this one after it.
--
-- IT SWITCHES ITSELF ON: the site options drawEnabled and drawGallery, unless an admin has decided about them before. TO TAKE IT BACK: switch them off on the admin page; nothing is lost.

-- ── 1. What is kept ─────────────────────────────────────────────────────
-- What lies on somebody's easel: one each.
create table if not exists public.drawing_drafts (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  ink      bytea not null,
  at       timestamptz not null default now()
);
alter table public.drawing_drafts enable row level security;
revoke all on public.drawing_drafts from anon, authenticated;

-- hung        { wall, u, y, size } on a wall of the artist's own atelier (js/hall-draw-plan.js), or null
-- slot        its place in the gallery, or null · shown_at  when it was first shown there
-- hidden_at   nobody but its artist sees it · judged  what an admin has decided, or null: nobody has yet
-- digest      its strokes' fingerprint · told_name  what its artist was called when it was first reported
create table if not exists public.drawings (
  id         bigint generated by default as identity primary key,
  author_id  uuid not null references auth.users(id) on delete cascade,
  ink        bytea not null,
  digest     bytea not null generated always as (sha256(ink)) stored,
  ticket     uuid not null,
  made_at    timestamptz not null default now(),
  hung       jsonb,
  slot       integer check (slot between 1 and 2376),
  shown_at   timestamptz,
  told_at    timestamptz,
  told_name  text,
  hidden_at  timestamptz,
  judged     text check (judged in ('back', 'hide')),
  judged_at  timestamptz,
  constraint drawings_ticket_once unique (author_id, ticket)
);
create unique index if not exists drawings_slot_uniq on public.drawings (slot) where slot is not null;
create index if not exists drawings_digest_idx on public.drawings (author_id, digest);
alter table public.drawings enable row level security;
revoke all on public.drawings from anon, authenticated;
-- (Packed already: trying to make it smaller is lost work.)
alter table public.drawings alter column ink set storage external;
alter table public.drawing_drafts alter column ink set storage external;

-- One of a member for a drawing in a day (of Korea).
create table if not exists public.drawing_flowers (
  drawing_id  bigint not null references public.drawings(id) on delete cascade,
  user_id     uuid not null references auth.users(id) on delete cascade,
  day         date not null,
  primary key (drawing_id, user_id, day)
);
create index if not exists drawing_flowers_user_idx on public.drawing_flowers (user_id);
alter table public.drawing_flowers enable row level security;
revoke all on public.drawing_flowers from anon, authenticated;

-- One of a member for a picture. seen: an admin has decided about it since.
create table if not exists public.drawing_reports (
  author_id  uuid not null references auth.users(id) on delete cascade,
  digest     bytea not null,
  user_id    uuid not null references auth.users(id) on delete cascade,
  why        text not null check (why in ('sexual', 'hate', 'violence', 'private', 'copied', 'other')),
  at         timestamptz not null default now(),
  seen       boolean not null default false,
  primary key (author_id, digest, user_id)
);
create index if not exists drawing_reports_user_idx on public.drawing_reports (user_id);
alter table public.drawing_reports enable row level security;
revoke all on public.drawing_reports from anon, authenticated;

-- The pictures of an artist that are hidden, or were when they were thrown away. at: when reports have hidden it; null: an admin has, without that.
create table if not exists public.drawing_marks (
  author_id  uuid not null references auth.users(id) on delete cascade,
  digest     bytea not null,
  at         timestamptz,
  primary key (author_id, digest)
);
alter table public.drawing_marks enable row level security;
revoke all on public.drawing_marks from anon, authenticated;

-- How many drawings somebody has finished in a day (of Korea), how many they have reported, and when they saved a draft last: today's and yesterday's.
create table if not exists public.drawing_days (
  user_id  uuid not null references auth.users(id) on delete cascade,
  day      date not null,
  made     integer not null default 0,
  reports  integer not null default 0,
  saved    timestamptz,
  primary key (user_id, day)
);
alter table public.drawing_days enable row level security;
revoke all on public.drawing_days from anon, authenticated;

-- What has been drawn stays as it was drawn, whoever writes.
create or replace function public.drawings_as_drawn()
returns trigger
language plpgsql
set search_path = public
as $fn$
begin
  raise exception 'a finished drawing does not change' using errcode = '42501';
end;
$fn$;
revoke execute on function public.drawings_as_drawn() from public, anon, authenticated;
drop trigger if exists drawings_as_drawn on public.drawings;
create trigger drawings_as_drawn
  before update of id, author_id, ink, ticket, made_at on public.drawings
  for each row execute function public.drawings_as_drawn();

-- ── 2. Two notification types ───────────────────────────────────────────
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
    'new_member', 'atelier_letter', 'art_cheer', 'deploy', 'monster', 'drawing_report', 'drawing_flower'
  ));
-- (There since supabase_push.sql; drawing_report writes it.)
alter table public.notifications add column if not exists pushed_at timestamptz;

-- ── 3. Small helpers, for the functions below only ──────────────────────
-- As Hall.drawData.on(settings) and .gallery(settings) in js/hall-draw-data.js. A missing key is a no.
create or replace function public.drawing_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.hall_on('hallEnabled') and coalesce(
    (select (s.settings ->> 'drawEnabled')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.drawing_on() from public, anon, authenticated;

create or replace function public.drawing_gallery_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.drawing_on() and public.village_on() and coalesce(
    (select (s.settings ->> 'drawGallery')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.drawing_gallery_on() from public, anon, authenticated;

-- Why this one may not do anything here, or null.
create or replace function public.drawing_no(p_user uuid)
returns text
language sql
stable
security definer
set search_path = public
as $fn$
  select case when not public.drawing_on() then 'off'
              when p_user is null then 'signin'
              when not exists (select 1 from public.profiles p where p.id = p_user and btrim(coalesce(p.username, '')) <> '' and p.country_id is not null) then 'name' end;
$fn$;
revoke execute on function public.drawing_no(uuid) from public, anon, authenticated;

-- One more today, or false: that is enough for one day.
create or replace function public.drawing_count(p_user uuid, p_made integer, p_reports integer)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  insert into public.drawing_days as t (user_id, day, made, reports) values (p_user, v_today, p_made, p_reports)
  on conflict (user_id, day) do update set made = t.made + p_made, reports = t.reports + p_reports
   where t.made + p_made <= 40 and t.reports + p_reports <= 20;
  if not found then
    return false;
  end if;
  delete from public.drawing_days t where t.user_id = p_user and t.day < v_today - 1;
  return true;
end;
$fn$;
revoke execute on function public.drawing_count(uuid, integer, integer) from public, anon, authenticated;

-- A draft is about to be written, or false: the last one was less than two seconds ago. (Called in the member's own line.)
create or replace function public.drawing_pace(p_user uuid)
returns boolean
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
begin
  if exists (select 1 from public.drawing_days t where t.user_id = p_user and t.saved > clock_timestamp() - interval '2 seconds') then
    return false;
  end if;
  insert into public.drawing_days as t (user_id, day, saved) values (p_user, v_today, clock_timestamp())
  on conflict (user_id, day) do update set saved = excluded.saved;
  delete from public.drawing_days t where t.user_id = p_user and t.day < v_today - 1;
  return true;
end;
$fn$;
revoke execute on function public.drawing_pace(uuid) from public, anon, authenticated;

create or replace function public.drawing_barred(p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((select p.upload_blocked from public.profiles p where p.id = p_user), false);
$fn$;
revoke execute on function public.drawing_barred(uuid) from public, anon, authenticated;

-- May this visitor (null: a guest) see it? (See the header. Whether there are drawings at all is asked before.)
create or replace function public.drawing_seen(d public.drawings, p_user uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(d.author_id = p_user, false)
      or (d.hidden_at is null
          and exists (select 1 from public.profiles p where p.id = d.author_id and btrim(coalesce(p.username, '')) <> '' and not p.upload_blocked)
          and not public.hall_blocked(d.author_id, p_user)
          and not exists (select 1 from public.drawing_reports r where r.author_id = d.author_id and r.digest = d.digest and r.user_id = p_user)
          and ((d.slot is not null and public.drawing_gallery_on())
               or (d.hung is not null and public.atelier_may(d.author_id, p_user))));
$fn$;
revoke execute on function public.drawing_seen(public.drawings, uuid) from public, anon, authenticated;

-- Has this picture been hidden, this one or a copy of it that may be gone?
create or replace function public.drawing_marked(d public.drawings)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select exists (select 1 from public.drawing_marks m where m.author_id = d.author_id and m.digest = d.digest);
$fn$;
revoke execute on function public.drawing_marked(public.drawings) from public, anon, authenticated;

-- p_hung: say where it hangs, also to others.
create or replace function public.drawing_json(d public.drawings, p_user uuid, p_hung boolean)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object(
      'id', d.id, 'at', d.made_at, 'hung', case when p_hung or d.author_id = p_user then d.hung end, 'slot', d.slot,
      'by', (select jsonb_build_object('id', p.id, 'username', p.username, 'name_en', p.name_en) from public.profiles p where p.id = d.author_id))
    || case when d.author_id = p_user then jsonb_build_object(
      'hidden', d.hidden_at is not null or public.drawing_marked(d), 'stays', d.hidden_at is not null and d.judged is not distinct from 'hide',
      'flowers', (select count(*) from public.drawing_flowers f where f.drawing_id = d.id)) else '{}'::jsonb end;
$fn$;
revoke execute on function public.drawing_json(public.drawings, uuid, boolean) from public, anon, authenticated;

-- What is wrong with this ink, or null. 'error': no browser of ours writes such a thing.
-- p_done: a sheet with nothing on it is not enough. (Nothing at all, packed, is two bytes.)
create or replace function public.drawing_ink_no(p_ink text, p_done boolean)
returns text
language plpgsql
immutable
set search_path = public
as $fn$
declare
  v_ink bytea;
begin
  if coalesce(p_ink, '') = '' then
    return 'empty';
  elsif length(p_ink) > 160000 then                         -- BYTES in js/hall-draw-plan.js
    return 'big';
  elsif length(p_ink) % 4 <> 0 or p_ink !~ '^[A-Za-z0-9+/]+={0,2}$' then
    return 'error';
  end if;
  v_ink := decode(p_ink, 'base64');
  if length(v_ink) < 7 or get_byte(v_ink, 0) <> 1 or get_byte(v_ink, 1) not between 1 and 32 or length(v_ink) < 4 + 3 * get_byte(v_ink, 1) then
    return 'error';
  elsif p_done and length(v_ink) = 4 + 3 * get_byte(v_ink, 1) then
    return 'empty';
  end if;
  return null;
end;
$fn$;
revoke execute on function public.drawing_ink_no(text, boolean) from public, anon, authenticated;

-- (encode() breaks the lines.)
create or replace function public.drawing_ink_text(p_ink bytea)
returns text
language sql
immutable
set search_path = public
as $fn$
  select translate(encode(p_ink, 'base64'), chr(10), '');
$fn$;
revoke execute on function public.drawing_ink_text(bytea) from public, anon, authenticated;

-- Something new of this artist's is to be shown or hung: not when the same is hidden or was, and not within three days of reports having hidden something of theirs.
create or replace function public.drawing_held(d public.drawings)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.drawing_marked(d) or exists (select 1 from public.drawing_marks m where m.author_id = d.author_id and m.at > now() - interval '3 days');
$fn$;
revoke execute on function public.drawing_held(public.drawings) from public, anon, authenticated;

-- Reported or hidden, and nobody has looked at it since.
create or replace function public.drawing_waits(d public.drawings)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select d.judged is distinct from 'hide'
     and ((d.hidden_at is not null and d.judged is null)
          or exists (select 1 from public.drawing_reports r where r.author_id = d.author_id and r.digest = d.digest and not r.seen));
$fn$;
revoke execute on function public.drawing_waits(public.drawings) from public, anon, authenticated;

-- When nothing waits for an admin any more, what they have not read about it goes. p_but: the drawing that is being thrown away. Then the line stays in the bell as read, without a
-- number, for an hour: reporting and throwing away in turns must not push again and again (drawing_report).
create or replace function public.drawing_calm(p_but bigint)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if exists (select 1 from public.drawings d where d.hidden_at is not null and d.judged is null and d.id is distinct from p_but)
     or exists (select 1 from public.drawing_reports r join public.drawings d on d.author_id = r.author_id and d.digest = r.digest
                 where not r.seen and d.judged is distinct from 'hide' and d.id is distinct from p_but) then
    return;
  end if;
  if p_but is null then
    delete from public.notifications n where n.type = 'drawing_report' and n.read_at is null;
  else
    update public.notifications n set read_at = now(), preview = null where n.type = 'drawing_report' and n.read_at is null;
  end if;
end;
$fn$;
revoke execute on function public.drawing_calm(bigint) from public, anon, authenticated;

create or replace function public.drawing_room_count()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select greatest(1, ceil(coalesce(max(d.slot), 0) / 24.0))::integer from public.drawings d where d.slot is not null;
$fn$;
revoke execute on function public.drawing_room_count() from public, anon, authenticated;

-- ── 4. Mine ─────────────────────────────────────────────────────────────
create or replace function public.drawing_mine(p_have timestamptz default null)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_no   text := public.drawing_no(v_uid);
begin
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;
  return jsonb_build_object(
    'ok', true, 'reason', null, 'now', now(),
    'draft', (select case when f.at = p_have then jsonb_build_object('at', f.at, 'same', true)
                          else jsonb_build_object('at', f.at, 'ink', public.drawing_ink_text(f.ink)) end
              from public.drawing_drafts f where f.user_id = v_uid),
    'drawings', (select coalesce(jsonb_agg(public.drawing_json(d, v_uid, false) order by d.id desc), '[]'::jsonb) from public.drawings d where d.author_id = v_uid),
    'keep', round(public.hall_number('drawKeep', 100, 5, 300))::integer,
    'show', round(public.hall_number('drawShow', 3, 1, 10))::integer,
    'showing', (select count(*) from public.drawings d where d.author_id = v_uid and d.slot is not null),
    'blocked', public.drawing_barred(v_uid),
    'exhibited', exists (select 1 from public.drawings d where d.author_id = v_uid and d.shown_at is not null));
end;
$fn$;
revoke execute on function public.drawing_mine(timestamptz) from public, anon;
grant execute on function public.drawing_mine(timestamptz) to authenticated;

create or replace function public.drawing_save(p_ink text, p_base timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_no   text := coalesce(public.drawing_no(v_uid), public.drawing_ink_no(p_ink, false));
  v_ink  bytea;
  v_old  public.drawing_drafts;
begin
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;
  v_ink := decode(p_ink, 'base64');
  perform pg_advisory_xact_lock(hashtext('drawing'), hashtext(v_uid::text));
  select * into v_old from public.drawing_drafts f where f.user_id = v_uid;
  if v_old.user_id is null then
    if not public.drawing_pace(v_uid) then
      return jsonb_build_object('ok', false, 'reason', 'soon');
    end if;
    insert into public.drawing_drafts as f (user_id, ink, at) values (v_uid, v_ink, clock_timestamp()) returning * into v_old;
  elsif v_old.ink <> v_ink then                             -- (the same: it has been asked twice)
    if v_old.at is distinct from p_base then
      return jsonb_build_object('ok', false, 'reason', 'changed', 'draft', jsonb_build_object('ink', public.drawing_ink_text(v_old.ink), 'at', v_old.at));
    elsif not public.drawing_pace(v_uid) then
      return jsonb_build_object('ok', false, 'reason', 'soon');
    end if;
    update public.drawing_drafts f set ink = v_ink, at = clock_timestamp() where f.user_id = v_uid returning * into v_old;
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'at', v_old.at);
end;
$fn$;
revoke execute on function public.drawing_save(text, timestamptz) from public, anon;
grant execute on function public.drawing_save(text, timestamptz) to authenticated;

create or replace function public.drawing_drop(p_base timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if v_uid is null then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  perform pg_advisory_xact_lock(hashtext('drawing'), hashtext(v_uid::text));
  delete from public.drawing_drafts f where f.user_id = v_uid and f.at = p_base;
  return jsonb_build_object('ok', true, 'reason', null, 'left', exists (select 1 from public.drawing_drafts f where f.user_id = v_uid));
end;
$fn$;
revoke execute on function public.drawing_drop(timestamptz) from public, anon;
grant execute on function public.drawing_drop(timestamptz) to authenticated;

create or replace function public.drawing_finish(p_ink text, p_ticket uuid, p_base timestamptz)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid  uuid := auth.uid();
  v_no   text := coalesce(public.drawing_no(v_uid), public.drawing_ink_no(p_ink, true), case when p_ticket is null then 'error' end);
  v_row  public.drawings;
begin
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;
  -- One after the other for the same member: whoever presses twice waits here, and then finds it done.
  perform pg_advisory_xact_lock(hashtext('drawing'), hashtext(v_uid::text));
  select * into v_row from public.drawings d where d.author_id = v_uid and d.ticket = p_ticket;
  if v_row.id is null then
    if (select count(*) from public.drawings d where d.author_id = v_uid) >= public.hall_number('drawKeep', 100, 5, 300) then
      return jsonb_build_object('ok', false, 'reason', 'full');
    elsif not public.drawing_count(v_uid, 1, 0) then
      return jsonb_build_object('ok', false, 'reason', 'many');
    end if;
    insert into public.drawings (author_id, ink, ticket) values (v_uid, decode(p_ink, 'base64'), p_ticket) returning * into v_row;
  end if;
  delete from public.drawing_drafts f where f.user_id = v_uid and (f.at = p_base or f.ink = v_row.ink);
  return jsonb_build_object('ok', true, 'reason', null, 'drawing', public.drawing_json(v_row, v_uid, false),
    'left', exists (select 1 from public.drawing_drafts f where f.user_id = v_uid));
end;
$fn$;
revoke execute on function public.drawing_finish(text, uuid, timestamptz) from public, anon;
grant execute on function public.drawing_finish(text, uuid, timestamptz) to authenticated;

-- What it was reported for: { why: how many }.
create or replace function public.drawing_whys(p_author uuid, p_digest bytea)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce(jsonb_object_agg(w.why, w.n), '{}'::jsonb) from (select r.why, count(*) as n from public.drawing_reports r where r.author_id = p_author and r.digest = p_digest group by r.why) w;
$fn$;
revoke execute on function public.drawing_whys(uuid, bytea) from public, anon, authenticated;

-- The last copy of one that has been reported goes before anybody has looked at it: thrown away, or together with its artist's account. Whatever goes wrong in here, it may go.
-- (With the account: auth.users has no such row any more, and the log could not point to it. Nor may there be a profile.)
create or replace function public.drawings_gone()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  begin
    if (old.told_at is not null or old.hidden_at is not null) and public.drawing_waits(old) and not exists (select 1 from public.drawings d where d.author_id = old.author_id and d.digest = old.digest and d.id <> old.id) then
      perform public.drawing_calm(old.id);
      insert into public.admin_audit_log (actor_id, actor_name, action, target_type, target_id, detail)
      values ((select u.id from auth.users u where u.id = old.author_id), coalesce((select p.username from public.profiles p where p.id = old.author_id), old.told_name),
              'drawing_removed', 'drawing', old.id::text, jsonb_strip_nulls(jsonb_build_object('why', public.drawing_whys(old.author_id, old.digest), 'hidden', old.hidden_at is not null,
                'left', case when not exists (select 1 from auth.users u where u.id = old.author_id) then true end)));
    end if;
  exception when others then
    raise warning 'drawings_gone(%): %', old.id, sqlerrm;
  end;
  return old;
end;
$fn$;
revoke execute on function public.drawings_gone() from public, anon, authenticated;
drop trigger if exists drawings_gone on public.drawings;
create trigger drawings_gone before delete on public.drawings for each row execute function public.drawings_gone();

create or replace function public.drawing_remove(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  -- (What is hidden or reported is written down as it goes: drawing_marks has it already, drawings_gone sees to the rest.)
  delete from public.drawings d where d.id = p_id and d.author_id = auth.uid();
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'none');
  end if;
  return jsonb_build_object('ok', true, 'reason', null);
end;
$fn$;
revoke execute on function public.drawing_remove(bigint) from public, anon;
grant execute on function public.drawing_remove(bigint) to authenticated;

-- ── 5. Showing it ───────────────────────────────────────────────────────
-- u: metres along that wall to the middle of the frame, y: above the floor, size: one of SIZES (js/hall-draw-plan.js).
-- All of it has to be on the wall; what else hangs there the room itself looks after.
create or replace function public.drawing_hang(p_id bigint, p_wall text, p_u numeric, p_y numeric, p_size numeric)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_no     text := public.drawing_no(v_uid);
  v_row    public.drawings;
  v_along  numeric;
begin
  if v_no is null then
    perform pg_advisory_xact_lock(hashtext('drawing'), hashtext(v_uid::text));
    select * into v_row from public.drawings d where d.id = p_id and d.author_id = v_uid for no key update;
    select case when p_wall = 'n' then l.w else l.d end into v_along
      from public.atelier_level(coalesce((select a.most from public.ateliers a where a.owner_id = v_uid), 0)) l;
    v_no := case
      when v_row.id is null then 'none'
      when public.drawing_barred(v_uid) then 'blocked'
      when v_row.hidden_at is not null or (v_row.hung is null and public.drawing_held(v_row)) then 'hidden'
      when (p_wall in ('n', 'w', 'e') and p_size in (0.6, 0.9, 1.2)
            and p_u - p_size / 2 >= 0 and p_u + p_size / 2 <= v_along
            and p_y - p_size / 2 >= 0.1 and p_y + p_size / 2 <= 3.1) is not true then 'place'
      when v_row.hung is null and (select count(*) from public.drawings d where d.author_id = v_uid and d.hung is not null) >= 8 then 'many'      -- HANG
    end;
  end if;
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;
  update public.drawings d set hung = jsonb_build_object('wall', p_wall, 'u', round(p_u, 3), 'y', round(p_y, 3), 'size', p_size)
   where d.id = p_id returning * into v_row;
  return jsonb_build_object('ok', true, 'reason', null, 'drawing', public.drawing_json(v_row, v_uid, false));
end;
$fn$;
revoke execute on function public.drawing_hang(bigint, text, numeric, numeric, numeric) from public, anon;
grant execute on function public.drawing_hang(bigint, text, numeric, numeric, numeric) to authenticated;

create or replace function public.drawing_unhang(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_row public.drawings;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  update public.drawings d set hung = null where d.id = p_id and d.author_id = auth.uid() returning * into v_row;
  if v_row.id is null then
    return jsonb_build_object('ok', false, 'reason', 'none');
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'drawing', public.drawing_json(v_row, auth.uid(), false));
end;
$fn$;
revoke execute on function public.drawing_unhang(bigint) from public, anon;
grant execute on function public.drawing_unhang(bigint) to authenticated;

create or replace function public.drawing_exhibit(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_no    text := coalesce(public.drawing_no(v_uid), case when not public.drawing_gallery_on() then 'off' end);
  v_row   public.drawings;
  v_slot  integer;
begin
  if v_no is null then
    -- Everybody who wants a place stands in one line (mine are counted in it, too).
    perform pg_advisory_xact_lock(hashtext('drawing_gallery'));
    select * into v_row from public.drawings d where d.id = p_id and d.author_id = v_uid for no key update;
    v_no := case
      when v_row.id is null then 'none'
      when public.drawing_barred(v_uid) then 'blocked'
      when v_row.hidden_at is not null or (v_row.slot is null and public.drawing_held(v_row)) then 'hidden'
      when v_row.slot is null and (select count(*) from public.drawings d where d.author_id = v_uid and d.slot is not null) >= round(public.hall_number('drawShow', 3, 1, 10)) then 'many'
    end;
  end if;
  if v_no is null and v_row.slot is null then
    -- The lowest free one: 1, or the one after a place that is taken.
    select min(c.n) into v_slot
      from (select 1 as n union all select d.slot + 1 from public.drawings d where d.slot is not null) c
     where c.n <= 2376 and not exists (select 1 from public.drawings t where t.slot = c.n);
    if v_slot is null then
      v_no := 'full';
    else
      update public.drawings d set slot = v_slot, shown_at = coalesce(d.shown_at, now()) where d.id = p_id returning * into v_row;
    end if;
  end if;
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'slot', v_row.slot, 'drawing', public.drawing_json(v_row, v_uid, false));
end;
$fn$;
revoke execute on function public.drawing_exhibit(bigint) from public, anon;
grant execute on function public.drawing_exhibit(bigint) to authenticated;

create or replace function public.drawing_withdraw(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_row public.drawings;
begin
  if auth.uid() is null then
    return jsonb_build_object('ok', false, 'reason', 'signin');
  end if;
  update public.drawings d set slot = null where d.id = p_id and d.author_id = auth.uid() returning * into v_row;
  if v_row.id is null then
    return jsonb_build_object('ok', false, 'reason', 'none');
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'drawing', public.drawing_json(v_row, auth.uid(), false));
end;
$fn$;
revoke execute on function public.drawing_withdraw(bigint) from public, anon;
grant execute on function public.drawing_withdraw(bigint) to authenticated;

-- ── 6. Looking ──────────────────────────────────────────────────────────
create or replace function public.drawing_ink(p_ids bigint[])
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not public.drawing_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'inks', (
    select coalesce(jsonb_agg(jsonb_build_object('id', d.id, 'ink', public.drawing_ink_text(d.ink))), '[]'::jsonb)
    from public.drawings d where d.id = any (array(select u.id from unnest(p_ids) as u(id) limit 12)) and public.drawing_seen(d, auth.uid())));
end;
$fn$;
revoke execute on function public.drawing_ink(bigint[]) from public;
grant execute on function public.drawing_ink(bigint[]) to anon, authenticated;

create or replace function public.drawing_wall(p_owner uuid)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if not public.drawing_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  elsif (p_owner = v_uid or public.atelier_may(p_owner, v_uid)) is not true then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'drawings', (
    select coalesce(jsonb_agg(public.drawing_json(d, v_uid, true) order by d.id), '[]'::jsonb)
    from public.drawings d where d.author_id = p_owner and d.hung is not null and public.drawing_seen(d, v_uid)));
end;
$fn$;
revoke execute on function public.drawing_wall(uuid) from public;
grant execute on function public.drawing_wall(uuid) to anon, authenticated;

create or replace function public.drawing_rooms()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not public.drawing_gallery_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'rooms', public.drawing_room_count());
end;
$fn$;
revoke execute on function public.drawing_rooms() from public;
grant execute on function public.drawing_rooms() to anon, authenticated;

create or replace function public.drawing_hall(p_n integer)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not public.drawing_gallery_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  elsif p_n is null or p_n not between 1 and 99 then
    return jsonb_build_object('ok', false, 'reason', 'error');
  end if;
  return jsonb_build_object('ok', true, 'reason', null, 'rooms', public.drawing_room_count(), 'drawings', (
    select coalesce(jsonb_agg(public.drawing_json(d, auth.uid(), false) order by d.slot), '[]'::jsonb)
    from public.drawings d where d.slot between p_n * 24 - 23 and p_n * 24 and public.drawing_seen(d, auth.uid())));
end;
$fn$;
revoke execute on function public.drawing_hall(integer) from public;
grant execute on function public.drawing_hall(integer) to anon, authenticated;

-- ── 7. A flower, and a report ───────────────────────────────────────────
create or replace function public.drawing_flower(p_id bigint)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_no     text := public.drawing_no(v_uid);
  v_row    public.drawings;
  v_today  date := (now() at time zone 'Asia/Seoul')::date;
  v_n      integer;
begin
  if v_no is null then
    select * into v_row from public.drawings d where d.id = p_id;
    if v_row.id is null or not public.drawing_seen(v_row, v_uid) then
      v_no := 'gone';
    elsif v_row.author_id = v_uid then
      v_no := 'mine';
    else
      insert into public.drawing_flowers (drawing_id, user_id, day) values (p_id, v_uid, v_today) on conflict do nothing;
      if not found then
        v_no := 'already';
      end if;
    end if;
  end if;
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;

  -- The artist hears of the day's first one; for the others the number changes.
  begin
    perform pg_advisory_xact_lock(hashtext('drawing_flower'), hashtext(v_row.author_id::text));
    select count(*) into v_n from public.drawing_flowers f join public.drawings d on d.id = f.drawing_id where d.author_id = v_row.author_id and f.day = v_today;
    update public.notifications n set preview = v_n::text
     where n.recipient_id = v_row.author_id and n.type = 'drawing_flower' and n.created_at >= v_today::timestamp at time zone 'Asia/Seoul';
    if not found then
      insert into public.notifications (recipient_id, actor_id, type, preview) values (v_row.author_id, null, 'drawing_flower', v_n::text);
    end if;
  exception when others then
    raise warning 'drawing_flower(%): %', p_id, sqlerrm;
  end;
  return jsonb_build_object('ok', true, 'reason', null);
end;
$fn$;
revoke execute on function public.drawing_flower(bigint) from public, anon;
grant execute on function public.drawing_flower(bigint) to authenticated;

create or replace function public.drawing_report(p_id bigint, p_why text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  c_known  constant interval := interval '3 days';          -- a report hides something only when whoever made it has had their account for so long
  v_uid    uuid := auth.uid();
  v_no     text := public.drawing_no(v_uid);
  v_row    public.drawings;
  v_hide   boolean;
begin
  if v_no is null then
    -- The rows first, its copies' as well: two reports at the same moment are counted one after the other.
    perform 1 from public.drawings t join public.drawings d on d.author_id = t.author_id and d.digest = t.digest where d.id = p_id order by t.id for no key update of t;
    select * into v_row from public.drawings d where d.id = p_id;
    v_no := case
      when p_why is null or p_why not in ('sexual', 'hate', 'violence', 'private', 'copied', 'other') then 'error'
      when v_row.id is null then 'gone'
      when v_row.author_id = v_uid then 'mine'
      when exists (select 1 from public.drawing_reports r where r.author_id = v_row.author_id and r.digest = v_row.digest and r.user_id = v_uid) then 'already'
      when not public.drawing_seen(v_row, v_uid) then 'gone'
      when not public.drawing_count(v_uid, 0, 1) then 'many'
    end;
  end if;
  if v_no is not null then
    return jsonb_build_object('ok', false, 'reason', v_no);
  end if;

  -- (One that has waited here for an admin's decision is not seen, and comes onto their list again.)
  insert into public.drawing_reports (author_id, digest, user_id, why) values (v_row.author_id, v_row.digest, v_uid, p_why);
  v_hide := v_row.judged is null and v_row.hidden_at is null
    and (select count(*) from public.drawing_reports r join auth.users u on u.id = r.user_id
          where r.author_id = v_row.author_id and r.digest = v_row.digest and not r.seen and u.created_at < now() - c_known) >= round(public.hall_number('drawHideAt', 2, 1, 20));
  if v_hide then
    update public.drawings d set hidden_at = coalesce(d.hidden_at, now()) where d.author_id = v_row.author_id and d.digest = v_row.digest and d.judged is null;
    insert into public.drawing_marks (author_id, digest, at) values (v_row.author_id, v_row.digest, now()) on conflict do nothing;
  end if;
  if v_row.told_at is null then
    update public.drawings d set told_at = now(), told_name = (select p.username from public.profiles p where p.id = d.author_id) where d.author_id = v_row.author_id and d.digest = v_row.digest and d.told_at is null;
    begin
      -- (Its age stays what it was: however many more come, after an hour the next one is a new one. pushed_at: claim_push sends none that has it. It is
      -- handed on from the one that was pushed, so that the hour ends.)
      delete from public.notifications n where n.type = 'drawing_report' and (n.read_at is null or n.preview is null) and n.created_at < now() - interval '1 hour';
      update public.notifications n set preview = p_id::text
       where n.type = 'drawing_report' and n.read_at is null and exists (select 1 from public.profiles p where p.id = n.recipient_id and p.is_admin);
      insert into public.notifications (recipient_id, actor_id, type, preview, pushed_at)
      select p.id, null, 'drawing_report', p_id::text, (select max(coalesce(n.pushed_at, n.created_at)) from public.notifications n
                where n.recipient_id = p.id and n.type = 'drawing_report' and n.preview is null and coalesce(n.pushed_at, n.created_at) > now() - interval '1 hour')
        from public.profiles p
       where p.is_admin and not exists (select 1 from public.notifications n where n.recipient_id = p.id and n.type = 'drawing_report' and n.read_at is null);
    exception when others then
      raise warning 'drawing_report(%): %', p_id, sqlerrm;
    end;
  end if;
  return jsonb_build_object('ok', true, 'reason', null);
end;
$fn$;
revoke execute on function public.drawing_report(bigint, text) from public, anon;
grant execute on function public.drawing_report(bigint, text) to authenticated;

-- ── 8. For the admin page ───────────────────────────────────────────────
-- admin_drawings(done, skip) → { ok, open, done, more, drawings: [{ id, by: { id, username, name_en, upload_blocked, hidden }, at, ink, reports, whys: { why: n }, last, slot, hung, hidden, judged, judged_at }] }
--   Six at a time, each picture once: the copy an admin has decided about or that can be seen stands for the others. done false: those nobody has decided about yet, or that have been reported again since they were put back; the hidden ones first, then
--   those with the most reports. done true: the others, the last decision first. open, done: how many there are of each.
--   Who has reported them is not in it. by.hidden: how many pictures of theirs are hidden, or were when they threw them away. skip -1: the two numbers alone.
create or replace function public.admin_drawings(p_done boolean default false, p_skip integer default 0)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_ids   bigint[];
  v_open  integer;
  v_done  integer;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  with r as (select r.author_id, r.digest, count(*) as n, max(r.at) as last, bool_or(not r.seen) as fresh from public.drawing_reports r group by r.author_id, r.digest),
       c as (select d.id, d.author_id, d.digest, d.hidden_at, d.judged, d.judged_at, d.slot, d.hung, coalesce(r.n, 0) as n, r.last,
                    d.judged is distinct from 'hide' and ((d.hidden_at is not null and d.judged is null) or coalesce(r.fresh, false)) as waits          -- drawing_waits
             from public.drawings d left join r on r.author_id = d.author_id and r.digest = d.digest where r.author_id is not null or d.judged is not null or d.hidden_at is not null),
       d as (select distinct on (c.author_id, c.digest) c.*, not c.waits as done from c
              order by c.author_id, c.digest, c.waits desc, c.judged is not null desc, (c.slot is not null or c.hung is not null) desc, c.id)
  select count(*) filter (where not d.done), count(*) filter (where d.done),
         (select array_agg(t.id order by t.k) from (
            select e.id, row_number() over (order by case when p_done then e.judged_at end desc nulls last, e.hidden_at is not null desc, e.n desc, e.last desc nulls last, e.id) as k
            from d e where e.done = coalesce(p_done, false) order by k offset greatest(0, coalesce(p_skip, 0)) limit case when p_skip < 0 then 0 else 7 end) t)
    into v_open, v_done, v_ids from d;
  return jsonb_build_object('ok', true, 'open', v_open, 'done', v_done, 'more', coalesce(cardinality(v_ids), 0) > 6, 'drawings', (
    select coalesce(jsonb_agg(jsonb_build_object(
        'id', d.id, 'at', d.made_at, 'ink', public.drawing_ink_text(d.ink), 'slot', d.slot, 'hung', d.hung is not null, 'hidden', d.hidden_at is not null, 'judged', d.judged, 'judged_at', d.judged_at,
        'by', (select jsonb_build_object('id', p.id, 'username', p.username, 'name_en', p.name_en, 'upload_blocked', p.upload_blocked,
                 'hidden', (select count(*) from public.drawing_marks m where m.author_id = p.id)) from public.profiles p where p.id = d.author_id),
        'reports', (select count(*) from public.drawing_reports r where r.author_id = d.author_id and r.digest = d.digest),
        'last', (select max(r.at) from public.drawing_reports r where r.author_id = d.author_id and r.digest = d.digest),
        'whys', public.drawing_whys(d.author_id, d.digest)) order by i.k), '[]'::jsonb)
    from unnest(v_ids[1:6]) with ordinality as i (id, k) join public.drawings d on d.id = i.id));
end;
$fn$;
revoke execute on function public.admin_drawings(boolean, integer) from public, anon;
grant execute on function public.admin_drawings(boolean, integer) to authenticated;

-- admin_drawing_decide(id, hide) → { ok, reason, again }        reason 'gone': its artist has thrown it away. again: it was so already, nothing has been done or written down
create or replace function public.admin_drawing_decide(p_id bigint, p_hide boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_row  public.drawings;
  v_to   text := case when p_hide then 'hide' else 'back' end;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  if p_hide is null then
    return jsonb_build_object('ok', false, 'reason', 'error');
  end if;
  perform 1 from public.drawings t join public.drawings d on d.author_id = t.author_id and d.digest = t.digest where d.id = p_id order by t.id for no key update of t;
  select * into v_row from public.drawings d where d.id = p_id;
  if v_row.id is null then
    return jsonb_build_object('ok', false, 'reason', 'gone');
  elsif v_row.judged is not distinct from v_to and not public.drawing_waits(v_row) then
    return jsonb_build_object('ok', true, 'reason', null, 'again', true);
  end if;
  -- The picture, that is all copies of it, and all that has been said about it so far.
  update public.drawing_reports r set seen = true where r.author_id = v_row.author_id and r.digest = v_row.digest and not r.seen;
  update public.drawings d
     set judged = v_to, judged_at = clock_timestamp(), hidden_at = case when p_hide then coalesce(d.hidden_at, now()) end,
         slot = case when not p_hide then d.slot end, hung = case when not p_hide then d.hung end
   where d.author_id = v_row.author_id and d.digest = v_row.digest;
  if p_hide then
    insert into public.drawing_marks (author_id, digest) values (v_row.author_id, v_row.digest) on conflict do nothing;
  else
    delete from public.drawing_marks m where m.author_id = v_row.author_id and m.digest = v_row.digest;
  end if;
  perform public.drawing_calm(null);
  perform public.admin_log_action('drawing_' || v_to, 'drawing', p_id::text, jsonb_build_object(
    'name', (select p.username from public.profiles p where p.id = v_row.author_id), 'why', public.drawing_whys(v_row.author_id, v_row.digest)));
  return jsonb_build_object('ok', true, 'reason', null, 'again', false);
end;
$fn$;
revoke execute on function public.admin_drawing_decide(bigint, boolean) from public, anon;
grant execute on function public.admin_drawing_decide(bigint, boolean) to authenticated;

-- ── 9. My easel ─────────────────────────────────────────────────────────
-- What costs nothing everybody has one of (0070). js/hall-atelier-catalog.js knows it as well.
insert into public.atelier_items (key, kind, price) values ('easel_mine', 'floor', 0)
on conflict (key) do update set kind = excluded.kind, price = excluded.price;

-- ── 10. Seeing each other in the gallery ────────────────────────────────
-- As in 0093_village.sql §6 (read there and in supabase_hall.sql §9 before changing them; above all, no 'persistence'), with the
-- gallery beside the villages: 'hall:gallery:<copy>', 'hall:gallery-2:<copy>', …
drop policy if exists "Members hear the others in a hall room" on realtime.messages;
create policy "Members hear the others in a hall room"
  on realtime.messages for select
  to authenticated
  using (
    ((select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
     or ((select realtime.topic()) ~ '^hall:garden(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true), false))
     or ((select realtime.topic()) ~ '^hall:village(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'villageEnabled')::boolean and (s.settings ->> 'gardenEnabled')::boolean
                              and (s.settings ->> 'atelierEnabled')::boolean from public.site_settings s where s.id = true), false))
     or ((select realtime.topic()) ~ '^hall:gallery(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'villageEnabled')::boolean and (s.settings ->> 'gardenEnabled')::boolean
                              and (s.settings ->> 'atelierEnabled')::boolean and (s.settings ->> 'drawEnabled')::boolean
                              and (s.settings ->> 'drawGallery')::boolean from public.site_settings s where s.id = true), false))
     or (select public.atelier_may_join(realtime.topic())))
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );

drop policy if exists "Members are heard in a hall room" on realtime.messages;
create policy "Members are heard in a hall room"
  on realtime.messages for insert
  to authenticated
  with check (
    ((select realtime.topic()) ~ '^hall:(main(-[0-9]+)?|[0-9a-f-]{36}):[0-9]{1,2}$'
     or ((select realtime.topic()) ~ '^hall:garden(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'gardenEnabled')::boolean from public.site_settings s where s.id = true), false))
     or ((select realtime.topic()) ~ '^hall:village(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'villageEnabled')::boolean and (s.settings ->> 'gardenEnabled')::boolean
                              and (s.settings ->> 'atelierEnabled')::boolean from public.site_settings s where s.id = true), false))
     or ((select realtime.topic()) ~ '^hall:gallery(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
         and coalesce((select (s.settings ->> 'villageEnabled')::boolean and (s.settings ->> 'gardenEnabled')::boolean
                              and (s.settings ->> 'atelierEnabled')::boolean and (s.settings ->> 'drawEnabled')::boolean
                              and (s.settings ->> 'drawGallery')::boolean from public.site_settings s where s.id = true), false))
     or (select public.atelier_may_join(realtime.topic())))
    and realtime.messages.extension in ('broadcast', 'presence')
    and coalesce((select (s.settings ->> 'hallShareEnabled')::boolean from public.site_settings s where s.id = true), true)
  );

-- The guests' channel beside it, 'open:gallery:<copy>': as in 0123, with the gallery.
create or replace function public.hall_open_may(p_topic text)
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((
    select coalesce((s.settings ->> 'hallGuestShare')::boolean, false)
       and coalesce((s.settings ->> 'hallShareEnabled')::boolean, true)
       and coalesce((s.settings ->> 'hallEnabled')::boolean, true)
       and (p_topic ~ '^open:(main(-[0-9]+)?|[0-9a-f]{8}(-[0-9a-f]{4}){3}-[0-9a-f]{12}):[0-9]{1,2}$'
         or (p_topic ~ '^open:garden(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
             and coalesce((s.settings ->> 'gardenEnabled')::boolean, false))
         or (p_topic ~ '^open:village(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$'
             and coalesce((s.settings ->> 'villageEnabled')::boolean, false)
             and coalesce((s.settings ->> 'gardenEnabled')::boolean, false)
             and coalesce((s.settings ->> 'atelierEnabled')::boolean, false))
         or (p_topic ~ '^open:gallery(-([2-9]|[1-9][0-9]))?:[0-9]{1,2}$' and public.drawing_gallery_on()))
      from public.site_settings s where s.id = true
  ), false)
  and not exists (select 1 from public.hall_guest_choices c where c.user_id = auth.uid() and c.hidden);
$fn$;
revoke execute on function public.hall_open_may(text) from public;
grant execute on function public.hall_open_may(text) to anon, authenticated;

-- ── 11. Asked to sign in, because of a drawing ─────────────────────────
-- As in 0136 (KINDS in js/guest.js), with one more word: 'draw'.
create or replace function public.join_kind(p_kind text)
returns boolean
language sql
immutable
set search_path = public
as $fn$
  select coalesce(p_kind in ('top', 'other', 'game', 'inapp', 'hello', 'flower', 'view', 'garden', 'atelier', 'polaroid',
                             'letter', 'look', 'present', 'snack', 'cat', 'items', 'photo', 'lot', 'claim', 'make', 'picnic', 'shop', 'draw'), false);
$fn$;
revoke execute on function public.join_kind(text) from public, anon, authenticated;

-- ── 12. Switch it on ────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = jsonb_build_object('drawEnabled', true, 'drawGallery', true) || settings, updated_at = now()
 where id = true and not (settings ? 'drawEnabled' and settings ? 'drawGallery');
