import { useEffect, useMemo, useState } from 'react'
import Modal from '../common/Modal'
import Button from '../common/Button'
import PaymentSelector, { CARD_NOT_CHOSEN } from '../Vender/PaymentSelector'
import QuantityControl from '../Vender/QuantityControl'
import { Order, ORDER_PRODUCT, salePaymentFor } from '../../domain/order'
import { Product } from '../../domain/product'
import { productBaseName } from '../../domain/sale'
import { finalizeOrder, lastP13Price } from '../../services/firebase/orders'
import { formatCurrency, parseNumber } from '../../utils/formatters'

interface FinalizeOrderModalProps {
  order: Order | null
  products: Product[]
  onClose: () => void
}

/**
 * Há um produto "Gás P13" para cada preço; a venda usa o que tem o preço
 * combinado, ou o mais barato (o custo é o mesmo).
 */
function pickProduct(p13: Product[], valorUnit: number): Product | undefined {
  return p13.find((p) => p.preco === valorUnit) || p13[0]
}

export default function FinalizeOrderModal({ order, products, onClose }: FinalizeOrderModalProps) {
  const p13 = useMemo(
    () =>
      products
        .filter((p) => p.ativo && productBaseName(p.nome) === ORDER_PRODUCT)
        .sort((a, b) => a.preco - b.preco),
    [products]
  )
  const [price, setPrice] = useState('')
  const [qtd, setQtd] = useState(1)
  const [payment, setPayment] = useState(CARD_NOT_CHOSEN)
  const [saving, setSaving] = useState(false)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    if (!order) return
    setQtd(order.qtd)
    setPayment(salePaymentFor(order.formaPagto))
    setPrice('')
    setError(null)
    lastP13Price(order.clienteId, ORDER_PRODUCT)
      .then((last) => last && setPrice((current) => current || String(last).replace('.', ',')))
      .catch((err) => console.warn('Sem último preço do cliente:', err))
  }, [order])

  if (!order) return null

  const valorUnit = parseNumber(price)
  const total = valorUnit * qtd
  const product = pickProduct(p13, valorUnit)

  const handleConfirm = async () => {
    if (saving) return
    if (valorUnit <= 0) return setError('Informe o valor por botijão')
    if (payment === CARD_NOT_CHOSEN) return setError('Escolha a forma de pagamento (no cartão: crédito ou débito)')
    if (!product) return setError('Cadastre o produto "Gás P13" na tela de vendas')

    setSaving(true)
    setError(null)
    try {
      await finalizeOrder(order, { product, valorUnit, qtd, formaPagto: payment })
      onClose()
    } catch (err: any) {
      console.error('Erro ao finalizar pedido:', err)
      setError(err.message || 'Erro ao finalizar. Verifique a internet e tente de novo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Modal isOpen onClose={saving ? () => {} : onClose} title="✅ Entrega finalizada">
      <div className="finalize-form">
        <div className="finalize-client">{order.nome}</div>

        <label className="finalize-label" htmlFor="finalize-price">Valor por botijão</label>
        <input
          id="finalize-price"
          className="finalize-input"
          inputMode="decimal"
          placeholder="Ex.: 110"
          value={price}
          // parseNumber lê ponto como milhar: centavos só com vírgula
          onChange={(e) => setPrice(e.target.value.replace(/\./g, ',').replace(/[^\d,]/g, ''))}
        />

        <label className="finalize-label">Quantidade</label>
        <QuantityControl
          quantity={qtd}
          onIncrease={() => setQtd((q) => q + 1)}
          onDecrease={() => setQtd((q) => Math.max(1, q - 1))}
        />

        <div className="finalize-total">
          Total: <strong>{formatCurrency(total)}</strong>
        </div>

        <label className="finalize-label">Forma de pagamento</label>
        <PaymentSelector selected={payment} onSelect={setPayment} />

        {error && <div className="finalize-error">{error}</div>}

        <Button fullWidth loading={saving} onClick={handleConfirm}>
          Confirmar entrega e salvar venda
        </Button>
      </div>
    </Modal>
  )
}
