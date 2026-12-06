-- =====================================================================
-- T-23 / T-25: get_dashboard_kpis()
-- T-27 / T-29: get_movements_report(...)
--
-- Ambas son SECURITY INVOKER: corren con los permisos y el RLS del usuario que
-- las llama (solo `authenticated`). Idempotente.
--
-- Convención de fechas: la RPC register_inventory_movement guarda la fecha de
-- negocio a mediodía UTC. Por eso "el día" de un movimiento es
-- (movement_date AT TIME ZONE 'UTC')::date, y los rangos se arman contra
-- medianoche UTC de esas fechas de negocio (sin depender de la zona del
-- servidor ni de la del navegador).
-- =====================================================================

-- ---------------------------------------------------------------------
-- KPIs del dashboard en una sola llamada
-- p_today: fecha local del cliente (YYYY-MM-DD). Si es null, current_date.
-- ---------------------------------------------------------------------
create or replace function public.get_dashboard_kpis(p_today date default null)
returns jsonb
language sql
stable
security invoker
set search_path = public
as $$
  with today as (
    select coalesce(p_today, current_date) as d
  ),
  prod as (
    -- Solo productos activos, igual que getAlerts() en el frontend
    select
      count(*)                              as total_products,
      count(*) filter (where status = 'sin_stock') as out_of_stock,
      count(*) filter (where status = 'bajo')      as low_stock
    from public.v_inventory_status
    where is_active
  ),
  mov as (
    select
      count(*) as total_movements,
      count(*) filter (
        where m.movement_date >= (t.d::timestamp at time zone 'UTC')
          and m.movement_date <  ((t.d + 1)::timestamp at time zone 'UTC')
      ) as movements_today
    from public.inventory_movements m, today t
  )
  select jsonb_build_object(
    'total_products',   prod.total_products,
    'total_movements',  mov.total_movements,
    'movements_today',  mov.movements_today,
    'out_of_stock',     prod.out_of_stock,
    'low_stock',        prod.low_stock
  )
  from prod, mov;
$$;

revoke all on function public.get_dashboard_kpis(date) from public, anon;
grant execute on function public.get_dashboard_kpis(date) to authenticated;

-- ---------------------------------------------------------------------
-- Historial de movimientos paginado
--   p_from        fecha de negocio inicial (inclusive). Null = sin límite inferior.
--   p_to          fecha de negocio final (inclusive). Null = hoy + 1 día de
--                 tolerancia (misma tolerancia que la RPC de movimientos), así un
--                 movimiento de "hoy" nunca queda fuera por desfase de zona horaria.
--   p_type        ingreso | salida | ajuste_positivo | ajuste_negativo (null = todos)
--   p_product_id  filtra por producto exacto
--   p_search      filtra por SKU o nombre (ilike, parcial)
--   p_limit/offset paginación (limit acotado a 1..200)
-- total_count se repite en cada fila (count(*) over ()) para paginar con 1 consulta.
-- ---------------------------------------------------------------------
create or replace function public.get_movements_report(
  p_from        date    default null,
  p_to          date    default null,
  p_type        text    default null,
  p_product_id  bigint  default null,
  p_search      text    default null,
  p_limit       integer default 20,
  p_offset      integer default 0
)
returns table (
  id            bigint,
  folio         text,
  product_id    bigint,
  sku           varchar,
  product_name  varchar,
  movement_type text,
  quantity      numeric,
  stock_after   numeric,
  observations  text,
  movement_date timestamptz,
  business_date date,
  created_at    timestamptz,
  created_by    uuid,
  total_count   bigint
)
language sql
stable
security invoker
set search_path = public
as $$
  select
    m.id,
    m.folio,
    m.product_id,
    p.sku,
    p.name,
    m.movement_type,
    m.quantity,
    m.stock_after,
    m.observations,
    m.movement_date,
    (m.movement_date at time zone 'UTC')::date,
    m.created_at,
    m.created_by,
    count(*) over () as total_count
  from public.inventory_movements m
  join public.products p on p.id = m.product_id
  where (p_from is null or m.movement_date >= (p_from::timestamp at time zone 'UTC'))
    and m.movement_date < (coalesce(p_to, current_date + 1) + 1)::timestamp at time zone 'UTC'
    and (p_type is null or m.movement_type = p_type)
    and (p_product_id is null or m.product_id = p_product_id)
    and (
      nullif(btrim(p_search), '') is null
      or p.sku  ilike '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%'
      or p.name ilike '%' || replace(replace(replace(btrim(p_search), '\', '\\'), '%', '\%'), '_', '\_') || '%'
    )
  order by m.movement_date desc, m.id desc
  limit  greatest(1, least(coalesce(p_limit, 20), 200))
  offset greatest(0, coalesce(p_offset, 0));
$$;

revoke all on function public.get_movements_report(date, date, text, bigint, text, integer, integer) from public, anon;
grant execute on function public.get_movements_report(date, date, text, bigint, text, integer, integer) to authenticated;
