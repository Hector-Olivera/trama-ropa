import { DESIGN_BUCKET, DESIGN_RETENTION_MS } from './_lib/constants.js'
import { json, methodNotAllowed } from './_lib/http.js'
import { getSupabaseAdmin } from './_lib/supabaseAdmin.js'

const DELETE_CHUNK = 100

export async function GET(request: Request): Promise<Response> {
  const secret = process.env.CRON_SECRET?.trim()
  const authorization = request.headers.get('authorization')
  if (!secret || authorization !== `Bearer ${secret}`) {
    return json({ error: 'No autorizado.' }, 401)
  }

  try {
    const admin = getSupabaseAdmin()
    const cutoff = Date.now() - DESIGN_RETENTION_MS
    const { data, error } = await admin.storage.from(DESIGN_BUCKET).list('', {
      limit: 1000,
      sortBy: { column: 'created_at', order: 'asc' },
    })
    if (error) {
      console.error('No se pudo listar los diseños:', error)
      return json({ error: 'No se pudo limpiar el bucket.' }, 500)
    }

    const expired = (data ?? [])
      .filter((item) => {
        if (!item.id || !item.created_at) return false
        return new Date(item.created_at).getTime() < cutoff
      })
      .map((item) => item.name)

    for (let index = 0; index < expired.length; index += DELETE_CHUNK) {
      const chunk = expired.slice(index, index + DELETE_CHUNK)
      const { error: removeError } = await admin.storage.from(DESIGN_BUCKET).remove(chunk)
      if (removeError) {
        console.error('No se pudieron borrar diseños vencidos:', removeError)
        return json({ error: 'No se pudieron borrar todos los diseños.' }, 500)
      }
    }

    return json({ deleted: expired.length })
  } catch (error) {
    console.error('Error en design-cleanup:', error)
    return json({ error: 'No se pudo limpiar el bucket.' }, 500)
  }
}

export function POST(): Response {
  return methodNotAllowed()
}
