import { useState, useEffect, useCallback } from 'react'
import { getProducts } from '../services/firebase/products'
import { Product } from '../domain/product'
import { getCache, setCache } from '../services/offline/storage'

const CACHE_KEY = 'products'
const CACHE_TTL = 30 * 60 * 1000

export function useProducts() {
  const [products, setProducts] = useState<Product[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)

  /** Depois de editar um produto o cache local está velho: use refresh = true */
  const loadProducts = useCallback(async (refresh = false) => {
    setError(null)
    const cached = refresh ? null : await getCache<Product[]>(CACHE_KEY).catch(() => null)
    if (cached && cached.length > 0) {
      setProducts(cached)
      setIsLoading(false)
    }

    try {
      const data = await getProducts()
      setProducts(data)
      await setCache(CACHE_KEY, data, CACHE_TTL)
    } catch (err: any) {
      console.error('Error loading products:', err)
      setError(err.message || 'Erro ao carregar produtos')
    } finally {
      setIsLoading(false)
    }
  }, [])

  useEffect(() => {
    loadProducts()
  }, [loadProducts])

  return { products, isLoading, error, loadProducts }
}
