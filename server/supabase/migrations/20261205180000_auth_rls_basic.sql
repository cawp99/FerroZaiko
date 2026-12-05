-- =====================================================================
-- T-06: RLS básico + privilegios mínimos para products, categories, warehouses
-- (inventory_balances / inventory_movements ya quedaron en la migración de la RPC)
-- Idempotente.
-- =====================================================================

-- 1. Datos limpios y reglas básicas en products ------------------------
update public.products set min_stock = 0     where min_stock is null;
update public.products set is_active = true  where is_active is null;

alter table public.products
  alter column min_stock set default 0,
  alter column min_stock set not null,
  alter column is_active set default true,
  alter column is_active set not null;

alter table public.products drop constraint if exists products_min_stock_non_negative;
alter table public.products
  add constraint products_min_stock_non_negative check (min_stock >= 0) not valid;

-- SKU único (reemplaza el índice no único idx_products_sku) → sirve también para T-08
drop index if exists public.idx_products_sku;
create unique index if not exists products_sku_uidx on public.products (sku);

-- Nombre de grupo único
create unique index if not exists categories_name_uidx on public.categories (name);

-- 2. RLS activo en TODAS las tablas -----------------------------------
alter table public.categories          enable row level security;
alter table public.products            enable row level security;
alter table public.warehouses          enable row level security;
alter table public.inventory_balances  enable row level security;
alter table public.inventory_movements enable row level security;

-- 3. Privilegios: anon no toca nada; authenticated lo mínimo necesario ---
revoke all on table public.categories, public.products, public.warehouses from anon, authenticated;

grant select, insert, update on table public.categories to authenticated;  -- crear/renombrar grupos (T-10)
grant select, insert, update on table public.products   to authenticated;  -- crear/editar productos (T-08); sin DELETE: baja lógica con is_active
grant select                 on table public.warehouses to authenticated;  -- solo lectura

-- 4. Políticas -----------------------------------------------------------
drop policy if exists "categories_select" on public.categories;
drop policy if exists "categories_insert" on public.categories;
drop policy if exists "categories_update" on public.categories;
create policy "categories_select" on public.categories for select to authenticated using (true);
create policy "categories_insert" on public.categories for insert to authenticated with check (true);
create policy "categories_update" on public.categories for update to authenticated using (true) with check (true);

drop policy if exists "products_select" on public.products;
drop policy if exists "products_insert" on public.products;
drop policy if exists "products_update" on public.products;
create policy "products_select" on public.products for select to authenticated using (true);
create policy "products_insert" on public.products for insert to authenticated with check (true);
create policy "products_update" on public.products for update to authenticated using (true) with check (true);

drop policy if exists "warehouses_select" on public.warehouses;
create policy "warehouses_select" on public.warehouses for select to authenticated using (true);

-- inventory_balances e inventory_movements: solo SELECT (escritura únicamente vía RPC)
