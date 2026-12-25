-- area: admin
-- ko: 관리자 화면에서 관리자 한 명을 골라 그림열매를 100개씩 더하기
-- en: Add picture fruits to an admin, 100 at a time, from the admin page
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent all the same: running the whole file again changes nothing.
--
-- Builds on (all with a lower number, so they are there):
--   0069_garden_fruits.sql         fruit_change(), garden_fruit_on(), fruit_wallets, fruit_tickets
--   supabase_admin_moderation.sql  admin_log_action
--
--     admin_fruit_wallets()            how many fruits every admin has
--     admin_add_fruits(ticket, user)   100 more for that admin
--
-- WHO. Whoever calls must be an admin, and so must whoever gets them — oneself
-- included. Nobody else can be given any this way, however the function is
-- called. How many is not asked of the browser either: it is always 100.
--
-- PRESSED TWICE, OR THE ANSWER LOST. As in 0069: every press has a ticket (a
-- uuid), and the same one again adds nothing and answers the same.
--
-- WHILE PICTURE FRUITS ARE SWITCHED OFF (gardenFruitEnabled, or the garden
-- itself) nothing is added: nobody could see or spend them. The numbers can
-- still be read, and "on" says so.
--
-- WRITTEN DOWN TWICE, in the same transaction as the fruits: in fruit_ledger
-- ('admin', which no limit of a day counts) and in the admins' own log.
--
-- TO TAKE IT BACK: drop the two functions. No table is added or changed.

-- admin_fruit_wallets() → { on, admins: [{ id, have }] }
create or replace function public.admin_fruit_wallets()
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
    'on', public.garden_fruit_on(),
    'admins', (select coalesce(jsonb_agg(jsonb_build_object('id', p.id, 'have', coalesce(w.qty, 0)) order by p.id), '[]'::jsonb)
               from public.profiles p left join public.fruit_wallets w on w.user_id = p.id
               where p.is_admin));
end;
$fn$;
revoke execute on function public.admin_fruit_wallets() from public, anon;
grant execute on function public.admin_fruit_wallets() to authenticated;

-- admin_add_fruits(ticket, user) → { ok, user, added, have, reason }
--   reason   'off' | 'notadmin' (whom they are for) | 'error' (no ticket, or one that was used for something else)
create or replace function public.admin_add_fruits(p_ticket uuid, p_user uuid)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  c_by      constant integer := 100;
  v_uid     uuid := auth.uid();
  v_answer  jsonb;
  v_name    text;
  v_have    integer;
begin
  if not exists (select 1 from public.profiles p where p.id = v_uid and p.is_admin) then
    raise exception 'admin only';
  end if;
  if p_ticket is null or p_user is null then
    return jsonb_build_object('ok', false, 'reason', 'error');
  end if;

  -- One after the other for the same admin (the lock of 0069): whoever sends
  -- the same ticket twice waits here, and then finds it used.
  perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
  select t.answer into v_answer from public.fruit_tickets t where t.user_id = v_uid and t.ticket = p_ticket;
  if v_answer is not null then
    if v_answer ->> 'user' = p_user::text and v_answer ? 'added' then
      return v_answer;
    end if;
    return jsonb_build_object('ok', false, 'reason', 'error');
  end if;

  if not public.garden_fruit_on() then
    return jsonb_build_object('ok', false, 'reason', 'off');
  end if;
  -- (the row is held until the end, so they are still an admin when it is written)
  select coalesce(nullif(btrim(p.username), ''), p.name, '') into v_name
    from public.profiles p where p.id = p_user and p.is_admin for share;
  if not found then
    return jsonb_build_object('ok', false, 'reason', 'notadmin');
  end if;

  v_have := public.fruit_change(p_user, c_by, 'admin');
  perform public.admin_log_action('fruit_add', 'profile', p_user::text,
    jsonb_build_object('name', v_name, 'by', c_by, 'have', v_have));

  v_answer := jsonb_build_object('ok', true, 'user', p_user, 'added', c_by, 'have', v_have, 'reason', null::text);
  delete from public.fruit_tickets t where t.user_id = v_uid and t.at < now() - interval '2 days';
  insert into public.fruit_tickets (user_id, ticket, answer) values (v_uid, p_ticket, v_answer);
  return v_answer;
end;
$fn$;
revoke execute on function public.admin_add_fruits(uuid, uuid) from public, anon;
grant execute on function public.admin_add_fruits(uuid, uuid) to authenticated;
