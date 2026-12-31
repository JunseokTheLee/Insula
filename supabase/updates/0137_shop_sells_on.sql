-- area: hall
-- ko: 바닷가 소품 상점에서 팔기가 막히지 않게 — 하루 60개까지는 제값, 그 뒤에는 하나에 1개씩 계속 사 줌
-- en: Selling at the shop by the sea is never refused: full price up to 60 fruits a day, after that one fruit each
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand, after 0136_shops.sql. Idempotent.
--
-- WHY   0136 refused whatever would have gone over 20 fruits in 24 hours. A special thing brings 15: after the first one the second was turned
-- away, and so was everything of 6 or more. It looked as if one could sell only once a day.
--
-- NOW   nothing is refused for the day's sake. As long as sales have brought less than shopSellDaily fruits in 24 hours (60 while nobody has set it),
-- a thing brings its whole price, also the one that goes over it. After that it brings one fruit until a day has passed: as much as a game gives in the
-- place of a thing, so that playing for things to sell brings no more than playing for fruits. What brings one anyway (snacks) never changes.
--
--   shop_state()   as before, and: after    what a thing brings once the day's fruits are used up
--   shop_sell(key, ticket, least)    least: what my page has promised me for it. If it is less by now (I have sold things on another device):
--                  reason 'today', nothing is taken, and left says why. A page that does not say it gets what there is
--
-- DEFINED AGAIN HERE   shop_left, shop_state, shop_trade (one more parameter), shop_sell (one more), shop_buy. After running 0136 again, run this again.

create or replace function public.shop_left(p_user uuid)
returns integer
language sql
stable
security definer
set search_path = public
as $fn$
  select greatest(0, public.shop_number('shopSellDaily', 60) - coalesce((
    select sum(b.fruits) from public.shop_sales b
    where b.user_id = p_user and b.sold and b.at > now() - interval '24 hours'), 0))::integer;
$fn$;
revoke execute on function public.shop_left(uuid) from public, anon, authenticated;

create or replace function public.shop_state()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_uid uuid := auth.uid();
begin
  if not public.shops_on() then
    return jsonb_build_object('ok', false, 'goods', '{}'::jsonb, 'gifted', '{}'::jsonb, 'left', 0, 'daily', 0, 'reason', 'off');
  end if;
  return jsonb_build_object(
    'ok',     true,
    'goods',  (select coalesce(jsonb_object_agg(g.key, jsonb_build_array(g.buy, g.sell, g.tier)), '{}'::jsonb) from public.shop_goods() g),
    'gifted', (select coalesce(jsonb_object_agg(o.item_key, jsonb_build_array(o.gifted, o.qty)), '{}'::jsonb)
               from public.hall_items_owned o where o.user_id = v_uid and o.gifted > 0),
    'left',   public.shop_left(v_uid),
    'daily',  public.shop_number('shopSellDaily', 60),
    'after',  1,
    'reason', null);
end;
$fn$;
revoke execute on function public.shop_state() from public;
grant execute on function public.shop_state() to anon, authenticated;

-- (With one parameter less it would be another function, and a call for either.)
drop function if exists public.shop_buy(text, uuid);
drop function if exists public.shop_sell(text, uuid);
drop function if exists public.shop_trade(text, uuid, boolean);

-- As in 0136, and: v_pays.
create or replace function public.shop_trade(p_key text, p_ticket uuid, p_sold boolean, p_least integer default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $fn$
declare
  v_uid    uuid := auth.uid();
  v_good   record;
  v_was    public.shop_sales%rowtype;
  v_qty    integer := 0;
  v_gifted integer := 0;
  v_got    integer := 0;
  v_pays   integer := 0;
  v_reason text;
begin
  if v_uid is null then
    raise exception 'sign-in required';
  end if;
  if not public.shops_on() then
    v_reason := 'off';
  elsif p_ticket is null or p_key is null then
    v_reason := 'error';
  elsif not exists (select 1 from public.profiles p where p.id = v_uid and btrim(coalesce(p.username, '')) <> '') then
    v_reason := 'signin';
  else
    -- Two devices, or two presses: one after the other. From here on nobody else changes what I have.
    perform pg_advisory_xact_lock(hashtext('hall'), hashtext(v_uid::text));
    select * into v_was from public.shop_sales b where b.user_id = v_uid and b.ticket = p_ticket;
    select * into v_good from public.shop_goods(p_key);
    select o.qty, o.gifted into v_qty, v_gifted from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
    v_qty := coalesce(v_qty, 0);
    v_gifted := coalesce(v_gifted, 0);
    -- (The one that uses the day's fruits up still brings all it is worth.)
    v_pays := case when public.shop_left(v_uid) > 0 then v_good.sell else least(v_good.sell, 1) end;

    if v_was.ticket is not null then
      -- Done already: the answer had been lost on its way.
      if v_was.item_key = p_key and v_was.sold = p_sold then
        v_got := v_was.fruits;
      else
        v_reason := 'error';
      end if;
    elsif v_good.key is null or (case when p_sold then v_good.sell else v_good.buy end) is null then
      v_reason := 'none';
    elsif not p_sold then
      if v_good.wear and v_qty > 0 then
        v_reason := 'has';
      elsif v_qty >= 99 then
        v_reason := 'full';
      elsif public.fruit_change(v_uid, -v_good.buy, 'shop_buy') is null then
        v_reason := 'fruits';
      else
        v_got := v_good.buy;
        insert into public.hall_items_owned as o (user_id, item_key) values (v_uid, p_key)
        on conflict (user_id, item_key) do update set qty = o.qty + 1;
      end if;
    elsif v_qty < 1 then
      v_reason := 'none';
    elsif v_gifted >= v_qty then
      v_reason := 'gift';
    elsif v_pays < coalesce(p_least, 0) then
      v_reason := 'today';
    else
      v_got := v_pays;
      if v_qty = 1 and v_good.wear then
        -- Gone for good, as when it is given away (hall_gift).
        delete from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
        update public.hall_characters c
           set head = case when c.head = p_key then 'sprout' else c.head end,
               face = nullif(c.face, p_key),
               neck = nullif(c.neck, p_key),
               places = (select coalesce(jsonb_object_agg(e.key, e.value), '{}'::jsonb)
                         from jsonb_each_text(c.places) e where e.value <> p_key)
         where c.user_id = v_uid
           and (p_key in (c.head, c.face, c.neck)
                or exists (select 1 from jsonb_each_text(c.places) e where e.value = p_key));
      else
        update public.hall_items_owned o set qty = o.qty - 1 where o.user_id = v_uid and o.item_key = p_key;
        -- From my own: the trigger has just let a present go.
        update public.hall_items_owned o set gifted = v_gifted where o.user_id = v_uid and o.item_key = p_key;
      end if;
      perform public.fruit_change(v_uid, v_got, 'shop_sell');
    end if;

    if v_reason is null and v_was.ticket is null then
      delete from public.shop_sales b where b.user_id = v_uid and b.at < now() - interval '2 days';
      -- (Of those who do not come back. Whoever is at it just now is passed over.)
      delete from public.shop_sales b where (b.user_id, b.ticket) in (
        select o.user_id, o.ticket from public.shop_sales o
        where o.at < now() - interval '2 days' order by o.at limit 50 for update skip locked);
      insert into public.shop_sales (user_id, ticket, sold, item_key, fruits) values (v_uid, p_ticket, p_sold, p_key, v_got);
    end if;
    select coalesce(max(o.qty), 0), coalesce(max(o.gifted), 0) into v_qty, v_gifted
    from public.hall_items_owned o where o.user_id = v_uid and o.item_key = p_key;
  end if;
  return jsonb_build_object(
    'ok',     v_reason is null,
    'qty',    v_qty,
    'gifted', v_gifted,
    'fruits', public.fruit_change(v_uid, 0, 'ask'),
    'got',    case when p_sold and v_reason is null then v_got else 0 end,
    'left',   public.shop_left(v_uid),
    'reason', v_reason);
end;
$fn$;
revoke execute on function public.shop_trade(text, uuid, boolean, integer) from public, anon, authenticated;

create or replace function public.shop_buy(p_key text, p_ticket uuid)
returns jsonb
language sql
security definer
set search_path = public
as $fn$
  select public.shop_trade(p_key, p_ticket, false);
$fn$;
revoke execute on function public.shop_buy(text, uuid) from public, anon;
grant execute on function public.shop_buy(text, uuid) to authenticated;

create or replace function public.shop_sell(p_key text, p_ticket uuid, p_least integer default null)
returns jsonb
language sql
security definer
set search_path = public
as $fn$
  select public.shop_trade(p_key, p_ticket, true, p_least);
$fn$;
revoke execute on function public.shop_sell(text, uuid, integer) from public, anon;
grant execute on function public.shop_sell(text, uuid, integer) to authenticated;
