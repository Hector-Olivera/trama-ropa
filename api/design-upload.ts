import { randomUUID } from 'node:crypto'
import {
  DESIGN_BUCKET,
  MAX_ATTACHMENT_FILES,
  MAX_DESIGN_BYTES,
  MAX_LOGO_BYTES,
  MAX_LOGOS,
  MAX_TOTAL_ATTACHMENT_BYTES,
} from './_lib/constants.js'
import { getClientIp, json, methodNotAllowed, readJson } from './_lib/http.js'
import { extensionForMime, isImageMime, type ImageMime } from './_lib/png.js'
import { checkDesignRateLimit } from './_lib/rateLimit.js'
import { getSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { createTicket } from './_lib/ticket.js'
import { verifyTurnstile } from './_lib/turnstile.js'

type FileKind = 'design' | 'logo'

type RequestedFile = {
  kind: FileKind
  contentType: string
  size: number
}

type PreparedFile = {
  kind: FileKind
  path: string
  token: string
  ticket: string
}

function parseFiles(value: unknown[]): RequestedFile[] | null {
  const files: RequestedFile[] = []

  for (const item of value) {
    if (typeof item !== 'object' || item === null || Array.isArray(item)) return null
    const record = item as Record<string, unknown>
    const { kind, contentType, size } = record
    if (kind !== 'design' && kind !== 'logo') return null
    if (typeof contentType !== 'string') return null
    if (typeof size !== 'number' || !Number.isFinite(size) || size <= 0) return null
    files.push({ kind, contentType, size })
  }

  return files
}

function validateFiles(files: RequestedFile[]): string | null {
  if (files.length === 0 || files.length > MAX_ATTACHMENT_FILES) {
    return 'La cantidad de archivos no es válida.'
  }

  const designs = files.filter((file) => file.kind === 'design')
  const logos = files.filter((file) => file.kind === 'logo')
  if (designs.length !== 1) return 'Falta el diseño.'
  if (logos.length > MAX_LOGOS) return `Se pueden adjuntar hasta ${MAX_LOGOS} logos.`

  for (const file of files) {
    if (file.kind === 'design') {
      if (file.contentType !== 'image/png') return 'El diseño debe ser un PNG.'
      if (file.size > MAX_DESIGN_BYTES) return 'El diseño supera el límite de 10 MB.'
      continue
    }
    if (!isImageMime(file.contentType)) return 'El logo debe ser PNG, JPG o WEBP.'
    if (file.size > MAX_LOGO_BYTES) return 'Un logo supera el límite de 10 MB.'
  }

  const total = files.reduce((sum, file) => sum + file.size, 0)
  if (total > MAX_TOTAL_ATTACHMENT_BYTES) return 'El adjunto supera el límite de 30 MB.'
  return null
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request)
    const token = typeof body.turnstileToken === 'string' ? body.turnstileToken : ''
    if (!token) return json({ error: 'Falta la verificación de Turnstile.' }, 400)

    const ip = getClientIp(request)
    if (!(await verifyTurnstile(token, ip))) {
      return json({ error: 'No se pudo verificar que seas humano.' }, 403)
    }
    if (!(await checkDesignRateLimit(ip))) {
      return json({ error: 'Demasiados intentos. Esperá unos minutos.' }, 429)
    }

    if (body.files !== undefined && !Array.isArray(body.files)) {
      return json({ error: 'La lista de archivos no es válida.' }, 400)
    }

    const files = Array.isArray(body.files) ? parseFiles(body.files) : null
    if (Array.isArray(body.files) && !files) {
      return json({ error: 'Los datos de los archivos no son válidos.' }, 400)
    }

    if (!files) {
      const path = `diseno-${randomUUID()}.png`
      const admin = getSupabaseAdmin()
      const { data, error } = await admin.storage
        .from(DESIGN_BUCKET)
        .createSignedUploadUrl(path)
      if (error || !data?.token) {
        console.error('No se pudo crear la URL firmada de subida:', error)
        return json({ error: 'No se pudo preparar la subida.' }, 500)
      }

      return json({ path, token: data.token, ticket: createTicket(path) })
    }

    const invalid = validateFiles(files)
    if (invalid) return json({ error: invalid }, 400)

    const admin = getSupabaseAdmin()
    const prepared: PreparedFile[] = []

    for (const file of files) {
      const extension =
        file.kind === 'design' ? 'png' : extensionForMime(file.contentType as ImageMime)
      const prefix = file.kind === 'design' ? 'diseno' : 'logo'
      const path = `${prefix}-${randomUUID()}.${extension}`
      const { data, error } = await admin.storage
        .from(DESIGN_BUCKET)
        .createSignedUploadUrl(path)
      if (error || !data?.token) {
        console.error('No se pudo crear la URL firmada de subida:', error)
        return json({ error: 'No se pudo preparar la subida.' }, 500)
      }
      prepared.push({ kind: file.kind, path, token: data.token, ticket: createTicket(path) })
    }

    return json({ files: prepared })
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: 'JSON inválido.' }, 400)
    console.error('Error en design-upload:', error)
    return json({ error: 'No se pudo preparar la subida.' }, 500)
  }
}

export function GET(): Response {
  return methodNotAllowed()
}
