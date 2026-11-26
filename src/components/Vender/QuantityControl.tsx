import './QuantityControl.css'

interface QuantityControlProps {
  quantity: number
  onIncrease: () => void
  onDecrease: () => void
}

export default function QuantityControl({
  quantity,
  onIncrease,
  onDecrease,
}: QuantityControlProps) {
  return (
    <div className="qtd-control">
      <button className="btn-qtd" onClick={onDecrease}>
        -
      </button>
      <div className="qtd-valor-texto">{quantity}</div>
      <button className="btn-qtd plus" onClick={onIncrease}>
        +
      </button>
    </div>
  )
}
