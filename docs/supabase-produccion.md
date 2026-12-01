# Supabase en producción

Guía versionada para aplicar el esquema, los buckets y las policies del proyecto
de **producción**. No incluye claves secretas: sólo el UID público del admin y la
configuración de buckets.

- Proyecto: `https://envdqzcccalcvykinurr.supabase.co`
- Sitio: `https://trama-ropa.vercel.app/`
- Admin UID: `927871bb-e3c9-472b-80a3-8f94e844ad6c`

Si el UID del usuario admin cambia, reemplazalo en `public.is_trama_admin()` antes
de aplicar las policies. El UID se copia de **Authentication → Users**.

## Orden seguro

No aplicar las policies AAL2 antes de enrolar TOTP: el admin quedaría sin permiso
de escritura.

1. Aplicar el esquema de `site_content` y los buckets.
2. Desplegar el código nuevo.
3. Entrar a `/admin` y enrolar TOTP con el admin de producción.
4. Aplicar la función `is_trama_admin()` y las policies AAL2.
5. Verificar lectura pública, escritura denegada sin AAL2 y escritura con AAL2.

Si por error se aplican las policies antes del TOTP, recuperar temporalmente la
escritura con una policy para el UID del admin sin la condición `aal2`, enrolar el
factor y después restaurar las policies de este documento.

## 1. Esquema de contenido

Ejecutar en el **SQL Editor** como `postgres`. Si la tabla ya existe, este bloque
no la recrea; el código sólo usa `id`, `content` y `updated_at`.

```sql
create table if not exists public.site_content (
  id integer primary key default 1,
  content jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  constraint site_content_singleton check (id = 1)
);

alter table public.site_content
  add column if not exists content jsonb not null default '{}'::jsonb;

alter table public.site_content
  add column if not exists updated_at timestamptz not null default now();

alter table public.site_content enable row level security;

grant select on public.site_content to anon, authenticated;
grant insert, update, delete on public.site_content to authenticated;
```

## 2. Buckets

### `media` — imágenes del contenido

Bucket público para lectura y escritura sólo para el admin AAL2.

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'media',
  'media',
  true,
  5242880,
  array['image/png', 'image/jpeg', 'image/webp', 'image/gif']
)
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;
```

### `disenos` — adjuntos del editor

Bucket privado, sólo accesible por la API con `service_role`. No lleva policies.
Guarda el PNG del diseño y hasta 4 logos originales (PNG/JPG/WEBP).

```sql
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('disenos', 'disenos', false, 10485760, array['image/png', 'image/jpeg', 'image/webp'])
on conflict (id) do update set
  public = excluded.public,
  file_size_limit = excluded.file_size_limit,
  allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "disenos subir anon" on storage.objects;
drop policy if exists "disenos leer anon" on storage.objects;
drop policy if exists "disenos_admin_all" on storage.objects;
```

## 3. Función y policies AAL2

Aplicar recién después de enrolar TOTP.

```sql
create or replace function public.is_trama_admin()
returns boolean
language sql
stable
security invoker
set search_path = ''
as $$
  select
    (select auth.uid()) = '927871bb-e3c9-472b-80a3-8f94e844ad6c'::uuid
    and coalesce((select auth.jwt() ->> 'aal'), '') = 'aal2';
$$;

revoke all on function public.is_trama_admin() from public;
revoke execute on function public.is_trama_admin() from anon;
grant execute on function public.is_trama_admin() to authenticated;

drop policy if exists "contenido legible por todos" on public.site_content;
drop policy if exists "site_content_select_public" on public.site_content;
drop policy if exists "site_content_insert_admin" on public.site_content;
drop policy if exists "site_content_update_admin" on public.site_content;
drop policy if exists "site_content_delete_admin" on public.site_content;

create policy "site_content_select_public"
  on public.site_content for select
  to anon, authenticated
  using (true);

create policy "site_content_insert_admin"
  on public.site_content for insert
  to authenticated
  with check (public.is_trama_admin());

create policy "site_content_update_admin"
  on public.site_content for update
  to authenticated
  using (public.is_trama_admin())
  with check (public.is_trama_admin());

create policy "site_content_delete_admin"
  on public.site_content for delete
  to authenticated
  using (public.is_trama_admin());

drop policy if exists "media editable por autenticados" on storage.objects;
drop policy if exists "media_admin_all" on storage.objects;

create policy "media_admin_all"
  on storage.objects for all
  to authenticated
  using (bucket_id = 'media' and public.is_trama_admin())
  with check (bucket_id = 'media' and public.is_trama_admin());
```

`is_trama_admin()` exige el UID del admin **y** `aal2`. Una sesión con sólo
contraseña puede leer el contenido público, pero no escribir.

## 4. Verificación

Con la publishable/anon key:

```bash
curl -i "https://envdqzcccalcvykinurr.supabase.co/rest/v1/site_content?select=id,updated_at" \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY"
```

Debe devolver la fila `id = 1` o una lista vacía, nunca un error de RLS.

```bash
curl -i -X POST "https://envdqzcccalcvykinurr.supabase.co/rest/v1/rpc/is_trama_admin" \
  -H "apikey: $SUPABASE_ANON_KEY" \
  -H "Authorization: Bearer $SUPABASE_ANON_KEY" \
  -H "Content-Type: application/json" \
  -d '{}'
```

Debe devolver `401`/`403`. Si devuelve `false`, falta revocar la ejecución para
`anon`.

Comprobar buckets:

```sql
select id, public, file_size_limit, allowed_mime_types
from storage.buckets
where id in ('media', 'disenos');
```

Comprobar el flujo real:

1. Entrar a `/admin` con el admin de producción y TOTP.
2. Guardar un cambio; la fila `id = 1` de `site_content` debe actualizar
   `updated_at`.
3. Subir una imagen; debe aparecer en **Storage → media**.
4. Adjuntar un diseño desde el editor; debe aparecer en **Storage → disenos** un
   `diseno-*.png` y, si usaste logos, archivos `logo-*.png|jpg|webp`. El mail debe
   llevar el enlace firmado del diseño y de cada logo.
5. Enviar el formulario de contacto con hCaptcha.

## 5. Variables de Vercel

Cliente, en **Production**:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_ANON_KEY`
- `VITE_ADMIN_EMAIL`
- `VITE_CONTACT_ACCESS_KEY`
- `VITE_TURNSTILE_SITE_KEY`

Servidor, en **Production**, nunca con prefijo `VITE_`:

- `SUPABASE_URL`
- `SUPABASE_SERVICE_ROLE_KEY`
- `TURNSTILE_SECRET_KEY`
- `UPSTASH_REDIS_REST_URL`
- `UPSTASH_REDIS_REST_TOKEN`
- `DESIGN_HMAC_SECRET`
- `CRON_SECRET`

`VITE_TURNSTILE_SITE_KEY` se hornea en el build: tiene que estar disponible para
Vite en Production. Si está guardada como Secret compartida y el build no la ve,
crear una variable project-level de tipo Config para Production.

En **Authentication → URL Configuration**:

- **Site URL**: `https://trama-ropa.vercel.app/`
- **Redirect URLs**: la misma URL exacta, sin wildcards.

## 6. Notas

- El contenido arranca de cero en la nube: el primer guardado del admin crea la
  fila `id = 1`.
- La fila vieja de producción sigue visible hasta que el admin guarde con el
  código nuevo.
- `disenos` no tiene policies: sólo la API con `service_role` lo usa.
- El cron diario de `vercel.json` llama a `/api/design-cleanup` con
  `Authorization: Bearer $CRON_SECRET`.
- No pegar `SUPABASE_SERVICE_ROLE_KEY` ni `TURNSTILE_SECRET_KEY` en este
  documento, en el cliente ni en variables `VITE_`.
