export const DESIGN_BUCKET = 'disenos'
export const MAX_DESIGN_BYTES = 10 * 1024 * 1024
export const MAX_LOGO_BYTES = 10 * 1024 * 1024
export const MAX_LOGOS = 4
export const MAX_ATTACHMENT_FILES = 1 + MAX_LOGOS
export const MAX_TOTAL_ATTACHMENT_BYTES = 30 * 1024 * 1024
export const SIGNED_TTL_SECONDS = 7 * 24 * 60 * 60
export const DESIGN_RETENTION_MS = 8 * 24 * 60 * 60 * 1000
export const TURNSTILE_ACTION = 'design-upload'

const UUID_V4 = '[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}'

export const DESIGN_PATH_PATTERN = new RegExp(`^diseno-${UUID_V4}\\.png$`)
export const LOGO_PATH_PATTERN = new RegExp(`^logo-${UUID_V4}\\.(?:png|jpg|webp)$`)
export const ATTACHMENT_PATH_PATTERN = new RegExp(
  `^(?:diseno-${UUID_V4}\\.png|logo-${UUID_V4}\\.(?:png|jpg|webp))$`,
)
