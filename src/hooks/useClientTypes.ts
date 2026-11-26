import { useState, useEffect, useCallback } from 'react'
import { FALLBACK_CLIENT_TYPE, cleanClientType, getClientTypes, saveClientTypes } from '../services/firebase/clientTypes'

export function useClientTypes() {
  const [types, setTypes] = useState<string[]>([])
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    getClientTypes().then(setTypes)
  }, [])

  const save = useCallback(async (newTypes: string[]) => {
    setError(null)
    try {
      setTypes(await saveClientTypes(newTypes))
    } catch (err: any) {
      setError(err.message || 'Erro ao salvar tipos de cliente')
      throw err
    }
  }, [])

  const addType = useCallback(async (newType: string) => {
    const cleaned = cleanClientType(newType)
    if (!cleaned) return
    if (types.includes(cleaned)) {
      setError('Esse tipo já existe')
      return
    }
    await save([...types, cleaned])
  }, [types, save])

  const removeType = useCallback(async (typeToRemove: string) => {
    const updated = types.filter((t) => t !== typeToRemove)
    if (updated.length === 0) {
      setError('Precisa ter pelo menos um tipo de cliente')
      return
    }
    await save(updated)
  }, [types, save])

  const renameType = useCallback(async (oldType: string, newType: string) => {
    const cleaned = cleanClientType(newType)
    if (!cleaned || cleaned === oldType) return
    if (types.includes(cleaned)) {
      setError('Esse tipo já existe')
      return
    }
    await save(types.map((t) => (t === oldType ? cleaned : t)))
  }, [types, save])

  return {
    types,
    error,
    addType,
    removeType,
    renameType,
    defaultType: types[0] || FALLBACK_CLIENT_TYPE,
  }
}
