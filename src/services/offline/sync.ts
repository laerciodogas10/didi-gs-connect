import {
  getPendingSales,
  removePendingSale,
  getPendingCancels,
  removePendingCancel,
  getPendingCount,
  savePendingSale,
  savePendingCancel,
} from './storage'
import { createSale, cancelSale } from '../firebase/sales'
import { FiadoReminder, NewSale } from '../../domain/sale'

// Sem conexão, vendas e cancelamentos ficam guardados no aparelho e são
// enviados quando a internet volta (ou quando o usuário toca em sincronizar).

export interface OfflineState {
  pendingCount: number
  isSyncing: boolean
}

let state: OfflineState = { pendingCount: 0, isSyncing: false }
const listeners = new Set<(state: OfflineState) => void>()

function setState(patch: Partial<OfflineState>) {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener(state))
}

async function refreshPendingCount() {
  setState({ pendingCount: await getPendingCount() })
}

export function subscribeOffline(listener: (state: OfflineState) => void): () => void {
  listeners.add(listener)
  listener(state)
  refreshPendingCount().catch(console.error)
  return () => {
    listeners.delete(listener)
  }
}

/** 'queued' quando ficou guardada para enviar depois */
export async function submitSale(sale: NewSale, lembrete?: FiadoReminder): Promise<'saved' | 'queued'> {
  if (!navigator.onLine) {
    await savePendingSale(sale, lembrete)
    await refreshPendingCount()
    return 'queued'
  }
  await createSale(sale, { lembrete })
  return 'saved'
}

export async function submitCancel(saleId: string): Promise<'saved' | 'queued'> {
  if (!navigator.onLine) {
    await savePendingCancel(saleId)
    await refreshPendingCount()
    return 'queued'
  }
  await cancelSale(saleId)
  return 'saved'
}

export interface SyncResult {
  salesSynced: number
  cancelsSynced: number
  errors: number
}

async function runSync(): Promise<SyncResult> {
  const result: SyncResult = { salesSynced: 0, cancelsSynced: 0, errors: 0 }

  for (const pending of await getPendingSales()) {
    try {
      await createSale(pending.data, { lembrete: pending.lembrete, createdAt: new Date(pending.timestamp) })
      await removePendingSale(pending.id)
      result.salesSynced++
    } catch (error) {
      result.errors++
      console.error('Error syncing sale:', error)
    }
  }

  for (const pending of await getPendingCancels()) {
    try {
      await cancelSale(pending.saleId)
      await removePendingCancel(pending.id)
      result.cancelsSynced++
    } catch (error) {
      result.errors++
      console.error('Error syncing cancel:', error)
    }
  }
  return result
}

let running: Promise<SyncResult> | null = null

/** Uma sincronização por vez: chamadas durante uma em andamento recebem o mesmo resultado */
export function syncPending(): Promise<SyncResult> {
  running ??= (async () => {
    setState({ isSyncing: true })
    try {
      return await runSync()
    } finally {
      running = null
      setState({ isSyncing: false })
      await refreshPendingCount()
    }
  })()
  return running
}

window.addEventListener('online', () => {
  syncPending().catch((error) => console.error('Error in auto sync:', error))
})
