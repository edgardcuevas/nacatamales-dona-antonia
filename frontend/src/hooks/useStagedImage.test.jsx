// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { act, cleanup, renderHook, waitFor } from '@testing-library/react'

const store = vi.hoisted(() => ({
  saveStagedImage: vi.fn(),
  readStagedImage: vi.fn(),
  clearStagedImage: vi.fn(),
}))

vi.mock('../utils/stagedImageStore', () => ({
  saveStagedImage: store.saveStagedImage,
  readStagedImage: store.readStagedImage,
  clearStagedImage: store.clearStagedImage,
  STAGED_IMAGE_MAX_AGE_MS: 0,
}))

import { useStagedImage } from './useStagedImage'

const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

function photo(name = 'foto.jpg') {
  return new File(['foto'], name, { type: 'image/jpeg' })
}

beforeEach(() => {
  store.saveStagedImage.mockReset()
  store.readStagedImage.mockReset()
  store.clearStagedImage.mockReset()
  store.readStagedImage.mockResolvedValue(null)
  URL.createObjectURL = vi.fn(() => 'blob:preview')
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  cleanup()
  URL.createObjectURL = originalCreateObjectURL
  URL.revokeObjectURL = originalRevokeObjectURL
})

describe('useStagedImage', () => {
  it('sin clave no toca el borrador: se comporta como antes', async () => {
    const { result } = renderHook(() => useStagedImage())
    const file = photo()

    act(() => result.current.select(file))

    expect(result.current.file).toBe(file)
    expect(store.saveStagedImage).not.toHaveBeenCalled()
    expect(store.readStagedImage).not.toHaveBeenCalled()
  })

  it('con clave guarda el borrador al elegir la foto', () => {
    const { result } = renderHook(() => useStagedImage('products'))
    const file = photo()

    act(() => result.current.select(file))

    expect(result.current.file).toBe(file)
    expect(result.current.previewUrl).toBe('blob:preview')
    expect(store.saveStagedImage).toHaveBeenCalledWith('products', file)
  })

  it('recupera el borrador al montar y lo avisa', async () => {
    const draft = photo('recuperada.jpg')
    store.readStagedImage.mockResolvedValue({ file: draft, savedAt: 1 })

    const { result } = renderHook(() => useStagedImage('products'))

    await waitFor(() => expect(result.current.restored).toBe(true))
    expect(result.current.file).toBe(draft)
    expect(result.current.previewUrl).toBe('blob:preview')
    expect(store.readStagedImage).toHaveBeenCalledWith('products')
  })

  it('si el usuario elige antes de que termine la lectura, gana su foto', async () => {
    let resolveDraft
    store.readStagedImage.mockReturnValue(
      new Promise((resolve) => {
        resolveDraft = resolve
      })
    )

    const { result } = renderHook(() => useStagedImage('products'))
    const chosen = photo('elegida.jpg')

    act(() => result.current.select(chosen))
    await act(async () => {
      resolveDraft({ file: photo('vieja.jpg'), savedAt: 1 })
    })

    expect(result.current.file).toBe(chosen)
    expect(result.current.restored).toBe(false)
  })

  it('borra el borrador al quitar la foto, al cancelar y al editar otro registro', () => {
    const { result } = renderHook(() => useStagedImage('products'))

    act(() => result.current.select(photo()))
    act(() => result.current.remove())
    expect(store.clearStagedImage).toHaveBeenCalledWith('products')

    store.clearStagedImage.mockClear()
    act(() => result.current.reset())
    expect(store.clearStagedImage).toHaveBeenCalledWith('products')

    store.clearStagedImage.mockClear()
    act(() => result.current.load({ id: 5, url: 'https://ik.imagekit.io/x.jpg' }))
    expect(store.clearStagedImage).toHaveBeenCalledWith('products')
    expect(result.current.file).toBeNull()
    expect(result.current.existingId).toBe(5)
  })
})
