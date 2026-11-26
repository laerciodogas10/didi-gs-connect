import {
  collection,
  doc,
  onSnapshot,
  query,
  runTransaction,
  Timestamp,
  where,
} from 'firebase/firestore'
import { db } from './config'
import { getDocument, getDocuments, newDocumentFields, updateDocument } from './firestore'
import { saleDocument } from './sales'
import { FALLBACK_CLIENT_TYPE } from './clientTypes'
import { Order } from '../../domain/order'
import { Client } from '../../domain/client'
import { Product } from '../../domain/product'
import { Sale, isCanceled, productBaseName, saleItems } from '../../domain/sale'
import { toDate } from '../../utils/formatters'

// Os pedidos são criados pela função api/pedido.js; aqui o app acompanha e
// conclui. A venda de um pedido usa o id do pedido como id do documento em
// "sales": tocar duas vezes em "Entrega finalizada" não cria duas vendas.

const COLLECTION = 'pedidos'
const SALES = 'sales'

function startOfToday(): Date {
  const d = new Date()
  d.setHours(0, 0, 0, 0)
  return d
}

/**
 * Pedidos abertos (de qualquer dia) e finalizados hoje, em tempo real.
 * Finalizados de dias anteriores não aparecem.
 * Devolve a função que para de ouvir.
 */
export function subscribeOrders(
  onChange: (orders: Order[]) => void,
  onError: (error: Error) => void
): () => void {
  let open: Order[] | null = null
  let finished: Order[] | null = null
  // Só avisa depois das duas leituras, para a lista nunca chegar pela metade
  const emit = () => {
    if (open && finished) onChange([...open, ...finished])
  }
  const toOrders = (snap: { docs: Array<{ id: string; data(): unknown }> }) =>
    snap.docs.map((d) => ({ ...(d.data() as Omit<Order, 'id'>), id: d.id }))

  const stopOpen = onSnapshot(
    query(collection(db, COLLECTION), where('status', 'in', ['ABERTO', 'SAIU'])),
    (snap) => {
      open = toOrders(snap)
      emit()
    },
    onError
  )
  const stopFinished = onSnapshot(
    query(collection(db, COLLECTION), where('finalizadoAt', '>=', Timestamp.fromDate(startOfToday()))),
    (snap) => {
      finished = toOrders(snap)
      emit()
    },
    onError
  )
  return () => {
    stopOpen()
    stopFinished()
  }
}

export async function markOutForDelivery(id: string): Promise<void> {
  await updateDocument<Order>(COLLECTION, id, { status: 'SAIU', saiuAt: Timestamp.now() })
}

export async function cancelOrder(id: string): Promise<void> {
  await updateDocument<Order>(COLLECTION, id, { status: 'CANCELADO', canceladoAt: Timestamp.now() })
}

/** Gás P13 que o cliente pagou da última vez, para sugerir no fechamento */
export async function lastP13Price(clienteId: string, product: string): Promise<number | null> {
  const sales = await getDocuments<Sale>(SALES, [where('clienteId', '==', clienteId)])
  const latest = sales
    .filter((sale) => !isCanceled(sale))
    .sort((a, b) => (toDate(b.createdAt)?.getTime() || 0) - (toDate(a.createdAt)?.getTime() || 0))
  for (const sale of latest) {
    const item = saleItems(sale).find((i) => productBaseName(i.produtoNome) === product && i.valorUnit > 0)
    if (item) return item.valorUnit
  }
  return null
}

export interface FinalizeOrderInput {
  product: Product
  valorUnit: number
  qtd: number
  formaPagto: string
}

/** Grava a venda (igual a uma venda manual) e marca o pedido como entregue, juntos */
export async function finalizeOrder(order: Order, input: FinalizeOrderInput): Promise<void> {
  const client = await getDocument<Client>('clients', order.clienteId)
  const orderRef = doc(db, COLLECTION, order.id)
  const saleRef = doc(db, SALES, order.id)

  const sale = saleDocument({
    clienteId: order.clienteId,
    clienteNome: client?.nome || order.nome,
    telefone: order.telefone,
    items: [{
      produtoId: input.product.id,
      produtoNome: input.product.nome,
      qtd: input.qtd,
      valorUnit: input.valorUnit,
      custoTotal: input.product.custo,
    }],
    formaPagto: input.formaPagto,
    tipoCliente: client?.tipo || FALLBACK_CLIENT_TYPE,
    ...(order.latitude != null && order.longitude != null
      ? { latitude: String(order.latitude), longitude: String(order.longitude) }
      : {}),
  })

  await runTransaction(db, async (tx) => {
    const [current, existingSale] = await Promise.all([tx.get(orderRef), tx.get(saleRef)])
    if (!current.exists()) throw new Error('Pedido não encontrado')
    if (current.data().status === 'FINALIZADO' || existingSale.exists()) {
      throw new Error('Este pedido já foi finalizado')
    }
    if (current.data().status === 'CANCELADO') throw new Error('Este pedido foi cancelado')

    tx.set(saleRef, newDocumentFields<Sale>(sale))
    tx.update(orderRef, {
      status: 'FINALIZADO',
      finalizadoAt: Timestamp.now(),
      updatedAt: Timestamp.now(),
      vendaId: saleRef.id,
    })
  })
}
