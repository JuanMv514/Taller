-- ============================================================================
-- Taller Motor Norte — Migración 002: Atomicidad de Operaciones y Auditoría
-- Archivo: supabase/migrations/002_fase0_auditoria_atomica.sql
--
-- Prerrequisito: 001_fase0_seguridad_roles_auditoria.sql ya aplicada.
-- No modifica 001 ni datos existentes.
--
-- Objetivo:
--   Ejecutar en una única transacción PostgreSQL cada operación crítica de
--   administración junto con su inserción obligatoria en public.audit_logs:
--     1. rpc_admin_update_repair
--     2. rpc_admin_transfer_vehicle_ownership
--     3. rpc_admin_upsert_workshop_config
--
-- Seguridad:
--   - SECURITY DEFINER con SET search_path = public, pg_temp
--   - Validación interna del actor en public.perfiles_usuarios (rol='admin', activo=true)
--   - REVOKE ALL FROM PUBLIC, anon, authenticated
--   - GRANT EXECUTE únicamente a service_role
-- ============================================================================

-- ----------------------------------------------------------------------------
-- Helper interno: valida que p_actor_user_id corresponda a un admin activo
-- ----------------------------------------------------------------------------
create or replace function public.assert_active_admin_actor(p_actor_user_id uuid)
returns table(email text, rol text)
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_email text;
  v_rol text;
  v_activo boolean;
begin
  if p_actor_user_id is null then
    raise exception 'FORBIDDEN: actor administrativo requerido.' using errcode = '42501';
  end if;

  select p.email, p.rol, p.activo
    into v_email, v_rol, v_activo
  from public.perfiles_usuarios p
  where p.user_id = p_actor_user_id;

  if not found or v_activo is not true or v_rol <> 'admin' then
    raise exception 'FORBIDDEN: el usuario % no posee rol admin activo.', p_actor_user_id
      using errcode = '42501';
  end if;

  return query select v_email, v_rol;
end;
$$;

revoke all on function public.assert_active_admin_actor(uuid) from public, anon, authenticated;
grant execute on function public.assert_active_admin_actor(uuid) to service_role;

-- ----------------------------------------------------------------------------
-- 1. RPC atómica: Actualizar reparación + registrar audit_logs
-- ----------------------------------------------------------------------------
create or replace function public.rpc_admin_update_repair(
  p_reparacion_id uuid,
  p_actor_user_id uuid,
  p_has_estado boolean default false,
  p_estado text default null,
  p_has_nota_mecanico boolean default false,
  p_nota_mecanico text default null,
  p_has_cotizacion_monto_cop boolean default false,
  p_cotizacion_monto_cop integer default null,
  p_has_cotizacion_detalle boolean default false,
  p_cotizacion_detalle text default null,
  p_motivo text default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_email text;
  v_actor_rol text;
  v_prev public.reparaciones%rowtype;
  v_next public.reparaciones%rowtype;
  v_cliente jsonb;
  v_vehiculo jsonb;
  v_motivo text;
begin
  select a.email, a.rol
    into v_actor_email, v_actor_rol
  from public.assert_active_admin_actor(p_actor_user_id) a;

  select *
    into v_prev
  from public.reparaciones r
  where r.id = p_reparacion_id
  for update;

  if not found then
    raise exception 'NOT_FOUND: Orden de reparación no encontrada.' using errcode = 'P0002';
  end if;

  update public.reparaciones
     set estado = case when p_has_estado then p_estado else estado end,
         nota_mecanico = case when p_has_nota_mecanico then p_nota_mecanico else nota_mecanico end,
         cotizacion_monto_cop = case
           when p_has_cotizacion_monto_cop then p_cotizacion_monto_cop
           else cotizacion_monto_cop
         end,
         cotizacion_detalle = case
           when p_has_cotizacion_detalle then p_cotizacion_detalle
           else cotizacion_detalle
         end
   where id = p_reparacion_id
  returning * into v_next;

  v_motivo := nullif(btrim(coalesce(p_motivo, '')), '');

  insert into public.audit_logs (
    actor_user_id,
    actor_email,
    actor_rol,
    entidad,
    registro_id,
    accion,
    datos_anteriores,
    datos_nuevos,
    motivo
  ) values (
    p_actor_user_id,
    v_actor_email,
    v_actor_rol,
    'reparaciones',
    p_reparacion_id::text,
    'UPDATE_REPAIR',
    jsonb_build_object(
      'estado', v_prev.estado,
      'nota_mecanico', v_prev.nota_mecanico,
      'cotizacion_monto_cop', v_prev.cotizacion_monto_cop,
      'cotizacion_detalle', v_prev.cotizacion_detalle
    ),
    jsonb_build_object(
      'estado', v_next.estado,
      'nota_mecanico', v_next.nota_mecanico,
      'cotizacion_monto_cop', v_next.cotizacion_monto_cop,
      'cotizacion_detalle', v_next.cotizacion_detalle
    ),
    v_motivo
  );

  select jsonb_build_object('id', c.id, 'nombre', c.nombre, 'celular', c.celular)
    into v_cliente
  from public.clientes c
  where c.id = v_next.cliente_id;

  select jsonb_build_object('id', v.id, 'placa', v.placa, 'marca_modelo', v.marca_modelo)
    into v_vehiculo
  from public.vehiculos v
  where v.id = v_next.vehiculo_id;

  if v_cliente is null or v_vehiculo is null then
    raise exception 'INTERNAL: Error al leer los datos asociados de cliente y vehículo.'
      using errcode = 'XX000';
  end if;

  return jsonb_build_object(
    'id', v_next.id,
    'servicio', v_next.servicio,
    'descripcion_averia', v_next.descripcion_averia,
    'fecha_cita', v_next.fecha_cita,
    'franja_horaria', v_next.franja_horaria,
    'estado', v_next.estado,
    'nota_mecanico', v_next.nota_mecanico,
    'cotizacion_monto_cop', v_next.cotizacion_monto_cop,
    'cotizacion_detalle', v_next.cotizacion_detalle,
    'cotizacion_aprobada_at', v_next.cotizacion_aprobada_at,
    'created_at', v_next.created_at,
    'updated_at', v_next.updated_at,
    'clientes', v_cliente,
    'vehiculos', v_vehiculo
  );
end;
$$;

revoke all on function public.rpc_admin_update_repair(
  uuid, uuid, boolean, text, boolean, text, boolean, integer, boolean, text, text
) from public, anon, authenticated;

grant execute on function public.rpc_admin_update_repair(
  uuid, uuid, boolean, text, boolean, text, boolean, integer, boolean, text, text
) to service_role;

-- ----------------------------------------------------------------------------
-- 2. RPC atómica: Traspaso de titularidad de vehículo + registrar audit_logs
-- ----------------------------------------------------------------------------
create or replace function public.rpc_admin_transfer_vehicle_ownership(
  p_placa text,
  p_nuevo_nombre text,
  p_nuevo_celular text,
  p_motivo text,
  p_actor_user_id uuid
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_email text;
  v_actor_rol text;
  v_compact_plate text;
  v_clean_name text;
  v_clean_phone text;
  v_clean_motivo text;
  v_vehiculo public.vehiculos%rowtype;
  v_prev_owner public.clientes%rowtype;
  v_target_client public.clientes%rowtype;
  v_new_client_id uuid;
  v_new_client_name text;
begin
  select a.email, a.rol
    into v_actor_email, v_actor_rol
  from public.assert_active_admin_actor(p_actor_user_id) a;

  v_compact_plate := upper(regexp_replace(coalesce(p_placa, ''), '[^A-Za-z0-9]', '', 'g'));
  v_clean_name := btrim(coalesce(p_nuevo_nombre, ''));
  v_clean_phone := btrim(coalesce(p_nuevo_celular, ''));
  v_clean_motivo := btrim(coalesce(p_motivo, ''));

  if char_length(v_clean_motivo) < 5 then
    raise exception 'VALIDATION: El motivo del traspaso es obligatorio (mínimo 5 caracteres).'
      using errcode = '22023';
  end if;

  if char_length(v_clean_name) < 3 then
    raise exception 'VALIDATION: El nombre del nuevo titular es obligatorio.'
      using errcode = '22023';
  end if;

  if v_clean_phone !~ '^\+573[0-9]{9}$' then
    raise exception 'VALIDATION: El celular debe estar normalizado en formato +573XXXXXXXXX.'
      using errcode = '22023';
  end if;

  select *
    into v_vehiculo
  from public.vehiculos v
  where v.placa = v_compact_plate
  for update;

  if not found then
    raise exception 'NOT_FOUND: No existe un vehículo registrado con la placa %.', v_compact_plate
      using errcode = 'P0002';
  end if;

  select *
    into v_prev_owner
  from public.clientes c
  where c.id = v_vehiculo.cliente_id;

  if found and v_prev_owner.celular = v_clean_phone then
    raise exception 'CONFLICT: El vehículo ya pertenece a ese número de celular.'
      using errcode = '23505';
  end if;

  select *
    into v_target_client
  from public.clientes c
  where c.celular = v_clean_phone
  for update;

  if found then
    v_new_client_id := v_target_client.id;
    v_new_client_name := v_clean_name;
    if v_target_client.nombre <> v_clean_name then
      update public.clientes
         set nombre = v_clean_name
       where id = v_new_client_id;
    end if;
  else
    insert into public.clientes (nombre, celular)
    values (v_clean_name, v_clean_phone)
    returning id, nombre into v_new_client_id, v_new_client_name;
  end if;

  -- Actualiza únicamente vehiculos.cliente_id (preserva el historial en reparaciones)
  update public.vehiculos
     set cliente_id = v_new_client_id
   where id = v_vehiculo.id;

  insert into public.audit_logs (
    actor_user_id,
    actor_email,
    actor_rol,
    entidad,
    registro_id,
    accion,
    datos_anteriores,
    datos_nuevos,
    motivo
  ) values (
    p_actor_user_id,
    v_actor_email,
    v_actor_rol,
    'vehiculos',
    v_vehiculo.id::text,
    'TRANSFER_VEHICLE_OWNERSHIP',
    jsonb_build_object(
      'placa', v_vehiculo.placa,
      'marca_modelo', v_vehiculo.marca_modelo,
      'cliente_id', v_vehiculo.cliente_id,
      'cliente_nombre', v_prev_owner.nombre,
      'cliente_celular', v_prev_owner.celular
    ),
    jsonb_build_object(
      'placa', v_vehiculo.placa,
      'marca_modelo', v_vehiculo.marca_modelo,
      'cliente_id', v_new_client_id,
      'cliente_nombre', v_new_client_name,
      'cliente_celular', v_clean_phone
    ),
    v_clean_motivo
  );

  return jsonb_build_object(
    'vehiculo_id', v_vehiculo.id,
    'placa', v_vehiculo.placa,
    'nuevo_titular', jsonb_build_object(
      'id', v_new_client_id,
      'nombre', v_new_client_name,
      'celular', v_clean_phone
    )
  );
end;
$$;

revoke all on function public.rpc_admin_transfer_vehicle_ownership(
  text, text, text, text, uuid
) from public, anon, authenticated;

grant execute on function public.rpc_admin_transfer_vehicle_ownership(
  text, text, text, text, uuid
) to service_role;

-- ----------------------------------------------------------------------------
-- 3. RPC atómica: Guardar configuración del taller + registrar audit_logs
-- ----------------------------------------------------------------------------
create or replace function public.rpc_admin_upsert_workshop_config(
  p_clave text,
  p_valor jsonb,
  p_has_descripcion boolean default false,
  p_descripcion text default null,
  p_motivo text default null,
  p_actor_user_id uuid default null
)
returns jsonb
language plpgsql
security definer
set search_path = public, pg_temp
as $$
declare
  v_actor_email text;
  v_actor_rol text;
  v_prev public.configuracion_taller%rowtype;
  v_prev_found boolean := false;
  v_next public.configuracion_taller%rowtype;
  v_clean_clave text;
  v_motivo text;
begin
  select a.email, a.rol
    into v_actor_email, v_actor_rol
  from public.assert_active_admin_actor(p_actor_user_id) a;

  v_clean_clave := btrim(coalesce(p_clave, ''));
  if v_clean_clave !~ '^[a-z0-9_]{2,60}$' then
    raise exception 'VALIDATION: Clave de configuración inválida.' using errcode = '22023';
  end if;

  if p_valor is null or jsonb_typeof(p_valor) <> 'object' then
    raise exception 'VALIDATION: El valor de configuración debe ser un objeto JSON.'
      using errcode = '22023';
  end if;

  select *
    into v_prev
  from public.configuracion_taller ct
  where ct.clave = v_clean_clave
  for update;

  v_prev_found := found;

  insert into public.configuracion_taller (clave, valor, descripcion, updated_by)
  values (
    v_clean_clave,
    p_valor,
    case
      when p_has_descripcion then p_descripcion
      when v_prev_found then v_prev.descripcion
      else null
    end,
    p_actor_user_id
  )
  on conflict (clave) do update
    set valor = excluded.valor,
        descripcion = case
          when p_has_descripcion then excluded.descripcion
          else public.configuracion_taller.descripcion
        end,
        updated_by = excluded.updated_by
  returning * into v_next;

  v_motivo := nullif(btrim(coalesce(p_motivo, '')), '');

  insert into public.audit_logs (
    actor_user_id,
    actor_email,
    actor_rol,
    entidad,
    registro_id,
    accion,
    datos_anteriores,
    datos_nuevos,
    motivo
  ) values (
    p_actor_user_id,
    v_actor_email,
    v_actor_rol,
    'configuracion_taller',
    v_next.id::text,
    'UPDATE_WORKSHOP_CONFIG',
    case
      when v_prev_found then jsonb_build_object('clave', v_prev.clave, 'valor', v_prev.valor)
      else null
    end,
    jsonb_build_object('clave', v_next.clave, 'valor', v_next.valor),
    v_motivo
  );

  return jsonb_build_object(
    'id', v_next.id,
    'clave', v_next.clave,
    'valor', v_next.valor,
    'descripcion', v_next.descripcion,
    'updated_at', v_next.updated_at
  );
end;
$$;

revoke all on function public.rpc_admin_upsert_workshop_config(
  text, jsonb, boolean, text, text, uuid
) from public, anon, authenticated;

grant execute on function public.rpc_admin_upsert_workshop_config(
  text, jsonb, boolean, text, text, uuid
) to service_role;

-- ============================================================================
-- ROLLBACK MANUAL (solo si fuera necesario revertir la migración 002)
-- ============================================================================
-- drop function if exists public.rpc_admin_upsert_workshop_config(text, jsonb, boolean, text, text, uuid);
-- drop function if exists public.rpc_admin_transfer_vehicle_ownership(text, text, text, text, uuid);
-- drop function if exists public.rpc_admin_update_repair(uuid, uuid, boolean, text, boolean, text, boolean, integer, boolean, text, text);
-- drop function if exists public.assert_active_admin_actor(uuid);
