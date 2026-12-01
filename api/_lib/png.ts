const PNG_SIGNATURE = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])

export const IMAGE_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const
export type ImageMime = (typeof IMAGE_MIMES)[number]

export function hasPngSignature(bytes: Uint8Array): boolean {
  if (bytes.length < PNG_SIGNATURE.length) return false
  return PNG_SIGNATURE.every((byte, index) => bytes[index] === byte)
}

export function hasJpegSignature(bytes: Uint8Array): boolean {
  return bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff
}

export function hasWebpSignature(bytes: Uint8Array): boolean {
  if (bytes.length < 12) return false
  const riff =
    bytes[0] === 0x52 && bytes[1] === 0x49 && bytes[2] === 0x46 && bytes[3] === 0x46
  const webp =
    bytes[8] === 0x57 && bytes[9] === 0x45 && bytes[10] === 0x42 && bytes[11] === 0x50
  return riff && webp
}

export function detectImageMime(bytes: Uint8Array): ImageMime | null {
  if (hasPngSignature(bytes)) return 'image/png'
  if (hasJpegSignature(bytes)) return 'image/jpeg'
  if (hasWebpSignature(bytes)) return 'image/webp'
  return null
}

export function mimeForPath(path: string): ImageMime | null {
  if (path.endsWith('.png')) return 'image/png'
  if (path.endsWith('.jpg')) return 'image/jpeg'
  if (path.endsWith('.webp')) return 'image/webp'
  return null
}

export function extensionForMime(mime: ImageMime): 'png' | 'jpg' | 'webp' {
  if (mime === 'image/jpeg') return 'jpg'
  if (mime === 'image/webp') return 'webp'
  return 'png'
}

export function isImageMime(value: string): value is ImageMime {
  return (IMAGE_MIMES as readonly string[]).includes(value)
}
