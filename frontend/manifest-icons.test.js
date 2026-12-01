import { existsSync, readFileSync } from 'node:fs'
import { dirname, join } from 'node:path'
import { fileURLToPath } from 'node:url'
import { describe, expect, it } from 'vitest'

// Los iconos se referencian desde tres sitios que no se validan solos:
// index.html, el manifest y el fallback de push de sw.js. Un nombre mal
// escrito no rompe el build, solo deja el icono roto en el navegador.

const FRONTEND = dirname(fileURLToPath(import.meta.url))
const PUBLIC = join(FRONTEND, 'public')

function readText(file) {
  return readFileSync(join(FRONTEND, file), 'utf8')
}

// Cabecera IHDR: ancho y alto en big-endian a partir del byte 16.
function pngSize(file) {
  const buffer = readFileSync(join(PUBLIC, file))
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) }
}

describe('iconos publicos', () => {
  it('cada icono del manifest existe en public/', () => {
    const manifest = JSON.parse(readText('public/manifest.webmanifest'))

    expect(manifest.icons.length).toBeGreaterThan(0)
    for (const icon of manifest.icons) {
      expect(existsSync(join(PUBLIC, icon.src)), `falta ${icon.src}`).toBe(true)
    }
  })

  it('cada archivo local referenciado en index.html existe en public/', () => {
    const html = readText('index.html')
    // Solo archivos con extension: el <noscript> enlaza rutas (/menu), que no
    // viven en public/.
    const refs = [...html.matchAll(/(?:href|content)="(?:__SITE_URL__)?\/([\w.-]+\.\w+)"/g)].map(
      (match) => match[1]
    )

    // favicon, apple-touch, manifest y og:image; si el regex deja de encontrar
    // nada, el propio test avisa.
    expect(refs).toContain('logo.svg')
    expect(refs).toContain('apple-touch-icon.png')
    expect(refs).toContain('og-image.png')

    for (const ref of refs) {
      expect(existsSync(join(PUBLIC, ref)), `falta ${ref}`).toBe(true)
    }
  })

  it('el fallback de push de sw.js existe', () => {
    const sw = readText('public/sw.js')
    const refs = [...sw.matchAll(/'(?:\/)([\w.-]+\.png)'/g)].map((match) => match[1])

    expect(refs.length).toBeGreaterThan(0)
    for (const ref of refs) {
      expect(existsSync(join(PUBLIC, ref)), `falta ${ref}`).toBe(true)
    }
  })

  it('los PNG tienen la medida que espera cada plataforma', () => {
    expect(pngSize('favicon-32.png')).toEqual({ width: 32, height: 32 })
    expect(pngSize('apple-touch-icon.png')).toEqual({ width: 180, height: 180 })
    expect(pngSize('icon-192.png')).toEqual({ width: 192, height: 192 })
    expect(pngSize('icon-512.png')).toEqual({ width: 512, height: 512 })
    expect(pngSize('og-image.png')).toEqual({ width: 1200, height: 630 })
  })

  it('el SVG del logo se usa a la vez como favicon y como marca del header', () => {
    expect(existsSync(join(PUBLIC, 'logo.svg'))).toBe(true)

    const header = readText('src/components/Layout/Header.jsx')
    expect(header).toContain('/logo.svg')
  })
})
