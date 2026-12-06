-- =====================================================================
-- T-32: auditoría de índices para reportes y búsquedas
--
-- Ya existen (no se recrean):
--   idx_movements_date      inventory_movements (movement_date desc)   [migración base]
--   products_sku_uidx       products (sku) UNIQUE                      [auth_rls_basic]
--   inventory_balances_pkey (product_id, warehouse_id)
-- Se agrega:
--   idx_movements_product_date (product_id, movement_date desc)
--     Cubre el FK product_id, el filtro por producto del reporte y el kardex de un
--     producto ya ordenado por fecha. Al tener product_id como primera columna
--     sirve igual que un índice solo sobre product_id.
-- Idempotente.
-- =====================================================================

-- Garantiza el índice por fecha aunque se haya borrado a mano en el remoto
create index if not exists idx_movements_date
  on public.inventory_movements (movement_date desc);

create index if not exists idx_movements_product_date
  on public.inventory_movements (product_id, movement_date desc);

analyze public.inventory_movements;
