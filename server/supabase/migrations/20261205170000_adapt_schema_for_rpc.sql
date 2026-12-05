-- =====================================================================
-- T-04 (parte 1): limpieza de funciones viejas + ajustes mínimos de esquema
-- Idempotente: se puede ejecutar más de una vez sin romper nada.
-- =====================================================================

-- 0. Borrar TODAS las versiones anteriores de la función (sea cual sea su firma).
--    Las viejas tenían EXECUTE para PUBLIC y columnas inexistentes.
do $$
declare r record;
begin
  for r in
    select p.oid::regprocedure as sig
    from pg_proc p
    join pg_namespace n on n.oid = p.pronamespace
    where n.nspname = 'public' and p.proname = 'register_inventory_movement'
  loop
    execute 'drop function ' || r.sig;
  end loop;
end $$;

-- 1. warehouses: almacén por defecto
alter table public.warehouses
  add column if not exists is_default boolean not null default false;

create unique index if not exists warehouses_one_default
  on public.warehouses (is_default) where is_default;

-- Si no hay ningún almacén, crear el principal
insert into public.warehouses (code, name, is_active, is_default)
select 'PRINCIPAL', 'Almacén principal', true, true
where not exists (select 1 from public.warehouses);

-- Si hay almacenes pero ninguno es default, el primero activo lo será
update public.warehouses
   set is_default = true
 where id = (select min(id) from public.warehouses where is_active is not false)
   and not exists (select 1 from public.warehouses where is_default);

-- 2. inventory_balances
do $$
begin
  if exists (select 1 from information_schema.columns
             where table_schema = 'public' and table_name = 'inventory_balances'
               and column_name = 'quaintity_reserved') then
    alter table public.inventory_balances rename column quaintity_reserved to quantity_reserved;
  end if;
end $$;

update public.inventory_balances set quantity_on_hand = 0 where quantity_on_hand is null;

alter table public.inventory_balances
  alter column quantity_on_hand set default 0,
  alter column quantity_on_hand set not null;

-- (la PK (product_id, warehouse_id) ya garantiza una fila por producto+almacén)

alter table public.inventory_balances drop constraint if exists inventory_balances_qty_non_negative;
alter table public.inventory_balances
  add constraint inventory_balances_qty_non_negative check (quantity_on_hand >= 0) not valid;

-- 3. inventory_movements
create sequence if not exists public.inventory_movement_folio_seq;

alter table public.inventory_movements
  add column if not exists created_by  uuid references auth.users(id),
  add column if not exists stock_after numeric,
  add column if not exists folio       text
    default ('MOV-' || lpad(nextval('public.inventory_movement_folio_seq')::text, 6, '0'));

create unique index if not exists inventory_movements_folio_uidx
  on public.inventory_movements (folio);

alter table public.inventory_movements alter column created_at set default now();

alter table public.inventory_movements drop constraint if exists inventory_movements_type_check;
alter table public.inventory_movements
  add constraint inventory_movements_type_check
  check (movement_type in ('ingreso','salida','ajuste_positivo','ajuste_negativo')) not valid;

alter table public.inventory_movements drop constraint if exists inventory_movements_qty_positive;
alter table public.inventory_movements
  add constraint inventory_movements_qty_positive check (quantity > 0) not valid;
