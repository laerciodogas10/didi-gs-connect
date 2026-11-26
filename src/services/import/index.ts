import { createClient, getClients } from '../firebase/clients'
import { createProduct, getAllProducts } from '../firebase/products'
import { createSale } from '../firebase/sales'
import { clientIdentityKey } from '../../domain/client'
import { ImportedSale, RowParser, clientRowParser, parseSheet, productRowParser, readWorkbook, saleRowParser } from './parsers'

export interface UploadResult {
  success: number
  skipped: number
  errors: string[]
}

interface Importer<T> {
  makeParser: (headers: string[]) => RowParser<T>
  /** Nome usado nas mensagens de erro de cada linha */
  describe: (row: T) => string
  /** Chaves do que já está no banco; linhas com a mesma chave são ignoradas */
  existingKeys?: () => Promise<string[]>
  keyOf?: (row: T) => string
  save: (row: T) => Promise<unknown>
}

export interface ImportSpec {
  tableName: string
  sheetName: string
  description: string
  importFile: (file: File) => Promise<UploadResult>
}

function spec<T>(info: Omit<ImportSpec, 'importFile'>, importer: Importer<T>): ImportSpec {
  return {
    ...info,
    async importFile(file) {
      const workbook = await readWorkbook(file)
      const sheet = workbook.Sheets[info.sheetName]
      if (!sheet) {
        return { success: 0, skipped: 0, errors: [`Planilha "${info.sheetName}" não encontrada no arquivo`] }
      }

      const parsed = parseSheet(sheet, importer.makeParser)
      const result: UploadResult = { success: 0, skipped: 0, errors: parsed.errors }
      if (parsed.data.length === 0) return result

      const seen = new Set(importer.existingKeys ? await importer.existingKeys() : [])
      for (const row of parsed.data) {
        const key = importer.keyOf?.(row)
        if (key !== undefined && seen.has(key)) {
          result.skipped++
          continue
        }
        try {
          await importer.save(row)
          if (key !== undefined) seen.add(key)
          result.success++
        } catch (error: any) {
          result.errors.push(`${importer.describe(row)}: ${error.message || 'Erro desconhecido'}`)
        }
      }
      return result
    },
  }
}

const productKey = (nome: string) => nome.trim().toUpperCase()

export const IMPORTS: ImportSpec[] = [
  spec(
    {
      tableName: 'Clientes',
      sheetName: 'Respostas ao formulário 1',
      description: 'Importe clientes do arquivo Excel. Campos: Nome, Telefone, Nascimento, Endereço, Tipo.',
    },
    {
      makeParser: clientRowParser,
      describe: (client) => `Cliente "${client.nome}"`,
      existingKeys: async () => (await getClients()).map(clientIdentityKey),
      keyOf: clientIdentityKey,
      save: createClient,
    }
  ),
  spec(
    {
      tableName: 'Produtos',
      sheetName: 'Produtos',
      description: 'Importe produtos do arquivo Excel. Campos: Nome, Preço, Custo, Cor.',
    },
    {
      makeParser: productRowParser,
      describe: (product) => `Produto "${product.nome}"`,
      existingKeys: async () => (await getAllProducts()).map((p) => productKey(p.nome)),
      keyOf: (product) => productKey(product.nome),
      save: createProduct,
    }
  ),
  spec<ImportedSale>(
    {
      tableName: 'Vendas',
      sheetName: 'Vendas_DidiGas',
      description: 'Importe vendas do arquivo Excel. Todos os campos da planilha serão importados.',
    },
    {
      makeParser: saleRowParser,
      describe: ({ sale }) => `Venda "${sale.clienteNome} - ${sale.items[0]?.produtoNome || 'N/A'}"`,
      save: ({ sale, createdAt }) => createSale(sale, { createdAt }),
    }
  ),
]
