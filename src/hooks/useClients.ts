import { useState, useEffect, useCallback } from 'react'
import { getClients } from '../services/firebase/clients'
import { Client } from '../domain/client'
import { getCache, setCache } from '../services/offline/storage'

const CACHE_KEY = 'clients'
const CACHE_TTL = 5 * 60 * 1000

export function useClients() {
  const [clients, setClients] = useState<Client[]>([])

  const loadClients = useCallback(async () => {
    try {
      const cached = await getCache<Client[]>(CACHE_KEY)
      if (cached) setClients(cached)

      const data = await getClients()
      setClients(data)
      await setCache(CACHE_KEY, data, CACHE_TTL)
    } catch (err) {
      console.error('Error loading clients:', err)
    }
  }, [])

  useEffect(() => {
    loadClients()
  }, [loadClients])

  return { clients, loadClients }
}
