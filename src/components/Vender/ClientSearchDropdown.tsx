import { Client } from '../../domain/client'
import { formatPhoneNumber } from '../../utils/formatters'
import './ClientSearchDropdown.css'

interface ClientSearchDropdownProps {
  results: Client[]
  searchTerm: string
  hasExactMatch: boolean
  onSelect: (client: Client) => void
  /** Usar o nome digitado sem cadastro */
  onSelectWalkIn: (nome: string) => void
}

export default function ClientSearchDropdown({
  results,
  searchTerm,
  hasExactMatch,
  onSelect,
  onSelectWalkIn,
}: ClientSearchDropdownProps) {
  const trimmed = searchTerm.trim()
  if (!trimmed) return null

  return (
    <div className="client-search-dropdown" onMouseDown={(e) => e.preventDefault()}>
      {results.map((client, index) => (
        <div key={client.id || `${client.nome}-${index}`} className="client-search-item" onClick={() => onSelect(client)}>
          <div className="client-search-item-icon">
            <i className="fa-solid fa-user"></i>
          </div>
          <div className="client-search-item-info">
            <div className="client-search-item-name">{client.nome}</div>
            <div className="client-search-item-details">
              {client.telefone && (
                <span>
                  <i className="fa-solid fa-phone"></i> {formatPhoneNumber(client.telefone)}
                </span>
              )}
              {client.endereco && (
                <span>
                  <i className="fa-solid fa-location-dot"></i> {client.endereco}
                </span>
              )}
              {client.tipo && <span className="client-search-item-type">{client.tipo}</span>}
            </div>
          </div>
          <div className="client-search-item-arrow">
            <i className="fa-solid fa-chevron-right"></i>
          </div>
        </div>
      ))}

      {!hasExactMatch && (
        <div
          className="client-search-item"
          style={{ background: 'var(--gray-light, #f8fafc)' }}
          onClick={() => onSelectWalkIn(trimmed)}
        >
          <div className="client-search-item-icon" style={{ background: 'rgba(34, 197, 94, 0.15)', color: '#16a34a' }}>
            <i className="fa-solid fa-user-plus"></i>
          </div>
          <div className="client-search-item-info">
            <div className="client-search-item-name">Usar "{trimmed}"</div>
            <div className="client-search-item-details">
              <span style={{ color: '#16a34a', fontWeight: 600 }}>Cliente avulso (não cadastrado)</span>
            </div>
          </div>
          <div className="client-search-item-arrow">
            <i className="fa-solid fa-arrow-right"></i>
          </div>
        </div>
      )}
    </div>
  )
}
