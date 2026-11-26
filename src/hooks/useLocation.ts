import { useState, useEffect, useCallback } from 'react'

export interface Location {
  latitude: string
  longitude: string
  error?: string
}

export function useLocation() {
  const [location, setLocation] = useState<Location>({ latitude: '', longitude: '' })

  const getCurrentLocation = useCallback((): Promise<Location> => {
    const finish = (loc: Location) => {
      setLocation(loc)
      return loc
    }
    if (!navigator.geolocation) {
      return Promise.resolve(finish({ latitude: '', longitude: '', error: 'Geolocalização não suportada pelo navegador' }))
    }
    return new Promise((resolve) => {
      navigator.geolocation.getCurrentPosition(
        (position) =>
          resolve(finish({
            latitude: position.coords.latitude.toString(),
            longitude: position.coords.longitude.toString(),
          })),
        (error) =>
          resolve(finish({
            latitude: '',
            longitude: '',
            error: error.code === 1 ? 'Permissão de localização negada' : 'Erro ao obter localização',
          })),
        { enableHighAccuracy: false, timeout: 4000, maximumAge: 60000 }
      )
    })
  }, [])

  useEffect(() => {
    getCurrentLocation()
  }, [getCurrentLocation])

  return { location, getCurrentLocation }
}
