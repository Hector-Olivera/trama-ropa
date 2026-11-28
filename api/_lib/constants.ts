export const DESIGN_BUCKET = 'disenos'
export const MAX_DESIGN_BYTES = 10 * 1024 * 1024
export const SIGNED_TTL_SECONDS = 7 * 24 * 60 * 60
export const DESIGN_RETENTION_MS = 8 * 24 * 60 * 60 * 1000
export const TURNSTILE_ACTION = 'design-upload'
export const DESIGN_PATH_PATTERN =
  /^diseno-[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}\.png$/
