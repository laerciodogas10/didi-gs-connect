// Busca de cliente pelo telefone, usada pelo link de pedidos e pelo WhatsApp.

/**
 * Clientes antigos não estão no phoneIndex: procura o telefone nos formatos
 * em que ele pode estar gravado (com ou sem o 9, com ou sem DDD e 55).
 * Lê só os clientes que batem, não a base toda (o plano gratuito tem cota diária).
 * @param key resultado de phoneKey(): DDD + últimos 8 dígitos
 */
export async function findClientIdByPhone(db, key) {
  const ddd = key.slice(0, 2)
  const last8 = key.slice(2)
  const formats = [`${ddd}9${last8}`, key, `55${ddd}9${last8}`, `55${key}`, `9${last8}`, last8]
  const snap = await db.collection('clients').where('telefone', 'in', formats).select('telefone').get()
  return snap.empty ? null : snap.docs[0].id
}
