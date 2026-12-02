import { canonicalPath } from './src/utils/canonicalPath.js'
import { PAGES } from './src/seo/pages.js'
import { normalizeSiteUrl } from './src/utils/normalizeSiteUrl.js'

// Rutas publicas que entran al sitemap. Salen de PAGES, la misma lista que
// genera el HTML por ruta: el <loc> del sitemap y el canonical de cada pagina
// no pueden divergir. /administracion queda fuera a proposito: no debe
// indexarse y su HTML se sirve con noindex.
export const PUBLIC_ROUTES = Object.values(PAGES).map((page) => page.path)

export function buildRobotsTxt(siteUrl) {
  return [
    'User-agent: *',
    'Disallow: /administracion',
    // Los datos publicos del menu deben poder rastrearse. Este bloqueo general
    // se exceptua solo para los endpoints publicos que necesita el frontend.
    'Disallow: /api/',
    'Allow: /api/categories',
    'Allow: /api/products',
    'Allow: /api/settings',
    'Allow: /',
    '',
    `Sitemap: ${siteUrl}/sitemap.xml`,
    '',
  ].join('\n')
}

export function buildSitemapXml(siteUrl) {
  // Con barra final, igual que el canonical de cada pagina.
  const entries = PUBLIC_ROUTES.map(
    (route) => `  <url><loc>${siteUrl}${canonicalPath(route)}</loc></url>`
  ).join('\n')

  return [
    '<?xml version="1.0" encoding="UTF-8"?>',
    '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
    entries,
    '</urlset>',
    '',
  ].join('\n')
}

const MISSING_URL_MESSAGE = [
  'VITE_SITE_URL no esta definida y REQUIRE_SITE_URL=1.',
  'El build se detiene a proposito: sin URL absoluta se publicarian un',
  'sitemap, un canonical y un og:image rotos sin avisar.',
  "Ejecuta: $env:REQUIRE_SITE_URL='1'; $env:VITE_SITE_URL='https://tu-dominio'; npm run build",
].join('\n')

export function siteUrlPlugin(rawSiteUrl, { requireSiteUrl = false } = {}) {
  const siteUrl = normalizeSiteUrl(rawSiteUrl)

  if (!siteUrl && requireSiteUrl) {
    throw new Error(MISSING_URL_MESSAGE)
  }

  return {
    name: 'nacatamales-site-url',

    configResolved(config) {
      if (!siteUrl && config.command === 'build') {
        console.warn(
          '[site-url] VITE_SITE_URL sin definir: og:image, og:url y canonical ' +
            'quedan relativos y no se generan sitemap.xml ni robots.txt.'
        )
      }
    },

    // Sustituye el marcador tambien en dev, para que el HTML servido no
    // contenga nunca un __SITE_URL__ literal.
    transformIndexHtml(html) {
      return html.replaceAll('__SITE_URL__', siteUrl)
    },

    // Los dos archivos se emiten en dist/ y no viven en public/: su contenido
    // depende de la URL absoluta, que public/ no puede conocer.
    generateBundle() {
      if (!siteUrl) {
        return
      }

      this.emitFile({
        type: 'asset',
        fileName: 'robots.txt',
        source: buildRobotsTxt(siteUrl),
      })
      this.emitFile({
        type: 'asset',
        fileName: 'sitemap.xml',
        source: buildSitemapXml(siteUrl),
      })
    },
  }
}
