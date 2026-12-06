-- =====================================================================
-- T-08 / MVP-05: al crear un producto se inicializa su saldo en 0 en el
-- almacén por defecto.
--
-- Por qué un trigger y no un INSERT desde el frontend: el rol `authenticated`
-- solo tiene SELECT sobre inventory_balances (la escritura es únicamente vía
-- RPC), así que el cliente no puede insertar el saldo inicial. El trigger es
-- atómico con el INSERT del producto y no depende del cliente.
-- Idempotente.
-- =====================================================================

create or replace function public.init_product_balance()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.inventory_balances (product_id, warehouse_id, quantity_on_hand)
  select new.id, w.id, 0
  from public.warehouses w
  where w.is_default
  on conflict (product_id, warehouse_id) do nothing;
  return new;
end;
$$;

revoke all on function public.init_product_balance() from public, anon, authenticated;

drop trigger if exists trg_products_init_balance on public.products;
create trigger trg_products_init_balance
  after insert on public.products
  for each row execute function public.init_product_balance();

-- Backfill: productos existentes sin fila de saldo en el almacén por defecto
insert into public.inventory_balances (product_id, warehouse_id, quantity_on_hand)
select p.id, w.id, 0
from public.products p
cross join public.warehouses w
where w.is_default
on conflict (product_id, warehouse_id) do nothing;
