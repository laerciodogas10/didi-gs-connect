import { where, orderBy, Timestamp } from 'firebase/firestore'
import { getDocuments } from './firestore'
import { getCache, setCache } from '../offline/storage'
import { toDate } from '../../utils/formatters'
import {
  Sale,
  isCanceled,
  PaymentCategory,
  PAYMENT_CATEGORIES,
  paymentCategory,
  saleItems,
  isFiadoReceiptItem,
  soldItems,
  totalQuantity,
  productBaseName,
} from '../../domain/sale'

const COLLECTION = 'sales'

// O plano gratuito do Firebase tem cota de leituras por dia, e cada venda lida
// conta uma. Por isso:
// - as vendas de um período ficam um minuto em memória (o resumo do dia sai
//   das vendas do mês, e trocar de aba não lê de novo);
// - a primeira e a última compra de cada cliente, que precisam do histórico
//   inteiro, ficam guardadas no aparelho por 12 horas.
const PERIOD_CACHE_MS = 60 * 1000
const HISTORY_CACHE_KEY = 'clientPurchaseHistory'
const HISTORY_CACHE_MS = 12 * 60 * 60 * 1000

export type PaymentTotals = Record<PaymentCategory, { valor: number; qtd: number }>

export interface PeriodSummary {
  /** Unidades vendidas */
  qtd: number
  faturamento: number
  lucro: number
  /** Valor recebido (inclui recebimentos de fiado) e unidades vendidas por forma de pagamento */
  porPagamento: PaymentTotals
  recebidoFiado: number
  /** Quantas unidades saíram a cada preço */
  rankValores: Array<{ valor: number; qtd: number }>
  /** Unidades por produto */
  detalheProdutos: Record<string, number>
}

export interface AdvancedAnalysis {
  heatmapPoints: Array<{ lat: number; lng: number; weight: number }>
  rankClientes: Array<{ nome: string; qtd: number; total: number }>
  rankTipos: Array<{ tipo: string; qtd: number; total: number; countVendas: number; ticket: number; share: number }>
  rankPrecos: Array<{ valor: number; count: number; total: number; share: number }>
  clientesNovos: string[]
  clientesRecorrentes: number
  percentualNovos: number
  percentualRecorrentes: number
  clientesInativos30: Array<{ nome: string; diasSemComprar: number }>
  clientesSumidos: Array<{ nome: string; diasSemComprar: number }>
}

export type AnalysisPeriod = 'MES_ATUAL' | '3_MESES' | 'CUSTOM'

const DAY_MS = 24 * 60 * 60 * 1000

const periodCache = new Map<string, { at: number; sales: Promise<Sale[]> }>()

/** Vendas não canceladas do período */
function getSalesBetween(start: Date, end: Date): Promise<Sale[]> {
  const key = `${start.getTime()}-${end.getTime()}`
  const cached = periodCache.get(key)
  if (cached && Date.now() - cached.at < PERIOD_CACHE_MS) return cached.sales

  const sales = getDocuments<Sale>(COLLECTION, [
    where('createdAt', '>=', Timestamp.fromDate(start)),
    where('createdAt', '<=', Timestamp.fromDate(end)),
  ]).then((list) => list.filter((sale) => !isCanceled(sale)))
  periodCache.set(key, { at: Date.now(), sales })
  sales.catch(() => periodCache.delete(key))
  return sales
}

function monthRange(date: Date) {
  return {
    start: new Date(date.getFullYear(), date.getMonth(), 1),
    end: new Date(date.getFullYear(), date.getMonth() + 1, 0, 23, 59, 59, 999),
  }
}

/** Primeira e última compra (em ms) de cada cliente, pelo nome */
type PurchaseHistory = Record<string, [number, number]>

function addToHistory(history: PurchaseHistory, sales: Sale[]) {
  for (const sale of sales) {
    const cliente = (sale.clienteNome || '').trim()
    const time = toDate(sale.createdAt)?.getTime()
    if (!cliente || time === undefined) continue
    const h = history[cliente]
    if (!h) history[cliente] = [time, time]
    else history[cliente] = [Math.min(h[0], time), Math.max(h[1], time)]
  }
}

async function getPurchaseHistory(): Promise<PurchaseHistory> {
  const cached = await getCache<PurchaseHistory>(HISTORY_CACHE_KEY).catch(() => null)
  if (cached) return cached

  const allSales = (await getDocuments<Sale>(COLLECTION, [orderBy('createdAt', 'asc')]))
    .filter((sale) => !isCanceled(sale))
  const history: PurchaseHistory = {}
  addToHistory(history, allSales)
  await setCache(HISTORY_CACHE_KEY, history, HISTORY_CACHE_MS).catch(() => {})
  return history
}

function emptyPaymentTotals(): PaymentTotals {
  const totals = {} as PaymentTotals
  for (const category of Object.keys(PAYMENT_CATEGORIES) as PaymentCategory[]) {
    totals[category] = { valor: 0, qtd: 0 }
  }
  return totals
}

function summarize(sales: Sale[]): PeriodSummary {
  const summary: PeriodSummary = {
    qtd: 0,
    faturamento: 0,
    lucro: 0,
    porPagamento: emptyPaymentTotals(),
    recebidoFiado: 0,
    rankValores: [],
    detalheProdutos: {},
  }
  const unidadesPorValor = new Map<number, number>()

  for (const sale of sales) {
    for (const item of saleItems(sale)) {
      const itemTotal = item.qtd * item.valorUnit
      if (isFiadoReceiptItem(item)) {
        summary.recebidoFiado += itemTotal
        continue
      }
      summary.qtd += item.qtd
      summary.faturamento += itemTotal
      summary.lucro += itemTotal - item.qtd * item.custoTotal

      const produto = productBaseName(item.produtoNome)
      summary.detalheProdutos[produto] = (summary.detalheProdutos[produto] || 0) + item.qtd
      unidadesPorValor.set(item.valorUnit, (unidadesPorValor.get(item.valorUnit) || 0) + item.qtd)
    }

    const category = paymentCategory(sale.formaPagto)
    if (category) {
      summary.porPagamento[category].valor += sale.total || 0
      summary.porPagamento[category].qtd += totalQuantity(soldItems(sale))
    }
  }

  summary.rankValores = Array.from(unidadesPorValor, ([valor, qtd]) => ({ valor, qtd }))
    .sort((a, b) => b.qtd - a.qtd || b.valor - a.valor)
  return summary
}

export async function getDailySummary(date: Date): Promise<PeriodSummary> {
  const { start, end } = monthRange(date)
  const monthSales = await getSalesBetween(start, end)
  return summarize(
    monthSales.filter((sale) => {
      const d = toDate(sale.createdAt)
      return !!d && d.getDate() === date.getDate()
    })
  )
}

export async function getMonthlySummary(date: Date): Promise<PeriodSummary> {
  const { start, end } = monthRange(date)
  return summarize(await getSalesBetween(start, end))
}

function analysisRange(period: AnalysisPeriod, startDate?: string, endDate?: string) {
  const now = new Date()
  const endOfThisMonth = new Date(now.getFullYear(), now.getMonth() + 1, 0, 23, 59, 59, 999)
  if (period === 'MES_ATUAL') return monthRange(now)
  if (period === '3_MESES') return { start: new Date(now.getFullYear(), now.getMonth() - 2, 1), end: endOfThisMonth }
  if (!startDate || !endDate) throw new Error('Informe as datas de início e fim')
  return { start: new Date(`${startDate}T00:00:00`), end: new Date(`${endDate}T23:59:59.999`) }
}

export async function getAdvancedAnalysis(
  period: AnalysisPeriod,
  startDate?: string,
  endDate?: string
): Promise<AdvancedAnalysis> {
  const now = new Date()
  const { start: dtInicio, end: dtFim } = analysisRange(period, startDate, endDate)

  const [savedHistory, periodSales] = await Promise.all([getPurchaseHistory(), getSalesBetween(dtInicio, dtFim)])
  // O histórico guardado pode ter até 12h: as vendas do período, recém-lidas, completam
  const history: PurchaseHistory = { ...savedHistory }
  addToHistory(history, periodSales)

  const clientesMap: Record<string, { nome: string; qtd: number; total: number }> = {}
  const tiposMap: Record<string, { tipo: string; qtd: number; total: number; countVendas: number }> = {}
  const precosMap: Record<string, { valor: number; count: number; total: number }> = {}
  const heatmapPoints: AdvancedAnalysis['heatmapPoints'] = []
  let totalVendasGeral = 0

  for (const sale of periodSales) {
    const items = soldItems(sale)
    const cliente = (sale.clienteNome || '').trim()
    const tipoCli = sale.tipoCliente || 'OUTROS'

    totalVendasGeral += sale.total || 0

    const latitude = Number(sale.latitude)
    const longitude = Number(sale.longitude)
    const weight = totalQuantity(items)
    if (Number.isFinite(latitude) && Number.isFinite(longitude) && weight > 0) {
      heatmapPoints.push({ lat: latitude, lng: longitude, weight })
    }

    if (!cliente) continue
    for (const item of items) {
      const itemTotal = item.qtd * item.valorUnit

      clientesMap[cliente] ??= { nome: cliente, qtd: 0, total: 0 }
      clientesMap[cliente].qtd += item.qtd
      clientesMap[cliente].total += itemTotal

      tiposMap[tipoCli] ??= { tipo: tipoCli, qtd: 0, total: 0, countVendas: 0 }
      tiposMap[tipoCli].qtd += item.qtd
      tiposMap[tipoCli].total += itemTotal

      const precoKey = item.valorUnit.toFixed(2)
      precosMap[precoKey] ??= { valor: item.valorUnit, count: 0, total: 0 }
      precosMap[precoKey].count += item.qtd
      precosMap[precoKey].total += itemTotal
    }
    if (items.length > 0) {
      tiposMap[tipoCli].countVendas++
    }
  }

  const share = (total: number) => (totalVendasGeral > 0 ? (total / totalVendasGeral) * 100 : 0)

  const rankClientes = Object.values(clientesMap)
    .sort((a, b) => b.total - a.total)
    .slice(0, 10)

  const rankTipos = Object.values(tiposMap)
    .map((t) => ({ ...t, ticket: t.countVendas > 0 ? t.total / t.countVendas : 0, share: share(t.total) }))
    .sort((a, b) => b.total - a.total)

  const rankPrecos = Object.values(precosMap)
    .map((p) => ({ ...p, share: share(p.total) }))
    .sort((a, b) => b.count - a.count)

  const trintaDiasAtras = new Date(now.getTime() - 30 * DAY_MS)
  const sessentaDiasAtras = new Date(now.getTime() - 60 * DAY_MS)
  const clientesInativos30: AdvancedAnalysis['clientesInativos30'] = []
  const clientesSumidos: AdvancedAnalysis['clientesSumidos'] = []
  const clientesNovos: string[] = []
  let clientesRecorrentes = 0

  for (const [cliente, [primeira, ultima]] of Object.entries(history)) {
    const diasSemComprar = Math.floor((now.getTime() - ultima) / DAY_MS)
    if (ultima < trintaDiasAtras.getTime()) clientesInativos30.push({ nome: cliente, diasSemComprar })
    if (ultima < sessentaDiasAtras.getTime()) clientesSumidos.push({ nome: cliente, diasSemComprar })
    if (primeira >= dtInicio.getTime() && primeira <= dtFim.getTime()) clientesNovos.push(cliente)
    if (clientesMap[cliente] && primeira < dtInicio.getTime()) clientesRecorrentes++
  }

  clientesInativos30.sort((a, b) => b.diasSemComprar - a.diasSemComprar)
  clientesSumidos.sort((a, b) => b.diasSemComprar - a.diasSemComprar)

  const totalClientesUnicos = Object.keys(clientesMap).length
  const percentual = (n: number) => (totalClientesUnicos > 0 ? (n / totalClientesUnicos) * 100 : 0)

  return {
    heatmapPoints,
    rankClientes,
    rankTipos,
    rankPrecos,
    clientesNovos,
    clientesRecorrentes,
    percentualNovos: percentual(clientesNovos.length),
    percentualRecorrentes: percentual(clientesRecorrentes),
    clientesInativos30: clientesInativos30.slice(0, 20),
    clientesSumidos: clientesSumidos.slice(0, 20),
  }
}
