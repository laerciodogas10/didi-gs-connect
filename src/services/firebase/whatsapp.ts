import { collection, doc, getDoc, onSnapshot, query, Timestamp, where } from 'firebase/firestore'
import { auth, db } from './config'
import { updateDocument } from './firestore'

// Contatos novos do WhatsApp: quem cria é a função api/whatsapp.js quando um
// número que não é cliente manda mensagem. O app só lê, cadastra ou ignora.

const COLLECTION = 'whatsappContatos'

export type WhatsAppContactStatus = 'PENDENTE' | 'CADASTRADO' | 'IGNORADO'

export interface WhatsAppMessage {
  id: string
  direcao: 'ENTRADA' | 'SAIDA'
  texto: string
  at: Timestamp
}

export interface WhatsAppSuggestion {
  nome: string
  endereco: string
  referencia: string
  ehCliente: boolean
  resumo: string
}

export interface WhatsAppContact {
  id: string
  telefone: string
  nomePerfil: string
  status: WhatsAppContactStatus
  mensagens: WhatsAppMessage[]
  sugestao: WhatsAppSuggestion | null
  localizacao: { latitude: number; longitude: number } | null
  ultimaMensagemAt?: Timestamp
}

/** Contatos esperando revisão, os mais recentes primeiro. Devolve a função que para de ouvir. */
export function subscribePendingContacts(
  onChange: (contacts: WhatsAppContact[]) => void,
  onError: (error: Error) => void
): () => void {
  return onSnapshot(
    query(collection(db, COLLECTION), where('status', '==', 'PENDENTE')),
    (snap) => {
      const contacts = snap.docs.map((d) => ({ ...(d.data() as Omit<WhatsAppContact, 'id'>), id: d.id }))
      contacts.sort((a, b) => (b.ultimaMensagemAt?.toMillis() ?? 0) - (a.ultimaMensagemAt?.toMillis() ?? 0))
      onChange(contacts)
    },
    onError
  )
}

export async function setContactStatus(id: string, status: Exclude<WhatsAppContactStatus, 'PENDENTE'>) {
  await updateDocument<WhatsAppContact>(COLLECTION, id, { status })
}

/** Endereço sugerido, com o ponto de referência junto, como o link de pedidos grava */
export function suggestedAddress(contact: WhatsAppContact): string {
  const s = contact.sugestao
  if (!s?.endereco) return ''
  return s.referencia ? `${s.endereco} (Ref: ${s.referencia})` : s.endereco
}

// ==========================================================================
// Conexão com a Meta
// ==========================================================================

export interface WhatsAppConnection {
  wabaId: string
  phoneNumberId: string | null
  conectadoAt: Timestamp
}

export async function getWhatsAppConnection(): Promise<WhatsAppConnection | null> {
  const snap = await getDoc(doc(db, 'whatsappConfig', 'conta'))
  return snap.exists() ? (snap.data() as WhatsAppConnection) : null
}

export async function finishWhatsAppConnection(data: {
  code: string
  wabaId: string
  phoneNumberId?: string
}): Promise<void> {
  const token = await auth.currentUser?.getIdToken()
  if (!token) throw new Error('Entre no app para conectar.')
  const response = await fetch('/api/whatsapp-conectar', {
    method: 'POST',
    headers: { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` },
    body: JSON.stringify(data),
  })
  if (!response.ok) {
    const body = await response.json().catch(() => ({}))
    throw new Error(body.error || 'Não foi possível conectar.')
  }
}
