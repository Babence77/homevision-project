-- DREAMR — AI-render keret (Supabase SQL Editor-ban futtatandó; többször is futtatható)
-- A böngészőből SENKI nem éri el (RLS szabály nélkül); csak a szerveroldali Edge Function hívja a lenti függvényt.
-- MEGJEGYZÉS: az AI-látványterv az első kiadásban NINCS bekapcsolva (8. szakasz, I01 — későbbi kiadás).

create table if not exists public.ai_renders (
  user_id uuid not null references auth.users(id) on delete cascade,
  day date not null,
  count int not null default 0,
  primary key (user_id, day)
);
alter table public.ai_renders enable row level security;
alter table public.ai_renders force row level security;
revoke all on public.ai_renders from anon, authenticated;
-- Szándékosan nincs policy: kliensről se olvasni, se írni nem lehet.

-- S06 / I03: ATOMI keretfoglalás. A korábbi „előbb olvas, a kép után ír” megoldásnál két egyidejű kattintás
-- mindkettő átment a limiten. Itt a foglalás egyetlen utasítás: ha a napi vagy a teljes havi keret betelt, nem foglal.
create or replace function public.reserve_ai_render(p_user uuid, p_daily int, p_monthly_total int)
returns int language plpgsql security definer set search_path = public as $$
declare used int;
begin
  -- havi teljes (minden felhasználó) plafon — a költségkeret védelme
  if (select coalesce(sum(count),0) from ai_renders where day >= date_trunc('month', current_date)) >= p_monthly_total then
    return -2;
  end if;
  insert into ai_renders(user_id, day, count) values (p_user, current_date, 1)
  on conflict (user_id, day) do update set count = ai_renders.count + 1
  where ai_renders.count < p_daily
  returning count into used;
  return coalesce(used, -1);   -- -1: elérte a napi limitet
end $$;
-- sikertelen generálás után a foglalás visszaadása (a hiba nem fogyaszt keretet)
create or replace function public.release_ai_render(p_user uuid)
returns void language sql security definer set search_path = public as $$
  update ai_renders set count = greatest(count - 1, 0) where user_id = p_user and day = current_date;
$$;
revoke all on function public.reserve_ai_render(uuid,int,int) from public, anon, authenticated;
revoke all on function public.release_ai_render(uuid) from public, anon, authenticated;
