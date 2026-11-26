type DateInput = Date | string | number | { toDate(): Date } | null | undefined

/**
 * Converte qualquer data vinda do Firestore, de planilha ou de formulário em Date.
 * Retorna null quando o valor não representa uma data válida.
 */
export function toDate(value: DateInput): Date | null {
  if (!value) return null
  const d =
    value instanceof Date
      ? value
      : typeof value === 'string' || typeof value === 'number'
      ? new Date(value)
      : typeof value.toDate === 'function'
      ? value.toDate()
      : null
  return d && !isNaN(d.getTime()) ? d : null
}

/** Data local no formato YYYY-MM-DD (não usa UTC, para não virar o dia no fuso do Brasil). */
export function localDateKey(date: Date): string {
  const month = String(date.getMonth() + 1).padStart(2, '0')
  const day = String(date.getDate()).padStart(2, '0')
  return `${date.getFullYear()}-${month}-${day}`
}

/**
 * Remove caracteres não numéricos e o código do país (55) se presente
 */
export function cleanPhoneNumber(value: string | number | null | undefined): string {
  if (!value) return ''

  let str = value.toString().replace(/\D/g, '')
  if (str.length > 11 && str.startsWith('55')) {
    str = str.substring(2)
  }
  return str
}

/** Campo que aceita nome ou telefone: se não tem letras, é telefone e fica só com os dígitos. */
export function normalizeNameOrPhone(value: string): string {
  return /[a-zA-Z]/.test(value) ? value : cleanPhoneNumber(value)
}

export function formatPhoneNumber(phone: string | number | null | undefined): string {
  const cleaned = cleanPhoneNumber(phone)

  if (cleaned.length === 10) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 6)}-${cleaned.slice(6)}`
  } else if (cleaned.length === 11) {
    return `(${cleaned.slice(0, 2)}) ${cleaned.slice(2, 7)}-${cleaned.slice(7)}`
  }
  return cleaned
}

export function formatCurrency(value: number | string | null | undefined): string {
  if (value === null || value === undefined) return 'R$ 0,00'

  const num = typeof value === 'string' ? parseFloat(value.replace(',', '.')) : value
  if (isNaN(num)) return 'R$ 0,00'

  return new Intl.NumberFormat('pt-BR', {
    style: 'currency',
    currency: 'BRL',
  }).format(num)
}

/** Número de planilha ou texto em formato brasileiro ("R$ 1.234,50") */
export function parseNumber(value: unknown): number {
  if (typeof value === 'number') return value
  if (!value) return 0

  const cleaned = String(value)
    .replace('R$', '')
    .replace(/\s/g, '')
    .replace(/\./g, '')
    .replace(',', '.')
  const num = Number(cleaned)
  return isNaN(num) ? 0 : num
}

export function formatDate(date: DateInput): string {
  const d = toDate(date)
  if (!d) return ''
  return new Intl.DateTimeFormat('pt-BR', {
    day: '2-digit',
    month: '2-digit',
    year: 'numeric',
  }).format(d)
}

export function formatTime(date: DateInput): string {
  const d = toDate(date)
  if (!d) return '--:--'
  return new Intl.DateTimeFormat('pt-BR', {
    hour: '2-digit',
    minute: '2-digit',
  }).format(d)
}

function isDaysAgo(date: DateInput, days: number): boolean {
  const d = toDate(date)
  if (!d) return false
  const target = new Date()
  target.setDate(target.getDate() - days)
  return localDateKey(d) === localDateKey(target)
}

export function isToday(date: DateInput): boolean {
  return isDaysAgo(date, 0)
}

function isYesterday(date: DateInput): boolean {
  return isDaysAgo(date, 1)
}

/** "Hoje", "Ontem" ou a data, para separar listas por dia */
export function dayLabel(date: Date): string {
  if (isToday(date)) return 'Hoje'
  if (isYesterday(date)) return 'Ontem'
  return formatDate(date)
}

/** Planilhas guardam datas como dias desde 30/12/1899 */
export function excelSerialToDate(serial: number): Date | null {
  const excelEpoch = new Date(1899, 11, 30)
  return toDate(new Date(excelEpoch.getTime() + serial * 24 * 60 * 60 * 1000))
}

/**
 * Data de nascimento em YYYY-MM-DD a partir do que vier do cadastro, do Firestore
 * ou da planilha: "YYYY-MM-DD", "DD/MM/YYYY", "M/D/YY", número do Excel ou Date.
 */
export function parseBirthDate(value: unknown): string {
  if (!value) return ''

  if (typeof value === 'number') {
    const date = excelSerialToDate(value)
    return date ? localDateKey(date) : ''
  }

  if (typeof value === 'string') {
    const dateValue = value.trim()
    if (/^\d{4}-\d{2}-\d{2}$/.test(dateValue)) return dateValue

    const brazilianDate = dateValue.match(/^(\d{2})\/(\d{2})\/(\d{4})$/)
    if (brazilianDate) {
      return `${brazilianDate[3]}-${brazilianDate[2]}-${brazilianDate[1]}`
    }

    const slashDate = dateValue.match(/^(\d{1,2})\/(\d{1,2})\/(\d{2}|\d{4})$/)
    if (slashDate) {
      const first = Number(slashDate[1])
      const second = Number(slashDate[2])
      const rawYear = slashDate[3]
      const year = rawYear.length === 2
        ? (Number(rawYear) <= 29 ? `20${rawYear}` : `19${rawYear}`)
        : rawYear
      const month = first > 12 ? second : first
      const day = first > 12 ? first : second
      if (month >= 1 && month <= 12 && day >= 1 && day <= 31) {
        return `${year}-${String(month).padStart(2, '0')}-${String(day).padStart(2, '0')}`
      }
    }
    return ''
  }

  const date = toDate(value as DateInput)
  return date ? localDateKey(date) : ''
}
