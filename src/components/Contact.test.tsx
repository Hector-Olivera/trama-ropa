// @vitest-environment jsdom
import { afterEach, describe, expect, it, vi } from 'vitest'
import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'
import { Contact } from './Contact'
import { ContentProvider } from '../content/ContentProvider'
import { DesignAttachmentContext, DesignAttachmentProvider } from './DesignAttachment'
import type { DesignAttachmentValue } from './DesignAttachment'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.restoreAllMocks()
})

function attachmentValue(overrides: Partial<DesignAttachmentValue> = {}): DesignAttachmentValue {
  const attachments = [
    {
      url: 'https://supabase.test/sign/diseno-abc.png?t=firma',
      previewUrl: 'blob:preview',
      logos: [],
    },
  ]
  return {
    attachments,
    status: 'ready',
    error: null,
    attach: vi.fn(async () => {}),
    beginVerify: vi.fn(),
    fail: vi.fn(),
    clear: vi.fn(),
    remove: vi.fn(),
    count: attachments.length,
    ...overrides,
  }
}

function renderContact(attachment?: DesignAttachmentValue) {
  render(
    <ContentProvider>
      <DesignAttachmentProvider>
        {attachment ? (
          <DesignAttachmentContext.Provider value={attachment}>
            <Contact />
          </DesignAttachmentContext.Provider>
        ) : (
          <Contact />
        )}
      </DesignAttachmentProvider>
    </ContentProvider>,
  )
}

function fillCaptcha(token = 'captcha-test') {
  const form = screen.getByRole('button', { name: 'Enviar consulta' }).closest('form')
  if (!form) throw new Error('No se encontró el formulario.')
  let field = form.querySelector<HTMLTextAreaElement>('textarea[name="h-captcha-response"]')
  if (!field) {
    field = document.createElement('textarea')
    field.name = 'h-captcha-response'
    form.appendChild(field)
  }
  field.value = token
}

async function fillForm(message: string) {
  fireEvent.change(await screen.findByLabelText('Nombre'), { target: { value: 'Juan' } })
  fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'juan@test.com' } })
  fireEvent.change(screen.getByLabelText('¿Qué necesitás?'), { target: { value: message } })
  fillCaptcha()
}

describe('Contact', () => {
  it('bloquea el envío sin la verificación de hCaptcha', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    renderContact()

    fireEvent.change(await screen.findByLabelText('Nombre'), { target: { value: 'Juan' } })
    fireEvent.change(screen.getByLabelText('Email'), { target: { value: 'juan@test.com' } })
    fireEvent.change(screen.getByLabelText('¿Qué necesitás?'), {
      target: { value: '20 remeras' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('verificación de seguridad')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('envía el formulario a Web3Forms y muestra confirmación', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ success: true }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)

    renderContact()

    await fillForm('20 remeras')

    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    const [url, init] = fetchMock.mock.calls[0]
    expect(url).toBe('https://api.web3forms.com/submit')
    expect(init?.method).toBe('POST')
    expect(init?.body).toContain('20 remeras')
    expect(JSON.parse(init?.body as string).access_key).toBe('test-access-key')

    const status = await screen.findByRole('status')
    expect(status.textContent).toContain('Mensaje Enviado')
    expect(status.textContent).toContain('Nos comunicaremos a la brevedad')
    expect(screen.queryByText(/¡Gracias!/)).toBeNull()
    expect(screen.getByRole('button', { name: 'Enviar consulta' })).toBeTruthy()
    expect(screen.queryByRole('button', { name: 'Enviado' })).toBeNull()
  })

  it('permite enviar otra consulta después del éxito', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ success: true }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)

    renderContact()

    await fillForm('Primera consulta')
    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))
    await screen.findByRole('status')

    await fillForm('Segunda consulta')
    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))
    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(2))
  })

  it('oculta el cartel de éxito a los 4 segundos', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ success: true }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)
    const timeoutSpy = vi.spyOn(window, 'setTimeout')
    renderContact()

    await fillForm('Consulta')

    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))

    expect(await screen.findByRole('status')).toBeTruthy()
    const hide = timeoutSpy.mock.calls.find(([, delay]) => delay === 4000)?.[0] as
      | (() => void)
      | undefined
    expect(hide).toBeTruthy()

    act(() => {
      hide?.()
    })

    expect(screen.queryByRole('status')).toBeNull()
  })

  it('muestra un error si el envío falla', async () => {
    const fetchMock = vi.fn().mockRejectedValue(new Error('sin red'))
    vi.stubGlobal('fetch', fetchMock)

    renderContact()

    await fillForm('Consulta')

    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))

    const alert = await screen.findByRole('alert')
    expect(alert.textContent).toContain('No se pudo enviar')
    expect(screen.queryByRole('status')).toBeNull()
  })

  it('muestra el diseño adjunto con su enlace y lo puede quitar', async () => {
    const attachment = attachmentValue()
    renderContact(attachment)

    expect(await screen.findByText('Diseño adjunto')).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Quitar el diseño adjunto' }))
    expect(attachment.remove).toHaveBeenCalledTimes(1)
  })

  it('agrega el enlace del diseño al cuerpo del mensaje', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ success: true }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)

    renderContact(attachmentValue())

    await fillForm('20 remeras')

    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as { message: string }
    expect(body.message).toContain('20 remeras')
    expect(body.message).toContain('Mi diseño 1: https://supabase.test/sign/diseno-abc.png?t=firma')
  })

  it('agrega los enlaces de los logos originales al mensaje', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ success: true }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)

    renderContact(
      attachmentValue({
        attachments: [
          {
            url: 'https://supabase.test/sign/diseno-abc.png?t=firma',
            previewUrl: 'blob:preview',
            logos: [{ url: 'https://supabase.test/sign/logo.jpg?t=firma', name: 'marca' }],
          },
        ],
      }),
    )

    await fillForm('20 remeras')

    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))

    await waitFor(() => expect(fetchMock).toHaveBeenCalledTimes(1))

    const body = JSON.parse(fetchMock.mock.calls[0][1]?.body as string) as { message: string }
    expect(body.message).toContain('Logo 1 (marca): https://supabase.test/sign/logo.jpg?t=firma')
    expect(screen.queryByText('marca')).toBeNull()
  })

  it('limpia los adjuntos al enviar con éxito', async () => {
    const fetchMock = vi.fn().mockResolvedValue({
      json: async () => ({ success: true }),
    } as unknown as Response)
    vi.stubGlobal('fetch', fetchMock)
    const attachment = attachmentValue()
    renderContact(attachment)

    await fillForm('20 remeras')

    fireEvent.click(screen.getByRole('button', { name: 'Enviar consulta' }))

    await waitFor(() => expect(attachment.clear).toHaveBeenCalledTimes(1))
  })
})
