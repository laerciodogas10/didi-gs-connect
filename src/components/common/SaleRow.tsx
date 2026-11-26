import { SaleEntry, isCanceled, paymentStyle, productsText, totalQuantity } from '../../domain/sale'
import { formatCurrency, formatTime } from '../../utils/formatters'
import { ReactNode } from 'react'

interface SaleRowProps {
  sale: SaleEntry
  className?: string
  onClick?: () => void
  title?: string
  /** Botões à direita do valor */
  actions?: ReactNode
}

/** Linha de venda no estilo do Histórico: forma de pagamento, cliente, produtos e valor */
export default function SaleRow({ sale, className = '', onClick, title, actions }: SaleRowProps) {
  const payment = paymentStyle(sale.formaPagto)
  const canceled = isCanceled(sale)
  const qtd = totalQuantity(sale.items)

  return (
    <div className={className} onClick={onClick} title={title}>
      <div className="flex items-center gap-2" style={{ flex: 1, minWidth: 0 }}>
        <div className="payment-icon" style={{ backgroundColor: 'var(--bg-app)' }}>
          <i className={payment.icon} style={{ color: payment.color }}></i>
        </div>
        <div style={{ flex: 1, minWidth: 0, textAlign: 'left' }}>
          <div className="sale-client">
            {sale.clienteNome || 'Cliente'}
            {canceled && <span className="badge-cancelado"> (Cancelada)</span>}
          </div>
          <div className="sale-details">
            às {formatTime(sale.date)} • {productsText(sale.items)}
            {qtd > 0 && (
              <span style={{ color: 'var(--laranja)', fontWeight: 700 }}> ({qtd}x)</span>
            )}
            {sale.tipoCliente ? ` • ${sale.tipoCliente}` : ''}
            {sale.formaPagto ? ` • ${sale.formaPagto}` : ''}
          </div>
        </div>
      </div>
      <div className="flex items-center gap-2">
        <div className="sale-total">{formatCurrency(sale.total || 0)}</div>
        {actions}
      </div>
    </div>
  )
}
