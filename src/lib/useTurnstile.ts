import { useCallback, useEffect, useRef, useState } from 'react'
import type { RefObject } from 'react'
import { TURNSTILE_SITE_KEY } from './env'
import { loadTurnstile } from './turnstile'
import type { TurnstileApi } from './turnstile'

type Pending = {
  resolve: (token: string) => void
  reject: (error: Error) => void
}

type TurnstileState = {
  ready: boolean
  error: string | null
}

export function useTurnstile(containerRef: RefObject<HTMLDivElement | null>) {
  const [state, setState] = useState<TurnstileState>({
    ready: false,
    error: TURNSTILE_SITE_KEY ? null : 'Turnstile no está configurado.',
  })
  const apiRef = useRef<TurnstileApi | null>(null)
  const widgetIdRef = useRef<string | null>(null)
  const pendingRef = useRef<Pending | null>(null)
  const readyRef = useRef<Promise<void> | null>(null)
  const timeoutRef = useRef<number | null>(null)

  const settle = useCallback((error?: Error, token?: string) => {
    if (timeoutRef.current !== null) {
      window.clearTimeout(timeoutRef.current)
      timeoutRef.current = null
    }
    const pending = pendingRef.current
    pendingRef.current = null
    if (!pending) return
    if (error) pending.reject(error)
    else if (token) pending.resolve(token)
  }, [])

  useEffect(() => {
    let active = true
    let localApi: TurnstileApi | null = null

    if (!TURNSTILE_SITE_KEY) return

    const ready = (async () => {
      const api = await loadTurnstile()
      const container = containerRef.current
      if (!active || !container) return

      localApi = api
      apiRef.current = api

      const widgetId = api.render(container, {
        sitekey: TURNSTILE_SITE_KEY,
        action: 'design-upload',
        theme: 'dark',
        size: 'compact',
        appearance: 'interaction-only',
        execution: 'execute',
        callback: (token) => settle(undefined, token),
        'error-callback': () => settle(new Error('No se pudo completar la verificación.')),
        'expired-callback': () => settle(new Error('La verificación venció. Probá de nuevo.')),
      })
      widgetIdRef.current = widgetId
      if (active) setState({ ready: true, error: null })
    })().catch((error: unknown) => {
      if (active) {
        setState({
          ready: false,
          error: error instanceof Error ? error.message : 'No se pudo cargar Turnstile.',
        })
      }
    })

    readyRef.current = ready

    return () => {
      active = false
      settle(new Error('Se canceló la verificación.'))
      if (localApi && widgetIdRef.current) localApi.remove(widgetIdRef.current)
      widgetIdRef.current = null
      apiRef.current = null
      readyRef.current = null
    }
  }, [containerRef, settle])

  const execute = useCallback(async (): Promise<string> => {
    if (!TURNSTILE_SITE_KEY) throw new Error('Turnstile no está configurado.')
    if (pendingRef.current) throw new Error('Ya hay una verificación en curso.')

    await readyRef.current
    const api = apiRef.current
    const widgetId = widgetIdRef.current
    if (!api || !widgetId) throw new Error('No se pudo cargar la verificación.')

    return new Promise<string>((resolve, reject) => {
      pendingRef.current = { resolve, reject }
      timeoutRef.current = window.setTimeout(() => {
        settle(new Error('La verificación tardó demasiado. Probá de nuevo.'))
      }, 30000)
      try {
        api.reset(widgetId)
        api.execute(widgetId)
      } catch (error) {
        settle(error instanceof Error ? error : new Error('No se pudo iniciar la verificación.'))
      }
    })
  }, [settle])

  return { ...state, execute }
}
