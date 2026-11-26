import { PAYMENT_CATEGORIES, PAYMENT_METHODS, paymentCategory, paymentStyle } from '../../domain/sale'
import './PaymentSelector.css'

/** Tocar em Cartão ainda não escolhe a forma: falta dizer se é crédito ou débito */
export const CARD_NOT_CHOSEN = ''

interface PaymentSelectorProps {
  selected: string
  onSelect: (method: string) => void
}

const MAIN_OPTIONS = [
  { method: PAYMENT_METHODS.DINHEIRO, ...paymentStyle(PAYMENT_METHODS.DINHEIRO) },
  { method: PAYMENT_METHODS.PIX, ...paymentStyle(PAYMENT_METHODS.PIX) },
  { method: CARD_NOT_CHOSEN, ...PAYMENT_CATEGORIES.cartao },
  { method: PAYMENT_METHODS.FIADO, ...paymentStyle(PAYMENT_METHODS.FIADO) },
  { method: PAYMENT_METHODS.GAS_DO_POVO, ...paymentStyle(PAYMENT_METHODS.GAS_DO_POVO) },
]

const CARD_OPTIONS = [
  { method: PAYMENT_METHODS.CARTAO_CREDITO, label: 'CRÉDITO' },
  { method: PAYMENT_METHODS.CARTAO_DEBITO, label: 'DÉBITO' },
]

export default function PaymentSelector({ selected, onSelect }: PaymentSelectorProps) {
  const isCard = selected === CARD_NOT_CHOSEN || paymentCategory(selected) === 'cartao'

  return (
    <div>
      <div className="grid-pagto">
        {MAIN_OPTIONS.map((option) => (
          <button
            key={option.label}
            type="button"
            className={`btn-pagto ${(option.method === CARD_NOT_CHOSEN ? isCard : selected === option.method) ? 'selected' : ''}`}
            onClick={() => onSelect(option.method === CARD_NOT_CHOSEN && isCard ? selected : option.method)}
          >
            <i className={option.icon}></i>
            <span>{option.label}</span>
          </button>
        ))}
      </div>

      {isCard && (
        <div className="sub-pagto-container">
          {CARD_OPTIONS.map((option) => (
            <button
              key={option.method}
              type="button"
              className={`btn-sub-pagto ${selected === option.method ? 'selected' : ''}`}
              onClick={() => onSelect(option.method)}
            >
              {option.label}
            </button>
          ))}
        </div>
      )}
    </div>
  )
}
