import { createHmac, timingSafeEqual } from 'node:crypto'

type TicketPayload = {
  path: string
  exp: number
}

const TICKET_TTL_MS = 5 * 60 * 1000

function secret(): string {
  const value = process.env.DESIGN_HMAC_SECRET?.trim()
  if (!value) throw new Error('Falta DESIGN_HMAC_SECRET.')
  return value
}

function sign(payload: string): string {
  return createHmac('sha256', secret()).update(payload).digest('base64url')
}

export function createTicket(path: string): string {
  const payload = Buffer.from(
    JSON.stringify({ path, exp: Date.now() + TICKET_TTL_MS } satisfies TicketPayload),
  ).toString('base64url')
  return `${payload}.${sign(payload)}`
}

export function verifyTicket(ticket: string): TicketPayload | null {
  const [payload, signature, ...rest] = ticket.split('.')
  if (!payload || !signature || rest.length > 0) return null

  const expected = sign(payload)
  if (expected.length !== signature.length) return null
  if (!timingSafeEqual(Buffer.from(expected), Buffer.from(signature))) return null

  try {
    const parsed = JSON.parse(Buffer.from(payload, 'base64url').toString()) as unknown
    if (typeof parsed !== 'object' || parsed === null) return null
    const { path, exp } = parsed as Partial<TicketPayload>
    if (typeof path !== 'string' || typeof exp !== 'number' || exp < Date.now()) return null
    return { path, exp }
  } catch {
    return null
  }
}
