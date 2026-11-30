---
name: "Taller Motor Norte"
description: "Sistema de diseño claro, honesto y técnico para un taller mecánico de confianza con seguimiento en directo y reserva online."
---

## Overview

**Taller Motor Norte** (Barrio Colombia, Medellín, Antioquia) proyecta transparencia, oficio mecánico y cercanía sin artificios. La interfaz combina un fondo claro cálido (`#F8F9FA`) y tipografía carbón (`#111827`) de alta legibilidad con acentos ámbar técnicos (`#F59E0B`) para las acciones principales y verde esmeralda (`#10B981`) para estados completados y disponibilidad real. El estilo visual es limpio, estructurado y directo: tarjetas blancas bien delimitadas, jerarquía clara de precios e importes en números tabulares, y cero ruido decorativo.

## Colors

La paleta prioriza la legibilidad bajo luz natural (móvil en calle o taller) y la claridad semántica de los estados de reparación.

- **Primary (`#F59E0B`):** Ámbar técnico para botones de acción principal (*Pedir cita*, *Confirmar reserva*) con texto carbón (`#111827`) de alto contraste.
- **Success (`#10B981`):** Verde esmeralda reservado exclusivamente para disponibilidad de horarios, pasos completados y la aprobación de presupuestos.
- **Light Surfaces (`#F8F9FA` / `#FFFFFF`):** Fondo cálido general sobre el que destacan tarjetas blancas con bordes sutiles.

```yaml
colors:
  primary: "#F59E0B"
  on-primary: "#111827"
  primary-container: "#FFEEDE"
  on-primary-container: "#2A1700"
  success: "#10B981"
  on-success: "#002113"
  success-container: "#BEFFDB"
  on-success-container: "#003824"
  error: "#BA1A1A"
  on-error: "#FFFFFF"
  error-container: "#FFDAD6"
  on-error-container: "#410002"
  light:
    surface: "#F8F9FA"
    on-surface: "#111827"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F4F6"
    surface-container: "#E5E7EB"
    surface-container-high: "#D1D5DB"
    on-surface-variant: "#404758"
    outline: "#707789"
    outline-variant: "#D1D5DB"
    secondary: "#111827"
    on-secondary: "#FFFFFF"
    secondary-container: "#E5E7EB"
    on-secondary-container: "#111827"
```

## Typography

Tipografía limpia y técnica: **Archivo** aporta solidez geométrica en titulares, **Lato** garantiza lectura cómoda en descripciones y formularios, y **Source Code Pro** se utiliza con `tabular-nums` para matrículas, códigos de cita, horarios e importes desglosados.

```yaml
typography:
  display-lg:
    fontFamily: "Archivo"
    fontSize: 44px
    fontWeight: 700
    lineHeight: 50px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Archivo"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Archivo"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 38px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Archivo"
    fontSize: 24px
    fontWeight: 700
    lineHeight: 30px
    letterSpacing: 0px
  headline-sm:
    fontFamily: "Archivo"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 26px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Archivo"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 700
    lineHeight: 22px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Lato"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 21px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Lato"
    fontSize: 14px
    fontWeight: 700
    lineHeight: 20px
    letterSpacing: 0.25px
  label-md:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 700
    lineHeight: 16px
    letterSpacing: 0.4px
  label-sm:
    fontFamily: "Lato"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.4px
  mono-md:
    fontFamily: "Source Code Pro"
    fontSize: 14px
    fontWeight: 600
    lineHeight: 20px
    letterSpacing: 0.5px
  mono-sm:
    fontFamily: "Source Code Pro"
    fontSize: 12px
    fontWeight: 600
    lineHeight: 16px
    letterSpacing: 0.5px
```

## Layout & Spacing

Diseño *mobile-first* con rejilla fluida en móvil (`390px`) y contenedor centrado máximo de `1200px` en escritorio (`1280px`). Escala estricta de `8px` (con paso medio de `4px`) para alinear tarjetas de servicio, pasos de progreso y filas de presupuesto.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 48px
  page-margin: 24px
```

## Elevation & Depth

Jerarquía por contraste tonal y bordes finos de `1px` (`outline-variant`) sobre tarjetas blancas (`surface-container-lowest`) apoyadas en el fondo `#F8F9FA` (`light-surface`). Sin sombras pesadas ni desenfoques; únicamente el widget flotante de asistente IA y los paneles superpuestos emplean una sombra ambiental suave y limpia.

## Shapes

Esquinas técnicas y contenidas: `8px` (`DEFAULT`) para botones, campos de formulario y etiquetas de matrícula; `12px` (`md`) para tarjetas de servicio y paneles de presupuesto; `9999px` (`full`) para insignias de estado y el botón flotante de consulta.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  xl: 24px
  full: 9999px
```

## Motion & Micro-interaction

Transiciones breves y precisas centradas en `transform`, `opacity` y color. Los botones responden al instante (`100ms`); los paneles del chat o confirmación entran con desaceleración limpia (`200ms`). Se respeta `prefers-reduced-motion` y no se animan propiedades de geometría.

```yaml
motion:
  state-change:
    duration: 100ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 200ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tono:** Directo, honesto, cercano y técnico sin jerga innecesaria. Ejemplo: *"Pastillas delanteras al 15%. Te enviamos el presupuesto antes de tocar nada."*
- **Mayúsculas:** Tipo oración en titulares y botones (*"Pedir cita previa"*, *"Aprobar presupuesto"*). Matrículas siempre en mayúsculas monoespaciadas (`4821 LKP`).
- **Botones de acción:** Verbo + resultado concreto (*"Reservar revisión"*, *"Consultar estado"*, *"Aprobar presupuesto"*).
- **Números:** Precios en euros con formato español (`89 €`, `145,50 €`), horarios en 24 h (`09:30`, `12:00`, `16:30`) y matrículas siempre con `tabular-nums`.

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Input Field** → `@components/input-field.html` — `input-field-text`, `input-field-icon`
