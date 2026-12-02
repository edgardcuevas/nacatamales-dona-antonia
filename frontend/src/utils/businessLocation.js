// La localidad no viene de /api/settings: el dueno carga las coordenadas del
// mapa y el telefono, pero deja la direccion vacia. Este dato se declara una
// sola vez aqui y se usa en el JSON-LD, en el pie y en la pagina de contacto.
//
// Si el negocio se muda, cambia este objeto: es el unico sitio donde esta.
// No inventa una direccion: no hay calle ni barrio, solo localidad y pais.
export const BUSINESS_LOCATION = Object.freeze({
  locality: 'El Viejo',
  region: 'Chinandega',
  country: 'NI',
  countryName: 'Nicaragua',
})

// "El Viejo, Chinandega, Nicaragua" para texto visible.
export function formatLocality() {
  return `${BUSINESS_LOCATION.locality}, ${BUSINESS_LOCATION.region}, ${BUSINESS_LOCATION.countryName}`
}

// Anade la direccion solo cuando el dueno la haya cargado.
export function formatAddress(streetAddress) {
  return streetAddress ? `${streetAddress}, ${formatLocality()}` : formatLocality()
}
