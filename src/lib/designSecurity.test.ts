import { afterEach, describe, expect, it, vi } from 'vitest'
import {
  ATTACHMENT_PATH_PATTERN,
  DESIGN_PATH_PATTERN,
  LOGO_PATH_PATTERN,
  MAX_LOGOS,
  MAX_LOGO_BYTES as API_MAX_LOGO_BYTES,
  MAX_TOTAL_ATTACHMENT_BYTES as API_MAX_TOTAL_ATTACHMENT_BYTES,
} from '../../api/_lib/constants'
import {
  detectImageMime,
  extensionForMime,
  hasJpegSignature,
  hasPngSignature,
  hasWebpSignature,
  mimeForPath,
} from '../../api/_lib/png'
import { createTicket, verifyTicket } from '../../api/_lib/ticket'
import {
  MAX_ATTACHED_LOGOS,
  MAX_LOGO_BYTES,
  MAX_TOTAL_ATTACHMENT_BYTES,
} from './attachmentLimits'

afterEach(() => {
  vi.restoreAllMocks()
  vi.unstubAllEnvs()
})

describe('hasPngSignature', () => {
  it('acepta la firma PNG', () => {
    expect(hasPngSignature(new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]))).toBe(
      true,
    )
  })

  it('rechaza otros archivos o datos cortos', () => {
    expect(hasPngSignature(new Uint8Array([0x89, 0x50, 0x4e]))).toBe(false)
    expect(hasPngSignature(new TextEncoder().encode('no es png'))).toBe(false)
  })
})

describe('ticket de subida', () => {
  it('firma y verifica una ruta', () => {
    vi.stubEnv('DESIGN_HMAC_SECRET', 'test-secret')
    const path = 'diseno-123e4567-e89b-42d3-a456-426614174000.png'

    const ticket = createTicket(path)

    expect(verifyTicket(ticket)).toMatchObject({ path })
  })

  it('rechaza un ticket manipulado', () => {
    vi.stubEnv('DESIGN_HMAC_SECRET', 'test-secret')
    const ticket = createTicket('diseno-123e4567-e89b-42d3-a456-426614174000.png')
    const tampered = `${ticket.slice(0, -1)}x`

    expect(verifyTicket(tampered)).toBeNull()
  })

  it('rechaza un ticket vencido', () => {
    vi.stubEnv('DESIGN_HMAC_SECRET', 'test-secret')
    const now = Date.now()
    vi.spyOn(Date, 'now').mockReturnValue(now)
    const ticket = createTicket('diseno-123e4567-e89b-42d3-a456-426614174000.png')
    vi.spyOn(Date, 'now').mockReturnValue(now + 6 * 60 * 1000)

    expect(verifyTicket(ticket)).toBeNull()
  })
})

describe('DESIGN_PATH_PATTERN', () => {
  it('acepta rutas generadas por la API', () => {
    expect(DESIGN_PATH_PATTERN.test('diseno-123e4567-e89b-42d3-a456-426614174000.png')).toBe(true)
  })

  it('rechaza rutas arbitrarias', () => {
    expect(DESIGN_PATH_PATTERN.test('../otro.png')).toBe(false)
    expect(DESIGN_PATH_PATTERN.test('diseno-123.png')).toBe(false)
  })
})

describe('LOGO_PATH_PATTERN', () => {
  it('acepta PNG, JPG y WEBP', () => {
    expect(LOGO_PATH_PATTERN.test('logo-123e4567-e89b-42d3-a456-426614174000.png')).toBe(true)
    expect(LOGO_PATH_PATTERN.test('logo-123e4567-e89b-42d3-a456-426614174000.jpg')).toBe(true)
    expect(LOGO_PATH_PATTERN.test('logo-123e4567-e89b-42d3-a456-426614174000.webp')).toBe(true)
  })

  it('rechaza otros formatos y rutas', () => {
    expect(LOGO_PATH_PATTERN.test('logo-123e4567-e89b-42d3-a456-426614174000.gif')).toBe(false)
    expect(LOGO_PATH_PATTERN.test('diseno-123e4567-e89b-42d3-a456-426614174000.png')).toBe(false)
  })
})

describe('ATTACHMENT_PATH_PATTERN', () => {
  it('acepta diseños y logos', () => {
    expect(ATTACHMENT_PATH_PATTERN.test('diseno-123e4567-e89b-42d3-a456-426614174000.png')).toBe(
      true,
    )
    expect(ATTACHMENT_PATH_PATTERN.test('logo-123e4567-e89b-42d3-a456-426614174000.webp')).toBe(
      true,
    )
  })

  it('rechaza rutas arbitrarias', () => {
    expect(ATTACHMENT_PATH_PATTERN.test('../logo.png')).toBe(false)
    expect(ATTACHMENT_PATH_PATTERN.test('logo-123.png')).toBe(false)
  })
})

describe('detección de imágenes', () => {
  const png = new Uint8Array([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a])
  const jpeg = new Uint8Array([0xff, 0xd8, 0xff, 0xe0])
  const webp = new Uint8Array([
    0x52, 0x49, 0x46, 0x46, 0x00, 0x00, 0x00, 0x00, 0x57, 0x45, 0x42, 0x50,
  ])

  it('reconoce PNG, JPEG y WEBP', () => {
    expect(hasJpegSignature(jpeg)).toBe(true)
    expect(hasWebpSignature(webp)).toBe(true)
    expect(detectImageMime(png)).toBe('image/png')
    expect(detectImageMime(jpeg)).toBe('image/jpeg')
    expect(detectImageMime(webp)).toBe('image/webp')
  })

  it('rechaza datos desconocidos o cortos', () => {
    expect(detectImageMime(new Uint8Array([0xff, 0xd8]))).toBeNull()
    expect(detectImageMime(new TextEncoder().encode('no es imagen'))).toBeNull()
  })

  it('relaciona extensión y MIME', () => {
    expect(mimeForPath('logo.jpg')).toBe('image/jpeg')
    expect(mimeForPath('logo.webp')).toBe('image/webp')
    expect(mimeForPath('logo.png')).toBe('image/png')
    expect(extensionForMime('image/jpeg')).toBe('jpg')
    expect(extensionForMime('image/webp')).toBe('webp')
    expect(extensionForMime('image/png')).toBe('png')
  })
})

describe('límites compartidos', () => {
  it('mantiene sincronizados cliente y API', () => {
    expect(MAX_ATTACHED_LOGOS).toBe(MAX_LOGOS)
    expect(MAX_LOGO_BYTES).toBe(API_MAX_LOGO_BYTES)
    expect(MAX_TOTAL_ATTACHMENT_BYTES).toBe(API_MAX_TOTAL_ATTACHMENT_BYTES)
  })
})
