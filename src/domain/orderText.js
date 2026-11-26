// Texto do pedido do link público. Em JavaScript puro porque a função da
// Vercel (api/pedido.js) usa o mesmo resumo do app: Telegram, WhatsApp do
// cliente e WhatsApp do dono mostram exatamente as mesmas linhas.

/** ***.456.789-** */
export function maskCpf(cpf) {
  const d = String(cpf || '').replace(/\D/g, '')
  return d.length === 11 ? `***.${d.slice(3, 6)}.${d.slice(6, 9)}-**` : ''
}

export function orderPaymentText(order) {
  if (order.formaPagto !== 'Gás do Povo') return order.formaPagto
  if (order.gasDoPovo === 'CPF') return `Gás do Povo (CPF ${maskCpf(order.cpf)})`
  return 'Gás do Povo (Cartão do benefício)'
}

export function addressText(order) {
  return `${order.rua}, ${order.numero} - ${order.bairro}`
}

/** Link do mapa: pela localização do celular, ou procurando o endereço */
export function mapsUrl(order) {
  if (order.latitude != null && order.longitude != null) {
    return `https://maps.google.com/?q=${order.latitude},${order.longitude}`
  }
  return `https://www.google.com/maps/search/?api=1&query=${encodeURIComponent(addressText(order))}`
}

export function orderSummary(order) {
  return [
    `👤 ${order.nome}`,
    `📞 ${order.telefone}`,
    `📦 ${order.qtd}x Gás P13`,
    `💳 ${orderPaymentText(order)}`,
    `🏠 ${addressText(order)}`,
    order.referencia && `📌 Ref: ${order.referencia}`,
    order.latitude != null && `🗺️ ${mapsUrl(order)}`,
    order.observacao && `📝 ${order.observacao}`,
  ]
    .filter(Boolean)
    .join('\n')
}
