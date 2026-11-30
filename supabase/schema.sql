-- Esquema de producción para Taller Motor Norte (Medellín, Colombia)
-- Sincronizado con:
--   - supabase/migrations/001_fase0_seguridad_roles_auditoria.sql
--   - supabase/migrations/002_fase0_auditoria_atomica.sql

create extension if not exists "pgcrypto";

create or replace function public.set_updated_at_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- 1. Clientes
create table if not exists public.clientes (
  id uuid primary key default gen_random_uuid(),
  nombre text not null,
  celular text not null unique,
  created_at timestamptz not null default now()
);

-- 2. Vehículos (placa en mayúsculas sin espacios, ej. "ABC123")
create table if not exists public.vehiculos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  placa text not null unique,
  marca_modelo text not null,
  created_at timestamptz not null default now(),
  constraint vehiculos_placa_sin_espacios check (
    placa = upper(regexp_replace(placa, '\s+', '', 'g'))
    and placa ~ '^[A-Z0-9]{5,7}$'
  )
);

-- 3. Reparaciones / Citas
create table if not exists public.reparaciones (
  id uuid primary key default gen_random_uuid(),
  vehiculo_id uuid not null references public.vehiculos(id) on delete cascade,
  cliente_id uuid not null references public.clientes(id) on delete cascade,
  servicio text not null,
  descripcion_averia text,
  fecha_cita date not null,
  franja_horaria text not null,
  estado text not null default 'cita_pedida' check (
    estado in (
      'cita_pedida',
      'en_diagnostico',
      'cotizacion_lista',
      'en_reparacion',
      'listo_para_recoger',
      'entregado'
    )
  ),
  nota_mecanico text,
  cotizacion_monto_cop integer check (cotizacion_monto_cop is null or cotizacion_monto_cop >= 0),
  cotizacion_detalle text,
  cotizacion_aprobada_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- Evita reservas duplicadas en la misma fecha y franja horaria
create unique index if not exists reparaciones_fecha_franja_unique
  on public.reparaciones (fecha_cita, franja_horaria);

create index if not exists reparaciones_vehiculo_created_idx
  on public.reparaciones (vehiculo_id, created_at desc);

create index if not exists reparaciones_estado_idx
  on public.reparaciones (estado);

-- Actualización automática de updated_at
create or replace function public.set_reparaciones_updated_at()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists trg_reparaciones_updated_at on public.reparaciones;
create trigger trg_reparaciones_updated_at
  before update on public.reparaciones
  for each row
  execute function public.set_reparaciones_updated_at();

-- 4. Perfiles y roles de usuario (Fase 0)
create table if not exists public.perfiles_usuarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid not null unique references auth.users(id) on delete cascade,
  email text not null,
  rol text not null default 'cliente' check (rol in ('admin', 'cliente')),
  activo boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists perfiles_usuarios_rol_idx
  on public.perfiles_usuarios (rol);

drop trigger if exists trg_perfiles_usuarios_updated_at on public.perfiles_usuarios;
create trigger trg_perfiles_usuarios_updated_at
  before update on public.perfiles_usuarios
  for each row
  execute function public.set_updated_at_timestamp();

-- 5. Bitácora de auditoría inmutable (Fase 0)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  actor_user_id uuid references auth.users(id) on delete set null,
  actor_email text not null,
  actor_rol text not null check (actor_rol in ('admin', 'cliente', 'system')),
  entidad text not null,
  registro_id text not null,
  accion text not null,
  datos_anteriores jsonb,
  datos_nuevos jsonb,
  motivo text,
  created_at timestamptz not null default now()
);

create index if not exists audit_logs_entidad_registro_idx
  on public.audit_logs (entidad, registro_id, created_at desc);

create index if not exists audit_logs_created_idx
  on public.audit_logs (created_at desc);

create or replace function public.prevent_audit_logs_mutation()
returns trigger
language plpgsql
as $$
begin
  raise exception 'La tabla audit_logs es inmutable (append-only): no se permite %.', tg_op;
end;
$$;

drop trigger if exists trg_audit_logs_immutable on public.audit_logs;
create trigger trg_audit_logs_immutable
  before update or delete on public.audit_logs
  for each row
  execute function public.prevent_audit_logs_mutation();

-- 6. Configuración base del taller (Fase 0)
create table if not exists public.configuracion_taller (
  id uuid primary key default gen_random_uuid(),
  clave text not null unique,
  valor jsonb not null,
  descripcion text,
  updated_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

drop trigger if exists trg_configuracion_taller_updated_at on public.configuracion_taller;
create trigger trg_configuracion_taller_updated_at
  before update on public.configuracion_taller
  for each row
  execute function public.set_updated_at_timestamp();

-- Row Level Security (RLS)
alter table public.clientes enable row level security;
alter table public.vehiculos enable row level security;
alter table public.reparaciones enable row level security;
alter table public.perfiles_usuarios enable row level security;
alter table public.audit_logs enable row level security;
alter table public.configuracion_taller enable row level security;

revoke all on table public.perfiles_usuarios from anon;
revoke all on table public.audit_logs from anon;
revoke all on table public.audit_logs from authenticated;
revoke all on table public.configuracion_taller from anon;
revoke all on table public.configuracion_taller from authenticated;

drop policy if exists "perfiles_usuarios_select_own" on public.perfiles_usuarios;
create policy "perfiles_usuarios_select_own"
  on public.perfiles_usuarios
  for select
  to authenticated
  using (auth.uid() = user_id);

drop policy if exists "audit_logs_admin_select" on public.audit_logs;
create policy "audit_logs_admin_select"
  on public.audit_logs
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.perfiles_usuarios p
      where p.user_id = auth.uid()
        and p.rol = 'admin'
        and p.activo = true
    )
  );

drop policy if exists "configuracion_taller_admin_select" on public.configuracion_taller;
create policy "configuracion_taller_admin_select"
  on public.configuracion_taller
  for select
  to authenticated
  using (
    exists (
      select 1
      from public.perfiles_usuarios p
      where p.user_id = auth.uid()
        and p.rol = 'admin'
        and p.activo = true
    )
  );

-- Permisos explícitos para service_role (usado únicamente en el servidor)
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.clientes to service_role;
grant select, insert, update, delete on table public.vehiculos to service_role;
grant select, insert, update, delete on table public.reparaciones to service_role;
grant select, insert, update, delete on table public.perfiles_usuarios to service_role;
grant select, insert on table public.audit_logs to service_role;
grant select, insert, update, delete on table public.configuracion_taller to service_role;
grant select on table public.perfiles_usuarios to authenticated;
grant select on table public.audit_logs to authenticated;
grant select on table public.configuracion_taller to authenticated;

-- 7. Funciones RPC atómicas de Fase 0 (ver 002_fase0_auditoria_atomica.sql)
--   * public.assert_active_admin_actor(uuid)
--   * public.rpc_admin_update_repair(...)
--   * public.rpc_admin_transfer_vehicle_ownership(...)
--   * public.rpc_admin_upsert_workshop_config(...)
-- Ejecución revocada a PUBLIC, anon y authenticated; otorgada solo a service_role.
