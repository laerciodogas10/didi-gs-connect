// Regras do webhook do WhatsApp (Coexistência: app WhatsApp Business + Cloud API).
// Sem acesso a banco ou rede, para poder ser testado sozinho.
//
// O sistema só LÊ: nunca envia mensagem, nunca marca como lida e nunca aparece
// como "online". Por isso o celular continua notificando normalmente.

import { createHmac, timingSafeEqual } from 'node:crypto'

/** Quantas mensagens de cada contato novo ficam guardadas para o Claude ler */
export const MAX_STORED_MESSAGES = 30

/**
 * A Meta assina cada entrega com a chave secreta do app (X-Hub-Signature-256).
 * Sem isso, qualquer pessoa que descobrisse a URL poderia inventar mensagens.
 */
export function isValidSignature(rawBody, header, appSecret) {
  if (!appSecret || !header || !header.startsWith('sha256=')) return false
  const expected = createHmac('sha256', appSecret).update(rawBody).digest()
  const received = Buffer.from(header.slice('sha256='.length), 'hex')
  return received.length === expected.length && timingSafeEqual(received, expected)
}

/** Texto legível de uma mensagem, seja qual for o tipo */
export function messageText(message) {
  if (!message || typeof message !== 'object') return ''
  switch (message.type) {
    case 'text':
      return message.text?.body || ''
    case 'location': {
      const loc = message.location || {}
      const parts = [loc.name, loc.address].filter(Boolean).join(', ')
      return `[Localização${parts ? `: ${parts}` : ''} (${loc.latitude}, ${loc.longitude})]`
    }
    case 'image':
    case 'video':
    case 'document':
      return message[message.type]?.caption
        ? `[${message.type}] ${message[message.type].caption}`
        : `[${message.type}]`
    case 'audio':
      return '[áudio]'
    case 'sticker':
      return '[figurinha]'
    case 'button':
      return message.button?.text || ''
    case 'interactive':
      return message.interactive?.button_reply?.title || message.interactive?.list_reply?.title || ''
    case 'contacts':
      return '[contato compartilhado]'
    default:
      return `[${message.type || 'mensagem'}]`
  }
}

function location(message) {
  if (message?.type !== 'location') return null
  const { latitude, longitude } = message.location || {}
  return typeof latitude === 'number' && typeof longitude === 'number' ? { latitude, longitude } : null
}

function eventTime(message) {
  const seconds = Number(message?.timestamp)
  return Number.isFinite(seconds) && seconds > 0 ? new Date(seconds * 1000) : new Date()
}

/**
 * Transforma o corpo do webhook numa lista simples de mensagens:
 *   direcao 'ENTRADA' → o cliente escreveu
 *   direcao 'SAIDA'   → você respondeu pelo app no celular (eco da Coexistência)
 * Status de entrega, histórico e sincronização de contatos são ignorados.
 */
export function parseWebhook(body) {
  const events = []
  if (body?.object !== 'whatsapp_business_account') return events

  for (const entry of body.entry || []) {
    for (const change of entry.changes || []) {
      const value = change.value || {}

      if (change.field === 'messages') {
        const names = new Map(
          (value.contacts || []).map((c) => [String(c.wa_id || ''), c.profile?.name || ''])
        )
        for (const message of value.messages || []) {
          const telefone = String(message.from || '')
          if (!telefone) continue
          events.push({
            id: String(message.id || ''),
            direcao: 'ENTRADA',
            telefone,
            nomePerfil: names.get(telefone) || '',
            texto: messageText(message),
            localizacao: location(message),
            at: eventTime(message),
          })
        }
      }

      if (change.field === 'smb_message_echoes') {
        for (const message of value.message_echoes || []) {
          const telefone = String(message.to || '')
          if (!telefone) continue
          events.push({
            id: String(message.id || ''),
            direcao: 'SAIDA',
            telefone,
            nomePerfil: '',
            texto: messageText(message),
            localizacao: location(message),
            at: eventTime(message),
          })
        }
      }
    }
  }
  return events
}

/**
 * O WhatsApp costuma mandar celulares do Brasil sem o 9 da frente
 * (5583 9999-8888 chega como 558399998888). Para o cadastro, devolve
 * DDD + número com o 9 quando é celular.
 * @param phone telefone já sem o 55 (normalizePhone)
 */
export function withMobileNine(phone) {
  return /^\d{2}[6-9]\d{7}$/.test(phone) ? `${phone.slice(0, 2)}9${phone.slice(2)}` : phone
}

/** Junta as mensagens novas às guardadas, sem repetir (a Meta reenvia em caso de erro) */
export function mergeMessages(stored, incoming, max = MAX_STORED_MESSAGES) {
  const list = Array.isArray(stored) ? [...stored] : []
  const seen = new Set(list.map((m) => m.id).filter(Boolean))
  for (const message of incoming) {
    if (message.id && seen.has(message.id)) continue
    if (message.id) seen.add(message.id)
    list.push(message)
  }
  return list.slice(-max)
}

/** Conversa em texto corrido, do jeito que o Claude lê */
export function conversationText(messages) {
  return messages
    .map((m) => `${m.direcao === 'SAIDA' ? 'Loja' : 'Cliente'}: ${m.texto}`)
    .join('\n')
}

/** Aviso no Telegram quando aparece um contato novo */
export function telegramNewContact({ telefone, nomePerfil, texto }) {
  const lines = ['📱 Contato novo no WhatsApp']
  if (nomePerfil) lines.push(`Nome no WhatsApp: ${nomePerfil}`)
  lines.push(`Telefone: ${telefone}`)
  if (texto) lines.push(`Mensagem: ${texto.slice(0, 200)}`)
  lines.push('Confira em Cadastro → Contatos novos do WhatsApp.')
  return lines.join('\n')
}
