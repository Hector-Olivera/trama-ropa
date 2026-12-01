# Trama

**Ropa deportiva personalizada, un editor de diseño en el navegador y un panel de contenido.**

[English](README.md) · **Español**

[![CI](https://github.com/Hector-Olivera/trama-ropa/actions/workflows/ci.yml/badge.svg)](https://github.com/Hector-Olivera/trama-ropa/actions/workflows/ci.yml)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0b0b0b)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Konva](https://img.shields.io/badge/Konva-10-0D1117)
![Supabase](https://img.shields.io/badge/Supabase-optional-3ECF8E?logo=supabase&logoColor=white)

## Descripción general

Trama es el sitio web de una marca de ropa deportiva personalizada. Combina una landing comercial con un editor basado en Konva para colocar logos y texto sobre mockups de prendas, más un panel `/admin` para editar el contenido del sitio sin tocar código.

La interfaz del producto está en español. La navegación, el inicio, el catálogo, los pasos, los datos de contacto y el pie son content-driven: viven en un modelo de contenido tipado y se pueden editar desde el admin.

## Capturas

<p align="center">
  <img src="docs/screenshots/landing.png" alt="Landing de Trama" width="100%">
</p>

| Editor | Catálogo |
| --- | --- |
| <img src="docs/screenshots/editor.png" alt="Editor de diseño" width="100%"> | <img src="docs/screenshots/catalog.png" alt="Catálogo de prendas" width="100%"> |

| Cómo funciona | Contacto |
| --- | --- |
| <img src="docs/screenshots/how-it-works.png" alt="Sección Cómo funciona" width="100%"> | <img src="docs/screenshots/contact.png" alt="Sección Contacto" width="100%"> |

El panel de administración suma siete capturas adicionales. Desplegá la sección de abajo para verlas.

<details>
<summary>Capturas del panel de administración (7)</summary>

| | |
| --- | --- |
| <img src="docs/screenshots/admin-1.png" alt="Admin: marca y navegación" width="100%"> | <img src="docs/screenshots/admin-2.png" alt="Admin: inicio" width="100%"> |
| <img src="docs/screenshots/admin-3.png" alt="Admin: editor" width="100%"> | <img src="docs/screenshots/admin-4.png" alt="Admin: catálogo" width="100%"> |
| <img src="docs/screenshots/admin-5.png" alt="Admin: cómo funciona" width="100%"> | <img src="docs/screenshots/admin-6.png" alt="Admin: contacto" width="100%"> |
| <img src="docs/screenshots/admin-7.png" alt="Admin: pie" width="100%"> | |

</details>

Las capturas viven en `docs/screenshots/` y quedan fuera de `public/` a propósito, para no enviarlas en el build de producción.

## Funcionalidades

### Landing

- Navegación, inicio, catálogo, pasos de "Cómo funciona", datos de contacto y pie editables desde el contenido.
- Layout responsive con menú de navegación mobile.
- Filtros de catálogo y flujo "llevar al editor" para enviar prendas al espacio de diseño.
- Acciones de contacto por WhatsApp y email, más un formulario opcional con Web3Forms.

### Editor de diseño

- Lienzo Konva para componer logos y texto sobre mockups de prendas.
- Prendas por defecto y prendas del catálogo, con hasta 12 capas por diseño.
- Capas de imagen con subida, filtros, volteo, redimensionado, rotación y control de visibilidad.
- Capas de texto con fuentes del sistema, pesos normal/bold, color y alineación.
- Undo/redo, atajos de teclado, zoom de 100% a 300% y navegación con paneo/scroll.
- Autoguardado, hasta 12 diseños con nombre y flujo "guardar como nuevo".
- Exportación PNG a 3x, disponible para admins logueados.
- Adjuntar hasta dos diseños al formulario de contacto cuando Supabase está configurado, cada uno con hasta cuatro logos visibles en su formato original PNG/JPEG/WEBP.
- Flujo de adjuntos protegido con Turnstile y captcha fijo, sin alterar el layout.

### Panel de administración

- Siete paneles de contenido: marca y navegación, inicio, editor, catálogo, cómo funciona, contacto y pie.
- Edición basada en draft con acciones de guardar y descartar.
- Subida y reemplazo de imágenes, listas repetibles, reordenamiento y controles por sección.
- Autenticación por contraseña con Supabase Auth cuando está configurado, o un candado local del navegador en caso contrario.
- Acción de descarga visible sólo para admins en el editor.
- Layout ancho del dashboard con fallback responsive apilado.

### Datos y multimedia

- Persistencia local-first por defecto: contenido en `localStorage`, blobs de media en IndexedDB.
- Persistencia opcional en Supabase para contenido y media subida.
- Los diseños del editor siguen siendo locales al navegador en ambos modos.
- Los valores por defecto y la lógica de merge mantienen el sitio usable cuando faltan datos guardados o están incompletos.
- La limpieza de blobs elimina la media que ya no referencian el contenido ni los diseños guardados.

## Seguridad

El sitio desplegado usa autenticación con Supabase y controles del lado del servidor. El modo local sigue siendo exclusivo para desarrollo.

- El acceso al panel usa Supabase Auth con MFA. Las escrituras de contenido están protegidas por RLS y una verificación de admin; el navegador sólo recibe claves públicas de Supabase.
- La service-role key, el secreto de Turnstile, el token de Redis, el secreto de firma de subidas y el secreto del cron viven sólo en variables de servidor de Vercel. Nunca llegan al navegador.
- Los adjuntos del contacto exigen Turnstile y rate limiting del lado del servidor. El bucket de diseños es privado, las subidas usan URLs firmadas de corta duración, el servidor revalida el tipo y tamaño reales de cada archivo, los links de descarga vencen y los objetos abandonados se limpian periódicamente.
- Las respuestas incluyen CSP, HSTS, `nosniff`, bloqueo de frames y una Permissions Policy restrictiva. `/admin` además lleva `noindex`.
- En modo local, la contraseña del admin es sólo una comodidad de desarrollo. Un despliegue de producción sin Supabase falla cerrado en vez de caer a la autenticación local.

### Entornos de Turnstile

- **Desarrollo/local:** usar el par de claves de prueba de Cloudflare. Siempre pasa y no debe llegar a Production; en Preview sólo es aceptable para previews internos, como se describe abajo.
- **Preview:** usar un par real de un widget separado de Preview asociado a un hostname estable de preview, o mantener las claves de prueba sólo si el preview es interno y se acepta que el captcha queda efectivamente deshabilitado. Nunca reutilizar el par de Production.
- **Production:** usar un par real dedicado, sólo para el hostname de producción.

Cloudflare autoriza hostnames completamente calificados y sus subdominios; no admite wildcards. Mezclar site key y secret de widgets distintos hace fallar la verificación. Si un despliegue de Production recibe la site key de Preview, el widget puede rechazar el hostname de producción y bloquear los adjuntos; si recibe claves de prueba, la protección anti-bot queda desactivada.

## Stack técnico

- **Vite 8** + **React 19** + **TypeScript 5.9** en modo strict.
- **Tailwind CSS 4** para estilos y tokens de diseño.
- **Konva / react-konva 10** para el lienzo del editor.
- **react-router-dom 7** para `/` y `/admin`.
- **idb-keyval** para el almacenamiento de media en IndexedDB.
- **Supabase JS** para contenido, media y autenticación opcionales.
- **sharp** para el script de optimización de assets.
- **Vitest** + Testing Library para los tests.

## Arquitectura

```text
src/
  admin/       dashboard /admin: auth, estado de draft, campos y paneles por sección
  components/  secciones de la landing y UI del editor
  content/     modelo de contenido, defaults, store, drivers y resolución de imágenes
  data/        prendas por defecto del editor
  lib/         estado del editor, métricas del canvas, export, storage y helpers de imágenes
  types.ts     tipos del editor (Layer, Design, ProductView)
docs/
  screenshots/ capturas del README
public/
  brand/       assets de marca
  gallery/     imágenes locales del catálogo
  products/    mockups de prendas por defecto
scripts/
  optimize-assets.mjs
  dev-full.mjs
  win-symlink-patch.cjs
```

El seam de datos es deliberadamente pequeño:

- `src/content/store.ts` expone operaciones asíncronas `loadContent`, `saveContent`, `resetContent` y de media.
- `src/admin/useAuth.ts` expone la misma interfaz de autenticación para los modos local y Supabase.
- `src/content/drivers/local.ts` usa `localStorage` + IndexedDB.
- `src/content/drivers/supabase.ts` usa la tabla `site_content` y el bucket público `media` de Storage.
- El SDK de Supabase se importa de forma dinámica, así el modo local nunca lo carga.

## Puesta en marcha

### Requisitos

- Node.js `>=20.19.0`
- npm

### Instalación

```bash
npm install
npm run dev
```

El servidor de desarrollo corre en `http://localhost:5173`.

Para habilitar Supabase o el formulario de contacto, copiá el archivo de ejemplo y completá los valores:

```bash
cp .env.example .env.local
```

`npm run dev` sólo sirve el frontend de Vite. Para probar los adjuntos del formulario y las Vercel Functions en local, usá `npm run dev:full` (ver [Pruebas locales full-stack](#pruebas-locales-full-stack)).

### Acceso al panel de administración

1. Levantá la app.
2. Entrá a `http://localhost:5173/admin`.
3. En modo local, la contraseña inicial es `trama`. Cambiala desde la sección **Seguridad**.
4. Con Supabase configurado, iniciá sesión con la contraseña de `VITE_ADMIN_EMAIL`.

> En modo local, la contraseña del admin es un candado de comodidad para desarrollo. Controla el acceso a la UI del admin en ese navegador, pero no es autenticación del lado del servidor. Para un sitio desplegado, conectá Supabase para que el acceso quede protegido por Supabase Auth y las policies de la base.

## Variables de entorno

| Variable | Requerida | Propósito |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | No | Project URL de Supabase, sin `/rest/v1` ni barra final. |
| `VITE_SUPABASE_ANON_KEY` | No | Anon key pública de Supabase usada por el cliente del navegador. |
| `VITE_ADMIN_EMAIL` | Con Supabase | Email fijo de la única cuenta admin. El login sólo pide la contraseña. |
| `VITE_CONTACT_ACCESS_KEY` | No | Access key pública de Web3Forms para el formulario de contacto. |
| `VITE_TURNSTILE_SITE_KEY` | Para adjuntos | Site key pública de Cloudflare Turnstile. Las pruebas locales full-stack pueden usar la clave de prueba. |

Sin las variables de Supabase, la app corre en modo local-first. Todas las `VITE_*` se incluyen en el build, así que los cambios requieren un nuevo despliegue.

Las variables de servidor (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `UPSTASH_*`, `DESIGN_HMAC_SECRET`, `CRON_SECRET`) las leen las Vercel Functions. Para `npm run dev:full`, se configuran en el entorno **Development** de Vercel; nunca llevan prefijo `VITE_`.

## Modos de datos

### Local-first

- El contenido se guarda en `localStorage`.
- La media subida y los logos del editor se guardan en IndexedDB.
- Los diseños guardados quedan en el navegador.
- No requiere backend ni credenciales.
- Es el modo por defecto para desarrollo y tests.

### Supabase

- El contenido se guarda como JSONB en la tabla `site_content`.
- La media subida se guarda en el bucket público `media` y se referencia por URL pública.
- La autenticación del admin usa Supabase Auth con `VITE_ADMIN_EMAIL`.
- Los diseños adjuntos al formulario se suben antes de enviar a un bucket privado `disenos` mediante la API; el mail recibe links firmados que vencen.
- El modo se selecciona automáticamente cuando están presentes las dos variables de Supabase.

## Scripts

| Comando | Descripción |
| --- | --- |
| `npm run dev` | Inicia el servidor de desarrollo de Vite. |
| `npm run dev:full` | Inicia Vite más las Vercel Functions con `vercel dev`. |
| `npm run build` | Ejecuta `tsc -b` y genera el bundle de producción. |
| `npm run preview` | Sirve el build de producción en `http://localhost:4173`. |
| `npm run lint` | Ejecuta ESLint. |
| `npm test` | Ejecuta la suite de Vitest una vez. |
| `npm run test:watch` | Ejecuta Vitest en modo watch. |
| `npm run assets` | Reoptimiza las imágenes originales hacia `public/`. |
| `npx tsc -b` | Typecheck de la app, la config de node y los tests. |

## Pruebas locales full-stack

`npm run dev:full` levanta Vite y las Vercel Functions para probar el flujo de adjuntos sin desplegar. El repo ya está vinculado al proyecto de Vercel; si la CLI pide autenticación, ejecutá `npx vercel login` una vez.

En Windows, `dev:full` aplica un workaround local para que la CLI de Vercel no requiera Developer Mode. La primera corrida puede tardar varios minutos mientras se instala el cache del builder.

1. En Vercel, configurá estas variables **sólo para Development**: credenciales del proyecto Supabase dev, el secreto de Turnstile de prueba, `UPSTASH_*`, `DESIGN_HMAC_SECRET` y `CRON_SECRET`.
2. En `.env.development.local`, mantené los valores públicos del proyecto dev y agregá `VITE_TURNSTILE_SITE_KEY` con la site key de prueba.
3. Ejecutá `npm run dev:full` y abrí `http://localhost:3000`. `vercel dev` descarga el entorno Development automáticamente.
4. En Supabase dev, verificá que el bucket `disenos` permita PNG, JPEG y WEBP sin cambiar el límite de tamaño.
5. Probá al menos: un diseño con un logo, cuatro logos PNG/JPG/WEBP, cinco logos visibles bloqueados, logo oculto y duplicado, logo mayor a 10 MB, posición del captcha y links del mail.

Las claves de prueba de Turnstile sólo funcionan entre sí y no deben llegar a Production. Para Preview, preferí un widget real asociado a un hostname estable; usá claves de prueba sólo en previews internos donde se acepte el captcha deshabilitado. `npm run dev` y `npm run preview` sólo sirven el frontend; usá `npm run dev:full` o un Preview de Vercel para probar `/api`.

Si una corrida anterior falló con `EPERM: operation not permitted, symlink`, cerrá las terminales, borrá `%LOCALAPPDATA%\com.vercel.cli\Cache\builders-vlt` y volvé a ejecutar `npm run dev:full`. `npx vercel dev` directo sigue requiriendo Developer Mode en Windows.

## Pruebas y calidad

- Los tests usan Vitest y viven junto a los módulos que prueban como `src/**/*.test.ts(x)`.
- Los tests que dependen del DOM optan por jsdom con un comentario `// @vitest-environment jsdom` al inicio del archivo.
- Supabase se desactiva durante los tests para que el resultado sea determinista aunque exista `.env.local`.
- GitHub Actions ejecuta auditoría de dependencias, lint, typecheck, tests y build en pushes y pull requests a `main` y `develop`.
- Antes de dar un cambio por terminado, ejecutá:

```bash
npx tsc -b
npm run lint
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

## Despliegue

Es una single-page application. El host debe redirigir las rutas desconocidas a `index.html` para que `/admin` no devuelva un 404 del servidor.

La configuración de Vercel está incluida en `vercel.json`. Importá el repositorio en Vercel, mantené la configuración detectada de Vite (`npm run build`, output `dist`) y configurá cada entorno por separado: Production, Preview y Development. El rewrite SPA omite rutas de API, módulos internos de Vite, código fuente y archivos, para que tanto producción como el desarrollo local full-stack sirvan los assets correctamente.

Los valores de Turnstile son por entorno. La site key pública se incluye en el build; el secreto queda del lado del servidor. No copies el par de prueba de Development ni el par de Production en Preview.

Para la redirección de autenticación de Supabase, configurá la URL desplegada como **Site URL** en el dashboard de Supabase.

## Documentación

- `AGENTS.md` - convenciones de trabajo, comandos y restricciones.
- `MEMORY.md` - decisiones de arquitectura, limitaciones conocidas e historial del proyecto.
