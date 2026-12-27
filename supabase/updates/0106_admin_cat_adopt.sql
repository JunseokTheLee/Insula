-- area: admin
-- ko: 관리자 화면에 고양이를 찜한 회원 목록 — 한 명씩 골라 그 고양이를 바로 반려묘로 만들기
-- en: The members who have claimed a cat, on the admin page — and letting one of those cats move in at once
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing.
--
-- Builds on (all with a lower number, so they are there):
--   supabase_admin_moderation.sql  admin_log_action
--   0095_cats.sql                  cat_friends, cats_on(), cat_need(), cat_names(), cat_room()
--
--     admin_cat_claims()                    whose cat has not moved in yet
--     admin_cat_adopt(user, kind, name)     let that one move in
--
-- WHO. Whoever calls must be an admin. Names and photos are not answered here:
-- the page reads them out of profiles, as everybody may.
--
-- WHAT adopt DOES is what 0105_admin_cats.sql did for the admins: it stands as if
-- the cat had been given all the treats and strokes it takes, so it trusts its
-- owner, and has the name with which a cat moves in. (Its owner gives it another
-- whenever they like: cat_name.) The atelier does not have to be of the second
-- size, nor to be there at all: whoever goes in for the first time finds it there.
-- Nobody is told, no item and no point of activity is given (the triggers of 0101
-- look at day_treats and walks, which stay as they are), and what the cat can do
-- is learnt from here on.
--
-- ONE AT A TIME. There is no function for several, and none that takes a cat away.
-- To take it back, for one of them, by hand:
--   update public.cat_friends set name = null, named_at = null, trusted_at = null where owner_id = '…';
--
-- AT THE SAME MOMENT its owner may name it, or claim another. All functions about
-- a member's cat take the same lock (cat_begin, 0095), so one waits for the
-- other, and what is found then decides: a cat with a name keeps it ('mine'), and
-- another kind than the admin has seen is left alone ('changed').
--
-- WRITTEN DOWN in the admins' own log ('cat_adopt'), in the same transaction.
--
-- TO TAKE THE FILE BACK: drop the two functions. No table is added or changed.

-- admin_cat_claims() → { on, all, need: { treats, pets }, cats: [{ user, kind, at, treats, pets, trusts, room }] }
--   all     how many there are; cats has the latest hundred of them, the last claimed first
--   trusts  it has been given everything: only a name is missing, or the atelier is too small (room)
create or replace function public.admin_cat_claims()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  return jsonb_build_object(
    'on', public.cats_on(),
    'all', (select count(*) from public.cat_friends f where f.name is null),
    'need', jsonb_build_object('treats', public.cat_need(), 'pets', 2),
    'cats', (select coalesce(jsonb_agg(jsonb_build_object(
                 'user', c.owner_id, 'kind', c.kind, 'at', c.claimed_at, 'treats', c.treats, 'pets', c.pets,
                 'trusts', c.trusted_at is not null, 'room', public.cat_room(c.owner_id))
               order by c.claimed_at desc, c.owner_id), '[]'::jsonb)
             from (select f.* from public.cat_friends f where f.name is null
                   order by f.claimed_at desc, f.owner_id limit 100) c));
end;
$fn$;
revoke execute on function public.admin_cat_claims() from public, anon;
grant execute on function public.admin_cat_claims() to authenticated;

-- admin_cat_adopt(user, kind, name) → { ok, reason, kind, name }
--   kind    the one the admin has seen
--   name    one of cat_names()
--   reason  'off' | 'name' (none of ours) | 'none' (no cat claimed any more) | 'mine' (it lives with them already)
--           | 'changed' (they have claimed another one)
create or replace function public.admin_cat_adopt(p_user uuid, p_kind text, p_name text default 'nabi')
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_kind    text;
  v_name    text;
  v_reason  text;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  if not public.cats_on() then
    v_reason := 'off';
  elsif not coalesce(p_name = any (public.cat_names()), false) then
    v_reason := 'name';
  end if;
  if v_reason is not null then
    return jsonb_build_object('ok', false, 'reason', v_reason, 'kind', null, 'name', null);
  end if;

  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(p_user::text));
  select f.kind, f.name into v_kind, v_name from public.cat_friends f where f.owner_id = p_user for update;
  v_reason := case when v_kind is null then 'none'
                   when v_name is not null then 'mine'
                   when v_kind is distinct from p_kind then 'changed' end;
  if v_reason is null then
    update public.cat_friends f
       set treats     = greatest(f.treats, public.cat_need()),
           pets       = greatest(f.pets, 2),
           trusted_at = coalesce(f.trusted_at, now()),
           name       = p_name,
           named_at   = now()
     where f.owner_id = p_user;
    v_name := p_name;
    perform public.admin_log_action('cat_adopt', 'profile', p_user::text, jsonb_build_object(
      'name', (select coalesce(nullif(btrim(p.username), ''), p.name, '') from public.profiles p where p.id = p_user),
      'kind', v_kind, 'cat', p_name));
  end if;
  return jsonb_build_object('ok', v_reason is null, 'reason', v_reason, 'kind', v_kind, 'name', v_name);
end;
$fn$;
revoke execute on function public.admin_cat_adopt(uuid, text, text) from public, anon;
grant execute on function public.admin_cat_adopt(uuid, text, text) to authenticated;
