-- ============================================================================
-- Taller Motor Norte — Verificación Transaccional SQL (Cierre Fase 0)
-- Archivo: supabase/verification/verify_fase0_atomica.sql
--
-- Instrucciones:
--   Ejecutar en el SQL Editor de Supabase DESPUÉS de aplicar:
--     1. supabase/migrations/001_fase0_seguridad_roles_auditoria.sql
--     2. supabase/migrations/002_fase0_auditoria_atomica.sql
--
-- Seguridad de la prueba:
--   Todo el bloque corre dentro de una transacción que finaliza con ROLLBACK;
--   por lo tanto NO deja datos residuales ni altera registros reales.
-- ============================================================================

begin;

do $$
declare
  v_admin_id uuid;
  v_cliente_a uuid;
  v_cliente_b uuid;
  v_vehiculo_id uuid;
  v_reparacion_id uuid;
  v_res jsonb;
  v_audit_count integer;
  v_estado_actual text;
  v_titular_actual uuid;
  v_config_valor jsonb;
begin
  -- 0. Obtener el usuario admin real de perfiles_usuarios
  select user_id into v_admin_id
  from public.perfiles_usuarios
  where rol = 'admin' and activo = true
  limit 1;

  if v_admin_id is null then
    raise exception 'PRECONDICION_FALLIDA: No existe un perfil admin activo en perfiles_usuarios.';
  end if;

  -- Crear datos temporales aislados (se revertirán con ROLLBACK al final)
  insert into public.clientes (nombre, celular)
  values ('Cliente Prueba A', '+573990000001')
  returning id into v_cliente_a;

  insert into public.vehiculos (cliente_id, placa, marca_modelo)
  values (v_cliente_a, 'TST901', 'Mazda 3 Prueba')
  returning id into v_vehiculo_id;

  insert into public.reparaciones (
    vehiculo_id, cliente_id, servicio, fecha_cita, franja_horaria, estado
  ) values (
    v_vehiculo_id, v_cliente_a, 'Revisión Pre-Técnico-Mecánica', date '2099-01-15', '08:00 a.m.', 'cita_pedida'
  )
  returning id into v_reparacion_id;

  -- --------------------------------------------------------------------------
  -- Prueba 1: rpc_admin_update_repair exitosa + registro en audit_logs
  -- --------------------------------------------------------------------------
  v_res := public.rpc_admin_update_repair(
    p_reparacion_id := v_reparacion_id,
    p_actor_user_id := v_admin_id,
    p_has_estado := true,
    p_estado := 'cotizacion_lista',
    p_has_nota_mecanico := true,
    p_nota_mecanico := 'Prueba atómica',
    p_has_cotizacion_monto_cop := true,
    p_cotizacion_monto_cop := 125000,
    p_motivo := 'Prueba exitosa 1'
  );

  select count(*) into v_audit_count
  from public.audit_logs
  where entidad = 'reparaciones'
    and registro_id = v_reparacion_id::text
    and accion = 'UPDATE_REPAIR';

  if v_audit_count <> 1 then
    raise exception 'PRUEBA_1_FALLIDA: Se esperaba 1 registro en audit_logs y hubo %.', v_audit_count;
  end if;

  -- --------------------------------------------------------------------------
  -- Prueba 2: rpc_admin_transfer_vehicle_ownership exitosa + registro en audit_logs
  -- --------------------------------------------------------------------------
  v_res := public.rpc_admin_transfer_vehicle_ownership(
    p_placa := 'TST901',
    p_nuevo_nombre := 'Cliente Prueba B',
    p_nuevo_celular := '+573990000002',
    p_motivo := 'Traspaso de prueba',
    p_actor_user_id := v_admin_id
  );

  select id into v_cliente_b from public.clientes where celular = '+573990000002';

  select count(*) into v_audit_count
  from public.audit_logs
  where entidad = 'vehiculos'
    and registro_id = v_vehiculo_id::text
    and accion = 'TRANSFER_VEHICLE_OWNERSHIP';

  if v_audit_count <> 1 then
    raise exception 'PRUEBA_2_FALLIDA: Se esperaba 1 registro de traspaso en audit_logs.';
  end if;

  -- --------------------------------------------------------------------------
  -- Prueba 3: rpc_admin_upsert_workshop_config exitosa + registro en audit_logs
  -- --------------------------------------------------------------------------
  v_res := public.rpc_admin_upsert_workshop_config(
    p_clave := 'prueba_atomica_tmp',
    p_valor := '{"ok": true}'::jsonb,
    p_has_descripcion := true,
    p_descripcion := 'Clave temporal',
    p_motivo := 'Prueba config',
    p_actor_user_id := v_admin_id
  );

  select count(*) into v_audit_count
  from public.audit_logs
  where entidad = 'configuracion_taller'
    and accion = 'UPDATE_WORKSHOP_CONFIG'
    and datos_nuevos->>'clave' = 'prueba_atomica_tmp';

  if v_audit_count <> 1 then
    raise exception 'PRUEBA_3_FALLIDA: Se esperaba 1 registro de config en audit_logs.';
  end if;

  -- --------------------------------------------------------------------------
  -- Prueba 4: Fallo forzado en audit_logs revierte cada una de las 3 RPCs
  -- --------------------------------------------------------------------------
  create or replace function public._tmp_fail_audit_insert()
  returns trigger
  language plpgsql
  as $f$
  begin
    raise exception 'FALLO_SIMULADO_AUDIT_LOGS';
  end;
  $f$;

  create trigger _trg_tmp_fail_audit_insert
    before insert on public.audit_logs
    for each row
    execute function public._tmp_fail_audit_insert();

  -- 4a) Fallo en rpc_admin_update_repair revierte estado en reparaciones
  begin
    perform public.rpc_admin_update_repair(
      p_reparacion_id := v_reparacion_id,
      p_actor_user_id := v_admin_id,
      p_has_estado := true,
      p_estado := 'entregado'
    );
    raise exception 'PRUEBA_4A_FALLIDA: Debió lanzar excepción por fallo de audit_logs.';
  exception
    when others then
      if sqlerrm not like '%FALLO_SIMULADO_AUDIT_LOGS%' then raise; end if;
  end;

  select estado into v_estado_actual from public.reparaciones where id = v_reparacion_id;
  if v_estado_actual <> 'cotizacion_lista' then
    raise exception 'PRUEBA_4A_ROLLBACK_FALLIDO: reparaciones quedó en % en vez de cotizacion_lista.', v_estado_actual;
  end if;

  -- 4b) Fallo en rpc_admin_transfer_vehicle_ownership revierte cliente_id en vehiculos
  begin
    perform public.rpc_admin_transfer_vehicle_ownership(
      p_placa := 'TST901',
      p_nuevo_nombre := 'Cliente Prueba C',
      p_nuevo_celular := '+573990000003',
      p_motivo := 'Debe revertirse',
      p_actor_user_id := v_admin_id
    );
    raise exception 'PRUEBA_4B_FALLIDA: Debió lanzar excepción por fallo de audit_logs.';
  exception
    when others then
      if sqlerrm not like '%FALLO_SIMULADO_AUDIT_LOGS%' then raise; end if;
  end;

  select cliente_id into v_titular_actual from public.vehiculos where id = v_vehiculo_id;
  if v_titular_actual <> v_cliente_b then
    raise exception 'PRUEBA_4B_ROLLBACK_FALLIDO: vehiculos.cliente_id no se revirtió.';
  end if;

  -- 4c) Fallo en rpc_admin_upsert_workshop_config revierte configuracion_taller
  begin
    perform public.rpc_admin_upsert_workshop_config(
      p_clave := 'prueba_atomica_tmp',
      p_valor := '{"ok": false}'::jsonb,
      p_actor_user_id := v_admin_id
    );
    raise exception 'PRUEBA_4C_FALLIDA: Debió lanzar excepción por fallo de audit_logs.';
  exception
    when others then
      if sqlerrm not like '%FALLO_SIMULADO_AUDIT_LOGS%' then raise; end if;
  end;

  select valor into v_config_valor from public.configuracion_taller where clave = 'prueba_atomica_tmp';
  if (v_config_valor->>'ok') <> 'true' then
    raise exception 'PRUEBA_4C_ROLLBACK_FALLIDO: configuracion_taller no se revirtió.';
  end if;

  drop trigger _trg_tmp_fail_audit_insert on public.audit_logs;
  drop function public._tmp_fail_audit_insert();

  -- --------------------------------------------------------------------------
  -- Prueba 5: anon y authenticated NO tienen EXECUTE sobre las RPCs
  -- --------------------------------------------------------------------------
  if has_function_privilege('anon', 'public.rpc_admin_update_repair(uuid, uuid, boolean, text, boolean, text, boolean, integer, boolean, text, text)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.rpc_admin_update_repair(uuid, uuid, boolean, text, boolean, text, boolean, integer, boolean, text, text)', 'EXECUTE')
     or has_function_privilege('anon', 'public.rpc_admin_transfer_vehicle_ownership(text, text, text, text, uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.rpc_admin_transfer_vehicle_ownership(text, text, text, text, uuid)', 'EXECUTE')
     or has_function_privilege('anon', 'public.rpc_admin_upsert_workshop_config(text, jsonb, boolean, text, text, uuid)', 'EXECUTE')
     or has_function_privilege('authenticated', 'public.rpc_admin_upsert_workshop_config(text, jsonb, boolean, text, text, uuid)', 'EXECUTE') then
    raise exception 'PRUEBA_5_FALLIDA: anon o authenticated tienen EXECUTE sobre alguna RPC.';
  end if;

  -- --------------------------------------------------------------------------
  -- Prueba 6: audit_logs sigue siendo inmutable (UPDATE / DELETE bloqueados)
  -- --------------------------------------------------------------------------
  begin
    update public.audit_logs set motivo = 'alterado' where registro_id = v_reparacion_id::text;
    raise exception 'PRUEBA_6A_FALLIDA: UPDATE en audit_logs debió fallar.';
  exception
    when others then
      if sqlerrm not like '%inmutable%' then raise; end if;
  end;

  begin
    delete from public.audit_logs where registro_id = v_reparacion_id::text;
    raise exception 'PRUEBA_6B_FALLIDA: DELETE en audit_logs debió fallar.';
  exception
    when others then
      if sqlerrm not like '%inmutable%' then raise; end if;
  end;

  raise notice 'TODAS LAS PRUEBAS TRANSACCIONALES DE FASE 0 PASARON CORRECTAMENTE.';
end;
$$;

rollback;
