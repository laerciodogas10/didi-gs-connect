import { openDB, DBSchema, IDBPDatabase } from 'idb'
import { FiadoReminder, NewSale } from '../../domain/sale'

export interface PendingSale {
  id: string
  data: NewSale
  lembrete?: FiadoReminder
  timestamp: number
}

export interface PendingCancel {
  id: string
  saleId: string
  timestamp: number
}

interface DidiGasDB extends DBSchema {
  pendingSales: { key: string; value: PendingSale }
  pendingCancels: { key: string; value: PendingCancel }
  cache: { key: string; value: { key: string; data: unknown; timestamp: number; expiresAt: number } }
}

let dbPromise: Promise<IDBPDatabase<DidiGasDB>> | null = null

function getDB(): Promise<IDBPDatabase<DidiGasDB>> {
  dbPromise ??= openDB<DidiGasDB>('didi-gas-db', 1, {
    upgrade(db) {
      for (const store of ['pendingSales', 'pendingCancels'] as const) {
        if (!db.objectStoreNames.contains(store)) db.createObjectStore(store, { keyPath: 'id' })
      }
      if (!db.objectStoreNames.contains('cache')) db.createObjectStore('cache', { keyPath: 'key' })
    },
  })
  return dbPromise
}

const newId = (prefix: string) => `${prefix}_${Date.now()}_${Math.random().toString(36).slice(2, 11)}`

export async function savePendingSale(data: NewSale, lembrete?: FiadoReminder): Promise<void> {
  await (await getDB()).put('pendingSales', { id: newId('sale'), data, lembrete, timestamp: Date.now() })
}

export async function getPendingSales(): Promise<PendingSale[]> {
  return (await getDB()).getAll('pendingSales')
}

export async function removePendingSale(id: string): Promise<void> {
  await (await getDB()).delete('pendingSales', id)
}

export async function savePendingCancel(saleId: string): Promise<void> {
  await (await getDB()).put('pendingCancels', { id: newId('cancel'), saleId, timestamp: Date.now() })
}

export async function getPendingCancels(): Promise<PendingCancel[]> {
  return (await getDB()).getAll('pendingCancels')
}

export async function removePendingCancel(id: string): Promise<void> {
  await (await getDB()).delete('pendingCancels', id)
}

export async function getPendingCount(): Promise<number> {
  const db = await getDB()
  return (await db.count('pendingSales')) + (await db.count('pendingCancels'))
}

/** Cópia local para a tela abrir na hora, antes de o Firebase responder */
export async function setCache(key: string, data: unknown, ttl: number): Promise<void> {
  const now = Date.now()
  await (await getDB()).put('cache', { key, data, timestamp: now, expiresAt: now + ttl })
}

export async function getCache<T>(key: string): Promise<T | null> {
  const db = await getDB()
  const cached = await db.get('cache', key)
  if (!cached) return null
  if (Date.now() > cached.expiresAt) {
    await db.delete('cache', key)
    return null
  }
  return cached.data as T
}
