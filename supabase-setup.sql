-- DREAMR — felhőmentés adatbázis (Supabase SQL Editor-ban futtatandó; többször is futtatható)
--
-- Egy tábla, felhasználónként EGY sor: a teljes „Házam” lista JSON-ként.
-- 7. szakasz (S02): a jogosultság az adatbázisban dől el, nem a kliensben —
--   • a sor gazdája mindig auth.uid(): a kliens által küldött user_id-t az ellenőrzés kikényszeríti,
--   • mindenki csak a saját sorát olvashatja, írhatja, módosíthatja és törölheti,
--   • vendég (anon szerep) semmihez nem fér hozzá.
-- MEGJEGYZÉS: az első kiadásban a felhő ki van kapcsolva (cloud.js: DRFeatures.cloud=false).

create table if not exists public.houses (
  user_id uuid primary key default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);
alter table public.houses alter column user_id set default auth.uid();
-- túl nagy mentés ne terhelhesse az adatbázist (kb. 2 MB JSON felett elutasítva)
alter table public.houses drop constraint if exists houses_data_size;
alter table public.houses add constraint houses_data_size check (pg_column_size(data) < 2000000 and jsonb_typeof(data) = 'array');

-- Sor-szintű biztonság (RLS): e nélkül BÁRKI olvashatná bárki mentéseit.
alter table public.houses enable row level security;
alter table public.houses force row level security;

drop policy if exists "sajat sor olvasasa"   on public.houses;
drop policy if exists "sajat sor beszurasa"  on public.houses;
drop policy if exists "sajat sor frissitese" on public.houses;
drop policy if exists "sajat sor torlese"    on public.houses;
create policy "sajat sor olvasasa"   on public.houses for select to authenticated using (auth.uid() = user_id);
create policy "sajat sor beszurasa"  on public.houses for insert to authenticated with check (auth.uid() = user_id);
create policy "sajat sor frissitese" on public.houses for update to authenticated using (auth.uid() = user_id) with check (auth.uid() = user_id);
create policy "sajat sor torlese"    on public.houses for delete to authenticated using (auth.uid() = user_id);

-- vendég (anon) semmit; a bejelentkezett felhasználó csak a fenti szabályok szerint
revoke all on public.houses from anon;
grant select, insert, update, delete on public.houses to authenticated;
