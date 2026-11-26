import { Timestamp } from 'firebase/firestore'
import { cleanPhoneNumber } from '../utils/formatters'

export interface ClientAddress {
  id?: string
  nome: string // Ex: "Casa", "Trabalho", "Filial 1"
  endereco: string
  latitude?: number
  longitude?: number
  isDefault?: boolean
}

export interface Client {
  id?: string
  nome: string
  telefone: string
  nascimento?: string // YYYY-MM-DD
  /** Endereço principal em texto; clientes antigos só têm este campo */
  endereco?: string
  enderecos?: ClientAddress[]
  tipo: string
  createdAt?: Timestamp | Date
  updatedAt?: Timestamp | Date
}

export type NewClient = Omit<Client, 'id' | 'createdAt' | 'updatedAt'>

export function principalAddress(endereco: string): ClientAddress {
  return { nome: 'Principal', endereco, isDefault: true }
}

/** Endereços do cliente, incluindo o endereço em texto dos clientes antigos */
export function clientAddresses(client: Client): ClientAddress[] {
  if (client.enderecos && client.enderecos.length > 0) return client.enderecos
  return client.endereco ? [principalAddress(client.endereco)] : []
}

export function defaultAddress(addresses: ClientAddress[]): ClientAddress | undefined {
  return addresses.find((address) => address.isDefault) || addresses[0]
}

function sameName(a: string, b: string): boolean {
  return a.trim().toUpperCase() === b.trim().toUpperCase()
}

/** O termo digitado é exatamente o nome do cliente, ou o telefone dele (8+ dígitos) */
export function matchesClientExactly(client: Pick<Client, 'nome' | 'telefone'>, term: string): boolean {
  const phone = cleanPhoneNumber(term)
  return (
    sameName(client.nome, term) ||
    (phone.length >= 8 && cleanPhoneNumber(client.telefone) === phone)
  )
}

/** Busca por parte do nome, ou por parte do telefone (8+ dígitos) */
export function matchesClientSearch(client: Pick<Client, 'nome' | 'telefone'>, term: string): boolean {
  const phone = cleanPhoneNumber(term)
  const clientPhone = cleanPhoneNumber(client.telefone)
  return (
    client.nome.toUpperCase().includes(term.toUpperCase().trim()) ||
    (phone.length >= 8 && clientPhone.length > 0 &&
      (clientPhone.includes(phone) || phone.includes(clientPhone)))
  )
}

export function findClientByName<T extends Pick<Client, 'nome'>>(clients: T[], nome: string): T | undefined {
  return clients.find((client) => sameName(client.nome, nome))
}

/** Chave usada para não importar o mesmo cliente duas vezes */
export function clientIdentityKey(client: Pick<Client, 'nome' | 'telefone'>): string {
  return `${client.nome.trim().toUpperCase()}_${cleanPhoneNumber(client.telefone)}`
}

// ==========================================================================
// Aniversários
// ==========================================================================

/**
 * O link de pedidos só pergunta dia e mês: esses clientes ficam com este ano
 * em nascimento. Só dia e mês importam para os aniversários.
 */
export const UNKNOWN_BIRTH_YEAR = '1900'

export interface UpcomingBirthday {
  client: Client
  /** 0 = hoje */
  daysAway: number
}

/** Aniversariantes de hoje até daqui a `days` dias, os mais próximos primeiro */
export function upcomingBirthdays(clients: Client[], today: Date, days: number): UpcomingBirthday[] {
  const start = new Date(today.getFullYear(), today.getMonth(), today.getDate())
  const result: UpcomingBirthday[] = []
  for (const client of clients) {
    const match = (client.nascimento || '').match(/^\d{4}-(\d{2})-(\d{2})$/)
    if (!match) continue
    const month = Number(match[1]) - 1
    const day = Number(match[2])
    let next = new Date(start.getFullYear(), month, day)
    if (next < start) next = new Date(start.getFullYear() + 1, month, day)
    const daysAway = Math.round((next.getTime() - start.getTime()) / 86400000)
    if (daysAway <= days) result.push({ client, daysAway })
  }
  return result.sort((a, b) => a.daysAway - b.daysAway || a.client.nome.localeCompare(b.client.nome))
}

export function birthdayMessage(nome: string): string {
  const firstName = nome.trim().split(' ')[0]
  return `Parabéns, ${firstName}! 🎉🎂\nA família Didi Gás deseja um feliz aniversário, muita saúde e alegria! 🔥`
}
