# Taller Motor Norte — Web Interactiva (Next.js App Router)

Aplicación web de producción para **Taller Motor Norte** (Barrio Colombia, Medellín, Antioquia), construida con **Next.js (App Router)**, **TypeScript**, **Tailwind CSS** y validación de API con **Zod**, siguiendo fielmente el sistema de diseño exportado de Google Stitch.

## Módulos implementados

- **Landing Principal (`/`)**: Barra superior sticky, hero con estado en vivo y métricas de confianza, catálogo de servicios con precios en `$ COP`, bloque de horario/ubicación en Barrio Colombia, mapa esquemático, reseñas de clientes y widget flotante de asistente IA.
- **Agendar Cita (`/agendar-cita`)**: Flujo interactivo en 3 pasos (Servicio -> Fecha y franja horaria en `America/Bogota` -> Datos del cliente y vehículo con placa `ABC 123`) y pantalla de confirmación con código de orden.
- **Seguir mi Carro (`/seguir-carro`)**: Buscador por placa + últimos 4 dígitos del celular, barra visual de 5 etapas (*Cita pedida -> En diagnóstico -> Cotización lista -> En reparación -> Listo para recoger*), nota del mecánico, desglose de cotización en COP y botón verde **Aprobar cotización** (habilitado únicamente en la etapa `cotizacion_lista`).
- **Rutas de API en servidor (`/api/*`)**:
  - `GET / POST /api/citas`
  - `POST /api/seguimiento`
  - `POST /api/aprobar-cotizacion`
  - `POST /api/chat`

## Datos de prueba (Fase 1 - Mock en servidor)

- **Vehículo en etapa de cotización lista:** Placa `ABC 123` · Últimos 4 dígitos `4567`
- **Vehículo listo para recoger:** Placa `KLM 456` · Últimos 4 dígitos `8899`

## Comandos

```bash
npm install
npm run dev
```

En Windows PowerShell (si está restringida la ejecución de scripts `.ps1`), usa `npm.cmd`:

```powershell
npm.cmd run dev
npm.cmd run typecheck
npm.cmd run build
```
