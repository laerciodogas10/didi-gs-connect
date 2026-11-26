import { useState, useEffect } from 'react'
import { OfflineState, subscribeOffline, syncPending } from '../services/offline/sync'

export function useOffline() {
  const [state, setState] = useState<OfflineState>({ pendingCount: 0, isSyncing: false })

  useEffect(() => subscribeOffline(setState), [])

  const syncNow = async () => {
    if (!navigator.onLine) {
      alert('⚠️ Sem conexão. Conecte-se para sincronizar.')
      return
    }
    try {
      const results = await syncPending()
      if (results.salesSynced > 0 || results.cancelsSynced > 0) {
        alert(`✅ Sincronizado: ${results.salesSynced} vendas e ${results.cancelsSynced} cancelamentos`)
      } else {
        alert('✅ Nada para sincronizar')
      }
    } catch (error) {
      console.error('Error syncing:', error)
      alert('❌ Erro ao sincronizar. Tente novamente.')
    }
  }

  return { ...state, syncNow }
}
