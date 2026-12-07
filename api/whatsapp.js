// Webhook do WhatsApp (Coexistência da Meta), só leitura.
//   GET  → a Meta confere a URL (hub.verify_token)
//   POST → mensagens novas. Número que já é cliente: ignora.
//          Número novo: guarda a conversa em whatsappContatos/{telefone},
//          pede ao Claude nome e endereço e avisa no Telegram.
//          O cadastro de verdade só acontece quando alguém confirma no app.
//
// Este endpoint nunca envia nada para o WhatsApp.

import { Timestamp } from 'firebase-admin/firestore'
import { adminDb } from './_lib/firebaseAdmin.js'
import { findClientIdByPhone } from './_lib/clients.js'
import { sendTelegram } from './_lib/telegram.js'
import { extractContact } from './_lib/extrairContato.js'
import { phoneKey, normalizePhone } from './_lib/pedido.js'
import {
  isValidSignature,
  mergeMessages,
  parseWebhook,
  telegramNewContact,
  withMobileNine,
} from './_lib/whatsapp.js'

const CONTACTS = 'whatsappContatos'

// A Meta manda o corpo cru; a assinatura é conferida sobre esses bytes exatos
export const config = { api: { bodyParser: false } }

async function readRawBody(req) {
  const chunks = []
  for await (const chunk of req) chunks.push(typeof chunk === 'string' ? Buffer.from(chunk) : chunk)
  return Buffer.concat(chunks)
}

function verify(req, res) {
  const mode = req.query['hub.mode']
  const token = req.query['hub.verify_token']
  const expected = process.env.WHATSAPP_VERIFY_TOKEN
  if (mode === 'subscribe' && expected && token === expected) {
    res.status(200).send(String(req.query['hub.challenge'] || ''))
    return
  }
  res.status(403).end()
}

function storedMessage(event) {
  return {
    id: event.id,
    direcao: event.direcao,
    texto: event.texto.slice(0, 1000),
    at: Timestamp.fromDate(event.at),
  }
}

/** Mensagens de um mesmo telefone, já sabendo que ele não é cliente */
async function handleContact(db, key, events) {
  const ref = db.doc(`${CONTACTS}/${key}`)
  const indexRef = db.doc(`phoneIndex/${key}`)
  const [snap, index] = await db.getAll(ref, indexRef)

  if (index.exists) return // já é cliente
  if (snap.exists && snap.data().status !== 'PENDENTE') return // já cadastrado ou ignorado

  const incoming = events.filter((e) => e.direcao === 'ENTRADA')
  if (!snap.exists) {
    // Só um cliente escrevendo abre um contato novo; respostas da loja para
    // números que não estão na lista não criam nada
    if (incoming.length === 0) return
    const clientId = await findClientIdByPhone(db, key)
    if (clientId) {
      // Cliente antigo, de antes do phoneIndex: guarda o atalho para a próxima vez
      await indexRef.set({ clientId })
      return
    }
  }

  const current = snap.exists ? snap.data() : {}
  const mensagens = mergeMessages(current.mensagens, events.map(storedMessage))
  const nomePerfil = incoming.map((e) => e.nomePerfil).filter(Boolean).pop() || current.nomePerfil || ''
  const localizacao = events.map((e) => e.localizacao).filter(Boolean).pop() || current.localizacao || null
  const telefone = withMobileNine(normalizePhone(events[0].telefone))
  const now = Timestamp.now()

  // Mensagem repetida (a Meta reenviou): nada novo para o Claude ler
  const changed = mensagens.length !== (current.mensagens || []).length ||
    mensagens.some((m, i) => m.id !== current.mensagens?.[i]?.id)
  if (!changed) return

  const sugestao = incoming.length > 0
    ? (await extractContact({ nomePerfil, mensagens })) ?? current.sugestao ?? null
    : current.sugestao ?? null

  await ref.set(
    {
      telefone,
      nomePerfil,
      status: 'PENDENTE',
      mensagens,
      sugestao,
      localizacao,
      ultimaMensagemAt: Timestamp.fromDate(events[events.length - 1].at),
      updatedAt: now,
      ...(snap.exists ? {} : { createdAt: now }),
    },
    { merge: true }
  )

  if (!snap.exists) {
    await sendTelegram(
      telegramNewContact({ telefone, nomePerfil, texto: incoming[0]?.texto })
    )
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')

  if (req.method === 'GET') {
    verify(req, res)
    return
  }
  if (req.method !== 'POST') {
    res.status(405).end()
    return
  }

  const raw = await readRawBody(req)
  if (!isValidSignature(raw, req.headers['x-hub-signature-256'], process.env.WHATSAPP_APP_SECRET)) {
    res.status(401).end()
    return
  }

  let body
  try {
    body = JSON.parse(raw.toString('utf8'))
  } catch {
    res.status(400).end()
    return
  }

  try {
    const byPhone = new Map()
    for (const event of parseWebhook(body)) {
      const key = phoneKey(event.telefone)
      if (!key) continue // número de fora do Brasil
      if (!byPhone.has(key)) byPhone.set(key, [])
      byPhone.get(key).push(event)
    }

    const db = adminDb()
    for (const [key, events] of byPhone) {
      events.sort((a, b) => a.at - b.at)
      await handleContact(db, key, events)
    }
    res.status(200).end()
  } catch (err) {
    // Responder erro faz a Meta reenviar mais tarde; mensagens repetidas são ignoradas
    console.error('Erro no webhook do WhatsApp:', err)
    res.status(500).end()
  }
}
