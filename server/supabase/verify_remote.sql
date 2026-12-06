-- =====================================================================
-- Verificación del proyecto remoto (T-02, T-04, T-06). Solo lectura.
-- Pegar en Supabase Dashboard > SQL Editor. Cada bloque dice qué esperar.
-- =====================================================================

-- 1. Migraciones aplicadas. Esperado: 8 filas (4 originales + 4 nuevas de 20261206*).
select version, name
from supabase_migrations.schema_migrations
order by version;

-- 2. Tablas con RLS activo. Esperado: las 5 con rls_enabled = true.
select c.relname as tabla, c.relrowsecurity as rls_enabled
from pg_class c join pg_namespace n on n.oid = c.relnamespace
where n.nspname = 'public' and c.relkind = 'r'
order by 1;

-- 3. Una sola versión de la RPC, con firma bigint. Esperado: 1 fila
--    (bigint, text, numeric, date, bigint, text).
select p.oid::regprocedure as firma
from pg_proc p join pg_namespace n on n.oid = p.pronamespace
where n.nspname = 'public' and p.proname = 'register_inventory_movement';

-- 4. Quién puede ejecutar la RPC. Esperado: authenticated sí; anon y PUBLIC no.
select has_function_privilege('anon',          'public.register_inventory_movement(bigint,text,numeric,date,bigint,text)', 'execute') as anon,
       has_function_privilege('authenticated', 'public.register_inventory_movement(bigint,text,numeric,date,bigint,text)', 'execute') as authenticated;

-- 5. Usuario operador. Esperado: 1 fila.
select id, email, email_confirmed_at from auth.users where email = 'operador@ferrozaiko.com';

-- 6. Semilla. Esperado: 5 grupos, 1 almacén default, 8 productos, 8 saldos, 10 movimientos.
select (select count(*) from public.categories)                         as grupos,
       (select count(*) from public.warehouses where is_default)         as almacen_default,
       (select count(*) from public.products)                            as productos,
       (select count(*) from public.inventory_balances)                  as saldos,
       (select count(*) from public.inventory_movements)                 as movimientos;

-- 7. Estados esperados tras el seed (CON-0115 45 normal, FER-1042 4 bajo, PLM-0318 0 sin_stock,
--    TOR-0891 30 normal, PLM-0204 15 bajo, FER-0520 24 normal, PNT-0412 18 normal, ELE-2031 6 bajo).
--    Requiere haber aplicado la migración de la vista (20261206100100).
select sku, quantity_on_hand, min_stock, status from public.v_inventory_status order by sku;

-- 8. Objetos nuevos. Esperado: todos true.
select to_regclass('public.v_inventory_status') is not null                       as vista,
       to_regprocedure('public.get_dashboard_kpis(date)') is not null             as kpis,
       to_regprocedure('public.get_movements_report(date,date,text,bigint,text,integer,integer)') is not null as reporte,
       exists (select 1 from pg_trigger where tgname = 'trg_products_init_balance') as trigger_saldo,
       to_regclass('public.idx_movements_date') is not null                       as idx_fecha,
       to_regclass('public.idx_movements_product_date') is not null               as idx_producto;

-- =====================================================================
-- Limpiar pruebas en vivo (ejecutar DESPUÉS de supabaseRepository.live.test.ts
-- o de cualquier prueba manual que haya creado datos LIVE-% / TEST-%).
-- Borra solo lo que tenga esos prefijos. Quita los "--" para ejecutar.
-- =====================================================================
-- delete from public.inventory_movements where product_id in (select id from public.products where sku like 'LIVE-%' or sku like 'TEST-%');
-- delete from public.inventory_balances  where product_id in (select id from public.products where sku like 'LIVE-%' or sku like 'TEST-%');
-- delete from public.products            where sku like 'LIVE-%' or sku like 'TEST-%';
-- delete from public.categories          where name ilike 'LIVE categor%';
