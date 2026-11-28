import { TURNSTILE_ACTION } from './constants.js'

type TurnstileResponse = {
  success?: boolean
  action?: string
  hostname?: string
  'error-codes'?: string[]
}

export async function verifyTurnstile(token: string, ip: string): Promise<boolean> {
  const secret = process.env.TURNSTILE_SECRET_KEY?.trim()
  if (!secret) throw new Error('Falta TURNSTILE_SECRET_KEY.')

  const body = new URLSearchParams({ secret, response: token, remoteip: ip })
  const response = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
    method: 'POST',
    body,
  })
  if (!response.ok) throw new Error('No se pudo verificar Turnstile.')

  const data = (await response.json()) as TurnstileResponse
  if (data.success !== true) return false
  if (data.action && data.action !== TURNSTILE_ACTION) return false
  return true
}
