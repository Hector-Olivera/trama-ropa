import type { SupabaseClient } from '@supabase/supabase-js'
import {
  ATTACHMENT_PATH_PATTERN,
  DESIGN_BUCKET,
  DESIGN_PATH_PATTERN,
  MAX_ATTACHMENT_FILES,
  MAX_DESIGN_BYTES,
  MAX_LOGO_BYTES,
  MAX_LOGOS,
  MAX_TOTAL_ATTACHMENT_BYTES,
  SIGNED_TTL_SECONDS,
} from './_lib/constants.js'
import { json, methodNotAllowed, readJson } from './_lib/http.js'
import { detectImageMime, mimeForPath } from './_lib/png.js'
import { getSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { verifyTicket } from './_lib/ticket.js'

type FileKind = 'design' | 'logo'

type RequestedFile = {
  path: string
  ticket: string
}

type FinalizedFile = {
  kind: FileKind
  path: string
  url: string
}

type FinalizeResult =
  | { ok: true; file: FinalizedFile; bytes: number }
  | { ok: false; status: number; error: string }

function parseFiles(value: unknown[]): RequestedFile[] | null {
  const files: RequestedFile[] = []

  for (const item of value) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return null
    const record = item as Record<string, unknown>
    const { path, ticket } = record
    if (typeof path !== 'string' || typeof ticket !== 'string') return null
    files.push({ path, ticket })
  }

  return files
}

async function removePaths(admin: SupabaseClient, paths: string[]): Promise<void> {
  const safe = paths.filter((path) => ATTACHMENT_PATH_PATTERN.test(path))
  if (safe.length === 0) return
  try {
    await admin.storage.from(DESIGN_BUCKET).remove(safe)
  } catch (error) {
    console.error('No se pudieron borrar los adjuntos inválidos:', error)
  }
}

async function finalizeFile(
  admin: SupabaseClient,
  path: string,
  ticket: string,
): Promise<FinalizeResult> {
  if (!ATTACHMENT_PATH_PATTERN.test(path)) {
    return { ok: false, status: 400, error: 'Ruta de archivo inválida.' }
  }

  const payload = verifyTicket(ticket)
  if (!payload || payload.path !== path) {
    return { ok: false, status: 403, error: 'El permiso de subida venció o no es válido.' }
  }

  const kind: FileKind = path.startsWith('diseno-') ? 'design' : 'logo'
  const maxBytes = kind === 'design' ? MAX_DESIGN_BYTES : MAX_LOGO_BYTES
  const { data, error } = await admin.storage.from(DESIGN_BUCKET).download(path)
  if (error || !data) {
    return { ok: false, status: 404, error: 'No se encontró el archivo subido.' }
  }

  if (data.size > maxBytes) {
    return {
      ok: false,
      status: 400,
      error: kind === 'design' ? 'El diseño supera el límite de 10 MB.' : 'Un logo supera el límite de 10 MB.',
    }
  }

  const header = new Uint8Array(await data.slice(0, 12).arrayBuffer())
  const expected = mimeForPath(path)
  const actual = detectImageMime(header)
  if (!expected || actual !== expected) {
    return { ok: false, status: 400, error: 'El archivo no es una imagen válida.' }
  }

  const { data: signed, error: signError } = await admin.storage
    .from(DESIGN_BUCKET)
    .createSignedUrl(path, SIGNED_TTL_SECONDS)
  if (signError || !signed?.signedUrl) {
    console.error('No se pudo firmar el archivo:', signError)
    return { ok: false, status: 500, error: 'No se pudo generar el enlace del archivo.' }
  }

  return { ok: true, file: { kind, path, url: signed.signedUrl }, bytes: data.size }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request)
    const admin = getSupabaseAdmin()

    if (body.files !== undefined && !Array.isArray(body.files)) {
      return json({ error: 'La lista de archivos no es válida.' }, 400)
    }

    if (Array.isArray(body.files)) {
      const files = parseFiles(body.files)
      if (!files || files.length === 0 || files.length > MAX_ATTACHMENT_FILES) {
        return json({ error: 'La cantidad de archivos no es válida.' }, 400)
      }

      const paths = files.map((file) => file.path)
      if (new Set(paths).size !== paths.length) {
        return json({ error: 'Hay archivos repetidos.' }, 400)
      }

      const designCount = paths.filter((path) => path.startsWith('diseno-')).length
      const logoCount = paths.filter((path) => path.startsWith('logo-')).length
      if (designCount !== 1 || logoCount > MAX_LOGOS) {
        await removePaths(admin, paths)
        return json({ error: 'La cantidad de archivos no es válida.' }, 400)
      }

      const finalized: FinalizedFile[] = []
      let totalBytes = 0
      for (const file of files) {
        const result = await finalizeFile(admin, file.path, file.ticket)
        if (!result.ok) {
          await removePaths(admin, paths)
          return json({ error: result.error }, result.status)
        }
        totalBytes += result.bytes
        if (totalBytes > MAX_TOTAL_ATTACHMENT_BYTES) {
          await removePaths(admin, paths)
          return json({ error: 'El adjunto supera el límite de 30 MB.' }, 400)
        }
        finalized.push(result.file)
      }

      return json({ files: finalized })
    }

    const path = typeof body.path === 'string' ? body.path : ''
    const ticket = typeof body.ticket === 'string' ? body.ticket : ''
    if (!path || !ticket) return json({ error: 'Faltan datos de la subida.' }, 400)
    if (!DESIGN_PATH_PATTERN.test(path)) return json({ error: 'Ruta de diseño inválida.' }, 400)

    const result = await finalizeFile(admin, path, ticket)
    if (!result.ok) {
      await removePaths(admin, [path])
      return json({ error: result.error }, result.status)
    }

    return json({ url: result.file.url })
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: 'JSON inválido.' }, 400)
    console.error('Error en design-finalize:', error)
    return json({ error: 'No se pudo finalizar la subida.' }, 500)
  }
}

export function GET(): Response {
  return methodNotAllowed()
}
