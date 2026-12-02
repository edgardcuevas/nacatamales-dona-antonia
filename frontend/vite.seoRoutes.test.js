import { readFileSync } from 'node:fs'
import { describe, expect, it } from 'vitest'
import { PAGES, buildPageTitle } from './src/seo/pages.js'
import { canonicalPath } from './src/utils/canonicalPath.js'
import { buildSitemapXml, siteUrlPlugin } from './vite.siteUrlPlugin.js'
import { renderRouteHtml, routesWithOwnHtml } from './vite.seoRoutes.js'

// El plugin se prueba contra el index.html real: si alguien reordena el <head>
// o renombra una etiqueta, esto falla antes de publicar cinco copias con la
// descripcion de la portada.
const INDEX = readFileSync(new URL('./index.html', import.meta.url), 'utf8')
const SITE = 'https://sitio.test'
// Lo que encuentra seoRoutesPlugin en dist/: siteUrlPlugin ya sustituyo los
// marcadores antes de que closeBundle lea el archivo.
const BUILT = siteUrlPlugin(SITE).transformIndexHtml(INDEX)

function metaContent(html, attribute, key) {
  const pattern = new RegExp(`<meta\\s+${attribute}="${key}"\\s+content="([^"]*)"`)
  return html.match(pattern)?.[1] ?? null
}

function canonical(html) {
  return html.match(/<link\s+rel="canonical"\s+href="([^"]*)"/)?.[1] ?? null
}

function title(html) {
  return html.match(/<title>([\s\S]*?)<\/title>/)?.[1] ?? null
}

// Todo lo que va despues de </head> debe salir intacto: el plugin solo reescribe
// metadatos, nunca el cuerpo que hidrata React.
function body(html) {
  return html.slice(html.indexOf('</head>'))
}

describe('seoRoutesPlugin', () => {
  it('genera una copia por ruta publica, sin la portada ni el panel', () => {
    const paths = routesWithOwnHtml().map((page) => page.path)

    expect(paths).toEqual(['/menu', '/dia-a-dia', '/nosotros', '/contacto'])
    expect(paths).not.toContain('/administracion')
  })

  it('cada copia lleva su titulo, descripcion y canonical absolutos', () => {
    for (const page of routesWithOwnHtml()) {
      const html = renderRouteHtml(BUILT, page, SITE)
      // Barra final: la misma URL que publica el sitemap.
      const url = `${SITE}${canonicalPath(page.path)}`

      expect(title(html)).toBe(buildPageTitle(page))
      expect(metaContent(html, 'name', 'description')).toBe(page.description)
      expect(metaContent(html, 'property', 'og:title')).toBe(buildPageTitle(page))
      expect(metaContent(html, 'property', 'og:description')).toBe(page.description)
      expect(metaContent(html, 'property', 'og:url')).toBe(url)
      expect(metaContent(html, 'name', 'twitter:title')).toBe(buildPageTitle(page))
      expect(metaContent(html, 'name', 'twitter:description')).toBe(page.description)
      expect(canonical(html)).toBe(url)
      expect(url.endsWith('/')).toBe(true)
    }
  })

  // La regresion que importa: canonical con barra y sitemap sin ella (o al
  // reves) parte cada pagina en dos URLs para Google. Aqui se comparan las
  // dos fuentes de verdad, no cada una por su cuenta.
  it('el canonical de cada copia coincide con su <loc> del sitemap', () => {
    const locs = [...buildSitemapXml(SITE).matchAll(/<loc>([^<]*)<\/loc>/g)].map(
      (match) => match[1]
    )
    const canonicals = routesWithOwnHtml().map((page) =>
      canonical(renderRouteHtml(BUILT, page, SITE))
    )
    // La portada no tiene copia propia: su canonical es el de dist/index.html.
    const home = canonical(siteUrlPlugin(SITE).transformIndexHtml(INDEX))

    expect(locs).toEqual([home, ...canonicals])
  })

  it('no deja etiquetas duplicadas ni marcadores sin sustituir', () => {
    const html = renderRouteHtml(BUILT, PAGES.menu, SITE)

    expect(html.match(/<title>/g)).toHaveLength(1)
    expect(html.match(/rel="canonical"/g)).toHaveLength(1)
    expect(html.match(/property="og:title"/g)).toHaveLength(1)
    expect(html).not.toContain('__SITE_URL__')
  })

  it('conserva el cuerpo que hidrata React', () => {
    const html = renderRouteHtml(BUILT, PAGES.contacto, SITE)

    expect(body(html)).toBe(body(BUILT))
    expect(html).toContain('<div id="root"></div>')
  })

  it('falla si el <head> pierde una etiqueta que debe reescribir', () => {
    expect(() => renderRouteHtml('<title>x</title>', PAGES.menu, SITE)).toThrow(/no encontre/)
  })
})

describe('index.html', () => {
  it('es la portada: titulo y descripcion salen de PAGES.home', () => {
    expect(title(INDEX)).toBe(buildPageTitle(PAGES.home))
    expect(metaContent(INDEX, 'name', 'description')).toBe(PAGES.home.description)
    expect(canonical(INDEX)).toBe('__SITE_URL__/')
  })

  it('declara Open Graph y Twitter completos', () => {
    for (const [attribute, key] of [
      ['property', 'og:title'],
      ['property', 'og:description'],
      ['property', 'og:url'],
      ['property', 'og:image'],
      ['property', 'og:image:alt'],
      ['name', 'twitter:card'],
      ['name', 'twitter:title'],
      ['name', 'twitter:description'],
      ['name', 'twitter:image'],
    ]) {
      expect(metaContent(INDEX, attribute, key), `${key} sin contenido`).toBeTruthy()
    }

    expect(metaContent(INDEX, 'property', 'og:title')).toBe(buildPageTitle(PAGES.home))
    expect(metaContent(INDEX, 'property', 'og:description')).toBe(PAGES.home.description)
    expect(metaContent(INDEX, 'name', 'twitter:title')).toBe(buildPageTitle(PAGES.home))
    expect(metaContent(INDEX, 'name', 'twitter:description')).toBe(PAGES.home.description)
  })

  it('deja contenido legible cuando no hay JavaScript', () => {
    expect(INDEX).toContain('<noscript>')
    expect(INDEX).toContain('El Viejo, Chinandega, Nicaragua')
    // Los enlaces usan la misma URL canonica con barra final.
    expect(INDEX).toContain('href="/menu/"')
    expect(INDEX).toContain('href="/dia-a-dia/"')
    expect(INDEX).toContain('href="/nosotros/"')
    expect(INDEX).toContain('href="/contacto/"')
  })
})

describe('buildPageTitle', () => {
  it('cuelga la marca cuando hay titulo de pagina', () => {
    expect(buildPageTitle({ title: 'Menú' }, 'Marca')).toBe('Menú · Marca')
  })

  it('respeta el titulo completo de la portada', () => {
    expect(buildPageTitle(PAGES.home, 'Marca')).toBe(
      'Nacatamales de Doña Antonia · El Viejo, Chinandega'
    )
  })

  it('sin titulo de pagina deja solo la marca', () => {
    expect(buildPageTitle({}, 'Marca')).toBe('Marca')
  })
})
