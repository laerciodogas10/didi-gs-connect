import { productColorClass } from '../../domain/product'

interface ProductButtonProps {
  nome: string
  preco: number
  cor: string | undefined
  selected?: boolean
  className?: string
  onClick?: () => void
}

/** Botão colorido do produto na tela de vendas (também usado na prévia ao editar) */
export default function ProductButton({ nome, preco, cor, selected, className = '', onClick }: ProductButtonProps) {
  return (
    <div
      className={`produto-card ${productColorClass(cor)} ${selected ? 'selected' : ''} ${className}`}
      onClick={onClick}
    >
      <span style={{ fontSize: '11px', fontWeight: 'bold', opacity: 0.9, textTransform: 'uppercase' }}>
        {nome}
      </span>
      <span style={{ fontSize: '24px', fontWeight: 900, marginTop: '4px' }}>R$ {preco.toFixed(0)}</span>
    </div>
  )
}
