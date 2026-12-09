import { Timestamp, doc, getDocs, collection, query, where, orderBy, limit, setDoc, writeBatch } from 'firebase/firestore'
import { db } from './config'
import { addDocument, getDocuments, updateDocument, deleteDocument } from './firestore'
import { Sale } from '../../domain/sale'
import {
  StockDaySnapshot,
  StockEvent,
  StockLevel,
  StockMovement,
  VasilhameLoan,
  loanRemaining,
  movementEvent,
  runTimeline,
  saleEvent,
} from '../../domain/stock'
import { localDateKey, toDate } from '../../utils/formatters'

const MOVEMENTS = 'estoque_movimentos'
const LOANS = 'vasilhames_emprestados'
const DAYS = 'estoque_dias'
const SALES = 'sales'

function startOfDay(date: Date): Date {
  const d = new Date(date)
  d.setHours(0, 0, 0, 0)
  return d
}

function addDays(date: Date, days: number): Date {
  const d = new Date(date)
  d.setDate(d.getDate() + days)
  return d
}

function dayFromKey(key: string): Date {
  const [y, m, d] = key.split('-').map(Number)
  return new Date(y, m - 1, d)
}

async function getMovements(): Promise<Array<StockMovement & { date: Date }>> {
  const list = await getDocuments<StockMovement>(MOVEMENTS)
  return list
    .map((m) => ({ ...m, date: toDate(m.createdAt) }))
    .filter((m): m is StockMovement & { date: Date } => m.date !== null)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
}

async function getSalesBetween(from: Date, to: Date): Promise<Array<Sale & { id: string }>> {
  return getDocuments<Sale & { id: string }>(SALES, [
    where('createdAt', '>=', Timestamp.fromDate(from)),
    where('createdAt', '<', Timestamp.fromDate(to)),
    orderBy('createdAt', 'asc'),
  ])
}

function eventsBetween(
  sales: Array<Sale & { id: string }>,
  movements: Array<StockMovement & { date: Date }>,
  from: Date,
  to: Date
): StockEvent[] {
  const events: StockEvent[] = []
  for (const sale of sales) {
    const date = toDate(sale.createdAt)
    if (!date || date < from || date >= to) continue
    const event = saleEvent(sale, date)
    if (event) events.push(event)
  }
  for (const m of movements) {
    if (m.date >= from && m.date < to) events.push(movementEvent(m, m.date))
  }
  return events
}

export interface StockDay {
  /** Ainda não existe nenhuma contagem: é preciso informar o estoque inicial */
  needsFirstCount: boolean
  /** Estoque às 00:00 do dia (null antes da primeira contagem) */
  opening: StockLevel | null
  /** Estoque no fim do dia, ou agora se for hoje */
  closing: StockLevel | null
  events: StockEvent[]
}

/**
 * Monta o estoque de um dia. A abertura vem da "foto" do dia (estoque_dias);
 * se ainda não existir, é calculada a partir da foto anterior mais recente
 * (ou da primeira contagem) e guardada, para a próxima vez ler só o dia.
 */
export async function loadStockDay(day: Date): Promise<StockDay> {
  const dayStart = startOfDay(day)
  const dayEnd = addDays(dayStart, 1)
  const dayKey = localDateKey(dayStart)

  const movements = await getMovements()
  const firstCount = movements.find((m) => m.tipo === 'contagem')
  if (!firstCount) return { needsFirstCount: true, opening: null, closing: null, events: [] }

  const firstCountDay = startOfDay(firstCount.date)
  let opening: StockLevel | null = null

  if (firstCountDay < dayStart) {
    const snaps = await getDocuments<StockDaySnapshot>(DAYS, [
      where('dia', '<=', dayKey),
      orderBy('dia', 'desc'),
      limit(1),
    ])
    const snap = snaps[0]
    const useSnap = snap && dayFromKey(snap.dia) >= firstCountDay
    let from = useSnap ? dayFromKey(snap.dia) : firstCountDay
    let level: StockLevel | null = useSnap ? { cheios: snap.cheios, vazios: snap.vazios } : null

    if (from < dayStart) {
      const sales = await getSalesBetween(from, dayStart)
      level = runTimeline(level, eventsBetween(sales, movements, from, dayStart)).end
      from = dayStart
    }
    opening = level
    if (opening && dayStart <= startOfDay(new Date())) {
      const data: StockDaySnapshot = { dia: dayKey, cheios: opening.cheios, vazios: opening.vazios }
      setDoc(doc(db, DAYS, dayKey), { ...data, updatedAt: Timestamp.now() }).catch((err) =>
        console.error('Erro ao guardar a abertura do estoque:', err)
      )
    }
  }

  const sales = await getSalesBetween(dayStart, dayEnd)
  const { events, end } = runTimeline(opening, eventsBetween(sales, movements, dayStart, dayEnd))
  return { needsFirstCount: false, opening, closing: end, events }
}

/**
 * Algo mudou num dia que já passou (venda cancelada, venda importada,
 * carga apagada): as aberturas dos dias seguintes precisam ser recalculadas.
 */
export async function invalidateStockAfter(date: Date): Promise<void> {
  const key = localDateKey(date)
  const snap = await getDocs(query(collection(db, DAYS), where('dia', '>', key)))
  if (snap.empty) return
  const batch = writeBatch(db)
  snap.docs.forEach((d) => batch.delete(d.ref))
  await batch.commit()
}

// ── Movimentos ───────────────────────────────────────────────────────────────

export async function addStockCount(level: StockLevel): Promise<void> {
  await addDocument<StockMovement>(MOVEMENTS, { tipo: 'contagem', cheios: level.cheios, vazios: level.vazios })
}

/** Chegaram `qtd` cheios e saíram `qtd` vazios para a distribuidora */
export async function addStockDelivery(qtd: number): Promise<void> {
  await addDocument<StockMovement>(MOVEMENTS, { tipo: 'carga', cheios: qtd, vazios: -qtd, qtd })
}

export async function deleteStockMovement(id: string, date: Date): Promise<void> {
  await deleteDocument(MOVEMENTS, id)
  await invalidateStockAfter(date)
}

// ── Vasilhames emprestados ───────────────────────────────────────────────────

export async function getOpenLoans(): Promise<Array<VasilhameLoan & { date: Date }>> {
  const list = await getDocuments<VasilhameLoan>(LOANS, [where('status', '==', 'aberto')])
  return list
    .map((l) => ({ ...l, date: toDate(l.createdAt) || new Date() }))
    .filter((l) => loanRemaining(l) > 0)
    .sort((a, b) => a.date.getTime() - b.date.getTime())
}

/** Empréstimo lançado no Estoque (fora de uma venda) */
export async function lendVasilhame(data: {
  clienteNome: string
  clienteId?: string
  qtd: number
  tipo: 'cheio' | 'vazio'
}): Promise<void> {
  const loanId = await addDocument<VasilhameLoan>(LOANS, {
    clienteNome: data.clienteNome,
    clienteId: data.clienteId,
    qtd: data.qtd,
    qtdDevolvida: 0,
    status: 'aberto',
    origem: 'manual',
    tipo: data.tipo,
  })
  await addDocument<StockMovement>(MOVEMENTS, {
    tipo: 'emprestimo',
    cheios: data.tipo === 'cheio' ? -data.qtd : 0,
    vazios: data.tipo === 'vazio' ? -data.qtd : 0,
    qtd: data.qtd,
    nome: data.clienteNome,
    emprestimoId: loanId,
  })
}

/** A venda saiu com o vasilhame emprestado. O estoque sai pela própria venda. */
export async function createLoanForSale(saleId: string, sale: Sale, qtd: number, createdAt?: Date): Promise<void> {
  await addDocument<VasilhameLoan>(
    LOANS,
    {
      clienteNome: sale.clienteNome,
      clienteId: sale.clienteId,
      qtd,
      qtdDevolvida: 0,
      status: 'aberto',
      origem: 'venda',
      vendaId: saleId,
    },
    createdAt
  )
}

export async function cancelLoansForSale(saleId: string): Promise<void> {
  const loans = await getDocuments<VasilhameLoan>(LOANS, [where('vendaId', '==', saleId)])
  await Promise.all(
    loans.filter((l) => l.id && l.status === 'aberto').map((l) => updateDocument<VasilhameLoan>(LOANS, l.id!, { status: 'cancelado' }))
  )
}

/** O cliente devolveu `qtd` vasilhames (entram como vazios) */
export async function returnVasilhame(loan: VasilhameLoan, qtd: number): Promise<void> {
  if (!loan.id) throw new Error('Empréstimo sem id')
  const restante = loanRemaining(loan)
  const q = Math.min(Math.max(1, qtd), restante)
  const devolvida = (Number(loan.qtdDevolvida) || 0) + q
  await addDocument<StockMovement>(MOVEMENTS, {
    tipo: 'devolucao',
    cheios: 0,
    vazios: q,
    qtd: q,
    nome: loan.clienteNome,
    emprestimoId: loan.id,
  })
  await updateDocument<VasilhameLoan>(LOANS, loan.id, {
    qtdDevolvida: devolvida,
    ...(devolvida >= loan.qtd ? { status: 'devolvido' as const, devolvidoEm: Timestamp.now() } : {}),
  })
}
