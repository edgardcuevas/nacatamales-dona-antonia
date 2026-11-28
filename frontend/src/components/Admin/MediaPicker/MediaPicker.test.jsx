// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

vi.mock('../../../api/client', () => ({
  api: {
    get: vi.fn(() => Promise.resolve({ media: [] })),
  },
}))

import MediaPicker from './MediaPicker'

function stagedImage() {
  return {
    file: null,
    previewUrl: null,
    existingId: null,
    hasImage: false,
    select: vi.fn(),
    remove: vi.fn(),
    load: vi.fn(),
    pickExisting: vi.fn(),
    reset: vi.fn(),
  }
}

afterEach(cleanup)

describe('MediaPicker', () => {
  const originalCreate = URL.createObjectURL

  afterEach(() => {
    URL.createObjectURL = originalCreate
  })

  it('no envía el formulario al abrir el selector de archivos', () => {
    const image = stagedImage()
    const onSubmit = vi.fn((event) => event.preventDefault())
    const { container } = render(
      <form onSubmit={onSubmit}>
        <MediaPicker image={image} isBusy={false} />
      </form>
    )

    const input = container.querySelector('input[type="file"]')
    const clickSpy = vi.spyOn(input, 'click')

    fireEvent.click(screen.getByRole('button', { name: 'Subir desde el dispositivo' }))

    // El disparador es un botón de tipo "button" y delega en el input: el
    // submit del formulario contenedor nunca debe ocurrir (en un teléfono,
    // eso se ve como "la página se reinició y perdí lo que había escrito").
    expect(clickSpy).toHaveBeenCalled()
    expect(onSubmit).not.toHaveBeenCalled()
    expect(screen.getByRole('button', { name: 'Subir desde el dispositivo' }).type).toBe('button')
  })

  it('entrega el archivo elegido al estado de la imagen', () => {
    URL.createObjectURL = vi.fn(() => 'blob:preview')
    const image = stagedImage()
    const { container } = render(<MediaPicker image={image} isBusy={false} />)

    const file = new File(['foto'], 'foto.jpg', { type: 'image/jpeg' })
    fireEvent.change(container.querySelector('input[type="file"]'), {
      target: { files: [file] },
    })

    expect(image.select).toHaveBeenCalledWith(file)
  })

  it('el input no usa el atributo hidden, que algunos móviles no abren', () => {
    const { container } = render(<MediaPicker image={stagedImage()} isBusy={false} />)

    const input = container.querySelector('input[type="file"]')
    expect(input.hasAttribute('hidden')).toBe(false)
    expect(input.className).toContain('media-picker__file-input')
  })

  it('avisa cuando la foto volvió del borrador tras una recarga', () => {
    const image = { ...stagedImage(), restored: true, previewUrl: 'blob:preview' }

    render(<MediaPicker image={image} isBusy={false} />)

    expect(screen.getByText(/Recuperamos la foto/)).toBeTruthy()
  })

  it('no muestra el aviso cuando la foto la eligió el usuario en esta sesión', () => {
    const image = { ...stagedImage(), restored: false, previewUrl: 'blob:preview' }

    render(<MediaPicker image={image} isBusy={false} />)

    expect(screen.queryByText(/Recuperamos la foto/)).toBeNull()
  })
})
