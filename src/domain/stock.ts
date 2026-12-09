import { Timestamp } from 'firebase/firestore'
import { Sale, isCanceled, isFiadoReceipt, soldItems } from './sale'

// ==========================================================================
// Estoque de botijões P13: cheios, vazios e vasilhames emprestados.
//
// O estoque não é um número gravado e atualizado a cada venda: ele é
// calculado a partir dos acontecimentos, em ordem de horário:
//   - contagem: você informa quantos cheios e vazios tem (valor absoluto)
//   - carga: chegaram N cheios e saíram N vazios para a distribuidora
//   - empréstimo / devolução de vasilhame
//   - vendas de gás (troca: -1 cheio +1 vazio; emprestado: -1 cheio)
// Assim, cancelar uma venda devolve o estoque sozinho, e vendas feitas sem
// internet entram quando forem enviadas.
// ==========================================================================

export interface StockLevel {
  cheios: number
  vazios: number
}

export type StockMovementType = 'contagem' | 'carga' | 'emprestimo' | 'devolucao'

/** Documento da coleção estoque_movimentos */
export interface StockMovement {
  id?: string
  tipo: StockMovementType
  /** Na contagem: quantos cheios há. Nos outros: quanto entrou (+) ou saiu (-) */
  cheios: number
  /** Na contagem: quantos vazios há. Nos outros: quanto entrou (+) ou saiu (-) */
  vazios: number
  /** Quantidade de botijões (carga, empréstimo, devolução) */
  qtd?: number
  /** Quem levou / devolveu o vasilhame */
  nome?: string
  emprestimoId?: string
  createdAt?: Timestamp | Date
  updatedAt?: Timestamp | Date
}

export type LoanStatus = 'aberto' | 'devolvido' | 'cancelado'

/** Documento da coleção vasilhames_emprestados */
export interface VasilhameLoan {
  id?: string
  clienteId?: string
  clienteNome: string
  qtd: number
  qtdDevolvida: number
  status: LoanStatus
  /** 'venda': o cliente levou o gás sem entregar o vazio. 'manual': lançado no Estoque */
  origem: 'venda' | 'manual'
  /** Venda que gerou o empréstimo */
  vendaId?: string
  /** Empréstimo manual: saiu um botijão cheio ou um vazio */
  tipo?: 'cheio' | 'vazio'
  devolvidoEm?: Timestamp | Date
  createdAt?: Timestamp | Date
  updatedAt?: Timestamp | Date
}

/** Documento da coleção estoque_dias: como o estoque estava às 00:00 do dia */
export interface StockDaySnapshot {
  dia: string // YYYY-MM-DD
  cheios: number
  vazios: number
}

/** Na venda: o cliente entregou o vazio (troca) ou levou o vasilhame emprestado */
export type VasilhameMode = 'troca' | 'emprestado'

export function loanRemaining(loan: Pick<VasilhameLoan, 'qtd' | 'qtdDevolvida'>): number {
  return Math.max(0, (Number(loan.qtd) || 0) - (Number(loan.qtdDevolvida) || 0))
}

export function isWaterProduct(produtoNome: string): boolean {
  const name = produtoNome.toUpperCase()
  return name.includes('AGUA') || name.includes('ÁGUA')
}

/** Botijões de gás da venda (água e recebimento de fiado não contam) */
export function gasQuantity(sale: Sale): number {
  if (isFiadoReceipt(sale)) return 0
  return soldItems(sale)
    .filter((item) => !isWaterProduct(item.produtoNome))
    .reduce((sum, item) => sum + (Number(item.qtd) || 0), 0)
}

/** Quanto a venda tira do estoque; null quando não mexe nele */
export function saleStockDelta(sale: Sale): StockLevel | null {
  if (isCanceled(sale)) return null
  const q = gasQuantity(sale)
  if (q <= 0) return null
  return sale.vasilhame === 'emprestado' ? { cheios: -q, vazios: 0 } : { cheios: -q, vazios: q }
}

// ==========================================================================
// Linha do tempo
// ==========================================================================

export type StockEventKind = 'venda' | StockMovementType

export interface StockEvent {
  key: string
  date: Date
  kind: StockEventKind
  title: string
  detail?: string
  /** Contagem: valores absolutos. Demais: variação */
  cheios: number
  vazios: number
  /** Estoque depois do acontecimento (null antes da primeira contagem) */
  after: StockLevel | null
  /** Movimento que pode ser apagado (carga / contagem) */
  movementId?: string
}

export function applyEvent(level: StockLevel | null, event: Pick<StockEvent, 'kind' | 'cheios' | 'vazios'>): StockLevel | null {
  if (event.kind === 'contagem') return { cheios: event.cheios, vazios: event.vazios }
  if (!level) return null
  return { cheios: level.cheios + event.cheios, vazios: level.vazios + event.vazios }
}

/** Aplica os acontecimentos em ordem e preenche o estoque depois de cada um */
export function runTimeline(start: StockLevel | null, events: StockEvent[]): { events: StockEvent[]; end: StockLevel | null } {
  let level = start
  const sorted = [...events].sort((a, b) => a.date.getTime() - b.date.getTime())
  for (const event of sorted) {
    level = applyEvent(level, event)
    event.after = level
  }
  return { events: sorted, end: level }
}

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`

export function saleEvent(sale: Sale & { id?: string }, date: Date): StockEvent | null {
  const delta = saleStockDelta(sale)
  if (!delta) return null
  const q = -delta.cheios
  const emprestado = sale.vasilhame === 'emprestado'
  return {
    key: `venda_${sale.id || date.getTime()}`,
    date,
    kind: 'venda',
    title: `Venda · ${sale.clienteNome || 'Consumidor'}`,
    detail: `${plural(q, 'botijão', 'botijões')} · ${emprestado ? 'vasilhame emprestado' : 'troca'}`,
    cheios: delta.cheios,
    vazios: delta.vazios,
    after: null,
  }
}

export function movementEvent(m: StockMovement, date: Date): StockEvent {
  const q = Number(m.qtd) || 0
  const base = { key: `mov_${m.id || date.getTime()}`, date, kind: m.tipo, cheios: Number(m.cheios) || 0, vazios: Number(m.vazios) || 0, after: null }
  switch (m.tipo) {
    case 'contagem':
      return { ...base, title: 'Contagem do estoque', movementId: m.id }
    case 'carga':
      return { ...base, title: 'Chegou carga', detail: `${plural(q, 'cheio', 'cheios')} chegaram, ${plural(q, 'vazio', 'vazios')} saíram`, movementId: m.id }
    case 'emprestimo':
      return { ...base, title: `Vasilhame emprestado · ${m.nome || ''}`.trim(), detail: plural(q, 'vasilhame', 'vasilhames') }
    case 'devolucao':
      return { ...base, title: `Devolveu vasilhame · ${m.nome || ''}`.trim(), detail: plural(q, 'vazio', 'vazios') }
  }
}
