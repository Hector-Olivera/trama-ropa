import { useState } from 'react'
import type { LoginResult, MfaChallenge } from './useAuth'

type Props = {
  mode: 'mfa-enroll' | 'mfa-challenge'
  challenge: MfaChallenge | null
  onEnroll: () => Promise<LoginResult>
  onVerify: (code: string) => Promise<LoginResult>
  onLogout: () => void
}

export function MfaScreen({ mode, challenge, onEnroll, onVerify, onLogout }: Props) {
  const [code, setCode] = useState('')
  const [busy, setBusy] = useState(false)
  const [error, setError] = useState<string | null>(null)

  const handleEnroll = async () => {
    setBusy(true)
    setError(null)
    const result = await onEnroll()
    setBusy(false)
    if (!result.ok) setError(result.error ?? 'No se pudo iniciar la configuración de MFA.')
  }

  const submit = async (event: React.FormEvent) => {
    event.preventDefault()
    if (code.length !== 6) {
      setError('Ingresá los 6 dígitos del autenticador.')
      return
    }
    setBusy(true)
    setError(null)
    const result = await onVerify(code)
    setBusy(false)
    if (!result.ok) {
      setError(result.error ?? 'No se pudo verificar el código.')
      setCode('')
    }
  }

  return (
    <div className="flex min-h-screen items-center justify-center px-4">
      <div className="w-full max-w-md space-y-4 rounded-lg border border-brand-line bg-brand-surface p-6">
        <header>
          <h1 className="font-display text-xl uppercase tracking-tight">
            {mode === 'mfa-enroll' ? 'Activar doble factor' : 'Verificación en dos pasos'}
          </h1>
          <p className="mt-1 text-xs leading-relaxed text-brand-muted">
            {mode === 'mfa-enroll'
              ? 'Escaneá el código con Google Authenticator, 1Password o Authy. Después ingresá los 6 dígitos.'
              : 'Ingresá el código de 6 dígitos de tu autenticador para entrar al panel.'}
          </p>
        </header>

        {mode === 'mfa-enroll' && !challenge && (
          <button
            type="button"
            onClick={() => void handleEnroll()}
            disabled={busy}
            className="w-full rounded-md bg-brand-cyan px-4 py-2.5 text-sm font-bold text-brand-black transition hover:bg-brand-pink hover:text-white disabled:opacity-50"
          >
            {busy ? 'Preparando...' : 'Configurar MFA'}
          </button>
        )}

        {challenge?.qrCode && (
          <div className="flex justify-center rounded-lg bg-white p-3">
            <img src={challenge.qrCode} alt="Código QR para configurar MFA" className="h-48 w-48" />
          </div>
        )}

        {challenge?.secret && (
          <div className="rounded border border-brand-line bg-brand-black p-3">
            <p className="text-[10px] uppercase tracking-wider text-brand-muted">
              Clave manual
            </p>
            <code className="mt-1 block break-all text-xs text-brand-cyan">{challenge.secret}</code>
          </div>
        )}

        {(mode === 'mfa-challenge' || challenge) && (
          <form onSubmit={submit} className="space-y-3">
            <div>
              <label
                htmlFor="mfa-code"
                className="mb-1 block text-[11px] uppercase tracking-wider text-brand-muted"
              >
                Código
              </label>
              <input
                id="mfa-code"
                type="text"
                inputMode="numeric"
                autoComplete="one-time-code"
                autoFocus
                maxLength={6}
                pattern="[0-9]{6}"
                value={code}
                onChange={(event) => setCode(event.target.value.replace(/\D/g, '').slice(0, 6))}
                className="w-full rounded border border-brand-line bg-brand-black px-3 py-2 text-center text-lg font-bold tracking-[0.4em] text-brand-light outline-none focus:border-brand-cyan"
              />
            </div>
            <button
              type="submit"
              disabled={busy}
              className="w-full rounded-md bg-brand-cyan px-4 py-2.5 text-sm font-bold text-brand-black transition hover:bg-brand-pink hover:text-white disabled:opacity-50"
            >
              {busy ? 'Verificando...' : 'Verificar'}
            </button>
          </form>
        )}

        {mode === 'mfa-challenge' && !challenge && (
          <p role="alert" className="text-[11px] text-brand-pink">
            No se pudo iniciar el desafío de MFA. Cerrá sesión y volvé a intentar.
          </p>
        )}

        {error && (
          <p role="alert" className="text-[11px] text-brand-pink">
            {error}
          </p>
        )}

        <button
          type="button"
          onClick={onLogout}
          className="w-full rounded border border-brand-line px-3 py-2 text-[11px] font-semibold text-brand-muted transition hover:border-brand-pink hover:text-brand-pink"
        >
          Cerrar sesión
        </button>
      </div>
    </div>
  )
}
