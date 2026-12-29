-- area: hall
-- ko: 마을 주민이 작은 부탁을 하루에 여러 번(처음 값 5번) 하도록 바꾸기
-- en: The people of the village may ask for small favours several times a day (five to begin with)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after
-- 0129_picnic.sql and after the page that knows of it is up. Idempotent:
-- running the whole file again changes nothing that is there.
--
-- Until now somebody asked for something once a day, all of them together. Now it is the site option folkFavoursPerDay, 0 to 10; without
-- it once, as before. The page counts as well (js/hall-neighbour-data.js); this is where it is enforced. Presents are as many as they
-- were: folkGiftsPerDay.
--
--   folk_favours.asked       how often I have been asked on the day asked_on, whatever I said
--   favour_asked(user)       the same, 0 on any other day
--   folk_mind()              0127, and: asks, that number · asked is now: that was the last one for today, so that a page from before this
--                            goes on asking until then
--   favour_take, favour_drop 0129, 0127: they count
--
-- If 0127, 0128 or 0129 is run again, this file has to be run after it.
--
-- IT SWITCHES ITSELF ON: folkFavoursPerDay is 5, unless an admin has saved it already.
--
-- To take it back:
--   run favour_take of 0129, favour_drop and folk_mind of 0127 again, then
--   drop function if exists public.favour_asked(uuid);
--   alter table public.folk_favours drop column if exists asked;

alter table public.folk_favours add column if not exists asked integer not null default 0 check (asked >= 0);

-- (Rows from before this have the day only: that was once.)
create or replace function public.favour_asked(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select coalesce((select greatest(f.asked, 1) from public.folk_favours f
                   where f.user_id = p_user and f.asked_on >= public.folk_day()), 0);
$fn$;
revoke execute on function public.favour_asked(uuid) from public, anon, authenticated;

-- As in 0129, but "asked" is: as often as it may be today.
create or replace function public.favour_take(p_folk text, p_key text, p_what text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
  v_row     public.folk_favours%rowtype;
begin
  v_reason := public.favour_begin(v_uid);
  if v_reason is null then
    select * into v_row from public.folk_favours f where f.user_id = v_uid;
    v_reason := case
      when not coalesce(p_folk = any (array['saesun', 'yeobaek', 'salgu', 'bopul'])
                        or (p_folk = any (array['sopo', 'byeol', 'mulgyeol']) and public.folk_more_on()), false)
        or not exists (select 1 from public.favour_kinds() k where k.key = p_key and coalesce(k.folk, p_folk) = p_folk)
        or (p_what is not null and p_what !~ '^[A-Za-z0-9_-]{1,24}$') then 'kind'
      -- (The same once more, after a lost answer: that is a yes.)
      when v_row.key is not null and not (v_row.key = p_key and v_row.folk = p_folk) then 'has'
      when v_row.key is null and public.favour_asked(v_uid) >= round(public.hall_number('folkFavoursPerDay', 1, 0, 10)) then 'asked'
      when not exists (select 1 from public.folk_bonds b where b.user_id = v_uid and b.folk = p_folk) then 'new' end;
    if v_reason is null and v_row.key is null then
      update public.folk_favours f
         set folk = p_folk, key = p_key, what = p_what, taken_at = now(), done_at = null,
             asked = public.favour_asked(v_uid) + 1, asked_on = public.folk_day(),
             gave = null, gave_at = null, gave_by = null
       where f.user_id = v_uid;
    end if;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'favour', public.favour_of(v_uid), 'reason', v_reason);
end;
$fn$;
revoke execute on function public.favour_take(text, text, text) from public, anon;
grant execute on function public.favour_take(text, text, text) to authenticated;

-- As in 0127, and it counts. (Heard twice after a lost answer it counts twice: one fewer that day.)
create or replace function public.favour_drop()
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  v_reason := public.favour_begin(v_uid);
  if v_reason is null then
    update public.folk_favours f
       set folk = null, key = null, what = null, taken_at = null, done_at = null,
           asked = least(public.favour_asked(v_uid) + 1, 100), asked_on = public.folk_day()
     where f.user_id = v_uid;
  end if;
  return jsonb_build_object('ok', v_reason is null, 'reason', v_reason);
end;
$fn$;
revoke execute on function public.favour_drop() from public, anon;
grant execute on function public.favour_drop() to authenticated;

-- As in 0127; the last two are new (see the header).
create or replace function public.folk_mind()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid     uuid := auth.uid();
  v_reason  text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  v_reason := case when not public.folk_on() then 'off' when not public.activity_member(v_uid) then 'signin' end;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason);
  end if;
  return jsonb_build_object(
    'ok', true,
    'reason', null,
    'of', (
      select coalesce(jsonb_object_agg(b.folk, jsonb_build_object(
               'warm',  public.folk_warm(b.day_count),
               'days',  greatest(0, public.folk_day() - b.last_on),
               'heard', to_jsonb(b.heard),
               'told',  (select coalesce(jsonb_object_agg(t.pair ->> 0, t.pair ->> 1), '{}'::jsonb)
                         from jsonb_array_elements(b.told) as t(pair)))), '{}'::jsonb)
      from public.folk_bonds b
      where b.user_id = v_uid),
    'facts',  public.folk_facts(v_uid),
    'tales',  public.tales_of(v_uid),
    'favour', case when public.favours_on() then public.favour_of(v_uid) end,
    'asks',   public.favour_asked(v_uid),
    'asked',  public.favour_asked(v_uid) >= round(public.hall_number('folkFavoursPerDay', 1, 0, 10)));
end;
$fn$;
revoke execute on function public.folk_mind() from public, anon;
grant execute on function public.folk_mind() to authenticated;

-- ── Switch it on ────────────────────────────────────────────────────────
update public.site_settings
   set settings = settings || '{"folkFavoursPerDay": 5}'::jsonb, updated_at = now()
 where id = true and not (settings ? 'folkFavoursPerDay');
