export const MAX_DESIGN_ATTACHMENTS = 2
export const MAX_ATTACHED_LOGOS = 4
export const MAX_DESIGN_ATTACHMENT_BYTES = 10 * 1024 * 1024
export const MAX_LOGO_BYTES = 10 * 1024 * 1024
export const MAX_TOTAL_ATTACHMENT_BYTES = 30 * 1024 * 1024

export const LOGO_MIMES = ['image/png', 'image/jpeg', 'image/webp'] as const
export type LogoMime = (typeof LOGO_MIMES)[number]

export function isLogoMime(value: string): value is LogoMime {
  return (LOGO_MIMES as readonly string[]).includes(value)
}
