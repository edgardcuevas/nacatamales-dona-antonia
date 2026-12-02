import { describe, expect, it } from 'vitest'
import { BUSINESS_LOCATION, formatAddress, formatLocality } from './businessLocation'

describe('businessLocation', () => {
  it('representa El Viejo como localidad y Chinandega como departamento', () => {
    expect(BUSINESS_LOCATION.locality).toBe('El Viejo')
    expect(BUSINESS_LOCATION.region).toBe('Chinandega')
    expect(formatLocality()).toBe('El Viejo, Chinandega, Nicaragua')
  })

  it('solo agrega una direccion si fue proporcionada', () => {
    expect(formatAddress('')).toBe('El Viejo, Chinandega, Nicaragua')
    expect(formatAddress('Calle indicada por el negocio')).toBe(
      'Calle indicada por el negocio, El Viejo, Chinandega, Nicaragua'
    )
  })
})
