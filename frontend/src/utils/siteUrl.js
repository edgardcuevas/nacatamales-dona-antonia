import { canonicalPath } from './canonicalPath'
import { normalizeSiteUrl } from './normalizeSiteUrl'

// En el navegador el origen real es la fuente de verdad; VITE_SITE_URL solo
// hace falta en el build (og:image, canonical, sitemap) y en las pruebas.
// Si la variable falta, el sitio sigue funcionando con rutas relativas.
function currentOrigin() {
  if (typeof window === 'undefined') {
    return ''
  }
  return window.location.origin
}

export const SITE_URL = normalizeSiteUrl(import.meta.env.VITE_SITE_URL || currentOrigin())

// URL absoluta para un recurso (imagenes, archivos). No toca la barra final:
// /og-image.png no es la pagina /og-image/.
export function absoluteUrl(path = '/') {
  const withSlash = path.startsWith('/') ? path : `/${path}`
  return `${SITE_URL}${withSlash}`
}

// URL absoluta de una pagina, con la barra final que exige el canonical.
export function canonicalUrl(path = '/') {
  return `${SITE_URL}${canonicalPath(path)}`
}
