import { Timestamp } from 'firebase/firestore'
import { dayLabel, localDateKey, toDate } from '../utils/formatters'

export interface SaleItem {
  produtoId?: string
  produtoNome: string
  qtd: number
  valorUnit: number
  /** Custo de UMA unidade (o nome vem do formato antigo da planilha) */
  custoTotal: number
}

export type SaleStatus = 'ATIVO' | 'CANCELADO' | 'LIQUIDADO'

export interface Sale {
  id?: string
  clienteId?: string
  clienteNome: string
  telefone: string

  // Vendas antigas (importadas da planilha) têm um produto só, nestes campos.
  // Leia os itens sempre com saleItems().
  produtoId?: string
  produtoNome?: string
  qtd?: number
  valorUnit?: number

  items?: SaleItem[]

  total: number
  /** Custo da venda inteira */
  custoTotal: number
  lucro: number

  formaPagto: string
  tipoCliente: string
  status: SaleStatus
  latitude?: string
  longitude?: string
  enderecoId?: string
  /** Gás: o cliente entregou o vazio (troca, padrão) ou levou o vasilhame emprestado */
  vasilhame?: 'troca' | 'emprestado'
  createdAt?: Timestamp | Date
  updatedAt?: Timestamp | Date
}

/** O que quem registra uma venda informa; totais e status são calculados em createSale. */
export type NewSale = Pick<
  Sale,
  'clienteId' | 'clienteNome' | 'formaPagto' | 'tipoCliente' | 'latitude' | 'longitude' | 'enderecoId' | 'vasilhame'
> & {
  items: SaleItem[]
  telefone?: string
  status?: SaleStatus
}

/** Quando cobrar um fiado (vai para o Google Calendar) */
export interface FiadoReminder {
  dataLembrete: string // YYYY-MM-DD
  horaLembrete: string // HH:MM
}

// ==========================================================================
// Formas de pagamento
// ==========================================================================

export const PAYMENT_METHODS = {
  DINHEIRO: 'Dinheiro',
  PIX: 'Pix',
  CARTAO_CREDITO: 'Cartão (Crédito)',
  CARTAO_DEBITO: 'Cartão (Débito)',
  FIADO: 'Fiado',
  GAS_DO_POVO: 'Gás do Povo',
} as const

export type PaymentCategory = 'dinheiro' | 'pix' | 'cartao' | 'gasDoPovo' | 'fiado'

export const PAYMENT_CATEGORIES: Record<PaymentCategory, { label: string; icon: string; color: string }> = {
  dinheiro: { label: 'Dinheiro', icon: 'fa-solid fa-money-bill', color: 'var(--success)' },
  pix: { label: 'Pix', icon: 'fa-brands fa-pix', color: '#32bcad' },
  cartao: { label: 'Cartão', icon: 'fa-solid fa-credit-card', color: 'var(--primary)' },
  gasDoPovo: { label: 'Gás do Povo', icon: 'fa-solid fa-fire-flame-simple', color: '#f59e0b' },
  fiado: { label: 'Fiado', icon: 'fa-solid fa-calendar-days', color: 'var(--fiado)' },
}

/**
 * A forma de pagamento é texto livre (planilhas antigas têm variações como
 * "CARTÃO DÉBITO" ou "Gas do Povo"), então a categoria vem de palavras-chave.
 */
export function paymentCategory(formaPagto: string | undefined): PaymentCategory | null {
  const p = (formaPagto || '').toUpperCase()
  if (p.includes('PIX')) return 'pix'
  if (p.includes('DINHEIRO')) return 'dinheiro'
  if (p.includes('CART') || p.includes('CRÉDITO') || p.includes('DÉBITO')) return 'cartao'
  if (p.includes('GÁS DO POVO') || p.includes('GAS DO POVO')) return 'gasDoPovo'
  if (p.includes('FIADO')) return 'fiado'
  return null
}

export function paymentStyle(formaPagto: string | undefined) {
  return PAYMENT_CATEGORIES[paymentCategory(formaPagto) || 'dinheiro']
}

export function isCanceled(sale: Pick<Sale, 'status'>): boolean {
  return sale.status === 'CANCELADO'
}

export function isFiado(sale: Pick<Sale, 'formaPagto'>): boolean {
  return paymentCategory(sale.formaPagto) === 'fiado'
}

// ==========================================================================
// Itens
// ==========================================================================

/**
 * Receber um fiado gera uma venda com este produto, paga na forma escolhida.
 * Ela conta como dinheiro recebido, mas não como produto vendido.
 */
export const FIADO_RECEIPT_PRODUCT = 'PAGAMENTO FIADO'

export function isFiadoReceiptItem(item: SaleItem): boolean {
  return item.produtoNome.toUpperCase().includes(FIADO_RECEIPT_PRODUCT)
}

function cleanItem(item: Partial<SaleItem>): SaleItem {
  return {
    ...(item.produtoId ? { produtoId: item.produtoId } : {}),
    produtoNome: String(item.produtoNome ?? ''),
    qtd: Number(item.qtd) || 0,
    valorUnit: Number(item.valorUnit) || 0,
    custoTotal: Number(item.custoTotal) || 0,
  }
}

/** Itens da venda, nos dois formatos gravados no banco, sempre com números válidos. */
export function saleItems(
  sale: Partial<Pick<Sale, 'items' | 'produtoId' | 'produtoNome' | 'qtd' | 'valorUnit' | 'custoTotal'>>
): SaleItem[] {
  if (sale.items && sale.items.length > 0) return sale.items.map(cleanItem)
  if (!sale.produtoNome) return []

  const qtd = Number(sale.qtd) || 0
  return [
    cleanItem({
      produtoId: sale.produtoId,
      produtoNome: sale.produtoNome,
      qtd,
      valorUnit: sale.valorUnit,
      custoTotal: qtd ? (Number(sale.custoTotal) || 0) / qtd : 0,
    }),
  ]
}

export function isFiadoReceipt(sale: Sale): boolean {
  return saleItems(sale).some(isFiadoReceiptItem)
}

export function soldItems(sale: Sale): SaleItem[] {
  return saleItems(sale).filter((item) => !isFiadoReceiptItem(item))
}

export function totalQuantity(items: SaleItem[]): number {
  return items.reduce((sum, item) => sum + item.qtd, 0)
}

export function saleTotals(items: SaleItem[]) {
  const total = items.reduce((sum, item) => sum + item.qtd * item.valorUnit, 0)
  const custoTotal = items.reduce((sum, item) => sum + item.qtd * item.custoTotal, 0)
  return { total, custoTotal, lucro: total - custoTotal }
}

/** "GÁS P13" ou "GÁS P13 (2x), ÁGUA 20L (1x)" */
export function productsText(items: SaleItem[]): string {
  if (items.length > 1) return items.map((item) => `${item.produtoNome} (${item.qtd}x)`).join(', ')
  return items[0]?.produtoNome || ''
}

/** "GÁS P13 (GÁS DO POVO)" e "GÁS P13" são o mesmo produto nas estatísticas */
export function productBaseName(produtoNome: string): string {
  return produtoNome.toUpperCase().replace(/\s*\(.*?\)\s*/g, '').trim()
}

/** Venda pronta para listar: com data e itens já normalizados */
export interface SaleEntry extends Sale {
  date: Date
  items: SaleItem[]
}

export function toSaleEntry(sale: Sale): SaleEntry | null {
  const date = toDate(sale.createdAt)
  const items = saleItems(sale)
  return date && items.length > 0 ? { ...sale, date, items } : null
}

/** Agrupa uma lista já ordenada por data em blocos "Hoje", "Ontem", "dd/mm/aaaa" */
export function groupByDay<T extends { date: Date }>(list: T[]): Array<{ label: string; entries: T[] }> {
  const groups: Array<{ key: string; label: string; entries: T[] }> = []
  for (const entry of list) {
    const key = localDateKey(entry.date)
    const last = groups[groups.length - 1]
    if (last && last.key === key) last.entries.push(entry)
    else groups.push({ key, label: dayLabel(entry.date), entries: [entry] })
  }
  return groups
}
