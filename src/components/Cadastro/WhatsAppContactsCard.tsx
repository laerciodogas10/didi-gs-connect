import { useEffect, useMemo, useState } from 'react'
import {
  WhatsAppContact,
  setContactStatus,
  subscribePendingContacts,
  suggestedAddress,
} from '../../services/firebase/whatsapp'
import { Client } from '../../domain/client'
import { cleanPhoneNumber, formatPhoneNumber, formatDate, formatTime } from '../../utils/formatters'
import Button from '../common/Button'
import './WhatsAppContactsCard.css'

/** DDD + últimos 8 dígitos: o mesmo número com ou sem o 9 da frente */
function phoneKey(phone: string): string {
  const digits = cleanPhoneNumber(phone)
  return digits.length >= 10 ? digits.slice(0, 2) + digits.slice(-8) : ''
}

interface Props {
  clients: Client[]
  /** Preenche o formulário de cadastro com a sugestão */
  onUse: (contact: WhatsAppContact) => void
}

/** Números novos que escreveram no WhatsApp do gás, esperando cadastro */
export default function WhatsAppContactsCard({ clients, onUse }: Props) {
  const [contacts, setContacts] = useState<WhatsAppContact[]>([])
  const [open, setOpen] = useState<string | null>(null)
  const [busy, setBusy] = useState<string | null>(null)

  useEffect(
    () =>
      subscribePendingContacts(setContacts, (err) => {
        console.error('Erro ao ler contatos do WhatsApp:', err)
      }),
    []
  )

  // Quem foi cadastrado por outro caminho sai da lista sozinho
  const clientKeys = useMemo(() => new Set(clients.map((c) => phoneKey(c.telefone)).filter(Boolean)), [clients])
  const pending = contacts.filter((c) => !clientKeys.has(phoneKey(c.telefone)))
  useEffect(() => {
    contacts
      .filter((c) => clientKeys.has(phoneKey(c.telefone)))
      .forEach((c) => setContactStatus(c.id, 'CADASTRADO').catch(() => {}))
  }, [contacts, clientKeys])

  if (pending.length === 0) return null

  const ignore = async (contact: WhatsAppContact) => {
    if (!confirm(`Ignorar ${formatPhoneNumber(contact.telefone)}? Ele não volta para esta lista.`)) return
    setBusy(contact.id)
    try {
      await setContactStatus(contact.id, 'IGNORADO')
    } catch {
      alert('❌ Não foi possível salvar. Verifique a internet.')
    } finally {
      setBusy(null)
    }
  }

  return (
    <div className="wa-contacts">
      <div className="wa-contacts-title">
        <i className="fa-brands fa-whatsapp"></i> Contatos novos do WhatsApp ({pending.length})
      </div>

      {pending.map((contact) => {
        const s = contact.sugestao
        const nome = s?.nome || contact.nomePerfil || 'Sem nome'
        const endereco = suggestedAddress(contact)
        const last = contact.ultimaMensagemAt?.toDate()
        return (
          <div key={contact.id} className="wa-contact">
            <div className="wa-contact-top">
              <strong>{nome}</strong>
              {last && <span className="wa-contact-when">{formatDate(last)} {formatTime(last)}</span>}
            </div>
            <div className="wa-contact-line">📞 {formatPhoneNumber(contact.telefone)}</div>
            {endereco && <div className="wa-contact-line">📍 {endereco}</div>}
            {s?.resumo && <div className="wa-contact-line wa-contact-summary">{s.resumo}</div>}
            {s && !s.ehCliente && (
              <div className="wa-contact-warning">Pode não ser cliente (fornecedor, conhecido...)</div>
            )}

            <button
              type="button"
              className="wa-contact-toggle"
              onClick={() => setOpen(open === contact.id ? null : contact.id)}
            >
              {open === contact.id ? 'Esconder conversa' : `Ver conversa (${contact.mensagens.length})`}
            </button>
            {open === contact.id && (
              <div className="wa-conversation">
                {contact.mensagens.map((m) => (
                  <div key={m.id} className={`wa-message wa-message-${m.direcao === 'SAIDA' ? 'out' : 'in'}`}>
                    {m.texto}
                  </div>
                ))}
              </div>
            )}

            <div className="grid-2">
              <Button variant="primary" fullWidth disabled={busy === contact.id} onClick={() => onUse(contact)}>
                <i className="fa-solid fa-user-plus"></i> CADASTRAR
              </Button>
              <Button variant="secondary" fullWidth loading={busy === contact.id} onClick={() => ignore(contact)}>
                IGNORAR
              </Button>
            </div>
          </div>
        )
      })}
    </div>
  )
}
