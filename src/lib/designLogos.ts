import type { Layer } from '../types'
import {
  MAX_ATTACHED_LOGOS,
  MAX_LOGO_BYTES,
  MAX_TOTAL_ATTACHMENT_BYTES,
  isLogoMime,
  type LogoMime,
} from './attachmentLimits'
import { isBlobRef } from './blobReferences'
import { getBlobByRef } from './storage'

export type LogoUpload = {
  blob: Blob
  name: string
  type: LogoMime
}

type VisibleLogoRef = {
  ref: string
  fallbackRef: string
  name: string
}

export function listVisibleLogoRefs(layers: Layer[]): VisibleLogoRef[] {
  const seen = new Set<string>()
  const refs: VisibleLogoRef[] = []

  for (const layer of layers) {
    if (layer.type !== 'image' || !layer.visible) continue
    const ref = layer.originalSrc ?? layer.src
    if (!isBlobRef(ref) || seen.has(ref)) continue
    seen.add(ref)
    refs.push({ ref, fallbackRef: layer.src, name: layer.name })
  }

  return refs
}

export function countVisibleLogos(layers: Layer[]): number {
  return listVisibleLogoRefs(layers).length
}

export async function collectVisibleLogoBlobs(layers: Layer[]): Promise<LogoUpload[]> {
  const refs = listVisibleLogoRefs(layers)
  if (refs.length > MAX_ATTACHED_LOGOS) {
    throw new Error(
      `El diseño usa ${refs.length} logos visibles. El máximo para adjuntar es ${MAX_ATTACHED_LOGOS}. Ocultá o eliminá los que no necesites.`,
    )
  }

  const logos: LogoUpload[] = []
  let total = 0

  for (const { ref, fallbackRef, name } of refs) {
    const original = await getBlobByRef(ref)
    const originalIsValid =
      original !== null && isLogoMime(original.type) && original.size <= MAX_LOGO_BYTES
    const blob = originalIsValid ? original : await getBlobByRef(fallbackRef)

    if (!blob) {
      throw new Error(`No se pudo recuperar el logo "${name}". Volvé a subirlo.`)
    }
    const type = blob.type
    if (!isLogoMime(type)) {
      throw new Error(`El logo "${name}" no tiene un formato válido. Volvé a subirlo.`)
    }
    if (blob.size > MAX_LOGO_BYTES) {
      throw new Error(`El logo "${name}" supera el límite de 10 MB.`)
    }

    total += blob.size
    if (total > MAX_TOTAL_ATTACHMENT_BYTES) {
      throw new Error('Los logos superan el límite de 30 MB para el adjunto.')
    }

    logos.push({ blob, name, type })
  }

  return logos
}
