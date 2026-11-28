import { createHash } from 'node:crypto'
import { Ratelimit } from '@upstash/ratelimit'
import { Redis } from '@upstash/redis'

type Limiters = {
  hourly: Ratelimit
  daily: Ratelimit
}

let limiters: Limiters | null = null

function env(name: string): string {
  const value = process.env[name]?.trim()
  if (!value) throw new Error(`Falta ${name}.`)
  return value
}

function getLimiters(): Limiters {
  if (limiters) return limiters
  const redis = new Redis({
    url: env('UPSTASH_REDIS_REST_URL'),
    token: env('UPSTASH_REDIS_REST_TOKEN'),
  })
  const prefix = `trama:${process.env.VERCEL_ENV?.trim() || 'dev'}`
  limiters = {
    hourly: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(10, '1 h'),
      prefix: `${prefix}:design:hourly`,
      analytics: false,
    }),
    daily: new Ratelimit({
      redis,
      limiter: Ratelimit.slidingWindow(30, '1 d'),
      prefix: `${prefix}:design:daily`,
      analytics: false,
    }),
  }
  return limiters
}

function rateLimitKey(ip: string): string {
  const salt = env('DESIGN_HMAC_SECRET')
  return createHash('sha256').update(`${salt}:${ip}`).digest('hex')
}

export async function checkDesignRateLimit(ip: string): Promise<boolean> {
  const key = rateLimitKey(ip)
  const current = getLimiters()
  const [hourly, daily] = await Promise.all([
    current.hourly.limit(key),
    current.daily.limit(key),
  ])
  return hourly.success && daily.success
}
