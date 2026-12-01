// La ciudad no viene de /api/settings: el dueno carga las coordenadas del
// mapa (12.665436, -87.175908) y el telefono, pero deja la direccion vacia.
// Google necesita una localidad para el negocio local y las coordenadas caen
// en Chinandega, asi que ese dato se declara una sola vez aqui y se usa en el
// JSON-LD, en el pie y en la pagina de contacto.
//
// Si el negocio se muda, cambia este objeto: es el unico sitio donde esta.
// No inventa una direccion: no hay calle ni barrio, solo ciudad y pais.
export const BUSINESS_LOCATION = Object.freeze({
  locality: 'Chinandega',
  region: 'Chinandega',
  country: 'NI',
  countryName: 'Nicaragua',
})

// "Chinandega, Nicaragua" para texto visible.
export function formatLocality() {
  return `${BUSINESS_LOCATION.locality}, ${BUSINESS_LOCATION.countryName}`
}

// "Direccion, Chinandega, Nicaragua" cuando el dueno si cargo una direccion.
export function formatAddress(streetAddress) {
  return streetAddress ? `${streetAddress}, ${formatLocality()}` : formatLocality()
}
