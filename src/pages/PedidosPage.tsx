import { useEffect, useState } from 'react'
import OrderCard from '../components/Pedidos/OrderCard'
import FinalizeOrderModal from '../components/Pedidos/FinalizeOrderModal'
import BirthdaysCard from '../components/Pedidos/BirthdaysCard'
import { useOrders } from '../hooks/useOrders'
import { useProducts } from '../hooks/useProducts'
import { cancelOrder, markOutForDelivery } from '../services/firebase/orders'
import { Order, isOpenOrder } from '../domain/order'
import { toDate } from '../utils/formatters'
import './PedidosPage.css'

const TIMER_TICK_MS = 30 * 1000

function time(value: Order['createdAt'] | undefined): number {
  return toDate(value)?.getTime() || 0
}

export default function PedidosPage() {
  const { orders, loading, error } = useOrders()
  const { products } = useProducts()
  const [now, setNow] = useState(Date.now())
  const [busyId, setBusyId] = useState<string | null>(null)
  const [finalizing, setFinalizing] = useState<Order | null>(null)

  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), TIMER_TICK_MS)
    return () => clearInterval(id)
  }, [])

  const open = orders.filter(isOpenOrder).sort((a, b) => time(a.createdAt) - time(b.createdAt))
  const finished = orders
    .filter((o) => o.status === 'FINALIZADO')
    .sort((a, b) => time(b.finalizadoAt) - time(a.finalizadoAt))

  const run = async (order: Order, action: () => Promise<void>, errorMessage: string) => {
    setBusyId(order.id)
    try {
      await action()
    } catch (err) {
      console.error(errorMessage, err)
      alert(`❌ ${errorMessage}`)
    } finally {
      setBusyId(null)
    }
  }

  const handleCancel = (order: Order) => {
    if (!confirm(`Cancelar o pedido de ${order.nome}?`)) return
    run(order, () => cancelOrder(order.id), 'Erro ao cancelar o pedido')
  }

  return (
    <div className="pedidos-page">
      <div className="container">
        <BirthdaysCard />

        <h2 className="pedidos-title">
          Pedidos abertos <span className="pedidos-count">{open.length}</span>
        </h2>

        {loading && <div className="order-muted">Carregando pedidos...</div>}
        {error && <div className="finalize-error">{error}</div>}
        {!loading && !error && open.length === 0 && (
          <div className="pedidos-empty">Nenhum pedido aberto agora. Quando chegar, toca um alerta.</div>
        )}

        {open.map((order) => (
          <OrderCard
            key={order.id}
            order={order}
            now={now}
            actions={{
              busy: busyId === order.id,
              onOutForDelivery: () => run(order, () => markOutForDelivery(order.id), 'Erro ao marcar saída'),
              onFinalize: () => setFinalizing(order),
              onCancel: () => handleCancel(order),
            }}
          />
        ))}

        {finished.length > 0 && (
          <>
            <h2 className="pedidos-title">
              Finalizados hoje <span className="pedidos-count pedidos-count-done">{finished.length}</span>
            </h2>
            {finished.map((order) => (
              <OrderCard key={order.id} order={order} now={now} />
            ))}
          </>
        )}
      </div>

      <FinalizeOrderModal order={finalizing} products={products} onClose={() => setFinalizing(null)} />
    </div>
  )
}
