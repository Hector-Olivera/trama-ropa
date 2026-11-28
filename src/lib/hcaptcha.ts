declare global {
  interface Window {
    hcaptcha?: {
      reset: (widgetId?: string) => void
    }
  }
}

const SCRIPT_SRC = 'https://web3forms.com/client/script.js'

export function loadHCaptchaScript(): void {
  if (typeof document === 'undefined') return
  if (document.querySelector(`script[src="${SCRIPT_SRC}"]`)) return
  const script = document.createElement('script')
  script.src = SCRIPT_SRC
  script.async = true
  script.defer = true
  document.body.appendChild(script)
}

export function resetHCaptcha(): void {
  window.hcaptcha?.reset()
}
