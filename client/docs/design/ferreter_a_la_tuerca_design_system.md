---
name: "Ferretería La Tuerca"
description: "Sistema de diseño operativo para el control de inventario, movimientos y reposición de una ferretería local."
---

## Overview

**Ferretería La Tuerca** es una herramienta operativa de escritorio diseñada para el dueño y encargado de mostrador de una ferretería de barrio. Su estética **Corporativa Moderna** combina precisión técnica con calidez práctica: superficies claras y limpias que facilitan la lectura rápida durante jornadas de atención al público, acentos en **azul rey** para acciones principales y **dorado ocre** para alertas de reposición urgente.

## Colors

La paleta parte de un **Azul Rey** (`#004AC6` / `#2563EB`) que aporta energía y nitidez en la navegación y acciones primarias, acompañado de **Dorado Ocre** (`#805600` / `#FEB63C`) como tono complementario cálido reservado para alertas de stock mínimo, entradas urgentes y estados críticos. Los fondos neutros ligeramente fríos (`#FAF8FF` y `#F3F3FE`) separan áreas de trabajo sin recurrir a bordes pesados.

- **Primary (Azul Rey):** Navegación activa, botones principales y métricas clave de valorización.
- **Secondary (Dorado Ocre):** Indicadores de reposición urgente y movimientos de salida destacados.
- **Success / Warning / Error:** Estados de stock óptimo, por agotar y agotado; siempre acompañados de etiqueta textual o ícono.

```yaml
colors:
  success: "#15803D"
  on-success: "#FFFFFF"
  success-container: "#DCFCE7"
  on-success-container: "#14532D"
  warning: "#B45309"
  on-warning: "#FFFFFF"
  warning-container: "#FEF3C7"
  on-warning-container: "#78350F"
  light:
    primary: "#004AC6"
    on-primary: "#FFFFFF"
    primary-container: "#2563EB"
    on-primary-container: "#EEEFFF"
    secondary: "#805600"
    on-secondary: "#FFFFFF"
    secondary-container: "#FEB63C"
    on-secondary-container: "#6E4900"
    tertiary: "#943700"
    on-tertiary: "#FFFFFF"
    tertiary-container: "#BC4800"
    on-tertiary-container: "#FFEDE6"
    error: "#BA1A1A"
    on-error: "#FFFFFF"
    error-container: "#FFDAD6"
    on-error-container: "#93000A"
    background: "#FAF8FF"
    on-background: "#191B23"
    surface: "#FAF8FF"
    surface-dim: "#D9D9E5"
    surface-bright: "#FAF8FF"
    surface-container-lowest: "#FFFFFF"
    surface-container-low: "#F3F3FE"
    surface-container: "#EDEDF9"
    surface-container-high: "#E7E7F3"
    surface-container-highest: "#E1E2ED"
    on-surface: "#191B23"
    surface-variant: "#DFE1F4"
    on-surface-variant: "#434655"
    outline: "#737686"
    outline-variant: "#C3C6D7"
    inverse-surface: "#2E3039"
    inverse-on-surface: "#F0F0FB"
    inverse-primary: "#B4C5FF"
    shadow: "#000000"
    scrim: "#000000"
  dark:
    primary: "#B4C5FF"
    on-primary: "#002A78"
    primary-container: "#2563EB"
    on-primary-container: "#EEEFFF"
    secondary: "#FFBA46"
    on-secondary: "#442C00"
    secondary-container: "#C68700"
    on-secondary-container: "#3E2800"
    tertiary: "#FFB596"
    on-tertiary: "#581E00"
    tertiary-container: "#BC4800"
    on-tertiary-container: "#FFEDE6"
    error: "#FFB4AB"
    on-error: "#690005"
    error-container: "#93000A"
    on-error-container: "#FFDAD6"
    background: "#11131B"
    on-background: "#E1E2ED"
    surface: "#11131B"
    surface-dim: "#11131B"
    surface-bright: "#373942"
    surface-container-lowest: "#0C0E16"
    surface-container-low: "#191B23"
    surface-container: "#1D1F27"
    surface-container-high: "#282A32"
    surface-container-highest: "#32343D"
    on-surface: "#E1E2ED"
    surface-variant: "#434655"
    on-surface-variant: "#C3C6D7"
    outline: "#8D90A0"
    outline-variant: "#434655"
    inverse-surface: "#E1E2ED"
    inverse-on-surface: "#2E3039"
    inverse-primary: "#0053DB"
    shadow: "#000000"
    scrim: "#000000"
```

## Typography

La jerarquía tipográfica combina **Outfit** en títulos y cifras de resumen por su trazo geométrico firme, **Geist** para lectura cómoda en tablas, formularios y navegación, y **Geist Mono** para códigos SKU, folios y cantidades numéricas alineadas (`tabular-nums`).

```yaml
typography:
  display-lg:
    fontFamily: "Outfit"
    fontSize: 40px
    fontWeight: 700
    lineHeight: 48px
    letterSpacing: -0.5px
  display-lg-mobile:
    fontFamily: "Outfit"
    fontSize: 30px
    fontWeight: 700
    lineHeight: 36px
    letterSpacing: -0.25px
  headline-lg:
    fontFamily: "Outfit"
    fontSize: 32px
    fontWeight: 700
    lineHeight: 40px
    letterSpacing: -0.25px
  headline-md:
    fontFamily: "Outfit"
    fontSize: 24px
    fontWeight: 600
    lineHeight: 32px
    letterSpacing: -0.15px
  headline-sm:
    fontFamily: "Outfit"
    fontSize: 20px
    fontWeight: 600
    lineHeight: 28px
    letterSpacing: 0px
  title-lg:
    fontFamily: "Outfit"
    fontSize: 18px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  title-md:
    fontFamily: "Geist"
    fontSize: 16px
    fontWeight: 600
    lineHeight: 24px
    letterSpacing: 0px
  body-lg:
    fontFamily: "Geist"
    fontSize: 16px
    fontWeight: 400
    lineHeight: 24px
    letterSpacing: 0px
  body-md:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 400
    lineHeight: 20px
    letterSpacing: 0px
  body-sm:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
  label-lg:
    fontFamily: "Geist"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  label-md:
    fontFamily: "Geist"
    fontSize: 12px
    fontWeight: 500
    lineHeight: 16px
    letterSpacing: 0.1px
  label-sm:
    fontFamily: "Geist"
    fontSize: 11px
    fontWeight: 500
    lineHeight: 14px
    letterSpacing: 0.2px
  mono-md:
    fontFamily: "Geist Mono"
    fontSize: 14px
    fontWeight: 500
    lineHeight: 20px
    letterSpacing: 0px
  mono-sm:
    fontFamily: "Geist Mono"
    fontSize: 12px
    fontWeight: 400
    lineHeight: 16px
    letterSpacing: 0px
```

## Layout & Spacing

El sistema utiliza una estructura de aplicación de escritorio con **barra lateral izquierda fija (`240px`)** para las 5 pestañas principales (`Dashboard`, `Inventario`, `Movimientos`, `Productos`, `Reportes`) y un área principal fluida sobre una grilla de **12 columnas** con márgenes amplios (`32px`) y ritmo basado en múltiplos de `4px` / `8px`. En vistas de menor ancho (`<1024px`), la barra lateral se colapsa a un menú superior y las grillas pasan a una columna.

```yaml
spacing:
  gutter-xs: 4px
  gutter-sm: 8px
  gutter-md: 16px
  gutter-lg: 24px
  gutter-xl: 32px
  section: 40px
  page-margin: 32px
```

## Elevation & Depth

La jerarquía visual se construye mediante **capas tonales** (`surface` → `surface-container-low` → `surface-container-lowest`) sin sombras pesadas ni bordes gruesos. Las tarjetas principales descansan sobre `surface-container-lowest` (`#FFFFFF`) encima del lienzo `surface-container-low` (`#F3F3FE`), utilizando únicamente divisores sutiles (`outline-variant` al 50% de opacidad) dentro de tablas y listas.

## Shapes

Esquinas suaves y consistentes: `12px` (`md`) para tarjetas y contenedores principales, `8px` (`DEFAULT`) para botones, campos de búsqueda y selectores, y `9999px` (`full`) para etiquetas de estado y avatares.

```yaml
rounded:
  sm: 4px
  DEFAULT: 8px
  md: 12px
  lg: 16px
  full: 9999px
```

## Motion & Micro-interaction

Transiciones rápidas y funcionales. Los cambios de estado en botones y filas de tabla responden en `120ms` (`ease-out`), mientras que la apertura de paneles o modales toma `220ms` con desaceleración suave. Se respeta `prefers-reduced-motion` y solo se animan `opacity`, `transform` y colores.

```yaml
motion:
  state-change:
    duration: 120ms
    delay: 0ms
    timingFunction: ease-out
  surface-enter:
    duration: 220ms
    delay: 0ms
    timingFunction: cubic-bezier(0.2, 0, 0, 1)
  surface-exit:
    duration: 150ms
    delay: 0ms
    timingFunction: cubic-bezier(0.3, 0, 1, 1)
```

## Voice & Content Strategy

- **Tono de voz:** Directo, práctico y claro, propio de mostrador y bodega. Evitar tecnicismos de software innecesarios o frases promocionales.
- **Capitalización:** Tipo oración (*sentence case*) en títulos, botones y encabezados de tabla (`Stock bajo`, `Registrar entrada`, `Últimos movimientos`).
- **Terminología:** Usar siempre `Existencias` (o `Stock`), `SKU`, `Categoría`, `Entrada`, `Salida` y `Reposición`.
- **Etiquetas de acción:** Verbo + objeto (`Registrar movimiento`, `Reponer stock`, `Ver inventario`).
- **Cifras y unidades:** Moneda en formato `$12,450.00` con `tabular-nums`, cantidades con unidad (`24 pzas`, `12 bultos`, `80 m`) y fechas cortas (`Hoy, 10:42`).

## Components

Component implementations live as individual HTML sticker sheet files in
`components/`. Each file contains the canonical, styled HTML components with
`<!-- COMPONENT: name -->` comment markers. Read each file before use.

- **Badge** → `@components/badge.html` — `badge-numeric`, `badge-dot`
- **Button** → `@components/button.html` — `button-primary`, `button-icon`, `button-with-icon`
- **Card** → `@components/card.html` — `card-elevated`, `card-action`, `card-interactive`, `card-interactive-2`
- **Table** → `@components/table.html` — `table-standard`, `table-interactive`, `table-selectable`
- **Typography** → `@components/typography.html` — `typography-display`, `typography-body`, `typography-label`
