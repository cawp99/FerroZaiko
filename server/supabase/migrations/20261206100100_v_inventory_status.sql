-- =====================================================================
-- T-16: vista v_inventory_status
-- Una fila por producto con su saldo en el almacén por defecto y el estado
-- calculado. Reglas idénticas a getStatus() del frontend y a la RPC:
--   quantity_on_hand <= 0          -> 'sin_stock'
--   0 < quantity_on_hand <= min    -> 'bajo'
--   quantity_on_hand >  min        -> 'normal'
-- Idempotente.
-- =====================================================================

create or replace view public.v_inventory_status
with (security_invoker = true)   -- respeta el RLS de las tablas base (no corre como owner)
as
select
  p.id,
  p.sku,
  p.name,
  p.unit_of_measure,
  p.category_id,
  c.name                                  as category_name,
  p.min_stock,
  coalesce(b.quantity_on_hand, 0)         as quantity_on_hand,
  case
    when coalesce(b.quantity_on_hand, 0) <= 0           then 'sin_stock'
    when coalesce(b.quantity_on_hand, 0) <= p.min_stock then 'bajo'
    else 'normal'
  end                                     as status,
  p.is_active
from public.products p
join public.categories c on c.id = p.category_id
left join public.warehouses w on w.is_default
left join public.inventory_balances b
       on b.product_id = p.id and b.warehouse_id = w.id;

-- Las default privileges de este proyecto dan TRUNCATE/REFERENCES/... a anon y
-- authenticated sobre objetos nuevos: se limpian y se deja solo SELECT.
revoke all on public.v_inventory_status from public, anon, authenticated;
grant select on public.v_inventory_status to authenticated;

comment on view public.v_inventory_status is
  'Estado de inventario por producto en el almacén por defecto (sin_stock | bajo | normal).';
