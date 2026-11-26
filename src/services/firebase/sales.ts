import { where, orderBy, limit } from 'firebase/firestore'
import { getDocuments, getDocument, addDocument, updateDocument } from './firestore'
import {
  Sale,
  SaleItem,
  NewSale,
  SaleEntry,
  FiadoReminder,
  FIADO_RECEIPT_PRODUCT,
  isFiado,
  isFiadoReceipt,
  productsText,
  saleItems,
  saleTotals,
  toSaleEntry,
} from '../../domain/sale'
import { getClientByName } from './clients'
import { notifyFiadoReminder } from '../google'

const COLLECTION = 'sales'

export interface CreateSaleOptions {
  /** Vendas importadas guardam a data original */
  createdAt?: Date
  /** Fiado: cria o lembrete de cobrança no Google Calendar */
  lembrete?: FiadoReminder
}

/** Campos gravados de toda venda, manual ou vinda de um pedido do link */
export function saleDocument(
  data: NewSale & { telefone: string }
): Omit<Sale, 'id' | 'createdAt' | 'updatedAt'> & { items: SaleItem[] } {
  const items = saleItems(data)
  if (items.length === 0) throw new Error('A venda precisa ter pelo menos um produto')
  return { ...data, items, ...saleTotals(items), status: data.status || 'ATIVO' }
}

export async function createSale(data: NewSale, options: CreateSaleOptions = {}): Promise<string> {
  const telefone = data.telefone || (await getClientByName(data.clienteNome))?.telefone || ''
  const sale = saleDocument({ ...data, telefone })
  const { items, total } = sale

  const id = await addDocument<Sale>(COLLECTION, sale, options.createdAt)

  if (options.lembrete) {
    notifyFiadoReminder({
      clienteNome: data.clienteNome,
      telefone,
      produtoNome: productsText(items),
      total,
      ...options.lembrete,
    })
  }
  return id
}

/** Vendas mais recentes primeiro, sem os recebimentos de fiado */
export async function getSalesHistory(limitCount: number = 80): Promise<SaleEntry[]> {
  const sales = await getDocuments<Sale>(COLLECTION, [orderBy('createdAt', 'desc'), limit(limitCount)])
  return sales
    .filter((sale) => !isFiadoReceipt(sale))
    .map(toSaleEntry)
    .filter((entry): entry is SaleEntry => entry !== null)
}

export async function cancelSale(id: string): Promise<void> {
  return updateDocument<Sale>(COLLECTION, id, { status: 'CANCELADO' })
}

/** Fiados ainda não recebidos, mais recentes primeiro */
export async function getPendingFiados(): Promise<SaleEntry[]> {
  const sales = await getDocuments<Sale>(COLLECTION, [
    where('status', '==', 'ATIVO'),
    where('formaPagto', '>=', 'Fiado'),
    where('formaPagto', '<=', 'Fiado'),
    orderBy('formaPagto', 'asc'),
    orderBy('createdAt', 'desc'),
  ])
  return sales
    .filter(isFiado)
    .map(toSaleEntry)
    .filter((entry): entry is SaleEntry => entry !== null)
    .sort((a, b) => b.date.getTime() - a.date.getTime())
}

/**
 * Registra o recebimento como uma venda de FIADO_RECEIPT_PRODUCT na forma de
 * pagamento escolhida e marca o fiado como LIQUIDADO.
 */
export async function recordFiadoPayment(fiadoId: string, paymentMethod: string): Promise<string> {
  const fiado = await getDocument<Sale>(COLLECTION, fiadoId)
  if (!fiado) throw new Error('Fiado não encontrado')

  const paymentId = await createSale({
    clienteId: fiado.clienteId,
    clienteNome: fiado.clienteNome,
    telefone: fiado.telefone,
    items: [{ produtoNome: FIADO_RECEIPT_PRODUCT, qtd: 1, valorUnit: fiado.total, custoTotal: 0 }],
    formaPagto: paymentMethod,
    tipoCliente: fiado.tipoCliente,
  })

  // Só baixa o fiado depois que o recebimento foi gravado
  await updateDocument<Sale>(COLLECTION, fiadoId, { status: 'LIQUIDADO' })
  return paymentId
}
