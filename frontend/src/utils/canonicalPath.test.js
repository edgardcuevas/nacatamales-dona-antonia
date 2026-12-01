import { describe, expect, it } from 'vitest'
import { canonicalPath } from './canonicalPath'

// La regla que comparten el canonical, el og:url, el sitemap y el HTML por
// ruta. Si cambia aqui, tiene que cambiar en los cuatro sitios a la vez.
describe('canonicalPath', () => {
  it('deja la raiz con una sola barra', () => {
    expect(canonicalPath()).toBe('/')
    expect(canonicalPath('')).toBe('/')
    expect(canonicalPath('/')).toBe('/')
  })

  it('anade la barra final a una ruta sin ella', () => {
    expect(canonicalPath('/menu')).toBe('/menu/')
    expect(canonicalPath('menu')).toBe('menu/')
    expect(canonicalPath('/dia-a-dia')).toBe('/dia-a-dia/')
  })

  it('no duplica la barra si ya la lleva', () => {
    expect(canonicalPath('/menu/')).toBe('/menu/')
    expect(canonicalPath('/nosotros///')).toBe('/nosotros///')
  })

  it('ignora la query y el hash, que no forman parte de la canonica', () => {
    expect(canonicalPath('/menu?category=tamales')).toBe('/menu/')
    expect(canonicalPath('/menu/?category=tamales')).toBe('/menu/')
    expect(canonicalPath('/menu#productos')).toBe('/menu/')
  })

  it('trata un path nulo como la raiz', () => {
    expect(canonicalPath(null)).toBe('/')
    expect(canonicalPath(undefined)).toBe('/')
  })
})
