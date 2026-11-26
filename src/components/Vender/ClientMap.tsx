import { useState } from 'react'
import Map from '../common/Map'
import { ClientAddress } from '../../domain/client'
import { Location } from '../../hooks/useLocation'
import './ClientMap.css'

interface ClientMapProps {
  address: ClientAddress
  /** Onde o vendedor está agora */
  vendorLocation: Location
  className?: string
}

export default function ClientMap({ address, vendorLocation, className = '' }: ClientMapProps) {
  const [isExpanded, setIsExpanded] = useState(false)

  if (!address.latitude || !address.longitude) {
    return (
      <div className={`client-map-container ${className}`}>
        <div className="client-map-no-location">
          <i className="fa-solid fa-map-location-dot"></i>
          <p>Endereço sem coordenadas geográficas</p>
        </div>
      </div>
    )
  }

  const clientPosition = { lat: address.latitude, lng: address.longitude }
  const vendorPosition =
    vendorLocation.latitude && vendorLocation.longitude
      ? { lat: parseFloat(vendorLocation.latitude), lng: parseFloat(vendorLocation.longitude) }
      : null

  const markers = [{ position: clientPosition, label: 'C', color: '#F2884B' }]
  if (vendorPosition) markers.push({ position: vendorPosition, label: 'V', color: '#0D518C' })

  return (
    <div className={`client-map-container ${className}`}>
      <div className="client-map-header" onClick={() => setIsExpanded(!isExpanded)}>
        <div className="client-map-header-info">
          <i className="fa-solid fa-map-location-dot"></i>
          <span>Localização do Cliente</span>
        </div>
        <button className="client-map-toggle">
          <i className={`fa-solid fa-chevron-${isExpanded ? 'up' : 'down'}`}></i>
        </button>
      </div>

      {isExpanded && (
        <div className="client-map-content">
          <div className="client-map-address">
            <strong>{address.nome}</strong>
            <p>{address.endereco}</p>
          </div>
          <Map center={clientPosition} zoom={vendorPosition ? 13 : 15} markers={markers} height="250px" />
          <div className="client-map-actions">
            <a
              href={`https://www.google.com/maps/dir/?api=1&destination=${clientPosition.lat},${clientPosition.lng}`}
              target="_blank"
              rel="noopener noreferrer"
              className="client-map-action-btn"
            >
              <i className="fa-solid fa-route"></i> Abrir no Google Maps
            </a>
            <a
              href={`https://waze.com/ul?ll=${clientPosition.lat},${clientPosition.lng}&navigate=yes`}
              target="_blank"
              rel="noopener noreferrer"
              className="client-map-action-btn"
            >
              <i className="fa-brands fa-waze"></i> Abrir no Waze
            </a>
          </div>
        </div>
      )}
    </div>
  )
}
