-- Esquema de producción para Taller Motor Norte (Medellín, Colombia)
-- Ejecutar en Supabase SQL Editor

create extension if not exists "pgcrypto";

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

-- Row Level Security (RLS): sin políticas públicas para anon.
-- Todo acceso público pasa por las rutas /api/... en Next.js usando SUPABASE_SERVICE_ROLE_KEY.
alter table public.clientes enable row level security;
alter table public.vehiculos enable row level security;
alter table public.reparaciones enable row level security;

-- Permisos explícitos para service_role (usado únicamente en el servidor)
grant usage on schema public to service_role;
grant select, insert, update, delete on table public.clientes to service_role;
grant select, insert, update, delete on table public.vehiculos to service_role;
grant select, insert, update, delete on table public.reparaciones to service_role;
