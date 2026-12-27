-- area: hall
-- ko: 반려고양이와 함께 걸으면 배부름이 한 단계씩 풀려 간식을 다시 줄 수 있음 — 한 단계에 300걸음
-- en: Walking with one's cat makes it hungry again, one treat at a time — 300 steps for each
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- the page that counts the steps is up. Idempotent: running the whole file again
-- changes nothing that is there.
--
-- WHAT IT IS. A cat that has had catTreatsPerDay treats today is full, and until
-- now it stayed so until midnight in Korea (0095). Now each catHungrySteps steps
-- its owner walks with it take one treat off that day's number: 3, 2, 1, 0. So
-- it can be given another, as often as they walk; it is the treats that run out.
-- Only a cat that lives with somebody and is out with them; one that has only
-- been claimed waits for the next day, as before. Nothing is ever lost by not
-- walking, and a new day still begins with none.
--
--   cat_hungry(from) → { ok, cat, reason }     from: today's treats as the page knows them
--     'other'  it is another number by now, or none: nothing has changed, cat says how it is
--     'busy'   it is not out, or the last treat or step was too short a time ago
--     'kind' | 'trust' | 'room'  it does not live with me · 'signin' | 'off'
--   Asked by js/hall-cat-data.js. After a lost answer it may be asked again
--   with the same number: it counts once, the second time says 'other'.
--
-- NOBODY HERE CAN KNOW WHETHER THEY HAVE REALLY WALKED. So a step has to be as
-- long ago as that many steps take whoever runs: cat_friends.fed_at, when
-- day_treats last changed, up or down. That a trigger writes, so that cat_given
-- and cat_begin (0095) are not defined again here.
--
-- ACTIVITY POINTS (0101) are told only when day_treats grows. A treat after a
-- walk is one of the day's activityTreatMax like any other.
--
-- DEFINED AGAIN HERE: cat_mine, as it is in 0095, with one more word:
--   hungry   the steps one of them takes; 0 while this is switched off. By this
--            the page knows that there is such a thing
-- THIS FILE HAS ITS NEWEST VERSION. If 0095 is ever run again, this one has to
-- be run after it (and 0102, as it says there).
--
-- IT SWITCHES ITSELF ON: the site option catHungrySteps, to 300, unless an admin
-- has saved it before, 0 included. TO TAKE IT BACK: set it to 0 there.

-- ── 1. When it last ate, or grew hungrier ───────────────────────────────
alter table public.cat_friends add column if not exists fed_at timestamptz;

create or replace function public.cat_fed()
returns trigger
language plpgsql
security definer
set search_path = public
as $fn$
begin
  new.fed_at := now();
  return new;
end;
$fn$;
revoke execute on function public.cat_fed() from public, anon, authenticated;

drop trigger if exists cat_fed on public.cat_friends;
create trigger cat_fed
  before update of day_treats on public.cat_friends
  for each row
  when (new.day_treats is distinct from old.day_treats)
  execute function public.cat_fed();

-- ── 2. How many steps, and what its owner is told ───────────────────────
create or replace function public.cat_steps()
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select round(public.hall_number('catHungrySteps', 0, 0, 3000))::integer;
$fn$;
revoke execute on function public.cat_steps() from public, anon, authenticated;

create or replace function public.cat_mine(p_user uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select public.cat_seen(f) || jsonb_build_object(
    'treats', f.treats,
    'pets',   f.pets,
    'trusts', f.trusted_at is not null,
    'room',   public.cat_room(p_user),
    'need',   jsonb_build_object('treats', public.cat_need(), 'pets', 2),
    'today',  case when f.day >= public.cat_day()
                   then jsonb_build_object('treats', f.day_treats, 'pets', f.day_pets, 'plays', f.day_plays, 'walks', f.day_walks)
                   else jsonb_build_object('treats', 0, 'pets', 0, 'plays', 0, 'walks', 0) end,
    'most',   public.cat_most(),
    'hungry', public.cat_steps(),
    'walks',  f.walks,
    'own',    to_jsonb(f.own))
  from public.cat_friends f where f.owner_id = p_user;
$fn$;
revoke execute on function public.cat_mine(uuid) from public, anon, authenticated;

-- ── 3. So many steps have been walked ───────────────────────────────────
-- Nine steps a second is a little more than the doll can run (STEPS in
-- js/hall-cat-plan.js: 8.1), so nobody who has walked them is refused.
create or replace function public.cat_hungry(p_from integer)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_steps   integer;
  v_reason  text;
begin
  v_reason := public.cat_begin(v_uid);
  v_steps  := public.cat_steps();
  if v_reason is null and v_steps < 1 then
    v_reason := 'off';
  end if;
  if v_reason is null then
    v_reason := public.cat_home(v_uid);
  end if;
  if v_reason is null then
    update public.cat_friends f set day_treats = f.day_treats - 1
     where f.owner_id = v_uid and f.day_treats = p_from and f.day_treats > 0 and f.out_at is not null
       and (f.fed_at is null or f.fed_at <= now() - make_interval(secs => v_steps / 9.0));
    if not found then
      v_reason := case when exists (select 1 from public.cat_friends f where f.owner_id = v_uid and f.day_treats = p_from and f.day_treats > 0)
                       then 'busy' else 'other' end;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'cat', public.cat_mine(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.cat_hungry(integer) from public, anon;
grant execute on function public.cat_hungry(integer) to authenticated;

-- ── 4. Switch it on ─────────────────────────────────────────────────────
-- Only while nobody has decided about it (see the header).
update public.site_settings
   set settings = settings || jsonb_build_object('catHungrySteps', 300), updated_at = now()
 where id = true and not (settings ? 'catHungrySteps');
