-- ============================================================================
-- Taller Motor Norte — Migración Fase 0: Seguridad base, roles y auditoría
-- Archivo: supabase/migrations/001_fase0_seguridad_roles_auditoria.sql
--
-- Notas de seguridad:
-- - Idempotente y no destructiva: protege todos los datos existentes en
--   clientes, vehiculos y reparaciones.
-- - Asigna automáticamente el rol 'admin' al usuario administrativo actual
--   en auth.users sin alterar sus credenciales ni crear usuarios ficticios.
-- ============================================================================

create extension if not exists "pgcrypto";

-- Función genérica para actualizar updated_at
create or replace function public.set_updated_at_timestamp()
returns trigger
language plpgsql
as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

-- ----------------------------------------------------------------------------
-- 1. Tabla de roles de usuario (perfiles_usuarios)
-- ----------------------------------------------------------------------------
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

alter table public.perfiles_usuarios enable row level security;

-- Sin acceso público para anon
revoke all on table public.perfiles_usuarios from anon;

-- Un usuario autenticado solo puede leer su propio perfil (nunca modificar su rol)
drop policy if exists "perfiles_usuarios_select_own" on public.perfiles_usuarios;
create policy "perfiles_usuarios_select_own"
  on public.perfiles_usuarios
  for select
  to authenticated
  using (auth.uid() = user_id);

grant select on table public.perfiles_usuarios to authenticated;
grant select, insert, update, delete on table public.perfiles_usuarios to service_role;

-- Asignación automática del rol 'admin' al usuario administrativo existente en auth.users
insert into public.perfiles_usuarios (user_id, email, rol, activo)
select id, coalesce(email, ''), 'admin', true
from auth.users
order by created_at asc
limit 1
on conflict (user_id) do update
  set rol = 'admin',
      activo = true,
      email = excluded.email;

-- ----------------------------------------------------------------------------
-- 2. Bitácora de auditoría inmutable (audit_logs) - append-only
-- ----------------------------------------------------------------------------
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

-- Protección a nivel de base de datos contra UPDATE o DELETE (append-only)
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

alter table public.audit_logs enable row level security;

revoke all on table public.audit_logs from anon;
revoke all on table public.audit_logs from authenticated;

-- Solo lectura para usuarios con perfil admin activo (escritura únicamente vía service_role)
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

grant select on table public.audit_logs to authenticated;
grant select, insert on table public.audit_logs to service_role;

-- ----------------------------------------------------------------------------
-- 3. Configuración base del taller (configuracion_taller)
-- ----------------------------------------------------------------------------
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

alter table public.configuracion_taller enable row level security;

revoke all on table public.configuracion_taller from anon;
revoke all on table public.configuracion_taller from authenticated;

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

grant select on table public.configuracion_taller to authenticated;
grant select, insert, update, delete on table public.configuracion_taller to service_role;

-- Registro base inicial (no migra catálogo ni horarios en Fase 0)
insert into public.configuracion_taller (clave, valor, descripcion)
values (
  'taller_info',
  '{
    "nombre": "Taller Motor Norte",
    "ciudad": "Medellín",
    "barrio": "Barrio Colombia",
    "zona_horaria": "America/Bogota",
    "moneda": "COP"
  }'::jsonb,
  'Parámetros base generales del taller para futuras fases'
)
on conflict (clave) do nothing;

-- ----------------------------------------------------------------------------
-- 4. Refuerzo de privilegios existentes en tablas de negocio
-- ----------------------------------------------------------------------------
alter table public.clientes enable row level security;
alter table public.vehiculos enable row level security;
alter table public.reparaciones enable row level security;

grant usage on schema public to service_role;
grant select, insert, update, delete on table public.clientes to service_role;
grant select, insert, update, delete on table public.vehiculos to service_role;
grant select, insert, update, delete on table public.reparaciones to service_role;

-- ============================================================================
-- ROLLBACK MANUAL (solo si fuera necesario revertir la Fase 0)
-- ============================================================================
-- drop policy if exists "configuracion_taller_admin_select" on public.configuracion_taller;
-- drop trigger if exists trg_configuracion_taller_updated_at on public.configuracion_taller;
-- drop table if exists public.configuracion_taller;
--
-- drop policy if exists "audit_logs_admin_select" on public.audit_logs;
-- drop trigger if exists trg_audit_logs_immutable on public.audit_logs;
-- drop function if exists public.prevent_audit_logs_mutation();
-- drop table if exists public.audit_logs;
--
-- drop policy if exists "perfiles_usuarios_select_own" on public.perfiles_usuarios;
-- drop trigger if exists trg_perfiles_usuarios_updated_at on public.perfiles_usuarios;
-- drop table if exists public.perfiles_usuarios;
-- drop function if exists public.set_updated_at_timestamp();
