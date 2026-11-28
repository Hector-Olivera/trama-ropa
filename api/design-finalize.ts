import {
  DESIGN_BUCKET,
  DESIGN_PATH_PATTERN,
  MAX_DESIGN_BYTES,
  SIGNED_TTL_SECONDS,
} from './_lib/constants.js'
import { json, methodNotAllowed, readJson } from './_lib/http.js'
import { hasPngSignature } from './_lib/png.js'
import { getSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { verifyTicket } from './_lib/ticket.js'

async function removeInvalid(path: string): Promise<void> {
  try {
    await getSupabaseAdmin().storage.from(DESIGN_BUCKET).remove([path])
  } catch (error) {
    console.error('No se pudo borrar el diseño inválido:', error)
  }
}

export async function POST(request: Request): Promise<Response> {
  try {
    const body = await readJson(request)
    const path = typeof body.path === 'string' ? body.path : ''
    const ticket = typeof body.ticket === 'string' ? body.ticket : ''
    if (!path || !ticket) return json({ error: 'Faltan datos de la subida.' }, 400)
    if (!DESIGN_PATH_PATTERN.test(path)) return json({ error: 'Ruta de diseño inválida.' }, 400)

    const payload = verifyTicket(ticket)
    if (!payload || payload.path !== path) {
      return json({ error: 'El permiso de subida venció o no es válido.' }, 403)
    }

    const admin = getSupabaseAdmin()
    const { data, error } = await admin.storage.from(DESIGN_BUCKET).download(path)
    if (error || !data) return json({ error: 'No se encontró el diseño subido.' }, 404)

    if (data.size > MAX_DESIGN_BYTES) {
      await removeInvalid(path)
      return json({ error: 'El diseño supera el límite de 10 MB.' }, 400)
    }

    const header = new Uint8Array(await data.slice(0, 8).arrayBuffer())
    if (!hasPngSignature(header)) {
      await removeInvalid(path)
      return json({ error: 'El archivo no es un PNG válido.' }, 400)
    }

    const { data: signed, error: signError } = await admin.storage
      .from(DESIGN_BUCKET)
      .createSignedUrl(path, SIGNED_TTL_SECONDS)
    if (signError || !signed?.signedUrl) {
      console.error('No se pudo firmar el diseño:', signError)
      return json({ error: 'No se pudo generar el enlace del diseño.' }, 500)
    }

    return json({ url: signed.signedUrl })
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: 'JSON inválido.' }, 400)
    console.error('Error en design-finalize:', error)
    return json({ error: 'No se pudo finalizar la subida.' }, 500)
  }
}

export function GET(): Response {
  return methodNotAllowed()
}
