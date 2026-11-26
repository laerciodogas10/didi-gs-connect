import { Timestamp } from 'firebase/firestore'

export interface Product {
  id?: string
  nome: string
  preco: number
  custo: number
  /** Cor do botão na tela de vendas (um dos PRODUCT_COLORS) */
  cor: string
  ativo: boolean
  createdAt?: Timestamp | Date
  updatedAt?: Timestamp | Date
}

export type NewProduct = Omit<Product, 'id' | 'createdAt' | 'updatedAt'>

export const PRODUCT_COLORS = [
  { value: 'Verde', label: 'Verde' },
  { value: 'Laranja', label: 'Laranja' },
  { value: 'Azul', label: 'Azul' },
  { value: 'Roxo', label: 'Roxo' },
  { value: 'Agua', label: 'Azul Água' },
]

export const DEFAULT_PRODUCT_COLOR = PRODUCT_COLORS[0].value

export function productColorClass(cor: string | undefined): string {
  return `bg-${(cor || DEFAULT_PRODUCT_COLOR).trim()}`
}
