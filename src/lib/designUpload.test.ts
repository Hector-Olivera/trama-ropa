import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
import type { LogoUpload } from './designLogos'
import { uploadDesign } from './designUpload'
import { getSupabaseClient } from './supabase'

vi.mock('./supabase', () => ({ getSupabaseClient: vi.fn() }))

const getClient = vi.mocked(getSupabaseClient)

type Options = { uploadError?: unknown }

function buildClient(options: Options = {}) {
  const uploadToSignedUrl = vi
    .fn()
    .mockResolvedValue({ error: options.uploadError ?? null })
  const from = vi.fn(() => ({ uploadToSignedUrl }))
  const client = { storage: { from } } as unknown as SupabaseClient
  return { client, from, uploadToSignedUrl }
}

function response(body: unknown, ok = true) {
  return {
    ok,
    json: async () => body,
  } as Response
}

const blob = () => new Blob(['png'], { type: 'image/png' })

function logo(name = 'marca'): LogoUpload {
  return {
    blob: new Blob(['logo'], { type: 'image/jpeg' }),
    name,
    type: 'image/jpeg',
  }
}

const preparedFiles = {
  files: [
    { kind: 'design', path: 'diseno-abc.png', token: 'design-token', ticket: 'design-ticket' },
    { kind: 'logo', path: 'logo-def.jpg', token: 'logo-token', ticket: 'logo-ticket' },
  ],
}

const finalizedFiles = {
  files: [
    { kind: 'design', path: 'diseno-abc.png', url: 'https://supabase.test/design' },
    { kind: 'logo', path: 'logo-def.jpg', url: 'https://supabase.test/logo' },
  ],
}

function prepareFetch() {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(response(preparedFiles))
    .mockResolvedValueOnce(response(finalizedFiles))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('uploadDesign', () => {
  beforeEach(() => {
    getClient.mockReset()
    vi.unstubAllGlobals()
  })

  it('sube el diseño y los logos y devuelve sus URLs firmadas', async () => {
    const { client, from, uploadToSignedUrl } = buildClient()
    getClient.mockResolvedValue(client)
    const fetchMock = prepareFetch()

    const uploaded = await uploadDesign(blob(), [logo()], 'turnstile-token')

    expect(uploaded).toEqual({
      url: 'https://supabase.test/design',
      logos: [{ url: 'https://supabase.test/logo', name: 'marca' }],
    })
    expect(fetchMock.mock.calls[0][0]).toBe('/api/design-upload')
    expect(fetchMock.mock.calls[0][1]?.body).toContain('turnstile-token')
    expect(fetchMock.mock.calls[0][1]?.body).toContain('"kind":"logo"')
    expect(from).toHaveBeenCalledTimes(2)
    expect(from).toHaveBeenCalledWith('disenos')
    expect(uploadToSignedUrl).toHaveBeenNthCalledWith(
      1,
      'diseno-abc.png',
      'design-token',
      expect.any(Blob),
      { contentType: 'image/png' },
    )
    expect(uploadToSignedUrl).toHaveBeenNthCalledWith(
      2,
      'logo-def.jpg',
      'logo-token',
      expect.any(Blob),
      { contentType: 'image/jpeg' },
    )
    expect(fetchMock.mock.calls[1][0]).toBe('/api/design-finalize')
    expect(fetchMock.mock.calls[1][1]?.body).toContain('logo-ticket')
  })

  it('rechaza más logos que el máximo antes de llamar a la API', async () => {
    const fetchMock = vi.fn()
    vi.stubGlobal('fetch', fetchMock)

    await expect(
      uploadDesign(blob(), [logo('1'), logo('2'), logo('3'), logo('4'), logo('5')], 'token'),
    ).rejects.toThrow('hasta 4 logos')
    expect(fetchMock).not.toHaveBeenCalled()
  })

  it('tira con el mensaje del servidor si no puede preparar la subida', async () => {
    getClient.mockResolvedValue(buildClient().client)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ error: 'No autorizado' }, false)))

    await expect(uploadDesign(blob(), [], 'token')).rejects.toThrow('No autorizado')
  })

  it('tira si no hay credenciales de Supabase', async () => {
    getClient.mockResolvedValue(null)
    prepareFetch()

    await expect(uploadDesign(blob(), [logo()], 'token')).rejects.toThrow(
      'Supabase no está configurado.',
    )
  })

  it('tira si la subida firmada falla', async () => {
    const { client } = buildClient({ uploadError: { message: 'bucket lleno' } })
    getClient.mockResolvedValue(client)
    prepareFetch()

    await expect(uploadDesign(blob(), [logo()], 'token')).rejects.toEqual({
      message: 'bucket lleno',
    })
  })

  it('tira si no se puede finalizar la subida', async () => {
    const { client } = buildClient()
    getClient.mockResolvedValue(client)
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(response({ files: [preparedFiles.files[0]] }))
        .mockResolvedValueOnce(response({ error: 'Imagen inválida' }, false)),
    )

    await expect(uploadDesign(blob(), [], 'token')).rejects.toThrow('Imagen inválida')
  })
})
