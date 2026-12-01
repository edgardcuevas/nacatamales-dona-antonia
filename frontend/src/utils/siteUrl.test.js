import { describe, expect, it } from 'vitest'
import { normalizeSiteUrl } from './normalizeSiteUrl'
import { SITE_URL, absoluteUrl, canonicalUrl } from './siteUrl'

describe('normalizeSiteUrl', () => {
  it('quita espacios y todas las barras finales', () => {
    expect(normalizeSiteUrl(' https://sitio.test/// ')).toBe('https://sitio.test')
  })

  it('trata un valor ausente como cadena vacia', () => {
    expect(normalizeSiteUrl(null)).toBe('')
    expect(normalizeSiteUrl(undefined)).toBe('')
  })
})

describe('absoluteUrl', () => {
  it('antepone SITE_URL y acepta ruta con o sin barra inicial', () => {
    expect(absoluteUrl('menu')).toBe(`${SITE_URL}/menu`)
    expect(absoluteUrl('/menu')).toBe(`${SITE_URL}/menu`)
  })

  it('no toca la barra final de un recurso', () => {
    expect(absoluteUrl('/og-image.png')).toBe(`${SITE_URL}/og-image.png`)
  })

  it('sin SITE_URL devuelve una ruta relativa utilizable', () => {
    expect(absoluteUrl('/menu').endsWith('/menu')).toBe(true)
  })
})

describe('canonicalUrl', () => {
  it('usa barra final, igual que el sitemap', () => {
    expect(canonicalUrl('/menu')).toBe(`${SITE_URL}/menu/`)
    expect(canonicalUrl('/menu/')).toBe(`${SITE_URL}/menu/`)
  })

  it('la raiz queda con una sola barra', () => {
    expect(canonicalUrl('/')).toBe(`${SITE_URL}/`)
    expect(canonicalUrl()).toBe(`${SITE_URL}/`)
  })

  it('descarta la query: /menu?category=tamales es la misma pagina', () => {
    expect(canonicalUrl('/menu?category=tamales')).toBe(`${SITE_URL}/menu/`)
  })
})
