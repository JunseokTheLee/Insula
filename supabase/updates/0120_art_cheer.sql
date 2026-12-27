-- area: notification
-- ko: 작가에게 응원 알림 — 그림의 색을 담아 가거나 그 그림으로 게임을 끝낸 횟수가 10번 찰 때마다, 작가마다 하루 한 번으로 묶어서
-- en: Cheers for artists — for every 10 times a picture's colours are taken or a game with it is finished, one a day at most
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- THE ORDER: the pages first, then the Edge Function "push" (--no-verify-jwt),
-- then this file. A "push" from before does not know the type: its push says
-- "Weavo" with nothing under it (it opens the right artwork all the same), and
-- it does not come again. The bell needs the new pages in the same way.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_mosaic_pieces.sql (parent_id), supabase_portfolios.sql (is_public)
--   supabase_notifications.sql, supabase_push.sql, supabase_push_tokens.sql,
--   supabase_admin_broadcast.sql      the bell, and how a row of it becomes a push
--   supabase_site_settings.sql, supabase_hall.sql (hall_number)
--   supabase_pixel_game.sql           coloring_opt_out: "not in games"
--   0063_garden.sql                   garden_paint
--   0064_mini_games.sql               mini_sessions
--   0085_atelier_letters.sql          the notification types there are
-- It defines no function again that is there already. If 0066, 0079, 0080, 0084
-- or 0085 is ever run again, this file has to be run after it: each of them
-- makes the list of notification types anew, without this one.
--
-- WHAT COUNTS, each on its own ('look' and 'game' have their own numbers):
--   look   what garden_collect has let into somebody's watering can: a picture
--          looked at long enough. Emptying the can makes `works` shorter and is
--          not looked at.
--   game   a round that has been finished (mini_finish), for the one picture it
--          was begun with. Not a guest's: nobody writes down what they played on.
-- Never the artist's own. Once for each person, picture, kind and day (a day is a
-- day in Korea), however often they do it. Triggers see it, on garden_paint and on
-- mini_sessions, as the activity levels do (0101).
--
-- WHEN IT IS TOLD. Every artCheerEvery times (10) of one picture and kind. An
-- artist hears at most once a day, of everything at once: what is reached after
-- that waits, and goes out on a later day with the first picture anybody looks at
-- or the first game anybody finishes, whoever painted that. (There is no clock
-- running anywhere; it takes a visitor.) One of those sees to 5 artists at most,
-- those who have waited longest first.
-- Only pictures that are public then are told of; one that is private meanwhile
-- goes on waiting until it is public again.
--
-- COUNTED ONE BY ONE. `reached` moves only when the count stands exactly on a
-- multiple. So changing the option tells nobody anything by itself: from then on
-- the next multiple of the new number is the next one.
--
-- NOBODY IS NAMED. The notification has no actor; who it was today is known to
-- art_cheer_today alone, which keeps no other day: whoever comes first on a day
-- sweeps out those before. The numbers are for the artist's own bell and
-- push. Nothing here can be called or read from a browser: no ranking, no sum.
--
-- NEITHER THE CAN NOR A GAME EVER FAILS BECAUSE OF THIS, and they never wait for
-- it longer than half a second: whatever goes wrong is a warning in the database's
-- log. (What a game gives is asked for afterwards, on its own: hall_claim_item.)
--
-- NOBODY WAITS FOR ONE ANOTHER FOR EVER. Whoever comes here has rows of their own
-- (garden_paint or mini_sessions, member_activity) and stands in one line for all
-- the rest, an advisory lock: two people at once are counted one after the other,
-- so the tenth time is one person's and is told once. Whoever is first in it wants
-- nothing of those behind. One row that is not their own comes after it: the day's
-- in mini_days (0071; triggers run in the order of their names, this one before
-- mini_sessions_counted_done), and nobody who has that wants anything in here.
-- Only an artwork or an account being deleted comes the other way (it takes the
-- rows in here along). An artwork on its way out is passed over (skip locked), and
-- lock_timeout ends any other wait on this side before Postgres looks for a
-- deadlock, which it does after a second.
--
-- IT SWITCHES ITSELF ON: the site option artCheer, unless an admin has saved it
-- before, "off" included. Off, nothing is counted and nothing told; the counts
-- stay. TO TAKE IT BACK: switch it off. To remove it for good:
--   drop trigger if exists art_cheer_look on public.garden_paint;
--   drop trigger if exists art_cheer_game on public.mini_sessions;
--   drop function if exists public.art_cheer_seen();
--   drop function if exists public.art_cheer_tell(date);
--   drop table if exists public.art_cheer_today, public.art_cheer_counts, public.art_cheer_artists;
-- ('art_cheer' may stay in notifications_type_check; without it the
-- notifications already sent would have to be deleted first.)

-- ── 1. What is remembered ───────────────────────────────────────────────
-- For each picture and kind: how often, the last multiple it has come to, and the
-- last one its artist has heard of. reached > told: there is something to tell.
create table if not exists public.art_cheer_counts (
  submission_id  bigint not null references public.mosaic_submissions(id) on delete cascade,
  kind           text not null check (kind in ('look', 'game')),
  total          integer not null default 0,
  reached        integer not null default 0,
  reached_on     date,
  told           integer not null default 0,
  primary key (submission_id, kind)
);
create index if not exists art_cheer_counts_waiting_idx
  on public.art_cheer_counts (reached_on) where reached > told;
alter table public.art_cheer_counts enable row level security;
revoke all on public.art_cheer_counts from anon, authenticated;

-- Who has counted for what today, and nothing older (art_cheer_seen sweeps).
create table if not exists public.art_cheer_today (
  submission_id  bigint not null references public.mosaic_submissions(id) on delete cascade,
  user_id        uuid not null references auth.users(id) on delete cascade,
  kind           text not null,
  day            date not null,
  primary key (submission_id, user_id, kind, day)
);
alter table public.art_cheer_today enable row level security;
revoke all on public.art_cheer_today from anon, authenticated;

-- The day an artist has last heard.
create table if not exists public.art_cheer_artists (
  author_id  uuid primary key references auth.users(id) on delete cascade,
  told_on    date not null
);
alter table public.art_cheer_artists enable row level security;
revoke all on public.art_cheer_artists from anon, authenticated;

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
    'new_member', 'atelier_letter', 'art_cheer'
  ));

-- ── 3. Telling ──────────────────────────────────────────────────────────
-- Everybody who has something waiting and has not heard today, 5 at most.
-- The notification is about the picture with the most (submission_id);
-- preview   how many pictures, and what they are told of: c colours, g games, b both |
--           artwork:times its colours were taken:times it was played | the second one the same
--           '1c|12:50:0'   '1b|12:20:10'   '3b|12:20:0|15:0:10'
-- Titles are read when it is shown (js/notifications.js, functions/push).
create or replace function public.art_cheer_tell(p_today date)
returns void
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_author uuid;
  v_works  bigint[];
  v_times  text[];
  v_kind   text;
begin
  for v_author in
    select s.author_id
    from public.art_cheer_counts c
    join public.mosaic_submissions s on s.id = c.submission_id and s.is_public
    left join public.art_cheer_artists a on a.author_id = s.author_id
    where c.reached > c.told and (a.told_on is null or a.told_on < p_today)
    group by s.author_id
    order by min(c.reached_on), s.author_id
    limit 5
  loop
    -- One artist's trouble is not the next one's.
    begin
      select array_agg(w.id order by w.looks + w.games desc, w.id),
             array_agg(w.id || ':' || w.looks || ':' || w.games order by w.looks + w.games desc, w.id),
             case when max(w.games) = 0 then 'c' when max(w.looks) = 0 then 'g' else 'b' end
        into v_works, v_times, v_kind
      from (
        select k.id, coalesce(max(k.reached) filter (where k.kind = 'look'), 0) as looks,
                     coalesce(max(k.reached) filter (where k.kind = 'game'), 0) as games
        from (
          select s.id, c.kind, c.reached
          from public.art_cheer_counts c
          join public.mosaic_submissions s on s.id = c.submission_id
          where s.author_id = v_author and s.is_public and c.reached > c.told
          for key share of s skip locked
        ) k
        group by k.id
      ) w;
      if v_works is not null then
        insert into public.notifications (recipient_id, actor_id, type, submission_id, preview)
        values (v_author, null, 'art_cheer', v_works[1],
                cardinality(v_works) || v_kind || '|' || array_to_string(v_times[1:2], '|'));
        update public.art_cheer_counts c set told = c.reached where c.submission_id = any (v_works);
        insert into public.art_cheer_artists (author_id, told_on) values (v_author, p_today)
        on conflict (author_id) do update set told_on = excluded.told_on;
      end if;
    exception when others then
      raise warning 'art_cheer_tell(%): %', v_author, sqlerrm;
    end;
  end loop;
end;
$fn$;
revoke execute on function public.art_cheer_tell(date) from public, anon, authenticated;

-- ── 4. Counting ─────────────────────────────────────────────────────────
-- One function for both tables; each trigger's when keeps out everything else.
create or replace function public.art_cheer_seen()
returns trigger
language plpgsql
security definer
set search_path = public
set lock_timeout = '500ms'
as $fn$
declare
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_kind  text;
  v_work  bigint;
  v_every integer;
begin
  -- A missing key is a no.
  if not coalesce((select (s.settings ->> 'artCheer')::boolean from public.site_settings s where s.id = true), false) then
    return null;
  end if;
  if tg_table_name = 'garden_paint' then
    v_kind := 'look';
    v_work := new.works[cardinality(new.works)];
  else
    v_kind := 'game';
    v_work := new.artwork_id;
  end if;
  perform pg_advisory_xact_lock(hashtext('art_cheer'));

  begin
    delete from public.art_cheer_today t where t.day < v_today;
    -- Not their own, not one that is just being deleted; and as garden_collect
    -- has it, from somebody who has a name here. (mini_start has looked whether it
    -- is public, not whether its artist wants it in games.)
    perform 1 from public.mosaic_submissions s
     where s.id = v_work and s.parent_id is null and s.is_public and s.author_id <> new.user_id
       and (v_kind = 'look' or not coalesce(s.coloring_opt_out, false))
       and exists (select 1 from public.profiles p where p.id = new.user_id and btrim(coalesce(p.username, '')) <> '')
       for key share of s skip locked;
    if found then
      insert into public.art_cheer_today (submission_id, user_id, kind, day) values (v_work, new.user_id, v_kind, v_today)
      on conflict do nothing;
      if found then
        v_every := round(public.hall_number('artCheerEvery', 10, 2, 100))::integer;
        insert into public.art_cheer_counts as c (submission_id, kind, total) values (v_work, v_kind, 1)
        on conflict (submission_id, kind) do update
          set total = c.total + 1,
              reached = case when (c.total + 1) % v_every = 0 then c.total + 1 else c.reached end,
              reached_on = case when (c.total + 1) % v_every <> 0 then c.reached_on
                                when c.reached > c.told then c.reached_on   -- waiting since then
                                else v_today end;
      end if;
    end if;
  exception when others then
    raise warning 'art_cheer_seen(%, %): %', v_kind, v_work, sqlerrm;
  end;

  perform public.art_cheer_tell(v_today);
  return null; -- an AFTER trigger's answer is not read
exception when others then
  raise warning 'art_cheer_seen: %', sqlerrm;
  return null;
end;
$fn$;
revoke execute on function public.art_cheer_seen() from public, anon, authenticated;

drop trigger if exists art_cheer_look on public.garden_paint;
create trigger art_cheer_look
  after update of works on public.garden_paint
  for each row
  when (cardinality(new.works) > cardinality(old.works))
  execute function public.art_cheer_seen();

drop trigger if exists art_cheer_game on public.mini_sessions;
create trigger art_cheer_game
  after update of finished_at on public.mini_sessions
  for each row
  when (old.finished_at is null and new.finished_at is not null and new.artwork_id is not null)
  execute function public.art_cheer_seen();

-- ── 5. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('artCheer', true), updated_at = now()
 where id = true and not (settings ? 'artCheer');
