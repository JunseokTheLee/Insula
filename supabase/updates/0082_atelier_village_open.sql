-- area: hall
-- ko: 아뜰리에 마을 — "모두"에게 연 아뜰리에를 모두 목록에 싣기(보이지 않기를 고른 곳은 빼고)
-- en: Atelier village — lists every atelier open to everyone, except those whose owners said no
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
-- It changes no rows: only two functions of 0078_atelier_village.sql are
-- defined again. If 0078 (or 0070, and then 0078) is ever run again, this file
-- has to be run after it, or whoever opened their atelier before there was a
-- village drops out of it again.
--
-- WHY. 0078 kept an atelier off the list until its owner had said yes to it.
-- Everybody who had chosen "everyone" before that had never been asked, so on
-- the first day the village was empty although doors were open.
--
-- WHO IS ON IT NOW (js/hall-atelier-plan.js, "THE VILLAGE")
--   · whoever has opened their atelier to all;
--   · for me alone: whoever lets in the people they follow, and follows me;
--   · and nobody who has said that they do not want to be listed: a no
--     (ateliers.listed = false) stays a no, whatever is chosen later.
--   Whether I may enter is still decided by atelier_may (0070) and nothing
--   else: blocks, "not chosen yet" and the switched-off option as before.
--
-- STILL TO BE TOLD. ateliers.listed stays null for them, and told: false says
-- so. The page then tells its owner, the next time they come in, that theirs is
-- shown there, with a button to take it off. So a page can tell from
--     listed and not told       it is shown, and its owner does not know yet
--     neither listed nor told   this file has not been applied: it is not shown
--
-- TO TAKE IT BACK: run 0078 again.

-- { who, listed, told }: listed = nothing of mine keeps it off the list (who may
-- come in is another matter); told = has decided about the list at least once.
create or replace function public.atelier_listing(p_owner uuid)
returns jsonb
language sql
stable
security definer
set search_path = public
as $fn$
  select jsonb_build_object('who', a.who, 'listed', a.listed is distinct from false, 'told', a.listed is not null)
  from (select p_owner as id) o
  left join public.ateliers a on a.owner_id = o.id;
$fn$;
revoke execute on function public.atelier_listing(uuid) from public, anon, authenticated;

-- atelier_village() → as in 0078 §3, word for word but for who is on it.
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
        and a.listed is distinct from false
        and (a.who = 'all'
             or (a.who = 'follow'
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
