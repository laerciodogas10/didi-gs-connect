import { useState, useEffect } from 'react'
import { getPendingFiados, recordFiadoPayment } from '../services/firebase/sales'
import { submitCancel } from '../services/offline/sync'
import { PAYMENT_METHODS, SaleEntry, groupByDay, paymentStyle, productsText } from '../domain/sale'
import { formatCurrency, formatTime } from '../utils/formatters'
import Card from '../components/common/Card'
import Modal from '../components/common/Modal'
import Button from '../components/common/Button'
import './FiadosPage.css'

const RECEIVE_METHODS = [
  PAYMENT_METHODS.DINHEIRO,
  PAYMENT_METHODS.PIX,
  PAYMENT_METHODS.CARTAO_CREDITO,
  PAYMENT_METHODS.CARTAO_DEBITO,
]

export default function FiadosPage() {
  const [fiados, setFiados] = useState<SaleEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [selectedFiado, setSelectedFiado] = useState<SaleEntry | null>(null)
  const [isProcessing, setIsProcessing] = useState(false)

  const loadFiados = async () => {
    setIsLoading(true)
    try {
      setFiados(await getPendingFiados())
    } catch (error) {
      console.error('Error loading fiados:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadFiados()
  }, [])

  const handlePayment = async (method: string) => {
    if (!selectedFiado?.id) return

    setIsProcessing(true)
    try {
      await recordFiadoPayment(selectedFiado.id, method)
      alert('✅ Recebimento registrado e Fiado baixado!')
      setSelectedFiado(null)
      loadFiados()
    } catch (error: any) {
      console.error('Error recording payment:', error)
      alert('❌ Erro ao registrar recebimento: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setIsProcessing(false)
    }
  }

  const handleDelete = async (fiado: SaleEntry) => {
    if (!fiado.id || !confirm(`Excluir o fiado de ${fiado.clienteNome}?`)) return

    setIsProcessing(true)
    try {
      const outcome = await submitCancel(fiado.id)
      alert(outcome === 'queued' ? '⚠️ Sem conexão. Exclusão guardada localmente.' : 'Fiado excluído com sucesso!')
      await loadFiados()
    } catch (error: any) {
      console.error('Error deleting fiado:', error)
      alert('Erro ao excluir fiado: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setIsProcessing(false)
    }
  }

  if (isLoading) {
    return (
      <div className="container">
        <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
          <i className="fa-solid fa-spinner fa-spin"></i> Carregando Fiados...
        </div>
      </div>
    )
  }

  return (
    <div className={`container ${fiados.length > 0 ? 'fiados-page' : ''}`}>
      <Card className="fiado-info-card">
        <div style={{ fontWeight: 'bold', color: 'var(--text-dark)', marginBottom: '4px' }}>
          Gestão de Fiados
        </div>
        <div style={{ fontSize: '12px', color: 'var(--text-muted)' }}>
          Clique em "Dar Baixa" para receber.
        </div>
      </Card>

      {fiados.length === 0 && (
        <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
          Nenhum fiado pendente. 🎉
        </div>
      )}

      {groupByDay(fiados).map((group) => (
        <div key={group.label}>
          <div className="date-separator">{group.label}</div>
          {group.entries.map((fiado) => (
            <div key={fiado.id} className="list-item">
              <div style={{ flex: 1 }}>
                <div className="fiado-client">{fiado.clienteNome}</div>
                <div className="fiado-details">
                  {formatTime(fiado.date)} • {productsText(fiado.items) || 'Produto'}
                </div>
                <div className="fiado-value">{formatCurrency(fiado.total)}</div>
              </div>
              <div className="fiado-actions">
                <Button
                  variant="primary"
                  onClick={() => setSelectedFiado(fiado)}
                  style={{ fontSize: '12px', padding: '8px 12px' }}
                >
                  DAR BAIXA
                </Button>
                <Button
                  variant="danger"
                  onClick={() => handleDelete(fiado)}
                  style={{ fontSize: '12px', padding: '8px 12px' }}
                >
                  EXCLUIR
                </Button>
              </div>
            </div>
          ))}
        </div>
      ))}

      <Modal isOpen={selectedFiado !== null} onClose={() => setSelectedFiado(null)} title="Receber Fiado">
        {selectedFiado && (
          <>
            <p style={{ fontSize: '14px', color: 'var(--text-muted)', marginBottom: '20px' }}>
              Receber {formatCurrency(selectedFiado.total)} de {selectedFiado.clienteNome}
            </p>
            <div className="payment-options">
              {RECEIVE_METHODS.map((method) => {
                const style = paymentStyle(method)
                return (
                  <button
                    key={method}
                    className="btn-opcao-baixa"
                    onClick={() => handlePayment(method)}
                    disabled={isProcessing}
                  >
                    <i className={style.icon} style={{ color: style.color }}></i>
                    {method}
                  </button>
                )
              })}
            </div>
            <button
              className="btn-cancelar-modal"
              onClick={() => setSelectedFiado(null)}
              disabled={isProcessing}
            >
              Cancelar
            </button>
          </>
        )}
      </Modal>
    </div>
  )
}
