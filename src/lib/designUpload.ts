import {
  MAX_ATTACHED_LOGOS,
  MAX_DESIGN_ATTACHMENT_BYTES,
  MAX_LOGO_BYTES,
  MAX_TOTAL_ATTACHMENT_BYTES,
  isLogoMime,
} from './attachmentLimits'
import type { LogoUpload } from './designLogos'
import { getSupabaseClient } from './supabase'

const BUCKET = 'disenos'

type PreparedUpload = {
  kind: 'design' | 'logo'
  path: string
  token: string
  ticket: string
}

type FinalizedFile = {
  kind: 'design' | 'logo'
  path: string
  url: string
}

export type UploadedAttachment = {
  url: string
  logos: { url: string; name: string }[]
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

export async function uploadDesign(
  design: Blob,
  logos: LogoUpload[],
  turnstileToken: string,
): Promise<UploadedAttachment> {
  if (logos.length > MAX_ATTACHED_LOGOS) {
    throw new Error(`Se pueden adjuntar hasta ${MAX_ATTACHED_LOGOS} logos.`)
  }
  if (design.size > MAX_DESIGN_ATTACHMENT_BYTES) {
    throw new Error('El diseño supera el límite de 10 MB.')
  }

  let total = design.size
  for (const logo of logos) {
    if (!isLogoMime(logo.type)) {
      throw new Error('Uno de los logos no tiene un formato válido.')
    }
    if (logo.blob.size > MAX_LOGO_BYTES) {
      throw new Error(`El logo "${logo.name}" supera el límite de 10 MB.`)
    }
    total += logo.blob.size
  }
  if (total > MAX_TOTAL_ATTACHMENT_BYTES) {
    throw new Error('El adjunto supera el límite de 30 MB.')
  }

  const requested = [
    { kind: 'design' as const, contentType: 'image/png', size: design.size },
    ...logos.map((logo) => ({
      kind: 'logo' as const,
      contentType: logo.type,
      size: logo.blob.size,
    })),
  ]

  const prepared = await postJson<{ files: PreparedUpload[] }>('/api/design-upload', {
    turnstileToken,
    files: requested,
  })
  if (prepared.files.length !== requested.length) {
    throw new Error('No se pudieron preparar todos los archivos.')
  }

  const client = await getSupabaseClient()
  if (!client) throw new Error('Supabase no está configurado.')

  for (let index = 0; index < prepared.files.length; index += 1) {
    const file = prepared.files[index]
    const blob = index === 0 ? design : logos[index - 1].blob
    const contentType = requested[index].contentType
    const { error } = await client.storage
      .from(BUCKET)
      .uploadToSignedUrl(file.path, file.token, blob, { contentType })
    if (error) throw error
  }

  const finalized = await postJson<{ files: FinalizedFile[] }>('/api/design-finalize', {
    files: prepared.files.map((file) => ({ path: file.path, ticket: file.ticket })),
  })

  const designUrl = finalized.files.find((file) => file.kind === 'design')?.url
  if (!designUrl) throw new Error('No se pudo generar el enlace del diseño.')

  const nameByPath = new Map<string, string>()
  for (let index = 0; index < logos.length; index += 1) {
    nameByPath.set(prepared.files[index + 1].path, logos[index].name)
  }

  return {
    url: designUrl,
    logos: finalized.files
      .filter((file) => file.kind === 'logo')
      .map((file) => ({ url: file.url, name: nameByPath.get(file.path) ?? 'Logo' })),
  }
}
