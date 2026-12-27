-- area: hall
-- ko: 손님과 함께 보기 — 로그인하지 않은 손님도 전시장·정원·마을에서 다른 사람을 보고 자기 모습도 보이기 (이름과 회원 번호는 알리지 않으며, 회원은 메뉴에서 끌 수 있음)
-- en: Guests in the hall — visitors not signed in see the others and are seen (no names or ids; members can opt out)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0122_hall_app_visits.sql and after the page that uses it is up. Idempotent: running
-- the whole file again changes nothing that is there.
--
-- Members see each other in private Realtime channels, 'hall:<room>:<copy>', where each
-- of them goes by their user id (supabase_hall.sql §9). Those stay as they are and stay
-- shut to everybody who is not signed in: THE TWO POLICIES FOR THEM ARE NOT TOUCHED HERE
-- (the newest are in 0093_village.sql §6). Opened, they would tell anybody at all which
-- member is in which room.
--
-- So every room has a second channel beside it, 'open:<room>:<copy>', for guests and
-- members alike. In there everybody goes by a number their browser has made up for this
-- visit (js/hall-together.js). Rooms are named as in the members' channels: the main
-- rooms, the artists' rooms, the garden and the villages. AN ATELIER HAS NONE: it is
-- somebody's home, and who may come in is decided about a member.
--
--   hall_open_may(topic) → boolean      whether whoever asks may be in that channel. Only a yes or no
--   hall_guests_shown(on, told) → { ok, on, told }    a member's own answer: whether guests see me
--                                       and I see them; on null: only asked. told true: I have been
--                                       told once that there is such a thing
--
-- WHOEVER SAYS NO is not let into these channels by the database either, not only by
-- their own page. (Someone who is in one at that moment leaves by themselves; the server
-- asks again when the sign-in is renewed.)
--
-- WHAT IS SAID THERE IS NOT KEPT: 'broadcast' and 'presence' only. NEVER ADD 'persistence'
-- (supabase_hall.sql §9): anybody could fill the database with messages.
-- What arrives there may have been written by anybody. The pages check it, and nothing
-- that matters follows from it.
--
-- IT SWITCHES ITSELF ON: the site option hallGuestShare, unless an admin has saved it
-- before, "off" included. A missing key is a no. hallShareEnabled off shuts these
-- channels, too. TO TAKE IT BACK: switch it off on the admin page.

-- ── 1. Members who would rather not ─────────────────────────────────────
create table if not exists public.hall_guest_choices (
  user_id  uuid primary key references auth.users(id) on delete cascade,
  hidden   boolean not null default false,
  told     boolean not null default false,
  at       timestamptz not null default now()
);
alter table public.hall_guest_choices enable row level security;
revoke all on public.hall_guest_choices from anon, authenticated;

create or replace function public.hall_guests_shown(p_on boolean default null, p_told boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
  v_row public.hall_guest_choices;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if p_on is not null or coalesce(p_told, false) then
    insert into public.hall_guest_choices as c (user_id, hidden, told)
    values (v_uid, not coalesce(p_on, true), coalesce(p_told, false))
    on conflict (user_id) do update
       set hidden = case when p_on is null then c.hidden else not p_on end,
           told   = c.told or coalesce(p_told, false),
           at     = now();
  end if;
  select * into v_row from public.hall_guest_choices c where c.user_id = v_uid;
  return jsonb_build_object('ok', true, 'on', not coalesce(v_row.hidden, false), 'told', coalesce(v_row.told, false));
end;
$fn$;
revoke execute on function public.hall_guests_shown(boolean, boolean) from public, anon;
grant execute on function public.hall_guests_shown(boolean, boolean) to authenticated;

-- ── 2. Which channels, and for whom ─────────────────────────────────────
-- The names are those of 0093_village.sql §6 with 'open' for 'hall'. (An artist's room is
-- named by the id in the artist's public address, as it is in the address of the room.)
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
             and coalesce((s.settings ->> 'atelierEnabled')::boolean, false)))
      from public.site_settings s where s.id = true
  ), false)
  and not exists (select 1 from public.hall_guest_choices c where c.user_id = auth.uid() and c.hidden);
$fn$;
revoke execute on function public.hall_open_may(text) from public;
grant execute on function public.hall_open_may(text) to anon, authenticated;

drop policy if exists "Everybody hears the others in an open hall room" on realtime.messages;
create policy "Everybody hears the others in an open hall room"
  on realtime.messages for select
  to anon, authenticated
  using (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select public.hall_open_may(realtime.topic()))
  );

drop policy if exists "Everybody is heard in an open hall room" on realtime.messages;
create policy "Everybody is heard in an open hall room"
  on realtime.messages for insert
  to anon, authenticated
  with check (
    realtime.messages.extension in ('broadcast', 'presence')
    and (select public.hall_open_may(realtime.topic()))
  );

-- ── 3. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('hallGuestShare', true), updated_at = now()
 where id = true and not (settings ? 'hallGuestShare');
