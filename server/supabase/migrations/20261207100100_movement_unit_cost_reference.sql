-- =====================================================================
-- RPC register_inventory_movement: costo unitario y referencia
--
-- Cambios frente a la versión anterior:
--   * p_unit_cost      (opcional, solo ingreso / ajuste_positivo)
--   * p_reference_type (texto libre: factura, remisión, ticket, etc.)
--
-- La firma anterior se elimina para no dejar una sobrecarga ambigua.
-- `reference_id` no se toca: el cliente ya no lo envía.
-- =====================================================================

drop function if exists public.register_inventory_movement(
  bigint, text, numeric, date, bigint, text
);

create or replace function public.register_inventory_movement(
  p_product_id    bigint,
  p_type          text,
  p_quantity      numeric,
  p_movement_date date   default current_date,
  p_warehouse_id  bigint default null,
  p_observations  text   default null,
  p_unit_cost     numeric default null,
  p_reference_type text  default null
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

  if p_unit_cost is not null and p_unit_cost < 0 then
    raise exception 'VALIDATION' using detail = 'El costo unitario no puede ser negativo.';
  end if;

  if p_unit_cost is not null and p_type not in ('ingreso','ajuste_positivo') then
    raise exception 'VALIDATION'
      using detail = 'El costo unitario solo aplica a ingresos y ajustes positivos.';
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
    (product_id, warehouse_id, movement_type, quantity, unit_cost, reference_type,
     stock_after, observations, movement_date, created_at, created_by)
  values
    (p_product_id, v_wh, p_type, p_quantity, p_unit_cost,
     nullif(btrim(p_reference_type), ''),
     v_new, p_observations, v_ts, now(), v_user)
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
revoke all on function public.register_inventory_movement(
  bigint, text, numeric, date, bigint, text, numeric, text
) from public, anon;
grant execute on function public.register_inventory_movement(
  bigint, text, numeric, date, bigint, text, numeric, text
) to authenticated;
