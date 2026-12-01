import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'node:fs'
import { dirname, join, resolve } from 'node:path'
import { PAGES, buildPageTitle } from './src/seo/pages.js'
import { canonicalPath } from './src/utils/canonicalPath.js'
import { normalizeSiteUrl } from './src/utils/normalizeSiteUrl.js'

// Una SPA entrega el mismo index.html en las cinco rutas, asi que el HTML que
// lee un rastreador sin JavaScript dice "Nacatamales de Doña Antonia" y
// canonical "/" tambien en /menu, /nosotros y /contacto. Google ejecuta JS y
// acaba viendo lo que escribe usePageMeta, pero Bing, WhatsApp y Facebook no:
// un enlace a /menu se previsualizaba como la portada.
//
// Este plugin escribe dist/<ruta>/index.html con el <head> de esa ruta. Nginx
// ya resuelve directorios (`try_files $uri $uri/ /index.html`), asi que
// /menu sirve dist/menu/index.html sin tocar la configuracion del servidor.
// Si el archivo no existe, la peticion cae al index.html de siempre: el
// comportamiento actual, nunca peor.
//
// Solo se toca el <head>. El cuerpo sigue siendo el mismo div vacio que
// hidrata React, porque el menu y el dia a dia salen de la API en tiempo de
// ejecucion y no existen en el build.

const TAGS = {
  title: /<title>[\s\S]*?<\/title>/,
  description: /<meta\s+name="description"[\s\S]*?\/>/,
  canonical: /<link\s+rel="canonical"[\s\S]*?\/>/,
  ogTitle: /<meta\s+property="og:title"[\s\S]*?\/>/,
  ogDescription: /<meta\s+property="og:description"[\s\S]*?\/>/,
  ogUrl: /<meta\s+property="og:url"[\s\S]*?\/>/,
  twitterTitle: /<meta\s+name="twitter:title"[\s\S]*?\/>/,
  twitterDescription: /<meta\s+name="twitter:description"[\s\S]*?\/>/,
}

const LABELS = {
  title: '<title>',
  description: 'la meta description',
  canonical: 'el <link rel="canonical">',
  ogTitle: 'og:title',
  ogDescription: 'og:description',
  ogUrl: 'og:url',
  twitterTitle: 'twitter:title',
  twitterDescription: 'twitter:description',
}

function escapeHtml(value) {
  return String(value)
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
}

function escapeAttribute(value) {
  return escapeHtml(value).replaceAll('"', '&quot;')
}

// Se sustituye o se falla. Una etiqueta que desaparece de index.html dejaria
// el HTML de las copias con la descripcion de la portada sin avisar, y eso es
// peor que un build roto.
export function replaceTag(html, key, replacement) {
  const pattern = TAGS[key]

  if (!pattern.test(html)) {
    throw new Error(
      `[seo-routes] no encontre ${LABELS[key]} en index.html. ` +
        'Si cambiaste el <head>, actualiza vite.seoRoutes.js.'
    )
  }

  return html.replace(pattern, replacement)
}

export function renderRouteHtml(html, page, siteUrl) {
  // Con barra final: el canonical, el og:url y el <loc> del sitemap son la
  // misma URL, y la copia se sirve igual en /menu y en /menu/.
  const url = `${siteUrl}${canonicalPath(page.path)}`
  const title = escapeHtml(buildPageTitle(page))
  const description = escapeAttribute(page.description)

  let out = replaceTag(html, 'title', `<title>${title}</title>`)
  out = replaceTag(out, 'description', `<meta name="description" content="${description}" />`)
  out = replaceTag(out, 'canonical', `<link rel="canonical" href="${escapeAttribute(url)}" />`)
  out = replaceTag(out, 'ogTitle', `<meta property="og:title" content="${title}" />`)
  out = replaceTag(
    out,
    'ogDescription',
    `<meta property="og:description" content="${description}" />`
  )
  out = replaceTag(out, 'ogUrl', `<meta property="og:url" content="${escapeAttribute(url)}" />`)
  out = replaceTag(out, 'twitterTitle', `<meta name="twitter:title" content="${title}" />`)
  out = replaceTag(
    out,
    'twitterDescription',
    `<meta name="twitter:description" content="${description}" />`
  )

  return out
}

// Las rutas con copia propia. La 404 no tiene URL fija y /administracion no
// debe generar un archivo indexable.
export function routesWithOwnHtml() {
  return Object.values(PAGES).filter((page) => page.path && page.path !== '/')
}

export function seoRoutesPlugin(rawSiteUrl) {
  const siteUrl = normalizeSiteUrl(rawSiteUrl)
  let outDir = ''

  return {
    name: 'nacatamales-seo-routes',
    apply: 'build',

    configResolved(config) {
      outDir = resolve(config.root, config.build.outDir)
    },

    closeBundle() {
      if (!siteUrl) {
        console.warn(
          '[seo-routes] VITE_SITE_URL sin definir: no se generan las copias por ' +
            'ruta y todas las URLs compartiran el <head> de la portada.'
        )
        return
      }

      const source = join(outDir, 'index.html')
      if (!existsSync(source)) {
        return
      }

      const html = readFileSync(source, 'utf8')

      for (const page of routesWithOwnHtml()) {
        const segments = page.path.split('/').filter(Boolean)
        const file = join(outDir, ...segments, 'index.html')

        mkdirSync(dirname(file), { recursive: true })
        writeFileSync(file, renderRouteHtml(html, page, siteUrl))
      }
    },
  }
}
