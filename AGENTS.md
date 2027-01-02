# AGENTS.md

Reglas y contexto para agentes que trabajen en este repositorio.

## Regla importantísima

> **Usar solo `bun`.** Nunca `npm`, `pnpm` ni `yarn`. Todo comando, script, instalación
> o lockfile se hace con Bun. Si una guía o herramienta sugiere otro gestor, traducilo
> a su equivalente de Bun (`bun install`, `bun add <paquete>`, `bunx`, etc.).

## Documentación: Context7 obligatorio

> **Consultar siempre [Context7](https://context7.com/)** antes de escribir, modificar o
> depurar código que dependa de una librería, framework, SDK, API, CLI o servicio (Astro,
> `@astrojs/vercel`, `@material/web`, `sharp`, Vercel, GitHub Actions, etc.), incluso si creés conocerlo.
> No confiar en la memoria: la documentación cambia entre versiones.

- Usar las herramientas MCP de Context7 (`resolve-library-id` y luego `query-docs`). Si el
  MCP no está disponible, consultar directamente https://context7.com/.
- Pedir la documentación de la versión instalada (ver `package.json`).

## Proyecto

App web de clima **en vivo de Chivilcoy (Buenos Aires)**. Combina lecturas de **tres
estaciones meteorológicas locales** en un **ensamble ponderado por frescura**, y suma
**pronóstico y alertas oficiales del SMN**, **cámara en vivo** y **visor de radar/satélite**.

Es un proyecto **no oficial** que solo consume datos publicados por terceros (ver
`docs/estaciones-publicas.md`). A futuro, la idea es usar estos datos para alimentar un
modelo de predicción propio (p. ej. WeatherNex3).

## Alcance

- **Condiciones actuales** (temperatura, sensación, humedad, punto de rocío, presión,
  viento, lluvia, sol y luna) calculadas como promedio ponderado de las estaciones activas.
- **Desglose por estación**: lectura individual, antigüedad y enlace a su portal.
- **Pronóstico** de la estación local + **extendido oficial del SMN** (6 días).
- **Alertas oficiales del SMN** (avisos a corto plazo, alertas y temperaturas extremas).
- **Cámara en vivo** de la estación y **visor plegable de radar/satélite**.
- **Auto-refresco** (~60 s; cámara ~2 min), recarga manual y *pull-to-refresh* en móvil.
- **PWA instalable**, unidades métricas siempre.

## Stack y despliegue

- **Astro** (v7) con islas. **No se usa React** hoy: la UI se resuelve con Astro + JS
  vanilla dentro de `index.astro`. Solo sumar React si un componente lo justifica de verdad.
- **TypeScript** en todo el código (`src/`).
- Gestor de paquetes y runtime: **Bun exclusivamente**. Los scripts corren con `bun --bun`,
  y por eso el adaptador genera funciones de Vercel con runtime `bun1.x` (Beta en Vercel).
- **Node 26 LTS** queda solo para lo que todavía lo requiere (Vercel CLI, fijado en el workflow).
  No declarar `engines.node`: en Vercel tiene prioridad sobre `bunVersion`.
- Despliegue en **Vercel Hobby** (`@astrojs/vercel` v11) **vía GitHub Actions**
  (`.github/workflows/deploy.yml`): `vercel pull` → `vercel build` → `vercel deploy --prebuilt`.
  Push a `main` = producción; PRs del repo = preview. La integración Git de Vercel está
  apagada (`git.deploymentEnabled: false` en `vercel.json`).
- Secrets de Actions: `VERCEL_TOKEN`, `VERCEL_ORG_ID`, `VERCEL_PROJECT_ID`. Las env de runtime
  (`WEBCAM_URL`) se cargan en el proyecto de Vercel.
- **Producción:** https://climachivilcoy.mate-logic.tech/ (DNS en Cloudflare, CNAME a Vercel sin proxy).
  El `site` de Astro está fijado a esa URL en `astro.config.mjs`.
- `vercel.json` define install/build con Bun, `bunVersion` y los headers.
- El acceso a datos va por **endpoints server-side** (API routes de Astro / Vercel Functions):
  `/api/current` (JSON del clima) y `/api/webcam` (imagen de la cámara). La caché del CDN se
  controla con `Vercel-CDN-Cache-Control`.
- `/` se renderiza bajo demanda: con `Accept: text/markdown` devuelve el clima en markdown
  (`src/lib/markdown.ts`); si no, el HTML.

## Fuentes de datos

El ensamble combina **tres estaciones**, cada una parseada en su propio módulo de `src/lib/`:

| Estación | Fuente | Tipo | Módulo |
| --- | --- | --- | --- |
| ClimaChivilcoy (Barrio Alsina) | [climachivilcoy.com.ar](https://climachivilcoy.com.ar/) | HTML (tablero propio, `?ajax=1`) | `source.ts` |
| INTA Chivilcoy | [chivilcoy.gov.ar/inta/api.php](https://chivilcoy.gov.ar/inta/api.php) | API JSON | `inta.ts` |
| LW6EQG Chivilcoy | [lw6eqg.ar](https://lw6eqg.ar/) | HTML | `lw6eqg.ts` |

Además, **SMN** (Servicio Meteorológico Nacional) aporta alertas y pronóstico extendido
vía su FeatureServer de ArcGIS (`smn.ts`). Códigos, coordenadas y hardware de cada estación
están documentados en [docs/estaciones-publicas.md](./docs/estaciones-publicas.md).

### Reglas de oro

- **NUNCA** hacer `fetch` a las fuentes desde el navegador (CORS). Todo scraping/parseo
  ocurre **del lado servidor** en `src/lib/`; el cliente solo consume `/api/current`.
- Cachear la respuesta del endpoint **~60 s** (las fuentes refrescan cada ~30-60 s). Si falta
  alguna estación, solo **15 s**.
- Pedir las fuentes con `fetchSource` (`src/lib/http.ts`): reintenta una vez y registra el error.
- Tratar el scraping HTML como **frágil**: aislarlo en `src/lib/` y no romper el parseo
  de una estación por culpa de otra (cada snapshot se obtiene con `.catch(() => null)`).
- No sobrecargar las fuentes: nada de polling agresivo ni paralelismo excesivo; usar
  `AbortSignal.timeout(...)` en todos los `fetch`.
- Las estaciones caídas se **descartan solas**: el ensamble pondera por frescura
  (`ensemble.ts`) y las lecturas viejas pierden peso hasta quedar fuera.

### Ensamble (`src/lib/ensemble.ts`)

- El valor combinado es un **promedio ponderado por antigüedad** (`updatedSeconds`) de cada
  estación, con vida media de ~15 min y ventana fresca de ~2 min.
- La estación base es ClimaChivilcoy (`getCurrentWeather()`); las otras dos son
  `StationSnapshot` opcionales que se combinan encima.
- Una lectura de más de 2 h no cuenta: si todas están vencidas, el campo queda en `null`.
  Las estaciones sin antigüedad conocida pesan menos y no definen máxima, mínima, ráfaga
  ni lluvia si hay otra con antigüedad conocida.

### Tablero en vivo de ClimaChivilcoy

`source.ts` hace un solo request a `https://climachivilcoy.com.ar/?ajax=1`, que devuelve el
tablero en HTML. Cada tarjeta se lee por su clase (`card-temp`, `card-humedad`, `card-lluvia`,
`card-viento`, `card-presion`, `card-uv`) y el pronóstico del día desde `cc-pronostico-hoy`.
La antigüedad sale de `data-ts-datos` y `data-ts-server` (`#ajaxEstadoMeta`).

El sitio no publica salida y puesta del sol ni de la luna, iluminación lunar, recorrido del
viento ni tendencia del punto de rocío: esos campos quedan en `null`. El historial de 7 días
está disponible en `historial_15m.csv` (hoy no se usa).

### Cámara y radar/satélite

- **Cámara**: `/api/webcam` sirve la imagen de Meteobridge (`content.meteobridge.com`,
  URL en la env `WEBCAM_URL`; sin ella la cámara se oculta). Se cachea ~15 s en el server.
- **Radar/satélite**: se cargan **del lado cliente** (iframe de RainViewer + imágenes
  estáticas de GOES-19 de NOAA). No pasan por nuestros endpoints.

## Unidades (obligatorio)

- **Solo unidades métricas usadas en Argentina**: °C, km/h, hPa, mm, mm/h, %.
- **Nunca** °F, mph, inHg, pulgadas ni otras unidades extranjeras.
- ClimaChivilcoy ya publica en unidades métricas. Las conversiones para las demás fuentes
  viven en `src/lib/units.ts`.

## UI

- Toda la interfaz en **español**, simple y directa.
- Estética **Material 3** estilo **Google Pixel Weather** (modo oscuro), con `@material/web`
  e íconos Material Symbols. Todo el markup y CSS vive en `src/pages/index.astro`.
- Web **instalable como PWA** (manifest + service worker). El service worker es
  **network-only**: no cachea datos ni shell; si no hay conexión se muestra un aviso de error.

## Convenciones de código

- Código y nombres de variables en **inglés**; textos de UI en **español**.
- **No agregar comentarios** salvo que se pidan explícitamente.
- Separar **scraping/parseo y fuentes** (`src/lib/`) de **UI** (`src/pages/`).
- Preferir HTML/CSS liviano; evitar dependencias innecesarias.
- Nunca hardcodear secretos ni claves: usar variables de entorno (p. ej. `WEBCAM_URL`).

## Commits — Conventional Commits en español

Formato: `tipo(scope): descripción`

- Tipos permitidos: `feat`, `fix`, `docs`, `style`, `refactor`, `perf`, `test`, `chore`, `build`, `ci`.
- Descripción en **español**, minúscula, modo imperativo, sin punto final.
- Scope opcional y en minúscula: `feat(api): ...`, `fix(ui): ...`.
- Ejemplos:
  - `feat: agrega panel de condiciones actuales`
  - `feat(api): expone endpoint /api/current con cache de 60s`
  - `feat(estaciones): agrega estaciones ichivi27 e ichivi4 al ensamble`
  - `fix: corrige parseo de la presión`
  - `chore: configura despliegue en vercel`
- **No commitear** salvo pedido explícito del usuario.

## Comandos

```bash
bun install      # instalar dependencias
bun run dev      # servidor local
bun run build    # build de producción
bun run preview  # previsualizar el build
bun run icons    # regenera los íconos PWA (public/icons, favicon, apple-touch-icon)
```

No hay scripts `lint` ni `typecheck` definidos. Para validar tipos usar
`bun run astro check` si está disponible; si no, no asumir y preguntar al usuario.

## Entorno

- Trabajo sobre **Linux**.
- Versiones: Bun 1.5.0 (`packageManager` y el workflow) y Node 26 LTS (solo en el workflow).
- Vercel ejecuta las funciones con su propia versión de Bun 1.x, que puede ser anterior a la local.
- `bunfig.toml` exige 1 día de antigüedad a las versiones nuevas (`minimumReleaseAge`).
- `package.json` tiene `overrides` que fuerzan versiones sin vulnerabilidades en dependencias
  transitivas; revisarlos al actualizar Astro o el adaptador.
- `scripts/` incluye utilidades de desarrollo (`generate-icons.mjs`, `test-lw6eqg.mjs`);
  no forman parte del build de producción.

## Idioma

- Responder y documentar en **español**.
