import { Fragment, useState, useEffect } from 'react'
import { getSalesHistory } from '../services/firebase/sales'
import { submitCancel } from '../services/offline/sync'
import { SaleEntry, groupByDay, isCanceled } from '../domain/sale'
import SaleRow from '../components/common/SaleRow'
import './HistoricoPage.css'

export default function HistoricoPage() {
  const [sales, setSales] = useState<SaleEntry[]>([])
  const [isLoading, setIsLoading] = useState(true)

  const loadHistory = async () => {
    setIsLoading(true)
    try {
      setSales(await getSalesHistory())
    } catch (error) {
      console.error('Error loading history:', error)
    } finally {
      setIsLoading(false)
    }
  }

  useEffect(() => {
    loadHistory()
  }, [])

  const handleCancel = async (saleId: string) => {
    if (!confirm('Deseja realmente EXCLUIR/CANCELAR esta venda?')) return

    try {
      const outcome = await submitCancel(saleId)
      alert(outcome === 'queued'
        ? '⚠️ Sem conexão. Cancelamento guardado localmente.'
        : '🗑️ Venda cancelada com sucesso!')
      loadHistory()
    } catch (error: any) {
      console.error('Error canceling sale:', error)
      alert('❌ Erro ao cancelar venda: ' + (error.message || 'Erro desconhecido'))
    }
  }

  if (isLoading || sales.length === 0) {
    return (
      <div className="container">
        <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
          {isLoading ? 'Carregando...' : 'Nenhuma venda no histórico.'}
        </div>
      </div>
    )
  }

  return (
    <div className="container historico-page">
      {groupByDay(sales).map((group) => (
        <Fragment key={group.label}>
          <div className="date-separator">{group.label}</div>
          {group.entries.map((sale) => {
            const canceled = isCanceled(sale)
            return (
              <SaleRow
                key={sale.id}
                sale={sale}
                className={`list-item ${canceled ? 'riscado' : ''}`}
                actions={
                  !canceled && sale.id && (
                    <button
                      type="button"
                      className="btn-cancel"
                      onClick={() => handleCancel(sale.id!)}
                      title="Excluir / Cancelar venda"
                    >
                      <i className="fa-solid fa-trash-can"></i>
                    </button>
                  )
                }
              />
            )
          })}
        </Fragment>
      ))}
    </div>
  )
}
