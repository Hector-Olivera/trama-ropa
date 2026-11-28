import { randomUUID } from 'node:crypto'
import { DESIGN_BUCKET } from './_lib/constants.js'
import { getClientIp, json, methodNotAllowed, readJson } from './_lib/http.js'
import { checkDesignRateLimit } from './_lib/rateLimit.js'
import { getSupabaseAdmin } from './_lib/supabaseAdmin.js'
import { createTicket } from './_lib/ticket.js'
import { verifyTurnstile } from './_lib/turnstile.js'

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
  } catch (error) {
    if (error instanceof SyntaxError) return json({ error: 'JSON inválido.' }, 400)
    console.error('Error en design-upload:', error)
    return json({ error: 'No se pudo preparar la subida.' }, 500)
  }
}

export function GET(): Response {
  return methodNotAllowed()
}
