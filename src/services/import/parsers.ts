import * as XLSX from 'xlsx'
import { FALLBACK_CLIENT_TYPE } from '../firebase/clientTypes'
import { NewClient } from '../../domain/client'
import { NewProduct } from '../../domain/product'
import { NewSale, SaleStatus } from '../../domain/sale'
import { cleanPhoneNumber, excelSerialToDate, parseBirthDate, parseNumber, toDate } from '../../utils/formatters'

export interface ParseResult<T> {
  data: T[]
  errors: string[]
}

/** Devolve o registro, ou o motivo para recusar a linha */
export type RowParser<T> = (row: unknown[]) => T | string

export async function readWorkbook(file: File): Promise<XLSX.WorkBook> {
  const buffer = await file.arrayBuffer()
  try {
    return XLSX.read(new Uint8Array(buffer), { type: 'array' })
  } catch (error) {
    throw new Error('Erro ao ler arquivo Excel: ' + (error as Error).message)
  }
}

/** A primeira linha é o cabeçalho; as demais são passadas ao parser */
export function parseSheet<T>(sheet: XLSX.WorkSheet, makeParser: (headers: string[]) => RowParser<T>): ParseResult<T> {
  const rows = XLSX.utils.sheet_to_json<unknown[]>(sheet, { header: 1, defval: '' })
  const headers = (rows[0] || []).map((h) => String(h ?? '').trim())
  const parseRow = makeParser(headers)
  const result: ParseResult<T> = { data: [], errors: [] }

  rows.slice(1).forEach((row, index) => {
    const parsed = parseRow(row)
    if (typeof parsed === 'string') result.errors.push(`Linha ${index + 2}: ${parsed}`)
    else result.data.push(parsed)
  })
  return result
}

const text = (value: unknown) => String(value ?? '').trim()

/** Formulário do Google — colunas: B=Nome, C=Telefone, E=Nascimento, F=Endereço, I=Tipo */
export const clientRowParser = (): RowParser<NewClient> => (row) => {
  const nome = text(row[1])
  if (nome.length < 2) return 'Nome inválido ou vazio'

  const telefone = cleanPhoneNumber(text(row[2]))
  if (telefone.length < 8) return 'Telefone inválido'

  const endereco = text(row[5])
  const nascimento = parseBirthDate(row[4])
  return {
    nome,
    telefone,
    tipo: text(row[8]).toUpperCase() || FALLBACK_CLIENT_TYPE,
    ...(nascimento ? { nascimento } : {}),
    ...(endereco ? { endereco } : {}),
  }
}

/** Colunas: B=Nome, C=Preço, D=Custo, E=Cor */
export const productRowParser = (): RowParser<NewProduct> => (row) => {
  const nome = text(row[1])
  if (nome.length < 2) return 'Nome do produto inválido ou vazio'

  const preco = parseNumber(row[2])
  if (preco <= 0) return 'Preço inválido'

  return { nome, preco, custo: parseNumber(row[3]), cor: text(row[4]), ativo: true }
}

export interface ImportedSale {
  sale: NewSale
  createdAt?: Date
}

/**
 * Planilha antiga de vendas. As colunas são achadas pelo nome do cabeçalho:
 * "Data/Hora", "Cliente", "Telefone", "Produto", "Qtd", "Forma Pagto", "Valor Unit.",
 * "Total Venda", "Custo Total", "TIPO_CLIENTE", "Status", "Latitude", "Longitude"
 */
export const saleRowParser = (headers: string[]): RowParser<ImportedSale> => {
  const column = (...names: string[]) => {
    const index = headers.findIndex((h) => names.some((name) => h.toUpperCase().includes(name.toUpperCase())))
    return (row: unknown[]) => (index >= 0 ? row[index] : undefined)
  }
  const dataHora = column('Data/Hora', 'Data', 'Hora')
  const cliente = column('Cliente')
  const telefone = column('Telefone', 'Tel')
  const produto = column('Produto')
  const qtdCol = column('Qtd', 'Quantidade')
  const formaPagto = column('Forma Pagto', 'Pagamento', 'Forma')
  const valorUnitCol = column('Valor Unit', 'Preço Unit')
  const totalCol = column('Total Venda', 'Total')
  const custoCol = column('Custo Total', 'Custo')
  const tipoCliente = column('TIPO_CLIENTE', 'Tipo Cliente', 'Tipo')
  const status = column('Status')
  const latitude = column('Latitude', 'Lat')
  const longitude = column('Longitude', 'Lng', 'Long')

  return (row) => {
    const clienteNome = text(cliente(row))
    if (clienteNome.length < 2) return 'Nome do cliente inválido'

    const produtoNome = text(produto(row))
    if (produtoNome.length < 2) return 'Nome do produto inválido'

    const qtd = parseNumber(qtdCol(row))
    if (qtd <= 0) return 'Quantidade inválida'

    const valorUnit = parseNumber(valorUnitCol(row))
    const total = parseNumber(totalCol(row))
    if (valorUnit <= 0 && total <= 0) return 'Valor inválido'

    const custoTotal = Math.max(parseNumber(custoCol(row)), 0)
    const rawDate = dataHora(row)
    const createdAt =
      typeof rawDate === 'number' ? excelSerialToDate(rawDate) : toDate(rawDate as Date | string)

    return {
      sale: {
        clienteNome,
        telefone: cleanPhoneNumber(text(telefone(row))),
        items: [{
          produtoNome,
          qtd,
          valorUnit: valorUnit > 0 ? valorUnit : total / qtd,
          custoTotal: custoTotal / qtd,
        }],
        formaPagto: text(formaPagto(row)) || 'Dinheiro',
        tipoCliente: text(tipoCliente(row)).toUpperCase() || FALLBACK_CLIENT_TYPE,
        status: (text(status(row)).toUpperCase() || 'ATIVO') as SaleStatus,
        latitude: text(latitude(row)) || undefined,
        longitude: text(longitude(row)) || undefined,
      },
      createdAt: createdAt || undefined,
    }
  }
}
