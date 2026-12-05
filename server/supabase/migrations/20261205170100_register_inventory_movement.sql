-- =====================================================================
-- T-04 (parte 2): RPC transaccional register_inventory_movement
-- =====================================================================

create or replace function public.register_inventory_movement(
  p_product_id    bigint,
  p_type          text,
  p_quantity      numeric,
  p_movement_date date   default current_date,
  p_warehouse_id  bigint default null,
  p_observations  text   default null
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user      uuid := auth.uid();
  v_date      date := coalesce(p_movement_date, current_date);
  v_ts        timestamptz;
  v_product   public.products%rowtype;
  v_wh        bigint;
  v_current   numeric;
  v_new       numeric;
  v_movement  public.inventory_movements%rowtype;
  v_status    text;
begin
  -- 1. Autenticación (el usuario sale del JWT, nunca de un parámetro)
  if v_user is null then
    raise exception 'UNAUTHENTICATED' using detail = 'Debes iniciar sesión.';
  end if;

  -- 2. Validaciones de entrada
  if coalesce(p_type, '') not in ('ingreso','salida','ajuste_positivo','ajuste_negativo') then
    raise exception 'VALIDATION' using detail = 'Tipo de movimiento inválido.';
  end if;

  if p_quantity is null or p_quantity <= 0 then
    raise exception 'VALIDATION' using detail = 'La cantidad debe ser mayor que 0.';
  end if;

  -- Tolerancia de 1 día por zona horaria (el servidor trabaja en UTC)
  if v_date > current_date + 1 then
    raise exception 'VALIDATION' using detail = 'La fecha del movimiento no puede ser futura.';
  end if;

  -- Fecha de negocio guardada a mediodía UTC: cae en el mismo día calendario
  -- en cualquier zona horaria de América (evita corrimientos de día).
  v_ts := (v_date::timestamp + interval '12 hours') at time zone 'UTC';

  -- 3. Producto
  select * into v_product from public.products where id = p_product_id;
  if not found then
    raise exception 'NOT_FOUND' using detail = 'El producto no existe.';
  end if;
  if v_product.is_active is false then
    raise exception 'INACTIVE_PRODUCT' using detail = 'El producto está inactivo.';
  end if;

  -- 4. Almacén (por defecto, el marcado is_default)
  v_wh := coalesce(p_warehouse_id, (select id from public.warehouses where is_default limit 1));
  if v_wh is null
     or not exists (select 1 from public.warehouses where id = v_wh and is_active is not false) then
    raise exception 'NOT_FOUND' using detail = 'Almacén no encontrado o inactivo.';
  end if;

  -- 5. Asegurar fila de saldo y BLOQUEARLA (evita carreras entre salidas simultáneas)
  insert into public.inventory_balances (product_id, warehouse_id, quantity_on_hand)
  values (p_product_id, v_wh, 0)
  on conflict (product_id, warehouse_id) do nothing;

  select coalesce(quantity_on_hand, 0) into v_current
  from public.inventory_balances
  where product_id = p_product_id and warehouse_id = v_wh
  for update;

  -- 6. Nuevo saldo y validación stock >= 0
  v_new := v_current + case when p_type in ('ingreso','ajuste_positivo')
                            then p_quantity else -p_quantity end;

  if v_new < 0 then
    raise exception 'INSUFFICIENT_STOCK'
      using detail = format('Stock disponible: %s, cantidad solicitada: %s', v_current, p_quantity);
  end if;

  -- 7. Movimiento + saldo en la misma transacción (atómico)
  insert into public.inventory_movements
    (product_id, warehouse_id, movement_type, quantity, stock_after,
     observations, movement_date, created_at, created_by)
  values
    (p_product_id, v_wh, p_type, p_quantity, v_new,
     p_observations, v_ts, now(), v_user)
  returning * into v_movement;

  update public.inventory_balances
     set quantity_on_hand = v_new, updated_at = now()
   where product_id = p_product_id and warehouse_id = v_wh;

  -- 8. Estado (mismas reglas del frontend)
  v_status := case
    when v_new <= 0                                then 'sin_stock'
    when v_new <= coalesce(v_product.min_stock, 0) then 'bajo'
    else 'normal'
  end;

  return jsonb_build_object(
    'movement', to_jsonb(v_movement),
    'stock',    v_new,
    'status',   v_status
  );
end;
$$;

-- Solo usuarios autenticados pueden ejecutarla (nunca anon / PUBLIC)
revoke all on function public.register_inventory_movement(bigint, text, numeric, date, bigint, text)
  from public, anon;
grant execute on function public.register_inventory_movement(bigint, text, numeric, date, bigint, text)
  to authenticated;

-- ---------------------------------------------------------------------
-- Seguridad de tablas: lectura para autenticados, escritura SOLO vía RPC
-- ---------------------------------------------------------------------
alter table public.inventory_balances  enable row level security;
alter table public.inventory_movements enable row level security;

-- Quitar privilegios sobrantes (TRUNCATE, REFERENCES, etc.) y dar solo SELECT
revoke all on table public.inventory_balances, public.inventory_movements from anon, authenticated;
grant select on table public.inventory_balances, public.inventory_movements to authenticated;

drop policy if exists "balances_select_authenticated"  on public.inventory_balances;
drop policy if exists "movements_select_authenticated" on public.inventory_movements;

create policy "balances_select_authenticated" on public.inventory_balances
  for select to authenticated using (true);
create policy "movements_select_authenticated" on public.inventory_movements
  for select to authenticated using (true);
-- Sin políticas de INSERT/UPDATE/DELETE → el cliente no puede escribir directo.
