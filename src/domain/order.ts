import type { Timestamp } from 'firebase/firestore'
import { cleanPhoneNumber } from '../utils/formatters'
import { PAYMENT_METHODS } from './sale'
import { orderSummary } from './orderText'

export { addressText, mapsUrl, maskCpf, orderPaymentText, orderSummary } from './orderText'

// Pedido feito pelo cliente no link público (/pedido). Quem grava é a função
// api/pedido.js; o app só lê, muda o status e, na entrega, gera a venda.

/** WhatsApp da loja, que recebe o resumo do pedido */
export const STORE_WHATSAPP = '5583991416180'

/** O link só vende gás P13 */
export const ORDER_PRODUCT = 'GÁS P13'

export type OrderPayment = 'Dinheiro' | 'Pix' | 'Cartão' | 'Gás do Povo'
export const ORDER_PAYMENTS: OrderPayment[] = ['Dinheiro', 'Pix', 'Cartão', 'Gás do Povo']

/** Gás do Povo: o cliente passa na maquineta o CPF ou o cartão do benefício */
export type GasDoPovoMethod = 'CPF' | 'Cartão'

export type OrderStatus = 'ABERTO' | 'SAIU' | 'FINALIZADO' | 'CANCELADO'

export interface OrderForm {
  nome: string
  telefone: string
  aniversario: string // DD/MM
  rua: string
  numero: string
  bairro: string
  referencia: string
  observacao: string
  qtd: number
  formaPagto: OrderPayment
  gasDoPovo: GasDoPovoMethod | null
  cpf: string | null
  latitude: number | null
  longitude: number | null
}

export interface Order extends OrderForm {
  id: string
  clienteId: string
  endereco: string
  mapsUrl: string
  status: OrderStatus
  createdAt: Timestamp
  saiuAt?: Timestamp
  finalizadoAt?: Timestamp
  canceladoAt?: Timestamp
  vendaId?: string
}

export function isOpenOrder(order: Pick<Order, 'status'>): boolean {
  return order.status === 'ABERTO' || order.status === 'SAIU'
}

/** Forma de pagamento da venda: "Cartão" ainda precisa virar crédito ou débito */
export function salePaymentFor(formaPagto: OrderPayment): string {
  if (formaPagto === 'Cartão') return ''
  if (formaPagto === 'Gás do Povo') return PAYMENT_METHODS.GAS_DO_POVO
  return formaPagto
}

export function whatsappUrl(phone: string, message: string): string {
  const digits = phone.replace(/\D/g, '')
  const full = digits.startsWith('55') && digits.length > 11 ? digits : `55${cleanPhoneNumber(digits)}`
  return `https://wa.me/${full}?text=${encodeURIComponent(message)}`
}

/** O que o cliente manda para a loja ao terminar o pedido */
export function customerWhatsappMessage(order: OrderForm): string {
  return `Olá! Acabei de fazer um pedido pelo site 🔥\n\n${orderSummary(order)}`
}

/** O que a loja manda para o cliente confirmando o pedido */
export function confirmationMessage(order: OrderForm): string {
  const firstName = order.nome.split(' ')[0]
  return `Olá, ${firstName}! Aqui é da Didi Gás 🔥\nRecebemos seu pedido:\n\n${orderSummary(order)}\n\nJá já chega aí! 🛵`
}

/** Minutos desde o pedido → cor do cronômetro */
export function elapsedLevel(minutes: number): 'ok' | 'warn' | 'late' {
  if (minutes <= 20) return 'ok'
  if (minutes <= 40) return 'warn'
  return 'late'
}
