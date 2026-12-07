import { useState, useEffect } from 'react'
import { MIN_SEARCH_LENGTH, createClient, updateClient, deleteClient } from '../services/firebase/clients'
import { useClients } from '../hooks/useClients'
import { useClientSearch } from '../hooks/useClientSearch'
import { cleanPhoneNumber, formatPhoneNumber, normalizeNameOrPhone, parseBirthDate } from '../utils/formatters'
import { readClipboard } from '../utils/clipboard'
import { Client, ClientAddress, NewClient, clientAddresses, defaultAddress, principalAddress } from '../domain/client'
import Card from '../components/common/Card'
import Input from '../components/common/Input'
import Button from '../components/common/Button'
import ClientTypeSelect from '../components/common/ClientTypeSelect'
import WhatsAppContactsCard from '../components/Cadastro/WhatsAppContactsCard'
import { WhatsAppContact, setContactStatus, suggestedAddress } from '../services/firebase/whatsapp'
import './CadastroPage.css'

function isValidName(name: string): boolean {
  return name.trim().length >= 2
}

function isValidPhone(phone: string): boolean {
  const digits = cleanPhoneNumber(phone)
  return digits.length >= 10 && digits.length <= 11
}

export default function CadastroPage() {
  const { clients, loadClients } = useClients()
  const [searchTerm, setSearchTerm] = useState('')
  const { results: searchResults, exactMatch, isSearching, clear: clearSearch } = useClientSearch(searchTerm)
  const [selectedClient, setSelectedClient] = useState<Client | null>(null)

  const [nome, setNome] = useState('')
  const [telefone, setTelefone] = useState('')
  const [endereco, setEndereco] = useState('')
  const [tipo, setTipo] = useState('')
  const [nascimento, setNascimento] = useState('')
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [addresses, setAddresses] = useState<ClientAddress[]>([])
  /** Contato do WhatsApp que está sendo cadastrado agora */
  const [whatsappContactId, setWhatsappContactId] = useState<string | null>(null)

  const resetForm = () => {
    setNome('')
    setTelefone('')
    setEndereco('')
    setNascimento('')
    setTipo('')
    setSelectedClient(null)
    setAddresses([])
    setWhatsappContactId(null)
  }

  const handleSelectClient = (client: Client) => {
    const list = clientAddresses(client)
    setSelectedClient(client)
    setNome(client.nome || '')
    setTelefone(client.telefone || '')
    setEndereco(client.endereco || defaultAddress(list)?.endereco || '')
    setTipo(client.tipo || '')
    setNascimento(parseBirthDate(client.nascimento))
    setAddresses(list)
    setSearchTerm('')
    clearSearch()
  }

  // Digitou o nome ou o telefone exato de um cliente: abre direto para editar
  useEffect(() => {
    if (exactMatch) handleSelectClient(exactMatch)
  }, [exactMatch])

  const handleUseWhatsAppContact = (contact: WhatsAppContact) => {
    setSearchTerm('')
    clearSearch()
    resetForm()
    const enderecoSugerido = suggestedAddress(contact)
    setNome(contact.sugestao?.nome || contact.nomePerfil || '')
    setTelefone(contact.telefone)
    setEndereco(enderecoSugerido)
    if (enderecoSugerido && contact.localizacao) {
      setAddresses([{ ...principalAddress(enderecoSugerido), ...contact.localizacao }])
    }
    setWhatsappContactId(contact.id)
    document.getElementById('cadastro-form')?.scrollIntoView({ behavior: 'smooth' })
  }

  const handleSearchChange = (value: string) => {
    setSearchTerm(value)
    if (value.trim().length < MIN_SEARCH_LENGTH) resetForm()
  }

  const handleClearForm = () => {
    setSearchTerm('')
    resetForm()
  }

  const handleSubmit = async () => {
    if (!isValidName(nome)) {
      alert('Nome é obrigatório (mínimo 2 caracteres)')
      return
    }
    if (!isValidPhone(telefone)) {
      alert('Telefone inválido')
      return
    }
    if (addresses.length === 0 && !endereco.trim()) {
      alert('Adicione pelo menos um endereço ou preencha o campo de endereço')
      return
    }

    setIsSubmitting(true)
    try {
      const enderecoTexto = endereco.trim()
      // O campo de texto edita o endereço principal da lista
      const mainIndex = addresses.indexOf(defaultAddress(addresses)!)
      const enderecos = addresses.length > 0
        ? addresses.map((address, index) =>
            index === mainIndex && enderecoTexto ? { ...address, endereco: enderecoTexto } : address)
        : enderecoTexto ? [principalAddress(enderecoTexto)] : undefined

      const clientData: NewClient = {
        nome: nome.trim(),
        telefone: cleanPhoneNumber(telefone),
        tipo,
        nascimento: nascimento || undefined,
        ...(enderecoTexto ? { endereco: enderecoTexto } : {}),
        enderecos,
      }

      if (selectedClient?.id) {
        await updateClient(selectedClient.id, clientData)
        alert('✅ Cadastro de ' + nome + ' atualizado!')
      } else {
        await createClient(clientData)
        if (whatsappContactId) {
          await setContactStatus(whatsappContactId, 'CADASTRADO').catch((err) =>
            console.error('Erro ao atualizar contato do WhatsApp:', err))
        }
        alert('✅ Cliente ' + nome + ' cadastrado com sucesso!')
      }

      resetForm()
      loadClients()
    } catch (error: any) {
      console.error('Error saving client:', error)
      alert('❌ Erro ao salvar cliente: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDelete = async () => {
    if (!selectedClient?.id) {
      alert('Selecione um cliente para excluir.')
      return
    }
    if (!confirm('Tem certeza que deseja EXCLUIR o cadastro de ' + selectedClient.nome + '?')) return

    setIsSubmitting(true)
    try {
      await deleteClient(selectedClient.id)
      alert('🗑️ Cadastro excluído com sucesso!')
      resetForm()
      loadClients()
    } catch (error: any) {
      console.error('Error deleting client:', error)
      alert('❌ Erro ao excluir cliente: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setIsSubmitting(false)
    }
  }

  return (
    <div className="container cadastro-page">
      <Card>
        <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '20px', borderBottom: '1px solid var(--gray-border)', paddingBottom: '10px' }}>
          Cadastro de Cliente
        </h2>

        <WhatsAppContactsCard clients={clients} onUse={handleUseWhatsAppContact} />

        <div className="client-count-summary">
          <div>
            <div className="client-count-label">Clientes cadastrados</div>
            <div className="client-count-value">{clients.length}</div>
          </div>
          <i className="fa-solid fa-users" aria-hidden="true"></i>
        </div>

        <div style={{ marginBottom: '12px', borderBottom: '1px solid var(--gray-border)', paddingBottom: '12px' }}>
          <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
            <label className="label-title">Buscar para Editar</label>
            <Button
              variant="secondary"
              onClick={handleClearForm}
              style={{ fontSize: '11px', padding: '4px 10px' }}
            >
              LIMPAR
            </Button>
          </div>
          <div className="cadastro-search-field">
            <Input
              placeholder="Nome ou telefone..."
              value={searchTerm}
              onChange={(e) => handleSearchChange(e.target.value)}
              className="client-search-input"
              inputMode="search"
              autoComplete="off"
            />
            <button
              type="button"
              className="cadastro-paste-button"
              onClick={async () => {
                const text = await readClipboard()
                if (text) handleSearchChange(text)
              }}
              aria-label="Colar nome ou telefone do cliente"
            >
              <i className="fa-solid fa-paste"></i> COLAR
            </button>
          </div>
          {isSearching && (
            <div style={{ position: 'absolute', right: '12px', top: '14px', color: 'var(--primary)' }}>
              <i className="fa-solid fa-circle-notch fa-spin"></i>
            </div>
          )}

          {searchResults.length > 0 && !exactMatch && (
            <div className="lista-selecao">
              {searchResults.map((client, index) => (
                <div
                  key={client.id || index}
                  className="item-selecao"
                  onClick={() => handleSelectClient(client)}
                >
                  <strong>{client.nome}</strong>
                  <span>
                    {formatPhoneNumber(client.telefone)} • {client.endereco}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>

        <div id="cadastro-form" />
        {whatsappContactId && (
          <div className="cadastro-whatsapp-hint">
            <i className="fa-brands fa-whatsapp"></i> Confira os dados que vieram do WhatsApp e toque em SALVAR.
          </div>
        )}

        <Input
          label="Nome Completo"
          placeholder="Ex: João Silva"
          value={nome}
          onChange={(e) => setNome(e.target.value)}
          required
        />

        <div className="cadastro-phone-field">
          <Input
            label="Telefone"
            placeholder="81999999999"
            value={telefone}
            onChange={(e) => setTelefone(normalizeNameOrPhone(e.target.value))}
            required
            className="phone-input"
          />
          <button
            type="button"
            className="cadastro-paste-phone-button"
            onClick={async () => {
              const text = await readClipboard()
              if (text) setTelefone(cleanPhoneNumber(text))
            }}
            aria-label="Colar número de telefone"
          >
            <i className="fa-solid fa-paste"></i> COLAR
          </button>
        </div>

        <div style={{ marginBottom: '12px' }}>
          <label className="label-title">Tipo de Cliente</label>
          <ClientTypeSelect value={tipo} onChange={setTipo} />
        </div>

        <Input
          type="date"
          label="Data de Nascimento"
          value={nascimento}
          onChange={(e) => setNascimento(e.target.value)}
        />

        <Input
          label="Endereço (Rua, Nº e Bairro) *"
          placeholder="Ex: Rua das Flores, 123, Centro"
          value={endereco}
          onChange={(e) => setEndereco(e.target.value)}
          required
        />

        <div className="grid-2">
          <Button variant="primary" fullWidth loading={isSubmitting} onClick={handleSubmit}>
            <i className="fa-solid fa-save"></i> SALVAR
          </Button>
          <Button
            variant="danger"
            fullWidth
            disabled={!selectedClient || isSubmitting}
            onClick={handleDelete}
          >
            <i className="fa-solid fa-trash"></i> EXCLUIR
          </Button>
        </div>
      </Card>
    </div>
  )
}
