import { FiadoReminder } from '../domain/sale'

// O Apps Script grava clientes na planilha e cria eventos no Google Calendar
// (aniversário do cliente e lembrete de cobrança do fiado).
const WEBHOOK_URL =
  'https://script.google.com/macros/s/AKfycbybjvaEYIT4MFsobcEF8JG0yKzjK65qOIJF7703JvNsBAPOfCauzKCFIiJWpKQBo6BE/exec'

// Precisa ser IGUAL ao ANIV_TOKEN_SEGURANCA lá no Apps Script
const WEBHOOK_TOKEN = 'Br33612271**'

/**
 * Se o Google estiver fora do ar, o cadastro ou a venda continuam normalmente:
 * o erro só vai para o console.
 */
async function notifyGoogle(payload: Record<string, unknown>, failureMessage: string): Promise<void> {
  try {
    await fetch(WEBHOOK_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ token: WEBHOOK_TOKEN, ...payload }),
      mode: 'no-cors', // o Apps Script não manda CORS; só disparamos o aviso
    })
  } catch (err) {
    console.warn(failureMessage, err)
  }
}

export function notifyNewClient(cliente: {
  nome: string
  telefone: string
  nascimento?: string
  endereco?: string
  tipo?: string
}): Promise<void> {
  return notifyGoogle(
    {
      nome: cliente.nome,
      telefone: cliente.telefone,
      nascimento: cliente.nascimento || '',
      endereco: cliente.endereco || '',
      tipo: cliente.tipo || '',
    },
    'Não foi possível sincronizar com o Google Calendar:'
  )
}

export function notifyFiadoReminder(
  dados: { clienteNome: string; telefone?: string; produtoNome: string; total: number } & FiadoReminder
): Promise<void> {
  return notifyGoogle(
    {
      tipo: 'fiado',
      clienteNome: dados.clienteNome,
      telefone: dados.telefone || '',
      produtoNome: dados.produtoNome,
      total: dados.total,
      dataLembrete: dados.dataLembrete,
      horaLembrete: dados.horaLembrete,
    },
    'Não foi possível criar lembrete no Google Calendar:'
  )
}
