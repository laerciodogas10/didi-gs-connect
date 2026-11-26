import { orderBy } from 'firebase/firestore'
import { getDocuments, addDocument, updateDocument, deleteDocument } from './firestore'
import { Client, NewClient, findClientByName, matchesClientSearch, principalAddress } from '../../domain/client'
import { cleanPhoneNumber } from '../../utils/formatters'
import { notifyNewClient } from '../google'

const COLLECTION = 'clients'

// A busca roda a cada digitação: os clientes ficam em memória por 5 minutos
// e toda escrita por este módulo limpa o cache.
const CACHE_TTL = 5 * 60 * 1000
let cache: { clients: Client[]; at: number } | null = null

function invalidateCache() {
  cache = null
}

/** Todos os clientes, em ordem alfabética */
export async function getClients(): Promise<Client[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL) return cache.clients
  const clients = await getDocuments<Client>(COLLECTION, [orderBy('nome', 'asc')])
  cache = { clients, at: Date.now() }
  return clients
}

export const MIN_SEARCH_LENGTH = 3
const MAX_SEARCH_RESULTS = 20

/** Busca por parte do nome ou do telefone */
export async function searchClients(term: string): Promise<Client[]> {
  if (term.trim().length < MIN_SEARCH_LENGTH) return []
  const clients = await getClients()
  return clients.filter((client) => matchesClientSearch(client, term)).slice(0, MAX_SEARCH_RESULTS)
}

export async function getClientByName(nome: string): Promise<Client | undefined> {
  return findClientByName(await getClients(), nome)
}

export async function createClient(data: NewClient): Promise<string> {
  const client: NewClient = {
    ...data,
    telefone: cleanPhoneNumber(data.telefone),
    enderecos: data.enderecos || (data.endereco ? [principalAddress(data.endereco)] : undefined),
  }

  const id = await addDocument<Client>(COLLECTION, client)
  invalidateCache()
  notifyNewClient(client)
  return id
}

export async function updateClient(id: string, data: Partial<NewClient>): Promise<void> {
  await updateDocument<Client>(COLLECTION, id, {
    ...data,
    ...(data.telefone ? { telefone: cleanPhoneNumber(data.telefone) } : {}),
  })
  invalidateCache()
}

export async function deleteClient(id: string): Promise<void> {
  await deleteDocument(COLLECTION, id)
  invalidateCache()
}
