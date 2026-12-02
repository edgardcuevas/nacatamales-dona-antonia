// Fuente unica de los metadatos SEO de las paginas publicas.
//
// Lo importan dos mundos que nunca se hablan en tiempo de ejecucion:
//   - las paginas, via usePageMeta, que reescriben el <head> al navegar;
//   - el build, via vite.seoRoutes.js, que deja un index.html por ruta para
//     que quien no ejecuta JavaScript (Bing, WhatsApp, Facebook, LinkedIn)
//     reciba el titulo, la descripcion y el canonical de ESA pagina.
//
// Con los textos en un solo sitio, el HTML estatico y el que produce React
// no pueden divergir. Si cambias una descripcion, cambia aqui.
//
// Los datos del negocio (nombre, telefono, direccion) NO viven aqui: salen de
// /api/settings en tiempo de ejecucion. BRAND_NAME solo es el nombre de
// respaldo que el build escribe en el HTML estatico, igual que index.html.

export const BRAND_NAME = 'Nacatamales de Doña Antonia'

export const PAGES = {
  home: {
    path: '/',
    // La portada no cuelga la marca al final: ya empieza por ella. Es el unico
    // titulo completo y por eso la localidad cabe sin pasar de ~60 caracteres.
    fullTitle: `${BRAND_NAME} · El Viejo, Chinandega`,
    description:
      'Nacatamales y fritanga tradicional de Doña Antonia en El Viejo, Chinandega, Nicaragua. Mira el menú, el horario y cómo visitarnos o pedir por WhatsApp.',
  },
  menu: {
    path: '/menu',
    title: 'Menú de nacatamales y fritanga',
    description:
      'El menú de nacatamales y fritanga de Doña Antonia: categorías, precios y disponibilidad al día. Escríbenos por WhatsApp para hacer tu pedido.',
  },
  diaADia: {
    path: '/dia-a-dia',
    title: 'Día a día: fotos y videos',
    description:
      'Fotos y videos reales de Nacatamales de Doña Antonia: cómo se preparan los nacatamales y cómo se vive el día a día en el local.',
  },
  nosotros: {
    path: '/nosotros',
    title: 'Nuestra historia',
    description:
      'La historia de Nacatamales de Doña Antonia: cocina casera en El Viejo, Chinandega, hoja de plátano, ingredientes frescos y receta de familia.',
  },
  contacto: {
    path: '/contacto',
    title: 'Contacto y ubicación en El Viejo, Chinandega',
    description:
      'Dónde estamos y cuándo visitarnos: horario, ubicación y WhatsApp de Nacatamales de Doña Antonia en El Viejo, Chinandega, Nicaragua.',
  },
}

// La 404 no entra al sitemap ni al HTML por ruta, pero necesita su propio
// titulo cuando React la pinta despues de una URL inexistente.
export const NOT_FOUND_PAGE = {
  path: null,
  title: 'Página no encontrada',
  description: 'La página que buscas no existe en Nacatamales de Doña Antonia.',
  noindex: true,
}

// Titulo final de la pestaña. Misma regla en el build y en el navegador:
// fullTitle manda; si no hay titulo de pagina queda solo la marca.
export function buildPageTitle(page, brand = BRAND_NAME) {
  if (page.fullTitle) {
    return page.fullTitle
  }

  return page.title ? `${page.title} · ${brand}` : brand
}
