import { doc, getDoc, setDoc } from 'firebase/firestore'
import { db } from './config'

const DOC_PATH = 'settings/clientTypes'

/** Usados enquanto o documento não existe no Firebase */
const DEFAULT_TYPES = [
  'CASA',
  'LANCHONETE',
  'RESTAURANTE',
  'PADARIA',
  'DOCERIA',
  'MERCADINHO',
  'PIZZARIA',
  'CASA DE BOLO',
  'GRANJA',
  'OUTROS',
]

/** Tipo usado quando nenhum foi informado (planilha, lista ainda carregando) */
export const FALLBACK_CLIENT_TYPE = DEFAULT_TYPES[0]

const CACHE_TTL = 10 * 60 * 1000
let cache: { types: string[]; at: number } | null = null

function remember(types: string[]): string[] {
  cache = { types, at: Date.now() }
  return types
}

export function cleanClientType(type: string): string {
  return type.trim().toUpperCase()
}

export async function getClientTypes(): Promise<string[]> {
  if (cache && Date.now() - cache.at < CACHE_TTL) return cache.types

  try {
    const snap = await getDoc(doc(db, DOC_PATH))
    if (snap.exists()) {
      const types = snap.data().types
      return remember(Array.isArray(types) ? types : DEFAULT_TYPES)
    }
    await setDoc(doc(db, DOC_PATH), { types: DEFAULT_TYPES })
    return remember(DEFAULT_TYPES)
  } catch (error) {
    // Sem conexão a tela de venda ainda precisa de uma lista de tipos
    console.error('Erro ao carregar tipos de cliente:', error)
    return cache?.types || DEFAULT_TYPES
  }
}

/** Salva a lista (em maiúsculas, sem vazios nem repetidos) e devolve o que foi salvo */
export async function saveClientTypes(types: string[]): Promise<string[]> {
  const cleaned = [...new Set(types.map(cleanClientType).filter((t) => t.length > 0))]
  await setDoc(doc(db, DOC_PATH), { types: cleaned })
  return remember(cleaned)
}
