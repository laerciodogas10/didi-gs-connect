import { useMemo } from 'react'
import { AdvancedAnalysis } from '../../services/firebase/analytics'
import { MapContainer, Rectangle, TileLayer } from 'react-leaflet'
import 'leaflet/dist/leaflet.css'
import './SalesHeatmap.css'


interface SalesHeatmapProps {
  points: AdvancedAnalysis['heatmapPoints']
}

/** Lado de cada quadrado do mapa, em graus (~280 m) */
const CELL_SIZE = 0.0025
const CENTER: [number, number] = [-7.0286, -35.8586]

export default function SalesHeatmap({ points }: SalesHeatmapProps) {
  const cells = useMemo(() => {
    const grouped = new Map<string, { lat: number; lng: number; weight: number }>()

    points.forEach((point) => {
      const lat = Math.floor(point.lat / CELL_SIZE) * CELL_SIZE
      const lng = Math.floor(point.lng / CELL_SIZE) * CELL_SIZE
      const key = `${lat}:${lng}`
      const cell = grouped.get(key)
      if (cell) {
        cell.weight += point.weight
      } else {
        grouped.set(key, { lat, lng, weight: point.weight })
      }
    })

    const maxWeight = Math.max(...Array.from(grouped.values()).map((cell) => cell.weight), 1)
    return Array.from(grouped.values()).map((cell) => ({
      ...cell,
      intensity: cell.weight / maxWeight,
    }))
  }, [points])

  if (points.length === 0) {
    return <div className="sales-heatmap-message">Nenhuma venda com localização no período.</div>
  }

  return (
    <div className="sales-heatmap">
      <MapContainer center={CENTER} zoom={12} scrollWheelZoom className="sales-heatmap-map">
        <TileLayer
          attribution="&copy; OpenStreetMap contributors"
          url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        />
        {cells.map((cell) => (
          <Rectangle
            key={`${cell.lat}-${cell.lng}`}
            bounds={[
              [cell.lat, cell.lng],
              [cell.lat + CELL_SIZE, cell.lng + CELL_SIZE],
            ]}
            pathOptions={{
              fillColor: getHeatColor(cell.intensity),
              fillOpacity: 0.2 + cell.intensity * 0.45,
              color: '#ffffff',
              opacity: 0.45,
              weight: 1,
            }}
          />
        ))}
      </MapContainer>
      <div className="sales-heatmap-legend">
        <span>Menos vendas</span>
        <i className="heatmap-legend-low"></i>
        <i className="heatmap-legend-mid"></i>
        <i className="heatmap-legend-high"></i>
        <span>Mais vendas</span>
      </div>
    </div>
  )
}

function getHeatColor(intensity: number): string {
  if (intensity >= 0.8) return '#dc2626'
  if (intensity >= 0.6) return '#f97316'
  if (intensity >= 0.4) return '#facc15'
  if (intensity >= 0.2) return '#22c55e'
  return '#38bdf8'
}
