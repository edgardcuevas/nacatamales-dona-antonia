// Las URLs canonicas del sitio llevan barra final: /menu/. La raiz ya la
// lleva y no se le anade otra.
//
// Nginx sirve /menu y /menu/ con el mismo HTML (try_files $uri $uri/), asi
// que es el canonical el que decide cual se indexa. Para no pelear con el,
// la misma regla se aplica en los tres sitios que publican una URL:
// usePageMeta (al navegar), el sitemap.xml y el HTML por ruta del build.
//
// Vive fuera de siteUrl.js a proposito: lo importa el build desde Node, donde
// import.meta.env no existe.
export function canonicalPath(path = '/') {
  // La query y el hash no forman parte de la canonica: /menu?category=tamales
  // es la misma pagina que /menu. El pathname del navegador ya viene limpio,
  // pero la funcion no depende de quien la llame.
  const clean = String(path ?? '').split('?')[0].split('#')[0]

  if (clean === '' || clean === '/') {
    return '/'
  }

  return clean.endsWith('/') ? clean : `${clean}/`
}
