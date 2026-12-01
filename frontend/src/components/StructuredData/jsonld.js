import { SITE_URL } from '../../utils/siteUrl'
import { BUSINESS_LOCATION } from '../../utils/businessLocation'

// JSON-LD de negocio local para Google. Solo se emiten campos que existen en
// settings (o en BUSINESS_LOCATION): inventar un openingHoursSpecification a
// partir de scheduleText (texto libre) seria peor que omitirlo, porque Google
// contrasta los datos estructurados con lo que la pagina realmente muestra.
//
// La ciudad si se declara aunque settings.address venga vacia: sin localidad
// el Restaurant no es un negocio local para Google, y es el dato que sostiene
// las busquedas "nacatamales en Chinandega". No hay calle ni barrio que nadie
// haya cargado, y no se inventa.
// Vive fuera del componente para no romper react-refresh/only-export-components.
export function buildRestaurantJsonLd(settings, siteUrl = SITE_URL) {
  const sameAs = [settings.facebookUrl, settings.instagramUrl].filter(Boolean)
  const hasGeo =
    typeof settings.latitude === 'number' && typeof settings.longitude === 'number'
  const absolute = (path) => (siteUrl ? `${siteUrl}${path}` : undefined)

  const address = {
    '@type': 'PostalAddress',
    ...(settings.address ? { streetAddress: settings.address } : {}),
    addressLocality: BUSINESS_LOCATION.locality,
    addressRegion: BUSINESS_LOCATION.region,
    addressCountry: BUSINESS_LOCATION.country,
  }

  const jsonLd = {
    '@context': 'https://schema.org',
    '@type': 'Restaurant',
    name: settings.businessName,
    url: absolute('/'),
    image: absolute('/og-image.png'),
    // whatsappNumber se guarda solo con digitos y codigo de pais.
    telephone: settings.whatsappNumber ? `+${settings.whatsappNumber}` : undefined,
    address,
    geo: hasGeo
      ? {
          '@type': 'GeoCoordinates',
          latitude: settings.latitude,
          longitude: settings.longitude,
        }
      : undefined,
    sameAs: sameAs.length > 0 ? sameAs : undefined,
    hasMenu: absolute('/menu'),
    // Cocina nicaraguense y cobro en cordobas: los precios del menu se
    // muestran en C$, que es NIO.
    servesCuisine: 'Nicaragüense',
    currenciesAccepted: 'NIO',
    areaServed: [
      { '@type': 'City', name: BUSINESS_LOCATION.locality },
      { '@type': 'Country', name: BUSINESS_LOCATION.countryName },
    ],
  }

  // Las claves sin dato se quitan de verdad (no quedan como undefined) para
  // que el objeto sea el mismo que se publica en el script.
  return Object.fromEntries(
    Object.entries(jsonLd).filter(([, value]) => value !== undefined)
  )
}
