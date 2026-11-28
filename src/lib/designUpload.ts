import { getSupabaseClient } from './supabase'

const BUCKET = 'disenos'

type PreparedUpload = {
  path: string
  token: string
  ticket: string
}

async function postJson<T>(url: string, body: unknown): Promise<T> {
  const response = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify(body),
  })
  const data = (await response.json().catch(() => ({}))) as { error?: unknown }
  if (!response.ok) {
    const message = typeof data.error === 'string' ? data.error : 'No se pudo completar la subida.'
    throw new Error(message)
  }
  return data as T
}

export async function uploadDesign(blob: Blob, turnstileToken: string): Promise<string> {
  const prepared = await postJson<PreparedUpload>('/api/design-upload', { turnstileToken })

  const client = await getSupabaseClient()
  if (!client) throw new Error('Supabase no está configurado.')

  const { error } = await client.storage
    .from(BUCKET)
    .uploadToSignedUrl(prepared.path, prepared.token, blob, { contentType: 'image/png' })
  if (error) throw error

  const finalized = await postJson<{ url: string }>('/api/design-finalize', {
    path: prepared.path,
    ticket: prepared.ticket,
  })
  return finalized.url
}
