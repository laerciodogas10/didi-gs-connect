import { useState, useEffect } from 'react'
import { DEFAULT_PRODUCT_COLOR, PRODUCT_COLORS, Product, productColorClass } from '../../domain/product'
import { createProduct, updateProduct, deleteProduct } from '../../services/firebase/products'
import Modal from '../common/Modal'
import Button from '../common/Button'
import Input from '../common/Input'
import ProductButton from './ProductButton'
import './ProductEditModal.css'

interface ProductEditModalProps {
  isOpen: boolean
  onClose: () => void
  products: Product[]
  /** Abrir direto no formulário de produto novo, ou na lista */
  initialMode: 'list' | 'create'
  onSuccess: () => void
}

export default function ProductEditModal({
  isOpen,
  onClose,
  products,
  initialMode,
  onSuccess,
}: ProductEditModalProps) {
  const [viewMode, setViewMode] = useState<'list' | 'form'>('list')
  const [editingProduct, setEditingProduct] = useState<Product | null>(null)

  const [nome, setNome] = useState('')
  const [preco, setPreco] = useState('')
  const [custo, setCusto] = useState('')
  const [cor, setCor] = useState(DEFAULT_PRODUCT_COLOR)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [deletingId, setDeletingId] = useState<string | null>(null)

  useEffect(() => {
    if (isOpen) {
      if (initialMode === 'create') {
        openCreateForm()
      } else {
        setViewMode('list')
        setEditingProduct(null)
      }
    }
  }, [isOpen, initialMode])

  const openCreateForm = () => {
    setEditingProduct(null)
    setNome('')
    setPreco('')
    setCusto('')
    setCor(DEFAULT_PRODUCT_COLOR)
    setViewMode('form')
  }

  const openEditForm = (prod: Product) => {
    setEditingProduct(prod)
    setNome(prod.nome || '')
    setPreco(prod.preco !== undefined ? String(prod.preco) : '')
    setCusto(prod.custo !== undefined ? String(prod.custo) : '')
    setCor(prod.cor ? prod.cor.trim() : DEFAULT_PRODUCT_COLOR)
    setViewMode('form')
  }

  const numPreco = parseFloat(preco.replace(',', '.')) || 0
  const numCusto = parseFloat(custo.replace(',', '.')) || 0
  const lucroEstimado = numPreco - numCusto

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault()

    const trimmedNome = nome.trim()
    if (!trimmedNome) {
      alert('Por favor, informe o nome do produto.')
      return
    }

    if (numPreco <= 0) {
      alert('O valor de venda deve ser maior que zero.')
      return
    }

    setIsSubmitting(true)

    try {
      if (editingProduct?.id) {
        await updateProduct(editingProduct.id, {
          nome: trimmedNome,
          preco: numPreco,
          custo: numCusto,
          cor,
          ativo: true,
        })
        alert('✅ Produto atualizado!')
      } else {
        await createProduct({
          nome: trimmedNome,
          preco: numPreco,
          custo: numCusto,
          cor,
          ativo: true,
        })
        alert('✅ Produto adicionado!')
      }

      onSuccess()
      setViewMode('list')
    } catch (error: any) {
      console.error('Erro ao salvar produto:', error)
      alert('❌ Erro ao salvar produto: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const handleDeleteProduct = async (productToDelete: Product) => {
    if (!productToDelete?.id) return

    const confirmDelete = window.confirm(
      `Deseja realmente retirar o produto "${productToDelete.nome}" da tela de vendas?`
    )
    if (!confirmDelete) return

    setDeletingId(productToDelete.id)
    try {
      await deleteProduct(productToDelete.id)
      alert('🗑️ Produto retirado da tela de vendas!')
      onSuccess()
      if (viewMode === 'form') {
        setViewMode('list')
      }
    } catch (error: any) {
      console.error('Erro ao retirar produto:', error)
      alert('❌ Erro ao retirar produto: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setDeletingId(null)
    }
  }

  const modalTitle =
    viewMode === 'list'
      ? 'Gerenciar Produtos'
      : editingProduct
      ? 'Editar Produto'
      : 'Novo Produto'

  return (
    <Modal isOpen={isOpen} onClose={onClose} title={modalTitle}>
      {viewMode === 'list' ? (
        <div className="product-manager-list">
          <button
            type="button"
            className="btn-add-new-top"
            onClick={openCreateForm}
          >
            <i className="fa-solid fa-plus"></i> Cadastrar Novo Produto
          </button>

          <div className="product-items-scroll">
            {products.length === 0 ? (
              <div className="text-center" style={{ padding: '24px', color: 'var(--text-muted)' }}>
                Nenhum produto cadastrado.
              </div>
            ) : (
              products.map((prod, idx) => {
                const colorClass = productColorClass(prod.cor)
                const lucro = (prod.preco || 0) - (prod.custo || 0)
                const isItemDeleting = deletingId === prod.id

                return (
                  <div key={prod.id || idx} className="product-manage-row">
                    <div className="product-manage-info">
                      <div className="product-manage-header-line">
                        <span className={`product-color-dot ${colorClass}`}></span>
                        <strong className="product-manage-title">{prod.nome}</strong>
                      </div>
                      <div className="product-manage-meta">
                        <span>
                          Venda: <strong>R$ {prod.preco?.toFixed(0)}</strong>
                        </span>
                        <span>
                          Custo: <strong>R$ {prod.custo?.toFixed(0) || '0'}</strong>
                        </span>
                        <span style={{ color: lucro >= 0 ? '#16a34a' : '#dc2626' }}>
                          Lucro: <strong>R$ {lucro.toFixed(0)}</strong>
                        </span>
                      </div>
                    </div>

                    <div className="product-manage-actions">
                      <button
                        type="button"
                        className="btn-action-edit"
                        title="Editar produto"
                        onClick={() => openEditForm(prod)}
                      >
                        <i className="fa-solid fa-pen-to-square"></i> Editar
                      </button>
                      <button
                        type="button"
                        className="btn-action-delete"
                        title="Retirar produto da página"
                        disabled={isItemDeleting}
                        onClick={() => handleDeleteProduct(prod)}
                      >
                        {isItemDeleting ? (
                          <i className="fa-solid fa-spinner fa-spin"></i>
                        ) : (
                          <i className="fa-solid fa-trash-can"></i>
                        )}
                      </button>
                    </div>
                  </div>
                )
              })
            )}
          </div>

          <Button
            variant="secondary"
            fullWidth
            onClick={onClose}
            style={{ marginTop: '12px' }}
          >
            Fechar
          </Button>
        </div>
      ) : (
        <form onSubmit={handleSave} className="product-edit-form">
          <button
            type="button"
            className="btn-back-to-list"
            onClick={() => setViewMode('list')}
          >
            <i className="fa-solid fa-arrow-left"></i> Voltar para lista de produtos
          </button>

          <div className="form-group">
            <label className="form-label">NOME DO PRODUTO</label>
            <Input
              placeholder="Ex: GÁS P13, ÁGUA 20L..."
              value={nome}
              onChange={(e) => setNome(e.target.value)}
              autoFocus
            />
          </div>

          <div className="form-row-2">
            <div className="form-group">
              <label className="form-label">VALOR DE VENDA (R$)</label>
              <Input
                type="number"
                step="any"
                min="0"
                placeholder="0,00"
                value={preco}
                onChange={(e) => setPreco(e.target.value)}
              />
            </div>

            <div className="form-group">
              <label className="form-label">VALOR DE CUSTO (R$)</label>
              <Input
                type="number"
                step="any"
                min="0"
                placeholder="0,00"
                value={custo}
                onChange={(e) => setCusto(e.target.value)}
              />
            </div>
          </div>

          <div className="lucro-badge">
            <span>Lucro por unidade:</span>
            <strong style={{ color: lucroEstimado >= 0 ? '#16a34a' : '#dc2626' }}>
              R$ {lucroEstimado.toFixed(2)}
            </strong>
          </div>

          <div className="form-group">
            <label className="form-label">COR DO BOTÃO</label>
            <div className="color-picker-grid">
              {PRODUCT_COLORS.map((c) => (
                <button
                  key={c.value}
                  type="button"
                  className={`color-pill ${productColorClass(c.value)} ${cor === c.value ? 'selected' : ''}`}
                  onClick={() => setCor(c.value)}
                >
                  {c.label}
                  {cor === c.value && <i className="fa-solid fa-check"></i>}
                </button>
              ))}
            </div>
          </div>

          <div className="product-preview-box">
            <span className="preview-label">PRÉVIA DO BOTÃO:</span>
            <ProductButton nome={nome || 'NOME DO PRODUTO'} preco={numPreco} cor={cor} className="preview-card" />
          </div>

          <div className="modal-actions">
            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={isSubmitting}
            >
              {editingProduct ? 'SALVAR ALTERAÇÕES' : 'ADICIONAR PRODUTO'}
            </Button>

            {editingProduct && (
              <button
                type="button"
                className="btn-delete-product"
                onClick={() => handleDeleteProduct(editingProduct)}
                disabled={deletingId === editingProduct.id || isSubmitting}
              >
                {deletingId === editingProduct.id ? (
                  <span><i className="fa-solid fa-spinner fa-spin"></i> Retirando...</span>
                ) : (
                  <span><i className="fa-solid fa-trash-can"></i> Retirar produto desta página</span>
                )}
              </button>
            )}
          </div>
        </form>
      )}
    </Modal>
  )
}
