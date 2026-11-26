import { GoogleMap, Marker } from '@react-google-maps/api'
import { useGoogleMapsLoader } from '../../hooks/useGoogleMapsLoader'
import './Map.css'

type LatLng = { lat: number; lng: number }

interface MapProps {
  center: LatLng
  zoom?: number
  markers?: Array<{ position: LatLng; label?: string; color?: string }>
  height?: string
}

const MAP_OPTIONS: google.maps.MapOptions = {
  disableDefaultUI: false,
  clickableIcons: true,
  scrollwheel: true,
  zoomControl: true,
  streetViewControl: false,
  mapTypeControl: false,
  fullscreenControl: true,
}

export default function Map({ center, zoom = 15, markers = [], height = '400px' }: MapProps) {
  const { isLoaded, loadError } = useGoogleMapsLoader()

  if (loadError) {
    return (
      <div className="map-error" style={{ height }}>
        <i className="fa-solid fa-triangle-exclamation"></i>
        <p>Erro ao carregar o mapa. Verifique a chave da API do Google Maps.</p>
      </div>
    )
  }

  if (!isLoaded) {
    return (
      <div className="map-loading" style={{ height }}>
        <i className="fa-solid fa-spinner fa-spin"></i>
        <p>Carregando mapa...</p>
      </div>
    )
  }

  return (
    <div className="map-container" style={{ height }}>
      <GoogleMap mapContainerStyle={{ width: '100%', height: '100%' }} center={center} zoom={zoom} options={MAP_OPTIONS}>
        {markers.map((marker, index) => (
          <Marker
            key={index}
            position={marker.position}
            label={marker.label}
            icon={
              marker.color
                ? {
                    path: google.maps.SymbolPath.CIRCLE,
                    scale: 8,
                    fillColor: marker.color,
                    fillOpacity: 1,
                    strokeColor: '#fff',
                    strokeWeight: 2,
                  }
                : undefined
            }
          />
        ))}
      </GoogleMap>
    </div>
  )
}
