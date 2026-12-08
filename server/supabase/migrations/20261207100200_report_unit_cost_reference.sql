-- =====================================================================
-- get_movements_report: devolver unit_cost y reference_type
--
-- Cambia el tipo de retorno, por eso se elimina y se recrea la función.
-- El resto de filtros, orden y paginación se mantienen igual.
-- =====================================================================

drop function if exists public.get_movements_report(
  date, date, text, bigint, text, integer, integer
);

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
  unit_cost     numeric,
  reference_type varchar,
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
    m.unit_cost,
    m.reference_type,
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

revoke all on function public.get_movements_report(
  date, date, text, bigint, text, integer, integer
) from public, anon;
grant execute on function public.get_movements_report(
  date, date, text, bigint, text, integer, integer
) to authenticated;
