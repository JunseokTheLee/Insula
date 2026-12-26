-- area: game
-- ko: 그림열매 흐름 — 열매가 어디서 얼마나 들어오고 어디에 쓰이는지, 회원이 하루에 얼마나 버는지를 관리자 화면에 보이기
-- en: Picture fruits in and out — where they come from, what they are spent on, how many a member earns in a day (admin page)
-- irreversible: no
--
-- Applied from the admin page (/{lang}/admin → "DB updates"), not by hand.
-- Idempotent: running the whole file again changes nothing that is there.
--
-- FOR DECIDING ABOUT THE BALANCE WITH NUMBERS (js/admin.js, "Picture fruits"
-- on the dashboard): if more than one in four members earn more than 60 a day,
-- the games give too many.
--
-- It only reads: fruit_ledger and fruit_wallets of 0069_garden_fruits.sql. Nobody
-- can be told apart in the answer: no names, no ids, only sums and how many
-- people. Admins are left out of everything: they add to their own fruits and
-- give away as many as they like (0073, 0074). What they gave to somebody
-- counts for that member, as a present.
--
-- WHEN SOMETHING NEW GIVES OR TAKES FRUITS its word (the last argument of
-- fruit_change) belongs into fruit_flow_kind() below, in a new file, and into
-- the words of the admin page. Until then it is shown as 'other', with the word
-- itself: nothing drops out quietly.

-- ── 1. What the words of the ledger mean ────────────────────────────────
-- kind: a row of the table on the admin page. By sign as well: a word that
-- turns up on the wrong side is not what it is taken for.
--   in    pick · game · treasure · walk · level     earned by playing
--         welcome · atelier · sell · present · admin     not earned
--   out   buy · catwear · gift
create or replace function public.fruit_flow_kind(p_why text, p_by integer)
returns text
language sql
immutable
set search_path = public
as $fn$
  select case when p_by > 0 then
    case p_why
      when 'pick' then 'pick'                    -- 0069
      when 'mini' then 'game'                    -- 0071, 0075
      when 'treasure' then 'treasure'            -- 0089
      when 'cat_walk' then 'walk'                -- 0096
      when 'level' then 'level'                  -- 0101
      when 'welcome' then 'welcome'              -- 0100
      when 'atelier_gift' then 'atelier'         -- 0070, the first ten
      when 'atelier_sell' then 'sell'            -- 0071
      when 'present' then 'present'              -- 0069
      when 'admin' then 'admin'                  -- 0074
      else 'other' end
  else
    case
      when p_why = 'atelier_buy' then 'buy'      -- 0070, 0099
      when p_why like 'cat\_wear%' then 'catwear' -- 0096: with the thing itself behind a colon
      when p_why = 'gift' then 'gift'            -- 0069, 0091
      else 'other' end
  end;
$fn$;
revoke execute on function public.fruit_flow_kind(text, integer) from public, anon, authenticated;

-- The ledger is in the order of time as it is written: this kind of index is a
-- few kilobytes for a million rows, and hardly costs anything when one is added.
create index if not exists fruit_ledger_at_idx on public.fruit_ledger using brin (at) with (pages_per_range = 32);

-- ── 2. The answer ───────────────────────────────────────────────────────
-- admin_fruit_flow(days)    days: 7, 14 or 30; anything else is 7
--   → { days, today, since,
--       flow:   [{ way: 'in' | 'out', kind, n, people }]     the last so many days, today included, the largest first
--       other:  [{ way, word }]                              what 'other' is made of
--       earned: { people, b10, b30, b60, over, once },
--       purse:  { people, median, most, sum } }              what members have now
--   Days are those of Korea. since: the first day there is anything of.
--   earned: only what is earned by playing, and only the days before today: today is not over. Of every member
--   what they earned on a day on which they earned anything, on average; b10: up to 10 a day · b30: up to
--   30 · b60: up to 60 · over: more than 60. once: how many had more than 60 on one day at least.
create or replace function public.admin_fruit_flow(p_days integer default 7)
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $fn$
declare
  v_days  integer := case when p_days in (7, 14, 30) then p_days else 7 end;
  v_today date := (now() at time zone 'Asia/Seoul')::date;
  v_from  timestamptz;
  v_day0  timestamptz := v_today::timestamp at time zone 'Asia/Seoul';
  v_out   jsonb;
begin
  if not exists (select 1 from public.profiles p where p.id = auth.uid() and p.is_admin) then
    raise exception 'admin only';
  end if;
  -- So many days before today for the earnings, the last of them being today for the table.
  v_from := (v_today - v_days)::timestamp at time zone 'Asia/Seoul';

  with moved as materialized (
    select l.user_id, l.by, l.at, public.fruit_flow_kind(l.why, l.by) as kind, l.why
    from public.fruit_ledger l
    where l.at >= v_from
      and not exists (select 1 from public.profiles p where p.id = l.user_id and p.is_admin)
  ),
  shown as (select * from moved m where m.at >= v_from + interval '1 day'),
  flow as (
    select case when s.by > 0 then 'in' else 'out' end as way, s.kind, sum(abs(s.by)) as n, count(distinct s.user_id) as people
    from shown s group by 1, 2
  ),
  daily as (
    select m.user_id, (m.at at time zone 'Asia/Seoul')::date as day, sum(m.by) as n
    from moved m
    where m.by > 0 and m.kind in ('pick', 'game', 'treasure', 'walk', 'level') and m.at < v_day0
    group by 1, 2
  ),
  earner as (select d.user_id, avg(d.n) as n, max(d.n) as most from daily d group by 1)
  select jsonb_build_object(
    'flow', (select coalesce(jsonb_agg(jsonb_build_object('way', f.way, 'kind', f.kind, 'n', f.n, 'people', f.people) order by f.way, f.n desc, f.kind), '[]'::jsonb) from flow f),
    'other', (select coalesce(jsonb_agg(jsonb_build_object('way', o.way, 'word', o.word) order by o.way, o.word), '[]'::jsonb)
              from (select distinct case when s.by > 0 then 'in' else 'out' end as way, split_part(s.why, ':', 1) as word
                    from shown s where s.kind = 'other' order by 1, 2 limit 24) o),
    'earned', (select jsonb_build_object(
                 'people', count(*),
                 'b10', count(*) filter (where e.n <= 10),
                 'b30', count(*) filter (where e.n > 10 and e.n <= 30),
                 'b60', count(*) filter (where e.n > 30 and e.n <= 60),
                 'over', count(*) filter (where e.n > 60),
                 'once', count(*) filter (where e.most > 60))
               from earner e))
    into v_out;

  return v_out || jsonb_build_object(
    'days', v_days, 'today', v_today,
    'since', (select (min(l.at) at time zone 'Asia/Seoul')::date from public.fruit_ledger l),
    'purse', (select jsonb_build_object('people', count(*), 'median', percentile_cont(0.5) within group (order by w.qty),
                                        'most', coalesce(max(w.qty), 0), 'sum', coalesce(sum(w.qty), 0))
              from public.fruit_wallets w
              where not exists (select 1 from public.profiles p where p.id = w.user_id and p.is_admin)));
end;
$fn$;
revoke execute on function public.admin_fruit_flow(integer) from public, anon;
grant execute on function public.admin_fruit_flow(integer) to authenticated;
