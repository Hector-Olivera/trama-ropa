import { afterEach, describe, expect, it, vi } from 'vitest'
import { DESIGN_PATH_PATTERN } from '../../api/_lib/constants'
import { hasPngSignature } from '../../api/_lib/png'
import { createTicket, verifyTicket } from '../../api/_lib/ticket'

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
