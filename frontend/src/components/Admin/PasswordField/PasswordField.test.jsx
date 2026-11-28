// @vitest-environment jsdom
import { describe, it, expect, vi, afterEach } from 'vitest'
import { cleanup, fireEvent, render, screen } from '@testing-library/react'

import PasswordField from './PasswordField'

afterEach(() => {
  cleanup()
  vi.clearAllMocks()
  vi.restoreAllMocks()
})

describe('PasswordField', () => {
  it('oculta la contraseña por defecto', () => {
    render(<PasswordField label="Contraseña" value="secreto" onChange={() => {}} />)
    const input = screen.getByLabelText('Contraseña')
    expect(input.type).toBe('password')
    expect(input.value).toBe('secreto')
  })

  it('alterna el tipo del input al tocar el botón y actualiza el aria-label', () => {
    render(<PasswordField label="Contraseña" value="secreto" onChange={() => {}} />)
    const input = screen.getByLabelText('Contraseña')
    const toggle = screen.getByRole('button', { name: 'Mostrar contraseña' })

    fireEvent.click(toggle)
    expect(input.type).toBe('text')
    expect(screen.getByRole('button', { name: 'Ocultar contraseña' })).toBeTruthy()

    fireEvent.click(screen.getByRole('button', { name: 'Ocultar contraseña' }))
    expect(input.type).toBe('password')
  })

  it('el botón es type="button" para no enviar el formulario', () => {
    render(<PasswordField label="Contraseña" value="" onChange={() => {}} />)
    expect(screen.getByRole('button', { name: 'Mostrar contraseña' }).type).toBe('button')
  })

  it('dispara onChange con el valor escrito', () => {
    const handleChange = vi.fn()
    render(<PasswordField label="Contraseña" value="" onChange={handleChange} />)
    fireEvent.change(screen.getByLabelText('Contraseña'), {
      target: { value: 'nuevo' },
    })
    expect(handleChange).toHaveBeenCalledTimes(1)
  })

  it('no rompe el submit del formulario: el botón no dispara submit', () => {
    const handleSubmit = vi.fn((event) => event.preventDefault())
    render(
      <form onSubmit={handleSubmit}>
        <PasswordField label="Contraseña" value="abc" onChange={() => {}} required />
        <button type="submit">Enviar</button>
      </form>,
    )
    fireEvent.click(screen.getByRole('button', { name: 'Mostrar contraseña' }))
    expect(handleSubmit).not.toHaveBeenCalled()
  })

  it('respeta disabled en input y botón', () => {
    render(
      <PasswordField label="Contraseña" value="" onChange={() => {}} disabled />,
    )
    expect(screen.getByLabelText('Contraseña').disabled).toBe(true)
    expect(screen.getByRole('button', { name: 'Mostrar contraseña' }).disabled).toBe(true)
  })
})
