-- DREAMR — „Látványterv saját fotóból” költségkeret (Supabase SQL Editor-ban futtatandó; többször is futtatható)
-- A böngészőből SENKI nem éri el (RLS szabály nélkül); csak a szerveroldali „latvany” függvény hívja a lenti függvényeket.
-- Két korlát, EGY atomi lépésben:
--   • napi képszám meghívókódonként (LATVANY_DAILY, alapból 5)
--   • HAVI DOLLÁRPLAFON az összes meghívókódra együtt (LATVANY_MONTHLY_USD, alapból 50 $), centben számolva
-- A meghívókód csak SHA-256 lenyomatként kerül az adatbázisba.

create table if not exists public.latvany_daily (
  code_hash text not null,
  day date not null,
  count int not null default 0,
  primary key (code_hash, day)
);
create table if not exists public.latvany_month (
  month date primary key,          -- a hónap első napja
  cents int not null default 0
);
alter table public.latvany_daily enable row level security;
alter table public.latvany_daily force row level security;
alter table public.latvany_month enable row level security;
alter table public.latvany_month force row level security;
revoke all on public.latvany_daily from anon, authenticated;
revoke all on public.latvany_month from anon, authenticated;
-- Szándékosan nincs policy: kliensről se olvasni, se írni nem lehet.

-- Foglalás: -1 = elfogyott a napi keret, -2 = a havi plafon nem engedi; különben a mai képek száma (a foglalással együtt).
-- A két lépés egy tranzakció: ha a havi plafon nem engedi, a napi számláló foglalását is visszavonjuk.
create or replace function public.reserve_latvany(p_code text, p_cents int, p_daily int, p_monthly_cents int)
returns int language plpgsql security definer set search_path = public as $$
declare used int; spent int;
begin
  insert into latvany_daily(code_hash, day, count) values (p_code, current_date, 1)
  on conflict (code_hash, day) do update set count = latvany_daily.count + 1
  where latvany_daily.count < p_daily
  returning count into used;
  if used is null then return -1; end if;

  insert into latvany_month(month, cents) values (date_trunc('month', current_date)::date, p_cents)
  on conflict (month) do update set cents = latvany_month.cents + p_cents
  where latvany_month.cents + p_cents <= p_monthly_cents
  returning cents into spent;
  if spent is null or spent > p_monthly_cents then
    update latvany_daily set count = greatest(count - 1, 0) where code_hash = p_code and day = current_date;
    if spent is not null then   -- első foglalás a hónapban, ami már önmagában a plafon fölött van
      update latvany_month set cents = greatest(cents - p_cents, 0) where month = date_trunc('month', current_date)::date;
    end if;
    return -2;
  end if;
  return used;
end $$;

-- Sikertelen generálás után a foglalás visszaadása (a hiba nem fogyaszt keretet)
create or replace function public.release_latvany(p_code text, p_cents int)
returns void language sql security definer set search_path = public as $$
  update latvany_daily set count = greatest(count - 1, 0) where code_hash = p_code and day = current_date;
  update latvany_month set cents = greatest(cents - p_cents, 0) where month = date_trunc('month', current_date)::date;
$$;

revoke all on function public.reserve_latvany(text,int,int,int) from public, anon, authenticated;
revoke all on function public.release_latvany(text,int) from public, anon, authenticated;

-- Hasznos lekérdezés: mennyi ment el ebben a hónapban?
--   select month, cents / 100.0 as usd from latvany_month order by month desc;
