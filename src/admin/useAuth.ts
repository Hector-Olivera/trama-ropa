import { useCallback, useEffect, useState } from 'react'
import type { Session, SupabaseClient } from '@supabase/supabase-js'
import { ADMIN_EMAIL, isLocalModeAllowed, isSupabaseConfigured } from '../lib/env'
import { createEphemeralSupabaseClient, getSupabaseClient } from '../lib/supabase'
import { STORAGE_KEYS } from '../lib/storage-keys'

export const DEFAULT_PASSWORD = 'trama'

export type LoginResult = { ok: boolean; error?: string }

export type AuthStatus =
  | 'loading'
  | 'unauthenticated'
  | 'mfa-enroll'
  | 'mfa-challenge'
  | 'authenticated'
  | 'error'

export type MfaChallenge = {
  factorId: string
  challengeId?: string
  qrCode?: string
  secret?: string
}

export type Auth = {
  isAuthed: boolean
  loading: boolean
  status: AuthStatus
  error: string | null
  challenge: MfaChallenge | null
  login: (password: string) => Promise<LoginResult>
  logout: () => void
  changePassword: (current: string, next: string) => Promise<boolean>
  hasCustomPassword: boolean
  enrollMfa: () => Promise<LoginResult>
  verifyMfa: (code: string) => Promise<LoginResult>
}

export function mapAuthError(message: string): string {
  const normalized = message.toLowerCase()
  if (normalized.includes('invalid login credentials')) return 'Email o contraseña incorrectos.'
  if (normalized.includes('email not confirmed')) return 'El email no está confirmado en Supabase.'
  if (normalized.includes('invalid api key')) return 'Configuración de Supabase inválida (API key).'
  if (normalized.includes('invalid totp') || normalized.includes('invalid mfa')) {
    return 'Código de verificación incorrecto.'
  }
  if (normalized.includes('rate limit')) return 'Demasiados intentos. Esperá un momento.'
  return message
}

const HASH_KEY = STORAGE_KEYS.adminHash
const SESSION_KEY = STORAGE_KEYS.adminSession

async function sha256(text: string): Promise<string> {
  const data = new TextEncoder().encode(text)
  const digest = await crypto.subtle.digest('SHA-256', data)
  return Array.from(new Uint8Array(digest))
    .map((byte) => byte.toString(16).padStart(2, '0'))
    .join('')
}

function storedHash(): string | null {
  return localStorage.getItem(HASH_KEY)
}

function useLocalAuth(): Auth {
  const [isAuthed, setIsAuthed] = useState(() => localStorage.getItem(SESSION_KEY) === '1')

  const login = useCallback(async (password: string): Promise<LoginResult> => {
    const hash = storedHash()
    const ok = hash ? (await sha256(password)) === hash : password === DEFAULT_PASSWORD
    if (!ok) return { ok: false, error: 'Contraseña incorrecta.' }
    localStorage.setItem(SESSION_KEY, '1')
    setIsAuthed(true)
    return { ok: true }
  }, [])

  const logout = useCallback(() => {
    localStorage.removeItem(SESSION_KEY)
    setIsAuthed(false)
  }, [])

  const changePassword = useCallback(async (current: string, next: string) => {
    const hash = storedHash()
    const ok = hash ? (await sha256(current)) === hash : current === DEFAULT_PASSWORD
    if (!ok) return false
    localStorage.setItem(HASH_KEY, await sha256(next))
    return true
  }, [])

  const mfaUnavailable = useCallback(
    async (): Promise<LoginResult> => ({
      ok: false,
      error: 'MFA solo está disponible con Supabase.',
    }),
    [],
  )

  return {
    isAuthed,
    loading: false,
    status: isAuthed ? 'authenticated' : 'unauthenticated',
    error: null,
    challenge: null,
    login,
    logout,
    changePassword,
    hasCustomPassword: storedHash() !== null,
    enrollMfa: mfaUnavailable,
    verifyMfa: mfaUnavailable,
  }
}

function useSupabaseAuth(): Auth {
  const [session, setSession] = useState<Session | null>(null)
  const [aal, setAal] = useState<{ currentLevel: string | null; nextLevel: string | null } | null>(
    null,
  )
  const [mode, setMode] = useState<'mfa-enroll' | 'mfa-challenge' | null>(null)
  const [challenge, setChallenge] = useState<MfaChallenge | null>(null)
  const [loading, setLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  const refresh = useCallback(
    async (client: SupabaseClient, nextSession?: Session | null) => {
      const currentSession =
        nextSession === undefined ? (await client.auth.getSession()).data.session : nextSession
      setSession(currentSession)

      if (!currentSession) {
        setAal(null)
        setMode(null)
        setChallenge(null)
        setLoading(false)
        return
      }

      const [levelResult, factorsResult] = await Promise.all([
        client.auth.mfa.getAuthenticatorAssuranceLevel(),
        client.auth.mfa.listFactors(),
      ])

      if (levelResult.error) {
        setError(mapAuthError(levelResult.error.message))
        setMode(null)
        setChallenge(null)
        setLoading(false)
        return
      }

      const currentLevel = levelResult.data?.currentLevel ?? null
      const nextLevel = levelResult.data?.nextLevel ?? null
      setAal({ currentLevel, nextLevel })

      if (currentLevel === 'aal2') {
        setMode(null)
        setChallenge(null)
        setError(null)
        setLoading(false)
        return
      }

      if (factorsResult.error) {
        setError(mapAuthError(factorsResult.error.message))
        setMode(null)
        setChallenge(null)
        setLoading(false)
        return
      }

      const verified = factorsResult.data?.totp.find((factor) => factor.status === 'verified')
      if (!verified) {
        setMode('mfa-enroll')
        setChallenge(null)
        setError(null)
        setLoading(false)
        return
      }

      const challengeResult = await client.auth.mfa.challenge({ factorId: verified.id })
      if (challengeResult.error) {
        setError(mapAuthError(challengeResult.error.message))
        setMode(null)
        setChallenge(null)
        setLoading(false)
        return
      }

      setChallenge({ factorId: verified.id, challengeId: challengeResult.data.id })
      setMode('mfa-challenge')
      setError(null)
      setLoading(false)
    },
    [],
  )

  useEffect(() => {
    let active = true
    let unsubscribe: (() => void) | undefined

    void getSupabaseClient().then((client) => {
      if (!active) return
      if (!client) {
        setError('Faltan las credenciales de Supabase en producción.')
        setLoading(false)
        return
      }

      void client.auth.getSession().then(({ data }) => {
        if (active) void refresh(client, data.session)
      })

      const { data } = client.auth.onAuthStateChange((_event, nextSession) => {
        if (active) void refresh(client, nextSession)
      })
      unsubscribe = () => data.subscription.unsubscribe()
    })

    return () => {
      active = false
      unsubscribe?.()
    }
  }, [refresh])

  const login = useCallback(
    async (password: string): Promise<LoginResult> => {
      const client = await getSupabaseClient()
      if (!client) {
        setError('Faltan las credenciales de Supabase en producción.')
        return { ok: false, error: 'No se pudo conectar con Supabase.' }
      }

      setLoading(true)
      setError(null)
      const { error: signInError } = await client.auth.signInWithPassword({
        email: ADMIN_EMAIL,
        password,
      })
      if (signInError) {
        setLoading(false)
        return { ok: false, error: mapAuthError(signInError.message) }
      }

      const { data } = await client.auth.getSession()
      await refresh(client, data.session)
      return { ok: true }
    },
    [refresh],
  )

  const logout = useCallback(() => {
    void getSupabaseClient().then((client) => client?.auth.signOut())
    setSession(null)
    setAal(null)
    setMode(null)
    setChallenge(null)
    setError(null)
    setLoading(false)
  }, [])

  const changePassword = useCallback(async (current: string, next: string) => {
    const client = await getSupabaseClient()
    if (!client) return false

    const ephemeral = await createEphemeralSupabaseClient()
    if (!ephemeral) return false

    const { error: signInError } = await ephemeral.auth.signInWithPassword({
      email: ADMIN_EMAIL,
      password: current,
    })
    if (signInError) return false

    const { error: updateError } = await client.auth.updateUser({ password: next })
    if (updateError) return false

    await client.auth.signOut({ scope: 'others' })
    return true
  }, [])

  const enrollMfa = useCallback(async (): Promise<LoginResult> => {
    const client = await getSupabaseClient()
    if (!client) return { ok: false, error: 'No se pudo conectar con Supabase.' }

    const { data, error: enrollError } = await client.auth.mfa.enroll({
      factorType: 'totp',
      friendlyName: 'Trama admin',
    })
    if (enrollError) return { ok: false, error: mapAuthError(enrollError.message) }

    setChallenge({
      factorId: data.id,
      qrCode: data.totp.qr_code,
      secret: data.totp.secret,
    })
    setMode('mfa-enroll')
    return { ok: true }
  }, [])

  const verifyMfa = useCallback(
    async (code: string): Promise<LoginResult> => {
      const client = await getSupabaseClient()
      if (!client) return { ok: false, error: 'No se pudo conectar con Supabase.' }

      let factorId = challenge?.factorId
      let challengeId = challenge?.challengeId

      if (!factorId) {
        const { data } = await client.auth.mfa.listFactors()
        factorId = data?.totp.find((factor) => factor.status === 'verified')?.id
      }
      if (!factorId) return { ok: false, error: 'No hay un segundo factor configurado.' }

      if (!challengeId) {
        const challengeResult = await client.auth.mfa.challenge({ factorId })
        if (challengeResult.error) {
          return { ok: false, error: mapAuthError(challengeResult.error.message) }
        }
        challengeId = challengeResult.data.id
        setChallenge({ factorId, challengeId })
      }

      const { error: verifyError } = await client.auth.mfa.verify({
        factorId,
        challengeId,
        code,
      })
      if (verifyError) return { ok: false, error: mapAuthError(verifyError.message) }

      setError(null)
      const { data } = await client.auth.getSession()
      await refresh(client, data.session)
      return { ok: true }
    },
    [challenge, refresh],
  )

  const isAuthed = session !== null && aal?.currentLevel === 'aal2'
  const status: AuthStatus = loading
    ? 'loading'
    : error
      ? 'error'
      : isAuthed
        ? 'authenticated'
        : !session
          ? 'unauthenticated'
          : mode ?? 'mfa-challenge'

  return {
    isAuthed,
    loading,
    status,
    error,
    challenge,
    login,
    logout,
    changePassword,
    hasCustomPassword: true,
    enrollMfa,
    verifyMfa,
  }
}

export const useAuth: () => Auth =
  isSupabaseConfigured() || !isLocalModeAllowed() ? useSupabaseAuth : useLocalAuth
