export interface OrderTextFields {
  nome: string
  telefone: string
  qtd: number
  formaPagto: string
  gasDoPovo: string | null
  cpf: string | null
  rua: string
  numero: string
  bairro: string
  referencia: string
  observacao: string
  latitude: number | null
  longitude: number | null
}

export function maskCpf(cpf: string | null | undefined): string
export function orderPaymentText(order: Pick<OrderTextFields, 'formaPagto' | 'gasDoPovo' | 'cpf'>): string
export function addressText(order: Pick<OrderTextFields, 'rua' | 'numero' | 'bairro'>): string
export function mapsUrl(
  order: Pick<OrderTextFields, 'latitude' | 'longitude' | 'rua' | 'numero' | 'bairro'>
): string
export function orderSummary(order: OrderTextFields): string
