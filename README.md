# Trama

**Custom sportswear, a browser-based design editor, and a content admin.**

**English** · [Español](README.es.md)

[![CI](https://github.com/Hector-Olivera/trama-ropa/actions/workflows/ci.yml/badge.svg)](https://github.com/Hector-Olivera/trama-ropa/actions/workflows/ci.yml)
![Vite](https://img.shields.io/badge/Vite-8-646CFF?logo=vite&logoColor=white)
![React](https://img.shields.io/badge/React-19-61DAFB?logo=react&logoColor=0b0b0b)
![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)
![Tailwind CSS](https://img.shields.io/badge/Tailwind_CSS-4-06B6D4?logo=tailwindcss&logoColor=white)
![Konva](https://img.shields.io/badge/Konva-10-0D1117)
![Supabase](https://img.shields.io/badge/Supabase-optional-3ECF8E?logo=supabase&logoColor=white)

## Overview

Trama is the website for a custom sportswear brand. It combines a commercial landing page with a Konva-powered editor for placing logos and text on garment mockups, plus an `/admin` dashboard for editing site content without touching code.

The product interface is in Spanish. Navigation, hero, catalog, steps, contact details, and footer are all content-driven: they live in a typed content model and can be edited from the admin.

## Screenshots

<p align="center">
  <img src="docs/screenshots/landing.png" alt="Trama landing page" width="100%">
</p>

| Editor | Catalog |
| --- | --- |
| <img src="docs/screenshots/editor.png" alt="Design editor" width="100%"> | <img src="docs/screenshots/catalog.png" alt="Product catalog" width="100%"> |

| How it works | Contact |
| --- | --- |
| <img src="docs/screenshots/how-it-works.png" alt="How it works section" width="100%"> | <img src="docs/screenshots/contact.png" alt="Contact section" width="100%"> |

The admin dashboard adds seven additional screenshots. Expand the section below to view them.

<details>
<summary>Admin dashboard screenshots (7)</summary>

| | |
| --- | --- |
| <img src="docs/screenshots/admin-1.png" alt="Admin: brand and navigation" width="100%"> | <img src="docs/screenshots/admin-2.png" alt="Admin: home" width="100%"> |
| <img src="docs/screenshots/admin-3.png" alt="Admin: editor" width="100%"> | <img src="docs/screenshots/admin-4.png" alt="Admin: catalog" width="100%"> |
| <img src="docs/screenshots/admin-5.png" alt="Admin: how it works" width="100%"> | <img src="docs/screenshots/admin-6.png" alt="Admin: contact" width="100%"> |
| <img src="docs/screenshots/admin-7.png" alt="Admin: footer" width="100%"> | |

</details>

The screenshots live in `docs/screenshots/` and are intentionally outside `public/`, so they are not shipped in the production build.

## Features

### Landing page

- Content-driven navigation, hero, product catalog, how-it-works steps, contact details, and footer.
- Responsive layout with a mobile navigation menu.
- Catalog filters and a "take to editor" flow that sends garments to the design workspace.
- WhatsApp and email contact actions, plus an optional Web3Forms contact form.

### Design editor

- Konva canvas for composing logos and text over garment mockups.
- Default garments and catalog garments, with up to 12 layers per design.
- Image layers with upload, filters, flipping, resizing, rotation, and visibility controls.
- Text layers with system fonts, normal/bold weights, color, and alignment.
- Undo/redo, keyboard shortcuts, zoom from 100% to 300%, and pan/scroll navigation.
- Autosave, up to 12 named designs, and a "save as new" flow.
- PNG export at 3x resolution, available to logged-in admins.
- Attach up to two designs to the contact form when Supabase is configured, each with up to four visible logos in their original PNG/JPEG/WEBP format.
- Turnstile-gated attachment flow with fixed, unobtrusive captcha placement.

### Admin dashboard

- Seven content panels: brand and navigation, home, editor, catalog, how it works, contact, and footer.
- Draft-based editing with save and discard actions.
- Image upload and replacement, repeatable lists, reordering, and section-level controls.
- Password authentication with Supabase Auth when configured, or a local browser gate otherwise.
- Admin-only download action in the editor.
- Wide dashboard layout with a responsive stacked fallback.

### Data and media

- Local-first persistence by default: content in `localStorage`, media blobs in IndexedDB.
- Optional Supabase persistence for content and uploaded media.
- Editor designs remain local to the browser in both modes.
- Content defaults and merge logic keep the site usable when stored data is missing or incomplete.
- Blob garbage collection removes media that is no longer referenced by saved content or designs.

## Security

The deployed site uses Supabase-backed authentication and server-side controls. Local mode remains development-only.

- Admin access uses Supabase Auth with MFA. Content writes are protected by RLS and an admin authorization check, and the browser only receives public Supabase keys.
- The service-role key, Turnstile secret, Redis token, upload-signing secret, and cron secret stay in Vercel server-side environment variables. They are never sent to the browser.
- Contact attachments require Turnstile plus server-side rate limiting. The design bucket is private, uploads use short-lived signed URLs, the server re-validates the real file type and size, download links expire, and abandoned objects are cleaned up on a schedule.
- Responses include CSP, HSTS, `nosniff`, frame denial, and a restrictive permissions policy. `/admin` is also marked `noindex`.
- In local mode, the admin password is only a development convenience. A production deployment without Supabase fails closed instead of falling back to local auth.

### Turnstile environments

- **Development/local:** use Cloudflare's test key pair. It always passes and must stay out of Production; in Preview it is only acceptable for internal previews as described below.
- **Preview:** use a real pair from a separate Preview widget tied to a stable preview hostname, or keep test keys only if the preview is internal and you accept that the captcha is effectively disabled. Never reuse the Production pair.
- **Production:** use a dedicated real pair for the production hostname only.

Cloudflare authorizes fully qualified hostnames and their subdomains; wildcard hostnames are not supported. Mixing a site key and secret from different widgets makes verification fail. If a Production deployment receives the Preview site key, the widget may reject the production hostname and block attachments; if it receives test keys, bot protection is disabled.

## Tech stack

- **Vite 8** + **React 19** + **TypeScript 5.9** in strict mode.
- **Tailwind CSS 4** for styling and design tokens.
- **Konva / react-konva 10** for the editor canvas.
- **react-router-dom 7** for `/` and `/admin`.
- **idb-keyval** for IndexedDB media storage.
- **Supabase JS** for optional content, media, and authentication.
- **sharp** for the asset optimization script.
- **Vitest** + Testing Library for tests.

## Architecture

```text
src/
  admin/       /admin dashboard: auth, draft state, fields, and section panels
  components/  landing sections and editor UI
  content/     content model, defaults, store, drivers, and image resolution
  data/        default garments for the editor
  lib/         editor state, canvas metrics, export, storage, and image helpers
  types.ts     editor types (Layer, Design, ProductView)
docs/
  screenshots/ README captures
public/
  brand/       brand assets
  gallery/     local catalog images
  products/    default garment mockups
scripts/
  optimize-assets.mjs
  dev-full.mjs
  win-symlink-patch.cjs
```

The data seam is deliberately small:

- `src/content/store.ts` exposes asynchronous `loadContent`, `saveContent`, `resetContent`, and media operations.
- `src/admin/useAuth.ts` exposes the same authentication interface for local and Supabase modes.
- `src/content/drivers/local.ts` uses `localStorage` + IndexedDB.
- `src/content/drivers/supabase.ts` uses the `site_content` table and the public `media` Storage bucket.
- The Supabase SDK is imported dynamically, so the local mode never loads it.

## Getting started

### Requirements

- Node.js `>=20.19.0`
- npm

### Installation

```bash
npm install
npm run dev
```

The development server runs at `http://localhost:5173`.

To enable Supabase or the contact form, copy the example environment file and fill in the values:

```bash
cp .env.example .env.local
```

`npm run dev` only serves the Vite frontend. To test the contact form attachments and the Vercel Functions locally, use `npm run dev:full` (see [Local full-stack testing](#local-full-stack-testing)).

### Admin access

1. Start the app.
2. Open `http://localhost:5173/admin`.
3. In local mode, the initial password is `trama`. Change it from the **Seguridad** section.
4. With Supabase configured, log in with the password for `VITE_ADMIN_EMAIL`.

> In local mode, the admin password is a convenience lock for development. It controls access to the admin UI in that browser, but it is not server-side authentication. For a deployed site, connect Supabase so admin access is enforced by Supabase Auth and database policies.

## Environment variables

| Variable | Required | Purpose |
| --- | --- | --- |
| `VITE_SUPABASE_URL` | No | Supabase project URL, without `/rest/v1` or a trailing slash. |
| `VITE_SUPABASE_ANON_KEY` | No | Public Supabase anon key used by the browser client. |
| `VITE_ADMIN_EMAIL` | With Supabase | Fixed email for the single admin account. The login form only asks for the password. |
| `VITE_CONTACT_ACCESS_KEY` | No | Public Web3Forms access key for the contact form. |
| `VITE_TURNSTILE_SITE_KEY` | For attachments | Public Cloudflare Turnstile site key. Local full-stack tests can use `1x00000000000000000000AA`. |

Without Supabase variables, the app runs in local-first mode. All `VITE_*` values are embedded at build time, so changes require a new deployment.

Server-only variables (`SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY`, `TURNSTILE_SECRET_KEY`, `UPSTASH_*`, `DESIGN_HMAC_SECRET`, `CRON_SECRET`) are read by the Vercel Functions. For `npm run dev:full`, set them in the Vercel **Development** environment; never add the `VITE_` prefix to secrets.

## Data modes

### Local-first

- Content is stored in `localStorage`.
- Uploaded media and editor logos are stored in IndexedDB.
- Saved designs stay in the browser.
- No backend or credentials are required.
- This is the default mode for development and tests.

### Supabase

- Content is stored as JSONB in the `site_content` table.
- Uploaded media is stored in the public `media` bucket and referenced by public URL.
- Admin authentication uses Supabase Auth with `VITE_ADMIN_EMAIL`.
- Contact form attachments are uploaded before the form is submitted to a private `disenos` bucket through the API; the email receives expiring signed links.
- The mode is selected automatically when both Supabase variables are present.

## Scripts

| Command | Description |
| --- | --- |
| `npm run dev` | Start the Vite development server. |
| `npm run dev:full` | Start Vite plus the Vercel Functions with `vercel dev`. |
| `npm run build` | Run `tsc -b` and build the production bundle. |
| `npm run preview` | Serve the production build at `http://localhost:4173`. |
| `npm run lint` | Run ESLint. |
| `npm test` | Run the Vitest suite once. |
| `npm run test:watch` | Run Vitest in watch mode. |
| `npm run assets` | Re-optimize source images into `public/`. |
| `npx tsc -b` | Typecheck the app, node config, and tests. |

## Local full-stack testing

Use `npm run dev:full` to test the attachment flow (`/api/design-upload` and `/api/design-finalize`) without deploying. The repository is already linked to the Vercel project; if the CLI asks for authentication, run `npx vercel login` once.

On Windows, `dev:full` applies a local symlink workaround so the Vercel CLI does not require Developer Mode. The first run can take several minutes while the builder cache is installed.

1. In Vercel, set these variables **only for the Development environment**:
   - `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` from the dev Supabase project.
   - `TURNSTILE_SECRET_KEY=1x0000000000000000000000000000000AA` for local tests.
   - `UPSTASH_REDIS_REST_URL`, `UPSTASH_REDIS_REST_TOKEN`, `DESIGN_HMAC_SECRET`, and `CRON_SECRET`.
2. In `.env.development.local`, keep the dev Supabase client values and add:
   ```dotenv
   VITE_TURNSTILE_SITE_KEY=1x00000000000000000000AA
   ```
3. Run `npm run dev:full` and open `http://localhost:3000`. `vercel dev` downloads the Development environment automatically.
4. In the dev Supabase project, allow the logo MIME types without changing the bucket size limit:
   ```sql
   update storage.buckets
   set allowed_mime_types = array['image/png', 'image/jpeg', 'image/webp']
   where id = 'disenos';
   ```
5. Test at least: one design with a logo, four logos (PNG/JPG/WEBP), five visible logos blocked, hidden and duplicate logos, a logo over 10 MB, the captcha position, and the attachment links in the contact email.

The Turnstile test keys only work with each other and must never reach Production. For Preview, prefer a real widget tied to a stable hostname; use test keys only for internal previews where disabled captcha is acceptable. `npm run dev` and `npm run preview` only serve the frontend; use `npm run dev:full` or a Vercel Preview to test `/api`.

If a previous `vercel dev` run failed with `EPERM: operation not permitted, symlink`, close the terminals, remove `%LOCALAPPDATA%\com.vercel.cli\Cache\builders-vlt`, and run `npm run dev:full` again. Direct `npx vercel dev` still requires Windows Developer Mode.

## Testing and quality

- Tests use Vitest and live next to the modules they cover as `src/**/*.test.ts(x)`.
- DOM-dependent tests opt into jsdom with a file-level `// @vitest-environment jsdom` comment.
- Supabase is disabled during tests so results are deterministic even when `.env.local` exists.
- GitHub Actions runs dependency audit, lint, typecheck, tests, and build on pushes and pull requests to `main` and `develop`.
- Before shipping a change, run:

```bash
npx tsc -b
npm run lint
npm test
npm run build
npm audit --omit=dev --audit-level=high
```

## Deployment

This is a single-page application. The host must rewrite unknown routes to `index.html` so `/admin` does not return a server-side 404.

Vercel configuration is included in `vercel.json`. Import the repository into Vercel, keep the detected Vite settings (`npm run build`, output `dist`), and configure each environment separately: Production, Preview, and Development. The SPA rewrite skips API routes, Vite internals, source modules, and file requests so both production and local full-stack development serve assets correctly.

Turnstile values are per environment. The public site key is embedded at build time; the secret stays server-side. Do not copy the Development test pair or the Production pair into Preview.

For Supabase authentication redirection, set the deployed URL as the Auth **Site URL** in the Supabase dashboard.

## Documentation

- `AGENTS.md` - working conventions, commands, and constraints.
- `MEMORY.md` - architecture decisions, known limitations, and project history.
