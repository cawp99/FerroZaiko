-- Prueba de humo de RLS / privilegios. No deja datos (termina en rollback).
begin;

do $$
declare
  v_user uuid := (select id from auth.users limit 1);
  v_cat  bigint;
  v_n    int;
begin
  if v_user is null then raise exception 'Crea primero el usuario operador'; end if;

  perform set_config('request.jwt.claims',
    json_build_object('sub', v_user, 'role', 'authenticated')::text, true);
  select id into v_cat from public.categories limit 1;

  -- 1. anon no puede leer nada
  set local role anon;
  begin
    perform 1 from public.products limit 1;
    raise exception 'FALLO: anon pudo leer products';
  exception when insufficient_privilege then null;
  end;
  begin
    perform 1 from public.inventory_movements limit 1;
    raise exception 'FALLO: anon pudo leer inventory_movements';
  exception when insufficient_privilege then null;
  end;
  reset role;

  -- 2. authenticated: lee todo
  set local role authenticated;
  select count(*) into v_n from public.products;
  assert v_n >= 8, 'authenticated debería ver >= 8 productos, ve ' || v_n;
  select count(*) into v_n from public.categories;
  assert v_n >= 4, 'authenticated debería ver >= 4 grupos';
  select count(*) into v_n from public.inventory_balances;
  assert v_n >= 8, 'authenticated debería ver los saldos';

  -- 3. authenticated: puede crear producto
  insert into public.products (sku, name, unit_of_measure, category_id, min_stock)
  values ('__RLS_TEST__', 'Test RLS', 'pieza', v_cat, 1);

  -- 4. authenticated: NO puede escribir directo en inventario
  begin
    insert into public.inventory_movements (product_id, movement_type, quantity)
    values (1, 'ingreso', 1);
    raise exception 'FALLO: authenticated insertó un movimiento directo';
  exception when insufficient_privilege then null;
  end;
  begin
    update public.inventory_balances set quantity_on_hand = 999;
    raise exception 'FALLO: authenticated modificó saldos directo';
  exception when insufficient_privilege then null;
  end;

  -- 5. authenticated: NO puede borrar productos ni tocar almacenes
  begin
    delete from public.products;
    raise exception 'FALLO: authenticated borró productos';
  exception when insufficient_privilege then null;
  end;
  begin
    insert into public.warehouses (code, name) values ('X', 'X');
    raise exception 'FALLO: authenticated creó un almacén';
  exception when insufficient_privilege then null;
  end;

  -- 6. La RPC sí funciona como authenticated
  perform public.register_inventory_movement(
    (select id from public.products where sku = 'TOR-0891'), 'ingreso', 1);

  reset role;
  raise notice '✅ RLS y privilegios correctos';
end $$;

rollback;
