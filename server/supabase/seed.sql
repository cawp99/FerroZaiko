-- =====================================================================
-- T-06: datos semilla de prueba (5 grupos, 1 almacén, 8 productos con stock)
-- Ejecutar DESPUÉS de crear el usuario operador en Authentication > Users.
-- Idempotente: se puede volver a correr sin duplicar datos.
-- =====================================================================
do $$
declare
  c_email constant text := 'operador@ferrozaiko.com';   -- ⚠️ CAMBIA por el email de tu usuario operador
  v_user  uuid;
  v_wh    bigint;
  v_pid   bigint;
  r       record;
begin
  select id into v_user from auth.users where email = c_email;
  if v_user is null then
    raise exception 'No existe el usuario %. Créalo en Authentication > Users (con Auto Confirm User).', c_email;
  end if;

  -- Almacén por defecto
  select id into v_wh from public.warehouses where is_default limit 1;
  if v_wh is null then
    insert into public.warehouses (code, name, is_active, is_default)
    values ('PRINCIPAL', 'Almacén principal', true, true) returning id into v_wh;
  end if;

  -- Grupos
  insert into public.categories (name) values
    ('Tornillería'), ('Plomería'), ('Pinturas'), ('Herramientas'), ('Construcción')
  on conflict (name) do nothing;

  -- Productos (mismos del seed del frontend)
  insert into public.products (sku, name, unit_of_measure, category_id, min_stock, is_active)
  select v.sku, v.name, v.unit, c.id, v.min_stock, true
  from (values
    ('CON-0115', 'Cemento Gris 50 kg',                  'bulto',  'Construcción', 20),
    ('FER-1042', 'Taladro Percutor 1/2" 650W',          'pieza',  'Herramientas',  6),
    ('PLM-0318', 'Llave de paso bronce 3/4"',           'pieza',  'Plomería',     12),
    ('TOR-0891', 'Tornillo Drywall #6 x 1" (Caja 1000)','caja',   'Tornillería',  10),
    ('PLM-0204', 'Tubo PVC Hidráulico 3/4" x 6m',       'tramo',  'Plomería',     20),
    ('FER-0520', 'Llave Stilson 14" Uso Rudo',          'pieza',  'Herramientas',  8),
    ('PNT-0412', 'Pintura Vinílica Blanco Mate 19L',    'cubeta', 'Pinturas',     10),
    ('ELE-2031', 'Extensión Eléctrica 10m Calibre 12',  'pieza',  'Herramientas',  6)
  ) as v(sku, name, unit, cat, min_stock)
  join public.categories c on c.name = v.cat
  on conflict (sku) do nothing;

  -- Saldo inicial en 0 para todos los productos (como hará T-08 al crear un producto)
  insert into public.inventory_balances (product_id, warehouse_id, quantity_on_hand)
  select p.id, v_wh, 0 from public.products p
  on conflict (product_id, warehouse_id) do nothing;

  -- Stock inicial usando la RPC real (genera movimientos auténticos).
  -- Solo si aún no hay ningún movimiento registrado.
  if not exists (select 1 from public.inventory_movements) then
    perform set_config('request.jwt.claims',
      json_build_object('sub', v_user, 'role', 'authenticated')::text, true);

    for r in
      select * from (values
        ('CON-0115', 'ingreso',          50, 'Inventario inicial'),
        ('CON-0115', 'ajuste_negativo',   5, 'Ajuste por merma'),      -- 45  → normal
        ('FER-1042', 'ingreso',          10, 'Inventario inicial'),
        ('FER-1042', 'salida',            6, 'Venta mostrador'),      --  4  → bajo
        -- PLM-0318: sin movimientos                                   --  0  → sin stock
        ('TOR-0891', 'ingreso',          30, 'Inventario inicial'),   -- 30  → normal
        ('PLM-0204', 'ingreso',          15, 'Inventario inicial'),   -- 15  → bajo
        ('FER-0520', 'ingreso',          30, 'Inventario inicial'),
        ('FER-0520', 'salida',            6, 'Venta mostrador'),      -- 24  → normal
        ('PNT-0412', 'ingreso',          18, 'Inventario inicial'),   -- 18  → normal
        ('ELE-2031', 'ingreso',           6, 'Inventario inicial')    --  6  → bajo (= mínimo)
      ) as m(sku, mtype, qty, obs)
    loop
      select id into v_pid from public.products where sku = r.sku;
      perform public.register_inventory_movement(v_pid, r.mtype, r.qty, current_date, null, r.obs);
    end loop;
  end if;

  raise notice '✅ Seed listo: % grupos, % productos, % movimientos',
    (select count(*) from public.categories),
    (select count(*) from public.products),
    (select count(*) from public.inventory_movements);
end $$;
