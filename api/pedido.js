// Link público de pedidos (/pedido).
//   GET  → se a loja está aberta agora
//   POST → valida, cadastra/atualiza o cliente pelo telefone, grava o pedido
//          e avisa no Telegram
//
// O navegador do cliente nunca fala com o Firestore: tudo passa por aqui.

import { createHash } from 'node:crypto'
import { Timestamp } from 'firebase-admin/firestore'
import { adminDb } from './_lib/firebaseAdmin.js'
import { businessStatus, phoneKey, telegramMessage, validateOrder } from './_lib/pedido.js'

const RATE_WINDOW_MS = 60 * 60 * 1000
const MAX_ORDERS_PER_PHONE = 3
const MAX_ORDERS_PER_IP = 8
// Igual a UNKNOWN_BIRTH_YEAR em src/domain/client.ts: o link só pergunta dia e mês
const UNKNOWN_BIRTH_YEAR = '1900'
const NEW_CLIENT_TYPE = 'CASA'
const ONLINE_ADDRESS_NAME = 'Pedido online'

class OrderError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function localHolidayDate(db) {
  const snap = await db.doc('settings/feriado').get()
  return snap.exists ? snap.data().data || null : null
}

function clientIp(req) {
  const forwarded = String(req.headers['x-forwarded-for'] || '')
  return forwarded.split(',')[0].trim() || req.socket?.remoteAddress || 'desconhecido'
}

/** Pedidos recentes guardados em rateLimits/{id}; o IP fica só como hash */
function recentHits(snap, nowMs) {
  const hits = snap.exists ? snap.data().hits || [] : []
  return hits.filter((ms) => nowMs - ms < RATE_WINDOW_MS)
}

/**
 * Clientes antigos não estão no phoneIndex: procura o telefone nos formatos
 * em que ele pode estar gravado (com ou sem o 9, com ou sem DDD e 55).
 * Lê só os clientes que batem, não a base toda (o plano gratuito tem cota diária).
 */
async function findClientIdByPhone(db, key) {
  const ddd = key.slice(0, 2)
  const last8 = key.slice(2)
  const formats = [`${ddd}9${last8}`, key, `55${ddd}9${last8}`, `55${key}`, `9${last8}`, last8]
  const snap = await db.collection('clients').where('telefone', 'in', formats).select('telefone').get()
  return snap.empty ? null : snap.docs[0].id
}

function addressEntry(order) {
  const endereco = order.referencia ? `${order.endereco} (Ref: ${order.referencia})` : order.endereco
  return {
    id: `pedido_${Date.now()}`,
    nome: ONLINE_ADDRESS_NAME,
    endereco,
    ...(order.latitude != null ? { latitude: order.latitude, longitude: order.longitude } : {}),
    isDefault: true,
  }
}

/** O endereço do pedido vira o padrão; os outros endereços do cliente continuam lá */
function mergeAddresses(current, entry) {
  const list = Array.isArray(current) ? current : []
  const same = (a) => String(a.endereco || '').trim().toUpperCase() === entry.endereco.toUpperCase()
  const existing = list.find(same)
  const merged = existing
    ? list.map((a) => (same(a) ? { ...a, ...entry, id: a.id || entry.id, nome: a.nome || entry.nome } : a))
    : [entry, ...list]
  return merged.map((a) => ({ ...a, isDefault: same(a) }))
}

function birthDate(current, monthDay) {
  if (!monthDay) return undefined
  const value = String(current || '')
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) {
    return value.slice(5) === monthDay ? value : `${value.slice(0, 4)}-${monthDay}`
  }
  return `${UNKNOWN_BIRTH_YEAR}-${monthDay}`
}

async function saveOrder(db, order, ipHash) {
  const key = phoneKey(order.telefone)
  const indexRef = db.doc(`phoneIndex/${key}`)
  const phoneRateRef = db.doc(`rateLimits/tel_${key}`)
  const ipRateRef = db.doc(`rateLimits/ip_${ipHash}`)

  const indexed = await indexRef.get()
  const scannedId = indexed.exists ? null : await findClientIdByPhone(db, key)

  return db.runTransaction(async (tx) => {
    const [index, phoneRate, ipRate] = await tx.getAll(indexRef, phoneRateRef, ipRateRef)
    const nowMs = Date.now()
    const phoneHits = recentHits(phoneRate, nowMs)
    const ipHits = recentHits(ipRate, nowMs)
    if (phoneHits.length >= MAX_ORDERS_PER_PHONE || ipHits.length >= MAX_ORDERS_PER_IP) {
      throw new OrderError(429, 'Muitos pedidos seguidos. Fale com a gente pelo WhatsApp.')
    }

    const clientId = (index.exists && index.data().clientId) || scannedId
    const clientRef = clientId ? db.doc(`clients/${clientId}`) : db.collection('clients').doc()
    const client = clientId ? await tx.get(clientRef) : null
    const now = Timestamp.now()
    const entry = addressEntry(order)

    if (client?.exists) {
      const data = client.data()
      const nascimento = birthDate(data.nascimento, order.aniversarioMesDia)
      tx.update(clientRef, {
        ...(data.nome ? {} : { nome: order.nome }),
        endereco: entry.endereco,
        enderecos: mergeAddresses(data.enderecos, entry),
        ...(nascimento ? { nascimento } : {}),
        updatedAt: now,
      })
    } else {
      const nascimento = birthDate('', order.aniversarioMesDia)
      tx.set(clientRef, {
        nome: order.nome,
        telefone: order.telefone,
        endereco: entry.endereco,
        enderecos: [entry],
        ...(nascimento ? { nascimento } : {}),
        tipo: NEW_CLIENT_TYPE,
        createdAt: now,
        updatedAt: now,
      })
    }
    tx.set(indexRef, { clientId: clientRef.id })

    const orderRef = db.collection('pedidos').doc()
    const { aniversarioMesDia, ...fields } = order
    tx.set(orderRef, {
      ...fields,
      clienteId: clientRef.id,
      status: 'ABERTO',
      createdAt: now,
      updatedAt: now,
    })

    tx.set(phoneRateRef, { hits: [...phoneHits, nowMs] })
    tx.set(ipRateRef, { hits: [...ipHits, nowMs] })
    return orderRef.id
  })
}

/** Falha no Telegram não pode perder o pedido, que já está gravado */
async function notifyTelegram(order) {
  const { TELEGRAM_BOT_TOKEN, TELEGRAM_CHAT_ID } = process.env
  if (!TELEGRAM_BOT_TOKEN || !TELEGRAM_CHAT_ID) {
    console.warn('Telegram não configurado')
    return
  }
  try {
    const response = await fetch(`https://api.telegram.org/bot${TELEGRAM_BOT_TOKEN}/sendMessage`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        chat_id: TELEGRAM_CHAT_ID,
        text: telegramMessage(order),
        disable_web_page_preview: true,
      }),
      signal: AbortSignal.timeout(5000),
    })
    if (!response.ok) console.warn('Telegram respondeu', response.status, await response.text())
  } catch (err) {
    console.warn('Erro ao avisar no Telegram:', err)
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  try {
    const db = adminDb()
    const status = businessStatus(new Date(), await localHolidayDate(db))

    if (req.method === 'GET') {
      res.status(200).json({ open: status.open, message: status.message })
      return
    }
    if (req.method !== 'POST') {
      res.status(405).end()
      return
    }
    if (!status.open) throw new OrderError(403, `Estamos fechados agora. ${status.message}`)

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body
    const result = validateOrder(body)
    if (result.error) throw new OrderError(400, result.error)

    const ipHash = createHash('sha256').update(clientIp(req)).digest('hex').slice(0, 32)
    const id = await saveOrder(db, result.order, ipHash)
    await notifyTelegram(result.order)
    res.status(201).json({ id })
  } catch (err) {
    if (err instanceof OrderError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    console.error('Erro no pedido:', err)
    res.status(500).json({ error: 'Não foi possível registrar o pedido. Chame a gente no WhatsApp.' })
  }
}
