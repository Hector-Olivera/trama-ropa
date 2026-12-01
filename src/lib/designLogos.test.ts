import { beforeEach, describe, expect, it, vi } from 'vitest'
import { DEFAULT_FILTERS, type ImageLayer, type Layer } from '../types'
import { collectVisibleLogoBlobs, countVisibleLogos, listVisibleLogoRefs } from './designLogos'
import { getBlobByRef } from './storage'

vi.mock('./storage', () => ({ getBlobByRef: vi.fn() }))

const getBlob = vi.mocked(getBlobByRef)

function imageLayer(overrides: Partial<ImageLayer> = {}): ImageLayer {
  return {
    id: crypto.randomUUID(),
    type: 'image',
    name: 'Logo',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    src: 'trama:blob:optimizado',
    naturalWidth: 100,
    naturalHeight: 100,
    filters: { ...DEFAULT_FILTERS },
    flipX: false,
    flipY: false,
    ...overrides,
  }
}

function textLayer(): Layer {
  return {
    id: crypto.randomUUID(),
    type: 'text',
    name: 'Texto',
    x: 0,
    y: 0,
    width: 100,
    height: 100,
    rotation: 0,
    opacity: 1,
    visible: true,
    locked: false,
    text: 'Hola',
    fontSize: 20,
    fontFamily: 'Arial',
    fontWeight: 700,
    fontStyle: 'normal',
    fill: '#fff',
    align: 'left',
    letterSpacing: 0,
  }
}

beforeEach(() => {
  getBlob.mockReset()
})

describe('listVisibleLogoRefs', () => {
  it('usa el original, ignora ocultos, textos y repetidos', () => {
    const layers: Layer[] = [
      imageLayer({ name: 'A', originalSrc: 'trama:blob:original' }),
      imageLayer({ name: 'A repetido', originalSrc: 'trama:blob:original' }),
      imageLayer({ name: 'Oculto', originalSrc: 'trama:blob:oculto', visible: false }),
      textLayer(),
    ]

    expect(listVisibleLogoRefs(layers)).toEqual([
      {
        ref: 'trama:blob:original',
        fallbackRef: 'trama:blob:optimizado',
        name: 'A',
      },
    ])
    expect(countVisibleLogos(layers)).toBe(1)
  })
})

describe('collectVisibleLogoBlobs', () => {
  it('devuelve el archivo original con su nombre y tipo', async () => {
    const original = new Blob(['logo'], { type: 'image/webp' })
    getBlob.mockResolvedValue(original)

    const logos = await collectVisibleLogoBlobs([
      imageLayer({ name: 'Isotipo', originalSrc: 'trama:blob:original' }),
    ])

    expect(logos).toEqual([{ blob: original, name: 'Isotipo', type: 'image/webp' }])
    expect(getBlob).toHaveBeenCalledWith('trama:blob:original')
  })

  it('cae al optimizado si falta el original', async () => {
    const optimizado = new Blob(['png'], { type: 'image/png' })
    getBlob.mockImplementation(async (ref) => (ref === 'trama:blob:optimizado' ? optimizado : null))

    const logos = await collectVisibleLogoBlobs([
      imageLayer({ name: 'Viejo', originalSrc: 'trama:blob:falta' }),
    ])

    expect(logos).toEqual([{ blob: optimizado, name: 'Viejo', type: 'image/png' }])
  })

  it('cae al optimizado si el original no es un formato permitido', async () => {
    const original = new Blob(['gif'], { type: 'image/gif' })
    const optimizado = new Blob(['png'], { type: 'image/png' })
    getBlob.mockImplementation(async (ref) => (ref === 'trama:blob:original' ? original : optimizado))

    const logos = await collectVisibleLogoBlobs([
      imageLayer({ name: 'Raro', originalSrc: 'trama:blob:original' }),
    ])

    expect(logos[0].blob).toBe(optimizado)
  })

  it('falla si no puede recuperar ningún blob', async () => {
    getBlob.mockResolvedValue(null)

    await expect(
      collectVisibleLogoBlobs([imageLayer({ name: 'Perdido', originalSrc: 'trama:blob:original' })]),
    ).rejects.toThrow('No se pudo recuperar el logo "Perdido"')
  })

  it('bloquea más de 4 logos visibles', async () => {
    const layers = Array.from({ length: 5 }, (_, index) =>
      imageLayer({ name: `Logo ${index}`, originalSrc: `trama:blob:${index}` }),
    )

    await expect(collectVisibleLogoBlobs(layers)).rejects.toThrow('máximo para adjuntar es 4')
    expect(getBlob).not.toHaveBeenCalled()
  })
})
