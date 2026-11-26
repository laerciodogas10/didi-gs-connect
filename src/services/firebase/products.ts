import { where, orderBy } from 'firebase/firestore'
import { getDocuments, addDocument, updateDocument } from './firestore'
import { Product, NewProduct } from '../../domain/product'

const COLLECTION = 'products'

/** Produtos que aparecem na tela de vendas */
export async function getProducts(): Promise<Product[]> {
  try {
    return await getDocuments<Product>(COLLECTION, [where('ativo', '==', true), orderBy('nome', 'asc')])
  } catch (error: any) {
    // Projeto Firebase sem o índice composto (ativo, nome): filtra aqui mesmo
    if (!error.message?.toLowerCase().includes('index')) throw error
    const products = await getAllProducts()
    return products.filter((product) => product.ativo !== false)
  }
}

/** Inclui os produtos retirados da tela de vendas */
export async function getAllProducts(): Promise<Product[]> {
  return getDocuments<Product>(COLLECTION, [orderBy('nome', 'asc')])
}

export async function createProduct(data: NewProduct): Promise<string> {
  return addDocument<Product>(COLLECTION, data)
}

export async function updateProduct(id: string, data: Partial<NewProduct>): Promise<void> {
  return updateDocument<Product>(COLLECTION, id, data)
}

/** O produto sai da tela de vendas, mas continua no histórico */
export async function deleteProduct(id: string): Promise<void> {
  return updateProduct(id, { ativo: false })
}
