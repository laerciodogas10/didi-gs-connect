// Termina a ligação do número do gás pela Coexistência (cadastro incorporado da Meta).
//   POST { code, wabaId, phoneNumberId } com o login do app (Authorization: Bearer <token do Firebase>)
//
// 1. Troca o "code" do cadastro por um token da Meta
// 2. Inscreve o app na conta do WhatsApp (WABA), para os webhooks chegarem
// 3. Guarda em whatsappConfig/conta quais contas foram ligadas
//
// O token da Meta não é guardado: o sistema só recebe mensagens e não precisa dele.

import { getAuth } from 'firebase-admin/auth'
import { Timestamp } from 'firebase-admin/firestore'
import { adminDb } from './_lib/firebaseAdmin.js'

const GRAPH = `https://graph.facebook.com/${process.env.META_GRAPH_VERSION || 'v23.0'}`
const ID_PATTERN = /^\d{5,30}$/

class ConnectError extends Error {
  constructor(status, message) {
    super(message)
    this.status = status
  }
}

async function graph(path, { method = 'GET', token, params } = {}) {
  const url = new URL(`${GRAPH}/${path}`)
  if (params) Object.entries(params).forEach(([k, v]) => url.searchParams.set(k, v))
  const response = await fetch(url, {
    method,
    headers: token ? { Authorization: `Bearer ${token}` } : {},
    signal: AbortSignal.timeout(10_000),
  })
  const data = await response.json().catch(() => ({}))
  if (!response.ok) {
    console.error(`Meta respondeu ${response.status} em ${path}:`, data?.error?.message)
    throw new ConnectError(502, `A Meta recusou: ${data?.error?.message || response.status}`)
  }
  return data
}

async function requireLogin(req) {
  const header = String(req.headers.authorization || '')
  if (!header.startsWith('Bearer ')) throw new ConnectError(401, 'Entre no app para conectar.')
  try {
    adminDb() // inicializa o Admin SDK
    await getAuth().verifyIdToken(header.slice('Bearer '.length))
  } catch {
    throw new ConnectError(401, 'Login expirado. Entre de novo no app.')
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store')
  if (req.method !== 'POST') {
    res.status(405).end()
    return
  }

  try {
    await requireLogin(req)

    const { META_APP_ID, WHATSAPP_APP_SECRET } = process.env
    if (!META_APP_ID || !WHATSAPP_APP_SECRET) {
      throw new ConnectError(500, 'META_APP_ID e WHATSAPP_APP_SECRET não configuradas na Vercel.')
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body || '{}') : req.body || {}
    const code = String(body.code || '')
    const wabaId = String(body.wabaId || '')
    const phoneNumberId = String(body.phoneNumberId || '')
    if (!code || !ID_PATTERN.test(wabaId) || (phoneNumberId && !ID_PATTERN.test(phoneNumberId))) {
      throw new ConnectError(400, 'Dados do cadastro da Meta incompletos. Tente de novo.')
    }

    const { access_token: token } = await graph('oauth/access_token', {
      params: { client_id: META_APP_ID, client_secret: WHATSAPP_APP_SECRET, code },
    })
    if (!token) throw new ConnectError(502, 'A Meta não devolveu o token.')

    await graph(`${wabaId}/subscribed_apps`, { method: 'POST', token })

    await adminDb().doc('whatsappConfig/conta').set({
      wabaId,
      phoneNumberId: phoneNumberId || null,
      conectadoAt: Timestamp.now(),
    })
    res.status(200).json({ ok: true })
  } catch (err) {
    if (err instanceof ConnectError) {
      res.status(err.status).json({ error: err.message })
      return
    }
    console.error('Erro ao conectar o WhatsApp:', err)
    res.status(500).json({ error: 'Não foi possível conectar. Tente de novo.' })
  }
}
