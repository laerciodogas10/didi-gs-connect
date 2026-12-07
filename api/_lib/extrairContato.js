// O Claude lê a conversa de um número que ainda não é cliente e sugere
// nome e endereço. A sugestão nunca vira cadastro sozinha: fica como
// "contato novo" até alguém confirmar no app.

import Anthropic from '@anthropic-ai/sdk'
import { conversationText } from './whatsapp.js'

const MODEL = 'claude-opus-5-5'

const SYSTEM = `Você ajuda uma revenda de gás de cozinha (Didi Gás) a cadastrar clientes novos.
Você recebe a conversa de WhatsApp entre a loja e um número que ainda não está cadastrado.
Extraia só o que a pessoa disse de fato; nunca invente. Deixe o campo vazio quando a informação não aparecer.
- nome: nome da pessoa, se ela disse ou assinou. Pode usar o nome do perfil do WhatsApp se parecer um nome de pessoa.
- endereco: rua, número e bairro para entrega, como a pessoa escreveu (corrija só maiúsculas e abreviações óbvias).
- referencia: ponto de referência do endereço, se houver.
- ehCliente: true se a conversa parece de alguém comprando ou pedindo preço de gás/água; false se parece fornecedor, parente, propaganda ou outro assunto.
- resumo: uma frase curta sobre o que a pessoa quer (ex.: "Pediu 1 botijão P13 no Pix").`

const SCHEMA = {
  type: 'object',
  properties: {
    nome: { type: 'string' },
    endereco: { type: 'string' },
    referencia: { type: 'string' },
    ehCliente: { type: 'boolean' },
    resumo: { type: 'string' },
  },
  required: ['nome', 'endereco', 'referencia', 'ehCliente', 'resumo'],
  additionalProperties: false,
}

let client = null

/**
 * @returns a sugestão, ou null se o Claude não estiver configurado ou falhar
 *          (o contato continua salvo, só sem sugestão)
 */
export async function extractContact({ nomePerfil, mensagens }) {
  if (!process.env.ANTHROPIC_API_KEY) {
    console.warn('ANTHROPIC_API_KEY não configurada: contato salvo sem sugestão')
    return null
  }
  client ??= new Anthropic()

  const content = [
    nomePerfil ? `Nome no perfil do WhatsApp: ${nomePerfil}` : 'Sem nome no perfil do WhatsApp.',
    '',
    'Conversa:',
    conversationText(mensagens),
  ].join('\n')

  try {
    const response = await client.beta.messages.create(
      {
        model: MODEL,
        max_tokens: 2000,
        betas: ['server-side-fallback-2026-07-01'],
        fallbacks: 'default',
        system: SYSTEM,
        messages: [{ role: 'user', content }],
        output_config: { effort: 'low', format: { type: 'json_schema', schema: SCHEMA } },
      },
      { timeout: 20_000 }
    )
    if (response.stop_reason === 'refusal') return null
    const text = response.content.find((block) => block.type === 'text')?.text
    return text ? JSON.parse(text) : null
  } catch (err) {
    if (err instanceof Anthropic.APIError) {
      console.warn(`Claude respondeu ${err.status}:`, err.message)
    } else {
      console.warn('Erro ao extrair contato:', err)
    }
    return null
  }
}
