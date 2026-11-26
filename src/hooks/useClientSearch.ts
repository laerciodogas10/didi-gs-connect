import { useState, useEffect } from 'react'
import { MIN_SEARCH_LENGTH, searchClients } from '../services/firebase/clients'
import { Client, matchesClientExactly } from '../domain/client'

const DEBOUNCE_MS = 300

/** Resultados da busca de clientes para o termo digitado, e o cliente que bate exatamente */
export function useClientSearch(term: string) {
  const [results, setResults] = useState<Client[]>([])
  const [isSearching, setIsSearching] = useState(false)

  useEffect(() => {
    if (term.trim().length < MIN_SEARCH_LENGTH) {
      setResults([])
      setIsSearching(false)
      return
    }
    let cancelled = false
    setIsSearching(true)
    const timeoutId = setTimeout(async () => {
      try {
        const found = await searchClients(term)
        if (!cancelled) setResults(found)
      } catch (error) {
        console.error('Error searching clients:', error)
      } finally {
        if (!cancelled) setIsSearching(false)
      }
    }, DEBOUNCE_MS)
    return () => {
      cancelled = true
      clearTimeout(timeoutId)
    }
  }, [term])

  const exactMatch = results.find((client) => matchesClientExactly(client, term))
  return { results, exactMatch, isSearching, clear: () => setResults([]) }
}
