import { useState } from 'react'
import {
  Order,
  addressText,
  confirmationMessage,
  elapsedLevel,
  isOpenOrder,
  mapsUrl,
  orderPaymentText,
  whatsappUrl,
} from '../../domain/order'
import { formatPhoneNumber, formatTime, toDate } from '../../utils/formatters'

interface OrderCardProps {
  order: Order
  now: number
  /** Sem ações: pedido já finalizado */
  actions?: {
    busy: boolean
    onOutForDelivery: () => void
    onFinalize: () => void
    onCancel: () => void
  }
}

export default function OrderCard({ order, now, actions }: OrderCardProps) {
  const [showCpf, setShowCpf] = useState(false)
  const createdAt = toDate(order.createdAt)
  const minutes = createdAt ? Math.max(0, Math.floor((now - createdAt.getTime()) / 60000)) : 0
  const open = isOpenOrder(order)
  const finishedAt = toDate(order.finalizadoAt)
  const outAt = toDate(order.saiuAt)

  return (
    <div className={`order-card ${open ? '' : 'order-card-done'}`}>
      <div className="order-card-top">
        <div className="order-name">{order.nome}</div>
        {open ? (
          <span className={`order-timer order-timer-${elapsedLevel(minutes)}`}>
            <i className="fa-regular fa-clock"></i> {minutes} min
          </span>
        ) : (
          <span className="order-done-badge">
            ✅ Entrega finalizada{finishedAt ? ` às ${formatTime(finishedAt)}` : ''}
          </span>
        )}
      </div>

      <div className="order-line order-qty">📦 {order.qtd}x Gás P13</div>
      <div className="order-line">
        💳 {orderPaymentText(order)}
        {order.gasDoPovo === 'CPF' && order.cpf && (
          <button type="button" className="order-link-btn" onClick={() => setShowCpf(!showCpf)}>
            {showCpf ? order.cpf : 'ver CPF'}
          </button>
        )}
      </div>
      <a className="order-line order-link" href={mapsUrl(order)} target="_blank" rel="noreferrer">
        🏠 {addressText(order)}
        {order.referencia && <span className="order-muted"> · Ref: {order.referencia}</span>}
        {order.latitude != null && <span className="order-muted"> · 📍 localização</span>}
      </a>
      <a className="order-line order-link" href={whatsappUrl(order.telefone, '')} target="_blank" rel="noreferrer">
        📞 {formatPhoneNumber(order.telefone)}
      </a>
      {order.observacao && <div className="order-line order-obs">📝 {order.observacao}</div>}
      <div className="order-line order-muted">
        Pedido às {createdAt ? formatTime(createdAt) : '--:--'}
        {outAt && ` · 🛵 saiu às ${formatTime(outAt)}`}
      </div>

      {open && actions && (
        <div className="order-actions">
          <a
            className="order-btn order-btn-whatsapp"
            href={whatsappUrl(order.telefone, confirmationMessage(order))}
            target="_blank"
            rel="noreferrer"
          >
            <i className="fa-brands fa-whatsapp"></i> Confirmar no WhatsApp
          </a>
          {order.status === 'ABERTO' && (
            <button type="button" className="order-btn" disabled={actions.busy} onClick={actions.onOutForDelivery}>
              🛵 Saiu para entrega
            </button>
          )}
          <button type="button" className="order-btn order-btn-finish" disabled={actions.busy} onClick={actions.onFinalize}>
            ✅ Entrega finalizada
          </button>
          <button type="button" className="order-btn order-btn-cancel" disabled={actions.busy} onClick={actions.onCancel}>
            ✖ Cancelar
          </button>
        </div>
      )}
    </div>
  )
}
