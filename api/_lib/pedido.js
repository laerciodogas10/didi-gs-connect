// Regras do pedido feito pelo link público. Sem acesso a banco ou rede,
// para poder ser testado sozinho.

import { addressText, mapsUrl, orderSummary } from '../../src/domain/orderText.js'

export const TIME_ZONE = 'America/Fortaleza'
export const DEFAULT_DDD = '83'
export const PAYMENT_OPTIONS = ['Dinheiro', 'Pix', 'Cartão', 'Gás do Povo']
export const BENEFIT_OPTIONS = ['CPF', 'Cartão']
export const MAX_QTD = 10

export const HOURS_TEXT =
  'Atendemos de segunda a sábado, das 7h às 19h, e domingos e feriados, das 7h às 12h.'

// ==========================================================================
// Horário de funcionamento
// ==========================================================================

/** Data e hora do relógio de Fortaleza, seja qual for o fuso do servidor */
export function localParts(now = new Date()) {
  const parts = Object.fromEntries(
    new Intl.DateTimeFormat('en-CA', {
      timeZone: TIME_ZONE,
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      weekday: 'short',
      hourCycle: 'h23',
    })
      .formatToParts(now)
      .map((p) => [p.type, p.value])
  )
  return {
    dateKey: `${parts.year}-${parts.month}-${parts.day}`,
    year: Number(parts.year),
    minutes: Number(parts.hour) * 60 + Number(parts.minute),
    isSunday: parts.weekday === 'Sun',
    time: `${parts.hour}:${parts.minute}`,
  }
}

/** Domingo de Páscoa (algoritmo de Meeus/Butcher) */
function easter(year) {
  const a = year % 19
  const b = Math.floor(year / 100)
  const c = year % 100
  const d = Math.floor(b / 4)
  const e = b % 4
  const f = Math.floor((b + 8) / 25)
  const g = Math.floor((b - f + 1) / 3)
  const h = (19 * a + b - d - g + 15) % 30
  const i = Math.floor(c / 4)
  const k = c % 4
  const l = (32 + 2 * e + 2 * i - h - k) % 7
  const m = Math.floor((a + 11 * h + 22 * l) / 451)
  const month = Math.floor((h + l - 7 * m + 114) / 31)
  const day = ((h + l - 7 * m + 114) % 31) + 1
  return new Date(Date.UTC(year, month - 1, day))
}

/** Feriados nacionais (lei federal), em YYYY-MM-DD */
export function nationalHolidays(year) {
  const fixed = ['01-01', '04-21', '05-01', '09-07', '10-12', '11-02', '11-15', '11-20', '12-25']
  const goodFriday = easter(year)
  goodFriday.setUTCDate(goodFriday.getUTCDate() - 2)
  return [...fixed.map((md) => `${year}-${md}`), goodFriday.toISOString().slice(0, 10)]
}

/**
 * @param localHolidayDate dia marcado no app como "Hoje é feriado" (YYYY-MM-DD)
 */
export function businessStatus(now = new Date(), localHolidayDate = null) {
  const local = localParts(now)
  const isHoliday =
    local.dateKey === localHolidayDate || nationalHolidays(local.year).includes(local.dateKey)
  const closesAt = local.isSunday || isHoliday ? 12 * 60 : 19 * 60
  const open = local.minutes >= 7 * 60 && local.minutes < closesAt
  return { open, isHoliday, message: HOURS_TEXT }
}

// ==========================================================================
// Telefone e CPF
// ==========================================================================

export function digits(value) {
  return String(value ?? '').replace(/\D/g, '')
}

/** DDD + número, sem o 55; números sem DDD ganham o 83 */
export function normalizePhone(value) {
  let phone = digits(value)
  if (phone.length > 11 && phone.startsWith('55')) phone = phone.slice(2)
  if (phone.length === 8 || phone.length === 9) phone = DEFAULT_DDD + phone
  return phone
}

/**
 * Mesmo cliente com ou sem o 9 da frente: compara DDD + últimos 8 dígitos.
 * Retorna '' para telefones que não dá para comparar.
 */
export function phoneKey(value) {
  const phone = normalizePhone(value)
  if (phone.length !== 10 && phone.length !== 11) return ''
  return phone.slice(0, 2) + phone.slice(-8)
}

export function isValidCpf(value) {
  const cpf = digits(value)
  if (cpf.length !== 11 || /^(\d)\1{10}$/.test(cpf)) return false
  const check = (len) => {
    let sum = 0
    for (let i = 0; i < len; i++) sum += Number(cpf[i]) * (len + 1 - i)
    const rest = (sum * 10) % 11
    return rest === 10 ? 0 : rest
  }
  return check(9) === Number(cpf[9]) && check(10) === Number(cpf[10])
}

// ==========================================================================
// Validação
// ==========================================================================

function text(value, max) {
  return String(value ?? '').replace(/\s+/g, ' ').trim().slice(0, max)
}

/** "15/03" → "03-15"; aceita vazio */
function birthday(value) {
  const raw = text(value, 5)
  if (!raw) return { ok: true, monthDay: '', label: '' }
  const m = raw.match(/^(\d{1,2})\/(\d{1,2})$/)
  if (!m) return { ok: false }
  const day = Number(m[1])
  const month = Number(m[2])
  const daysInMonth = [31, 29, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31]
  if (month < 1 || month > 12 || day < 1 || day > daysInMonth[month - 1]) return { ok: false }
  const dd = String(day).padStart(2, '0')
  const mm = String(month).padStart(2, '0')
  return { ok: true, monthDay: `${mm}-${dd}`, label: `${dd}/${mm}` }
}

/**
 * Confere o corpo enviado pelo formulário.
 * @returns {{ error: string } | { order: object }}
 */
export function validateOrder(body) {
  if (!body || typeof body !== 'object') return { error: 'Pedido inválido' }
  // Campo escondido: só robô preenche
  if (text(body.website, 100)) return { error: 'Pedido inválido' }

  const nome = text(body.nome, 80)
  if (nome.length < 2) return { error: 'Informe seu nome' }

  const telefone = normalizePhone(body.telefone)
  if (!phoneKey(telefone)) return { error: 'Informe um WhatsApp válido, com DDD' }

  const aniversario = birthday(body.aniversario)
  if (!aniversario.ok) return { error: 'Aniversário inválido: use dia/mês, ex. 15/03' }

  const rua = text(body.rua, 120)
  const numero = text(body.numero, 20)
  const bairro = text(body.bairro, 80)
  if (!rua) return { error: 'Informe a rua' }
  if (!numero) return { error: 'Informe o número (ou "s/n")' }
  if (!bairro) return { error: 'Informe o bairro' }
  const referencia = text(body.referencia, 160)
  const observacao = text(body.observacao, 300)

  const qtd = Number(body.qtd)
  if (!Number.isInteger(qtd) || qtd < 1 || qtd > MAX_QTD) {
    return { error: `Quantidade deve ser de 1 a ${MAX_QTD}` }
  }

  const formaPagto = String(body.formaPagto ?? '')
  if (!PAYMENT_OPTIONS.includes(formaPagto)) return { error: 'Escolha a forma de pagamento' }

  let gasDoPovo = null
  let cpf = null
  if (formaPagto === 'Gás do Povo') {
    gasDoPovo = String(body.gasDoPovo ?? '')
    if (!BENEFIT_OPTIONS.includes(gasDoPovo)) return { error: 'Escolha CPF ou Cartão do benefício' }
    if (gasDoPovo === 'CPF') {
      cpf = digits(body.cpf)
      if (!isValidCpf(cpf)) return { error: 'CPF inválido' }
    }
  }

  let latitude = null
  let longitude = null
  const lat = Number(body.latitude)
  const lng = Number(body.longitude)
  if (body.latitude != null && body.longitude != null && Number.isFinite(lat) && Number.isFinite(lng) &&
      Math.abs(lat) <= 90 && Math.abs(lng) <= 180) {
    latitude = lat
    longitude = lng
  }

  return {
    order: {
      nome,
      telefone,
      aniversario: aniversario.label,
      aniversarioMesDia: aniversario.monthDay,
      rua,
      numero,
      bairro,
      referencia,
      endereco: addressText({ rua, numero, bairro }),
      latitude,
      longitude,
      mapsUrl: mapsUrl({ rua, numero, bairro, latitude, longitude }),
      observacao,
      qtd,
      formaPagto,
      gasDoPovo,
      cpf,
    },
  }
}

/** Aviso que chega no Telegram do dono */
export function telegramMessage(order, now = new Date()) {
  return `🔥 NOVO PEDIDO DE GÁS

${orderSummary(order)}
🕒 ${localParts(now).time}`
}
