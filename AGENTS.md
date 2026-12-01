# AGENTS.md

Guía para agentes (y humanos) que trabajen en este repo. Mantené este archivo corto
y accionable. Las decisiones y el historial van en `MEMORY.md`.

## Proyecto

Sitio de **Trama** (ropa deportiva personalizada): landing + editor de estampado
(Konva) + panel de admin (`/admin`) para editar el contenido. Vite + React 19 + TS
strict + Tailwind 4 + react-router 7. Persistencia local-first (localStorage +
IndexedDB), sin backend todavía.

## Comandos (usar SIEMPRE estos)

```bash
npm run dev        # dev server, http://localhost:5173
npm run dev:full   # Vite + Vercel Functions, http://localhost:3000
npx tsc -b         # typecheck (app + node + tests)
npm run lint       # ESLint
npm test           # Vitest (una corrida)
npm run test:watch # Vitest en watch
npm run build      # tsc -b && vite build
npm run preview    # sirve dist, http://localhost:4173
```

**Antes de dar una tarea por terminada**: `npx tsc -b`, `npm run lint`,
`npm test` y `npm run build` deben pasar sin errores. Hay que verificar, no asumir.

Para probar las Vercel Functions y los adjuntos en local: `npm run dev:full`
(`vercel dev`) y seguir `docs/pruebas-locales.local.md`. `npm run dev` no sirve `/api`.
En Windows, `dev:full` aplica un workaround de symlinks; no usar `npx vercel dev` directo.

## Git

- Git **no** está en el PATH del shell de herramientas (PowerShell). Invocalo por
  ruta completa:
  ```powershell
  & 'C:\Program Files\Git\cmd\git.exe' <comando>
  ```
- La terminal del usuario es Git Bash, donde `git` sí funciona con normalidad.
- No commitear salvo que el usuario lo pida explícitamente.
- Antes de commitear: revisar `status` y `diff`, y no incluir secretos.
- **Flujo de trabajo (branching)**:
  - Rama estable: `main` (solo recibirá merges desde `develop`).
  - Rama de integración: `develop`. Todas las features nacen desde `develop`.
  - Para cada feature: crear rama `feature/<descripcion-corta>` desde `develop`, trabajar, hacer commits atómicos, pushear la rama y proporcionar al usuario la descripción/URL para abrir un PR a `develop`.
  - Merge a `main` únicamente cuando corresponda (liberación/versionado). El propio agente **no** hace merges ni crea PRs en GitHub; solo prepara, commitea y pushea las ramas de feature, dejando al usuario el PR.
  - **Descripción del PR**: antes de entregar la rama, escribir el título y el cuerpo del PR en `docs/PR.md` (archivo **gitignored**, un borrador local). El usuario lo copia con `Get-Content docs\PR.md | Set-Clipboard` (PowerShell) o `cat docs/PR.md | clip` (Git Bash), o lo usa con `gh pr create --body-file docs/PR.md`.
- Rama principal: `main`. CI en GitHub Actions (`.github/workflows/ci.yml`).

## Reglas de código

- **No agregar comentarios** salvo pedido explícito. El código se explica solo.
- **UI en español** (textos, labels, mensajes). Consistente con el resto.
- TS **strict** + `noUnusedLocals` + `noUnusedParameters` + `verbatimModuleSyntax`
  (usar `import type` para tipos).
- Estilo/estética: fondo `#0a0a0a`, superficie `#141414`, línea `#2b2b2b`, acento
  cyan `#00d9ff`, acento pink `#ff2e9e`. Tokens de Tailwind con prefijo `brand-`
  (ej. `bg-brand-surface`, `text-brand-cyan`). Títulos `font-display`.
- Componentes: función + named export (excepto `App`/`Landing`). Hooks con prefijo
  `use`. Sin dependencias nuevas sin evaluar.
- No romper las reglas de `react-hooks` v7: nada de `setState` síncrono en effects ni
  espejos de estado en refs. Usar lazy init / updater form / estado derivado.

## Tests

- **Vitest** (`vitest.config.ts`, entorno `node` por defecto). Los archivos son
  `src/**/*.test.ts(x)`. Los que necesitan DOM/localStorage llevan
  `// @vitest-environment jsdom` como primera línea.
- Typecheck: los tests viven en `tsconfig.test.json` (extiende el app, agrega
  tipos de Node) para que `tsc -b` los cubra sin filtrar APIs de Node al código
  de la app.
- Cada test nuevo va cerca del módulo que prueba (`store.test.ts` junto a
  `store.ts`). Probar comportamiento, no implementación.
- Los tests corren con Supabase **desactivado** (`test.env` vacío en `vitest.config.ts`),
  para que sean deterministas aunque exista un `.env.local` con credenciales.

## Arquitectura (mapa)

```
src/
  content/   types.ts, defaults.ts, merge.ts, driver.ts, store.ts,
             drivers/local.ts, drivers/supabase.ts, ContentProvider.tsx,
             MediaImage.tsx, useResolvedImage.ts
  admin/     AdminApp.tsx, Login.tsx, useAuth.ts, useDraft.ts,
             fields.tsx, ImageField.tsx, RepeatableList.tsx,
             RichTitleField.tsx, panels/*
  components/  Nav, Hero, Catalog, HowItWorks, Contact, Footer,
               RichTitle, editor/*
  lib/       storage.ts, blobReferences.ts, env.ts, supabase.ts, useEditor.ts,
             useHistory.ts, useElementSize.ts, exportImage.ts, images.ts,
             canvasMetrics.ts, imageFilters.ts, turnstile.ts, hcaptcha.ts
  data/      products.ts (DEFAULT_PRODUCTS)
  types.ts   tipos del editor (Layer, Design, ProductView)
api/         design-upload.ts, design-finalize.ts, design-cleanup.ts, _lib/*
             (Vercel Functions: Turnstile, Upstash, HMAC, service_role)
```

## Seam de datos (clave para el roadmap)

`src/content/store.ts` y `src/admin/useAuth.ts` son el **único** punto a reemplazar
para migrar de local-first a un backend (Supabase o propio). Mantené esas interfaces
estables y **asíncronas**: `loadContent`/`saveContent`/`resetContent` devuelven
`Promise`; `uploadMedia`/`removeMedia`/`resolveMediaSrc`/`cleanupMedia` ya lo eran.
`store.ts` delega en un **driver** (`driver.ts` + `drivers/*`) elegido por entorno
(`isSupabaseConfigured()` en `src/lib/env.ts`); sin credenciales usa `drivers/local.ts`
(localStorage + IndexedDB) y con credenciales `drivers/supabase.ts` (tabla `site_content`
jsonb + Storage `media`). El SDK de Supabase se importa **dinámicamente** (`src/lib/supabase.ts`),
así el modo local nunca lo carga. La auth también cambia por entorno en `useAuth.ts`.
Los componentes del dashboard y la landing no deberían enterarse del backend.
`ContentProvider` maneja el estado `loading`/`error`/`ready`.

## Constraints del editor (no romper)

- **Filtros de imagen**: no usar `Konva.Filters` + `cache()` (rompe el `Transformer`,
  konvajs/konva#835). Se pre-renderizan con `ctx.filter` en `src/lib/imageFilters.ts`.
- **Texto editable**: usa un `<textarea>` DOM superpuesto (`TextOverlay.tsx`), no
  `Konva.Text` editable.
- **Imágenes**: en el documento se guarda la clave `trama:blob:<id>` (nunca un object
  URL). `MediaRef` es un path de `public/` o una clave de blob. Toda `<img>` de
  contenido pasa por `MediaImage`.
- `useResolvedImage` resuelve blobs de forma asíncrona; no mezclar con src síncrono.
- **Zoom**: es sólo de vista (no cambia el export). Se hace agrandando el `Stage`
  (`src/lib/canvasMetrics.ts`) dentro de un contenedor `overflow-auto`; **nunca** con
  `transform` CSS sobre el canvas (rompe el hit-testing de Konva y el recorte del export).
- **Blobs**: los binarios viven en IndexedDB y las refs son `trama:blob:<id>`. El GC
  (`cleanupBlobs()` en `src/lib/storage.ts`) borra lo que no referencian el contenido ni
  los diseños **persistidos**. Llamalo sólo con el estado ya guardado (ej. tras un commit),
  nunca con un draft sin guardar en memoria.

## Convenciones de contenido

- Todo texto/imagen editable vive en `SiteContent` (`src/content/types.ts`) y tiene
  default en `defaults.ts`. El merge (`src/content/merge.ts`) combina **objetos campo a
  campo** y **reemplaza arrays enteros** (para que borrar de verdad borre).
- Al agregar un campo nuevo a `SiteContent`: agregarlo en `types.ts`, en
  `DEFAULT_CONTENT` y en el panel correspondiente. Así el contenido viejo no rompe.
