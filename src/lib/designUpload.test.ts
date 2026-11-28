import { beforeEach, describe, expect, it, vi } from 'vitest'
import type { SupabaseClient } from '@supabase/supabase-js'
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

function prepareFetch() {
  const fetchMock = vi
    .fn()
    .mockResolvedValueOnce(
      response({ path: 'diseno-abc.png', token: 'upload-token', ticket: 'signed-ticket' }),
    )
    .mockResolvedValueOnce(response({ url: 'https://supabase.test/signed' }))
  vi.stubGlobal('fetch', fetchMock)
  return fetchMock
}

describe('uploadDesign', () => {
  beforeEach(() => {
    getClient.mockReset()
    vi.unstubAllGlobals()
  })

  it('prepara la subida, sube a Storage y devuelve la URL firmada', async () => {
    const { client, from, uploadToSignedUrl } = buildClient()
    getClient.mockResolvedValue(client)
    const fetchMock = prepareFetch()

    const url = await uploadDesign(blob(), 'turnstile-token')

    expect(url).toBe('https://supabase.test/signed')
    expect(fetchMock.mock.calls[0][0]).toBe('/api/design-upload')
    expect(fetchMock.mock.calls[0][1]?.body).toContain('turnstile-token')
    expect(from).toHaveBeenCalledWith('disenos')
    expect(uploadToSignedUrl).toHaveBeenCalledWith(
      'diseno-abc.png',
      'upload-token',
      expect.any(Blob),
      { contentType: 'image/png' },
    )
    expect(fetchMock.mock.calls[1][0]).toBe('/api/design-finalize')
    expect(fetchMock.mock.calls[1][1]?.body).toContain('signed-ticket')
  })

  it('tira con el mensaje del servidor si no puede preparar la subida', async () => {
    getClient.mockResolvedValue(buildClient().client)
    vi.stubGlobal('fetch', vi.fn().mockResolvedValue(response({ error: 'No autorizado' }, false)))

    await expect(uploadDesign(blob(), 'token')).rejects.toThrow('No autorizado')
  })

  it('tira si no hay credenciales de Supabase', async () => {
    getClient.mockResolvedValue(null)
    prepareFetch()

    await expect(uploadDesign(blob(), 'token')).rejects.toThrow('Supabase no está configurado.')
  })

  it('tira si la subida firmada falla', async () => {
    const { client } = buildClient({ uploadError: { message: 'bucket lleno' } })
    getClient.mockResolvedValue(client)
    prepareFetch()

    await expect(uploadDesign(blob(), 'token')).rejects.toEqual({ message: 'bucket lleno' })
  })

  it('tira si no se puede finalizar la subida', async () => {
    const { client } = buildClient()
    getClient.mockResolvedValue(client)
    vi.stubGlobal(
      'fetch',
      vi
        .fn()
        .mockResolvedValueOnce(
          response({ path: 'diseno-abc.png', token: 'upload-token', ticket: 'ticket' }),
        )
        .mockResolvedValueOnce(response({ error: 'PNG inválido' }, false)),
    )

    await expect(uploadDesign(blob(), 'token')).rejects.toThrow('PNG inválido')
  })
})
