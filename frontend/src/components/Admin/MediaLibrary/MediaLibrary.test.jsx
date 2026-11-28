// @vitest-environment jsdom
import { describe, it, expect, vi, beforeEach, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react'

const get = vi.fn()
const del = vi.fn()
const uploadImage = vi.fn()

vi.mock('../../../api/client', () => ({
  api: {
    get: (...args) => get(...args),
    delete: (...args) => del(...args),
  },
}))

vi.mock('../../../utils/mediaUpload', () => ({
  uploadImage: (...args) => uploadImage(...args),
}))

import MediaLibrary from './MediaLibrary'

function mediaItem(id, url) {
  return {
    id,
    publicId: `public-${id}`,
    secureUrl: url,
    format: 'jpeg',
    bytes: 1000,
    width: 800,
    height: 600,
    altText: null,
    isActive: true,
    createdAt: '2026-01-01T09:00:00.000Z',
    updatedAt: null,
  }
}

function emptyPage(totalPages = 1) {
  return {
    page: 1,
    limit: 100,
    totalItems: 0,
    totalPages,
  }
}

function photo(name, type = 'image/jpeg', bytes = 10) {
  return new File([new Uint8Array(bytes)], name, { type })
}

function mockGallery({ mediaTotalPages = 1, products = [], photos = [] } = {}) {
  get.mockImplementation((path) => {
    if (path.startsWith('/admin/media')) {
      const page = Number(new URLSearchParams(path.split('?')[1]).get('page'))
      const items =
        page === 1
          ? [mediaItem(5, 'https://ik.imagekit.io/test/uno.jpg')]
          : [mediaItem(6, 'https://ik.imagekit.io/test/dos.jpg')]

      return Promise.resolve({
        media: items,
        pagination: { ...emptyPage(mediaTotalPages), page },
      })
    }

    if (path.startsWith('/admin/categories')) {
      return Promise.resolve({ categories: [], pagination: emptyPage() })
    }

    if (path.startsWith('/admin/products')) {
      return Promise.resolve({ products, pagination: emptyPage() })
    }

    if (path.startsWith('/admin/announcements')) {
      return Promise.resolve({ announcements: [], pagination: emptyPage() })
    }

    if (path.startsWith('/admin/photos')) {
      return Promise.resolve({ photos, pagination: emptyPage() })
    }

    return Promise.resolve({})
  })
}

const originalCreateObjectURL = URL.createObjectURL
const originalRevokeObjectURL = URL.revokeObjectURL

let blobCounter = 0

beforeEach(() => {
  blobCounter = 0
  URL.createObjectURL = vi.fn(() => `blob:preview-${blobCounter++}`)
  URL.revokeObjectURL = vi.fn()
})

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
  URL.createObjectURL = originalCreateObjectURL
  URL.revokeObjectURL = originalRevokeObjectURL
})

describe('MediaLibrary', () => {
  it('marca una imagen sin uso y lista dónde se usa la que sí', async () => {
    mockGallery({
      products: [
        {
          id: 4,
          name: 'Tortilla de maíz',
          imageMediaId: 5,
          image: null,
        },
      ],
    })

    render(<MediaLibrary />)

    expect(await screen.findByText('Producto: Tortilla de maíz')).toBeTruthy()
    expect(screen.queryByText('Sin usar')).toBeNull()
  })

  it('carga la página siguiente de la galería sin duplicar', async () => {
    mockGallery({ mediaTotalPages: 2 })

    render(<MediaLibrary />)
    await screen.findByText('Sin usar')

    fireEvent.click(
      screen.getByRole('button', { name: /Ver más imágenes/ }),
    )

    await waitFor(() =>
      expect(
        get.mock.calls.some(
          (call) => call[0] === '/admin/media?limit=100&page=2',
        ),
      ).toBe(true),
    )
    await waitFor(() => expect(screen.getAllByRole('img')).toHaveLength(2))
  })

  it('no dice "Sin usar" cuando no pudo verificar el uso', async () => {
    mockGallery()
    get.mockImplementation((path) => {
      if (path.startsWith('/admin/products')) {
        return Promise.reject(new Error('falló'))
      }
      if (path.startsWith('/admin/media')) {
        return Promise.resolve({
          media: [mediaItem(5, 'https://ik.imagekit.io/test/uno.jpg')],
          pagination: emptyPage(),
        })
      }
      if (path.startsWith('/admin/categories')) {
        return Promise.resolve({ categories: [], pagination: emptyPage() })
      }
      if (path.startsWith('/admin/announcements')) {
        return Promise.resolve({ announcements: [], pagination: emptyPage() })
      }
      if (path.startsWith('/admin/photos')) {
        return Promise.resolve({ photos: [], pagination: emptyPage() })
      }
      return Promise.resolve({})
    })

    render(<MediaLibrary />)

    expect(await screen.findByText('Uso no verificado')).toBeTruthy()
    expect(screen.queryByText('Sin usar')).toBeNull()
  })

  it('borra una imagen que no está en uso', async () => {
    mockGallery()
    del.mockResolvedValue({ mediaId: 5, deleted: true })
    vi.spyOn(window, 'confirm').mockReturnValue(true)

    render(<MediaLibrary />)
    await screen.findByText('Sin usar')

    fireEvent.click(screen.getByRole('button', { name: 'Borrar' }))

    await waitFor(() => expect(del).toHaveBeenCalledTimes(1))
    expect(del).toHaveBeenCalledWith('/admin/media/5')
  })

  it('acepta varias imágenes y no sube nada hasta confirmar', async () => {
    mockGallery()

    render(<MediaLibrary />)
    await screen.findByText('Sin usar')

    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [photo('uno.jpg'), photo('dos.png', 'image/png')] },
    })

    expect(screen.getByText('2 imágenes por subir')).toBeTruthy()
    expect(uploadImage).not.toHaveBeenCalled()
    // La foto de productos sigue siendo de a una: esto es solo la galería.
    expect(screen.getAllByLabelText('Texto alternativo (opcional)')).toHaveLength(2)
  })

  it('sube el lote al destino gallery y recarga la galería', async () => {
    mockGallery()
    uploadImage.mockResolvedValue({ id: 90 })

    render(<MediaLibrary />)
    await screen.findByText('Sin usar')

    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [photo('uno.jpg'), photo('dos.jpg')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Subir a la galería' }))

    await waitFor(() => expect(uploadImage).toHaveBeenCalledTimes(2))
    expect(uploadImage.mock.calls[0][0]).toBe('gallery')
    expect(uploadImage.mock.calls[0][1].name).toBe('uno.jpg')
    // Sin texto alternativo se manda null, no una cadena vacía.
    expect(uploadImage.mock.calls[0][2]).toBeNull()

    await waitFor(() =>
      expect(screen.getByText('2 imágenes subidas a la galería.')).toBeTruthy(),
    )
    // La galería se vuelve a pedir desde la primera página.
    await waitFor(() =>
      expect(
        get.mock.calls.filter(
          (call) => call[0] === '/admin/media?limit=100&page=1',
        ).length,
      ).toBeGreaterThanOrEqual(2),
    )
  })

  it('manda el texto alternativo escrito para cada imagen', async () => {
    mockGallery()
    uploadImage.mockResolvedValue({ id: 91 })

    render(<MediaLibrary />)
    await screen.findByText('Sin usar')

    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [photo('tamal.jpg')] },
    })
    fireEvent.change(screen.getByLabelText('Texto alternativo (opcional)'), {
      target: { value: '  Nacatamal recién envuelto  ' },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Subir a la galería' }))

    await waitFor(() =>
      expect(uploadImage).toHaveBeenCalledWith(
        'gallery',
        expect.objectContaining({ name: 'tamal.jpg' }),
        'Nacatamal recién envuelto',
      ),
    )
  })

  it('un archivo que falla no aborta el resto del lote', async () => {
    mockGallery()
    uploadImage
      .mockResolvedValueOnce({ id: 92 })
      .mockRejectedValueOnce(
        Object.assign(new Error('grande'), { code: 'MEDIA_TOO_LARGE' }),
      )

    render(<MediaLibrary />)
    await screen.findByText('Sin usar')

    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [photo('buena.jpg'), photo('enorme.jpg')] },
    })
    fireEvent.click(screen.getByRole('button', { name: 'Subir a la galería' }))

    await waitFor(() => expect(uploadImage).toHaveBeenCalledTimes(2))
    expect(await screen.findByText('Supera los 5 MB.')).toBeTruthy()
    expect(screen.getByText(/1 de 2 se subieron/)).toBeTruthy()
    // La que falló sigue en la cola para reintentar.
    expect(screen.getAllByRole('button', { name: 'Quitar' })).toHaveLength(1)
  })

  it('descarta formatos y tamaños no admitidos antes de pedir nada', async () => {
    mockGallery()

    render(<MediaLibrary />)
    await screen.findByText('Sin usar')

    const tooBig = photo('enorme.jpg', 'image/jpeg', 5 * 1024 * 1024 + 1)
    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: {
        files: [
          photo('documento.pdf', 'application/pdf'),
          tooBig,
        ],
      },
    })

    expect(screen.getByText(/formato no admitido/)).toBeTruthy()
    expect(screen.getByText(/supera los 5 MB/)).toBeTruthy()
    expect(URL.createObjectURL).not.toHaveBeenCalled()
    expect(uploadImage).not.toHaveBeenCalled()
  })

  it('libera la vista previa al quitar una imagen de la cola', async () => {
    mockGallery()

    render(<MediaLibrary />)
    await screen.findByText('Sin usar')

    fireEvent.change(document.querySelector('input[type="file"]'), {
      target: { files: [photo('uno.jpg')] },
    })

    const previewUrl = URL.createObjectURL.mock.results[0].value
    fireEvent.click(screen.getByRole('button', { name: 'Quitar' }))

    expect(URL.revokeObjectURL).toHaveBeenCalledWith(previewUrl)
    expect(screen.queryByText('1 imagen por subir')).toBeNull()
  })
})
