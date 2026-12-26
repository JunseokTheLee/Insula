-- area: hall
-- ko: 아뜰리에 마을 — 공개한 아뜰리에를 모아 보는 목록, 목록에 실릴지는 회원이 직접 정함
-- en: Atelier village — a list of the ateliers open to visitors; members decide whether theirs is on it
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- Builds on 0070_atelier.sql (atelier_me is defined again here) and
-- supabase_user_saves.sql: if 0070 is ever run again, this file has to be run
-- after it, or nobody is asked any more whether their atelier may be listed.
--
--     atelier_village()    the ateliers I can visit right now, forty at most. Guests, too
--     atelier_list(on)     whether mine is on that list
--     atelier_me(enter)    as in 0070, and what the list knows about me
--
-- WHO IS ON IT (js/hall-atelier-plan.js, "THE VILLAGE")
--   · whoever has opened their atelier to all AND said that it may be listed;
--   · for me alone: whoever lets in the people they follow, and follows me —
--     unless they have said that they do not want to be listed.
--   Whether I may enter is decided by atelier_may (0070) and nothing else, so
--   blocks, "not chosen yet" and the switched-off option count here as well.
--   Not my own, and nobody who has not finished signing up.
--
-- NOBODY IS LISTED WITHOUT KNOWING IT. Whoever opened their atelier to all
-- before this file had never heard of a list: ateliers.listed is null for them,
-- which means "not told yet", and that is not on it. Choosing who may come in
-- (atelier_open) does not touch it, so an old page still open cannot put
-- anybody on the list either. Only atelier_list does.
--
-- NO RANKS. First the people I follow, then by when the room was last arranged.
-- How often an atelier is visited is counted nowhere.
--
-- IT SWITCHES ITSELF ON: the site option atelierVillage, unless an admin has
-- saved it before, "off" included. TO TAKE IT BACK: switch it off there; what
-- people have decided is kept.

-- ── 1. What has to be known ─────────────────────────────────────────────
-- listed        null: not told about the list yet
-- furnished_at  when something in the room last changed. (updated_at moves with
--               every choice of who may come in: that is no news to anybody.)
alter table public.ateliers add column if not exists listed boolean;
alter table public.ateliers add column if not exists furnished_at timestamptz;

create or replace function public.atelier_furnished()
returns trigger
language plpgsql
set search_path = public
as $fn$
begin
  if tg_op = 'INSERT' then
    if (new.things, new.wall, new.floor) is distinct from ('[]'::jsonb, 'paper_cream'::text, 'boards_oak'::text) then
      new.furnished_at := now();
    end if;
  elsif (new.things, new.wall, new.floor) is distinct from (old.things, old.wall, old.floor) then
    new.furnished_at := now();
  end if;
  return new;
end;
$fn$;
revoke execute on function public.atelier_furnished() from public, anon, authenticated;

drop trigger if exists atelier_furnished on public.ateliers;
create trigger atelier_furnished
  before insert or update of things, wall, floor on public.ateliers
  for each row execute function public.atelier_furnished();

-- The rooms furnished before this file: the best that is known about them.
update public.ateliers a
   set furnished_at = a.updated_at
 where a.furnished_at is null
   and (a.things, a.wall, a.floor) is distinct from ('[]'::jsonb, 'paper_cream'::text, 'boards_oak'::text);

-- ── 2. Small helpers, for the functions below only ──────────────────────
-- A missing key is a no, as for the ateliers themselves.
create or replace function public.atelier_village_on()
returns boolean
language sql
stable
security definer
set search_path = public
as $fn$
  select public.atelier_on() and coalesce(
    (select (s.settings ->> 'atelierVillage')::boolean from public.site_settings s where s.id = true),
    false);
$fn$;
revoke execute on function public.atelier_village_on() from public, anon, authenticated;

-- { who, listed, told }: told = has decided about the list at least once.
create or replace function public.atelier_listing(p_owner uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('who', a.who, 'listed', coalesce(a.listed, false), 'told', a.listed is not null)
  from (select p_owner as id) o
  left join public.ateliers a on a.owner_id = o.id;
$fn$;
revoke execute on function public.atelier_listing(uuid) from public, anon, authenticated;

-- ── 3. The list ─────────────────────────────────────────────────────────
-- atelier_village() → { ok, homes: [{ person: { id, username, name_en, avatar }, things, level, photos, at, follow }], me, reason }
--   person   as atelier_person (0070) has it, and avatar: the address of the profile picture, or null
--   things   how many different things stand or hang in it
--   photos   polaroids on its wall that I would see there
--   at       when it was last arranged; null = never yet
--   follow   I follow its owner
--   me       { who, listed, told } | null for a guest
--   reason   'off'
create or replace function public.atelier_village()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid   uuid := auth.uid();
  v_homes jsonb;
begin
  if not public.atelier_village_on() then
    return jsonb_build_object('ok', false, 'homes', '[]'::jsonb, 'me', null, 'reason', 'off');
  end if;

  -- (offset 0 keeps the ordered list apart: atelier_may is asked from the top
  -- down until there are forty, not for every atelier there is.)
  select coalesce(jsonb_agg(jsonb_build_object(
           'person', public.atelier_person(h.owner_id) || jsonb_build_object('avatar', h.avatar),
           'things', (select count(distinct e ->> 'key') from jsonb_array_elements(h.things) e),
           'level',  (select l.level from public.atelier_level(h.most) l),
           'photos', (select coalesce(sum(f.n), 0)
                      from (select p.by_id, count(*) as n from public.atelier_photos p
                            where p.owner_id = h.owner_id and p.gone_at is null group by p.by_id) f
                      where not public.hall_blocked(h.owner_id, f.by_id) and not public.hall_blocked(v_uid, f.by_id)),
           'at',     h.furnished_at,
           'follow', h.follow) order by h.follow desc, h.furnished_at desc nulls last, h.owner_id), '[]'::jsonb)
    into v_homes
  from (
    select c.*
    from (
      select a.owner_id, a.things, a.most, a.furnished_at, nullif(btrim(p.avatar_url), '') as avatar,
             exists (select 1 from public.user_saves f where f.saver_id = v_uid and f.saved_id = a.owner_id) as follow
      from public.ateliers a
      join public.profiles p on p.id = a.owner_id and btrim(coalesce(p.username, '')) <> ''
      where a.owner_id is distinct from v_uid
        and ((a.who = 'all' and a.listed)
             or (a.who = 'follow' and a.listed is distinct from false
                 and exists (select 1 from public.user_saves f where f.saver_id = a.owner_id and f.saved_id = v_uid)))
      order by follow desc, a.furnished_at desc nulls last, a.owner_id
      offset 0
    ) c
    where public.atelier_may(c.owner_id, v_uid)
    limit 40
  ) h;

  return jsonb_build_object('ok', true, 'homes', v_homes,
                            'me', case when v_uid is not null then public.atelier_listing(v_uid) end, 'reason', null);
end;
$fn$;
revoke execute on function public.atelier_village() from public;
grant execute on function public.atelier_village() to anon, authenticated;

-- atelier_list(on) → { ok, me: { who, listed, told }, reason }
--   Mine only. Being on the list opens the door to nobody: that is atelier_open.
--   reason  'off' | 'error' (neither yes nor no)
create or replace function public.atelier_list(p_on boolean)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.atelier_village_on() then
    v_reason := 'off';
  elsif p_on is null then
    v_reason := 'error';
  else
    insert into public.ateliers (owner_id, listed) values (v_uid, p_on)
    on conflict (owner_id) do update set listed = excluded.listed;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'me', public.atelier_listing(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.atelier_list(boolean) from public, anon;
grant execute on function public.atelier_list(boolean) to authenticated;

-- ── 4. Mine ─────────────────────────────────────────────────────────────
-- atelier_me(enter) → as in 0070 §4, and village: { who, listed, told }, null
-- while there is no village. So the page knows without another request whether
-- its owner still has to be told about the list. Not in the state: visitors
-- are given that, too.
create or replace function public.atelier_me(p_enter boolean default false)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_first  boolean;
  v_gift   jsonb;
  v_fruits integer;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.atelier_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;

  v_first := not exists (select 1 from public.ateliers a where a.owner_id = v_uid and a.welcomed_at is not null);
  -- Not for somebody who has not finished signing up.
  if v_first and coalesce(p_enter, false)
     and exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    -- Two tabs at once: the row lets only one of them through.
    insert into public.ateliers as a (owner_id, welcomed_at) values (v_uid, now())
    on conflict (owner_id) do update set welcomed_at = now() where a.welcomed_at is null;
    if found then
      v_fruits := public.fruit_change(v_uid, 10, 'atelier_gift');
      v_gift := jsonb_build_object('fruits', 10, 'key', 'stool_oak');
    end if;
  end if;

  return jsonb_build_object(
    'ok',      true,
    'state',   public.atelier_state(v_uid),
    'owned',   public.atelier_things_of(v_uid),
    'fruits',  coalesce(v_fruits, public.fruit_change(v_uid, 0, 'ask')),
    'first',   v_first,
    'gift',    v_gift,
    'village', case when public.atelier_village_on() then public.atelier_listing(v_uid) end
  );
end;
$fn$;
revoke execute on function public.atelier_me(boolean) from public, anon;
grant execute on function public.atelier_me(boolean) to authenticated;

-- ── 5. Switch it on ─────────────────────────────────────────────────────
update public.site_settings
   set settings = settings || jsonb_build_object('atelierVillage', true), updated_at = now()
 where id = true and not (settings ? 'atelierVillage');
