import { useCallback, useEffect, useMemo, useState } from 'react'
import {
  StockDay,
  addStockCount,
  addStockDelivery,
  deleteStockMovement,
  getOpenLoans,
  lendVasilhame,
  loadStockDay,
  returnVasilhame,
} from '../services/firebase/stock'
import { StockEvent, StockLevel, VasilhameLoan, loanRemaining } from '../domain/stock'
import { findClientByName } from '../domain/client'
import { useClients } from '../hooks/useClients'
import { dayLabel, formatDate, formatTime, isToday } from '../utils/formatters'
import Card from '../components/common/Card'
import Modal from '../components/common/Modal'
import Button from '../components/common/Button'
import './EstoquePage.css'

type Loan = VasilhameLoan & { date: Date }
type ModalKind = 'carga' | 'emprestar' | 'contagem' | null

const EVENT_ICONS: Record<StockEvent['kind'], string> = {
  venda: 'fa-solid fa-fire-flame-simple',
  carga: 'fa-solid fa-truck',
  contagem: 'fa-solid fa-clipboard-check',
  emprestimo: 'fa-solid fa-handshake',
  devolucao: 'fa-solid fa-rotate-left',
}

function signed(n: number): string {
  return n > 0 ? `+${n}` : String(n)
}

function daysSince(date: Date): number {
  const a = new Date(date)
  a.setHours(0, 0, 0, 0)
  const b = new Date()
  b.setHours(0, 0, 0, 0)
  return Math.round((b.getTime() - a.getTime()) / 86400000)
}

function NumberField({ label, value, onChange }: { label: string; value: number; onChange: (n: number) => void }) {
  return (
    <label className="estoque-number-field">
      <span>{label}</span>
      <div className="estoque-stepper">
        <button type="button" onClick={() => onChange(Math.max(0, value - 1))} aria-label={`Diminuir ${label}`}>
          <i className="fa-solid fa-minus"></i>
        </button>
        <input
          type="number"
          inputMode="numeric"
          min={0}
          value={Number.isFinite(value) ? value : 0}
          onChange={(e) => onChange(Math.max(0, parseInt(e.target.value || '0', 10) || 0))}
        />
        <button type="button" onClick={() => onChange(value + 1)} aria-label={`Aumentar ${label}`}>
          <i className="fa-solid fa-plus"></i>
        </button>
      </div>
    </label>
  )
}

export default function EstoquePage() {
  const { clients } = useClients()
  const [day, setDay] = useState(() => new Date())
  const [stock, setStock] = useState<StockDay | null>(null)
  const [loans, setLoans] = useState<Loan[]>([])
  const [isLoading, setIsLoading] = useState(true)
  const [error, setError] = useState<string | null>(null)
  const [isSaving, setIsSaving] = useState(false)

  const [modal, setModal] = useState<ModalKind>(null)
  const [cargaQtd, setCargaQtd] = useState(20)
  const [contagem, setContagem] = useState<StockLevel>({ cheios: 0, vazios: 0 })
  const [lendName, setLendName] = useState('')
  const [lendQtd, setLendQtd] = useState(1)
  const [lendTipo, setLendTipo] = useState<'cheio' | 'vazio'>('cheio')
  const [returning, setReturning] = useState<Loan | null>(null)
  const [returnQtd, setReturnQtd] = useState(1)

  const viewingToday = isToday(day)

  const load = useCallback(async () => {
    setIsLoading(true)
    setError(null)
    try {
      const [s, l] = await Promise.all([loadStockDay(day), getOpenLoans()])
      setStock(s)
      setLoans(l)
    } catch (err) {
      console.error('Erro ao carregar o estoque:', err)
      setError('Não foi possível carregar o estoque. Verifique a internet e tente de novo.')
    } finally {
      setIsLoading(false)
    }
  }, [day])

  useEffect(() => {
    load()
  }, [load])

  const emprestados = useMemo(() => loans.reduce((sum, l) => sum + loanRemaining(l), 0), [loans])
  const current = stock?.closing

  const changeDay = (delta: number) => {
    setDay((prev) => {
      const d = new Date(prev)
      d.setDate(d.getDate() + delta)
      return d
    })
  }

  const run = async (action: () => Promise<void>, ok?: string) => {
    setIsSaving(true)
    try {
      await action()
      setModal(null)
      setReturning(null)
      if (ok) alert(ok)
      await load()
    } catch (err: any) {
      console.error(err)
      alert('❌ Erro ao salvar: ' + (err?.message || 'Erro desconhecido'))
    } finally {
      setIsSaving(false)
    }
  }

  const openContagem = () => {
    setContagem(current || { cheios: 0, vazios: 0 })
    setModal('contagem')
  }

  const openLend = () => {
    setLendName('')
    setLendQtd(1)
    setLendTipo('cheio')
    setModal('emprestar')
  }

  const handleLend = () => {
    const nome = lendName.trim()
    if (!nome) {
      alert('Digite o nome de quem levou o vasilhame.')
      return
    }
    const client = findClientByName(clients, nome)
    run(() => lendVasilhame({ clienteNome: client?.nome || nome, clienteId: client?.id, qtd: lendQtd, tipo: lendTipo }))
  }

  const handleDeleteEvent = (event: StockEvent) => {
    if (!event.movementId) return
    if (!confirm(`Apagar "${event.title}" das ${formatTime(event.date)}?`)) return
    run(() => deleteStockMovement(event.movementId!, event.date))
  }

  const startReturn = (loan: Loan) => {
    setReturning(loan)
    setReturnQtd(loanRemaining(loan))
  }

  if (isLoading && !stock) {
    return (
      <div className="container">
        <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
          <i className="fa-solid fa-spinner fa-spin"></i> Carregando estoque...
        </div>
      </div>
    )
  }

  if (error && !stock) {
    return (
      <div className="container">
        <Card className="estoque-empty">
          <p>{error}</p>
          <Button variant="primary" onClick={load}>Tentar de novo</Button>
        </Card>
      </div>
    )
  }

  // Primeira vez: pede a contagem inicial
  if (stock?.needsFirstCount) {
    return (
      <div className="container estoque-page">
        <Card className="estoque-first">
          <h2><i className="fa-solid fa-boxes-stacked"></i> Comece o estoque</h2>
          <p>Conte quantos botijões P13 você tem agora. A partir daí o app vai descontando as vendas sozinho.</p>
          <div className="estoque-fields">
            <NumberField label="Cheios" value={contagem.cheios} onChange={(n) => setContagem((c) => ({ ...c, cheios: n }))} />
            <NumberField label="Vazios" value={contagem.vazios} onChange={(n) => setContagem((c) => ({ ...c, vazios: n }))} />
          </div>
          <Button variant="primary" fullWidth loading={isSaving} onClick={() => run(() => addStockCount(contagem), '✅ Estoque iniciado!')}>
            Salvar estoque inicial
          </Button>
        </Card>
      </div>
    )
  }

  return (
    <div className="container estoque-page">
      {/* Navegação de dia */}
      <div className="estoque-daynav">
        <button type="button" onClick={() => changeDay(-1)} aria-label="Dia anterior">
          <i className="fa-solid fa-chevron-left"></i>
        </button>
        <span>{dayLabel(day)}{!viewingToday ? ` · ${formatDate(day)}` : ''}</span>
        <button type="button" onClick={() => changeDay(1)} disabled={viewingToday} aria-label="Próximo dia">
          <i className="fa-solid fa-chevron-right"></i>
        </button>
      </div>

      {/* Totais */}
      <div className="estoque-totals">
        <div className="estoque-total cheios">
          <span className="estoque-total-label">Cheios</span>
          <span className="estoque-total-value">{current ? current.cheios : '–'}</span>
        </div>
        <div className="estoque-total vazios">
          <span className="estoque-total-label">Vazios</span>
          <span className="estoque-total-value">{current ? current.vazios : '–'}</span>
        </div>
        <div className="estoque-total emprestados">
          <span className="estoque-total-label">Emprestados</span>
          <span className="estoque-total-value">{emprestados}</span>
        </div>
      </div>
      <div className="estoque-totals-caption">
        {viewingToday ? 'Estoque agora' : 'Cheios e vazios no fim do dia · emprestados: hoje'}
      </div>

      {current && (current.cheios < 0 || current.vazios < 0) && (
        <div className="estoque-warning">
          <i className="fa-solid fa-triangle-exclamation"></i> O estoque ficou negativo. Confira e use “Ajustar contagem”.
        </div>
      )}

      {/* Ações (só hoje) */}
      {viewingToday && (
        <div className="estoque-actions">
          <button type="button" className="estoque-action carga" onClick={() => { setCargaQtd(20); setModal('carga') }}>
            <i className="fa-solid fa-truck"></i>
            <span>Chegou carga</span>
          </button>
          <button type="button" className="estoque-action emprestar" onClick={openLend}>
            <i className="fa-solid fa-handshake"></i>
            <span>Emprestar</span>
          </button>
          <button type="button" className="estoque-action contagem" onClick={openContagem}>
            <i className="fa-solid fa-clipboard-check"></i>
            <span>Ajustar contagem</span>
          </button>
        </div>
      )}

      {/* Histórico do dia */}
      <Card className="estoque-card">
        <h3 className="estoque-card-title">Histórico do dia</h3>
        <div className="estoque-timeline">
          <div className="estoque-row estoque-row-edge">
            <div className="estoque-row-main">
              <span className="estoque-row-title">Abertura do dia</span>
            </div>
            <div className="estoque-row-level">
              {stock?.opening ? `${stock.opening.cheios} cheios · ${stock.opening.vazios} vazios` : 'sem contagem'}
            </div>
          </div>

          {stock?.events.length === 0 && (
            <div className="estoque-row-empty">Nenhuma movimentação neste dia.</div>
          )}

          {stock?.events.map((event) => (
            <div key={event.key} className={`estoque-row kind-${event.kind}`}>
              <span className="estoque-row-time">{formatTime(event.date)}</span>
              <i className={`${EVENT_ICONS[event.kind]} estoque-row-icon`}></i>
              <div className="estoque-row-main">
                <span className="estoque-row-title">{event.title}</span>
                {event.detail && <span className="estoque-row-detail">{event.detail}</span>}
              </div>
              <div className="estoque-row-delta">
                {event.kind === 'contagem' ? (
                  <span>= {event.cheios} cheios · {event.vazios} vazios</span>
                ) : (
                  <>
                    {event.cheios !== 0 && <span className={event.cheios > 0 ? 'up' : 'down'}>{signed(event.cheios)} cheio{Math.abs(event.cheios) === 1 ? '' : 's'}</span>}
                    {event.vazios !== 0 && <span className={event.vazios > 0 ? 'up' : 'down'}>{signed(event.vazios)} vazio{Math.abs(event.vazios) === 1 ? '' : 's'}</span>}
                  </>
                )}
              </div>
              {event.movementId && (
                <button type="button" className="estoque-row-delete" onClick={() => handleDeleteEvent(event)} aria-label="Apagar lançamento">
                  <i className="fa-solid fa-trash-can"></i>
                </button>
              )}
            </div>
          ))}

          <div className="estoque-row estoque-row-edge">
            <div className="estoque-row-main">
              <span className="estoque-row-title">{viewingToday ? 'Agora' : 'Fechamento'}</span>
            </div>
            <div className="estoque-row-level">
              {current ? `${current.cheios} cheios · ${current.vazios} vazios` : 'sem contagem'}
            </div>
          </div>
        </div>
      </Card>

      {/* Emprestados */}
      <Card className="estoque-card">
        <h3 className="estoque-card-title">Vasilhames emprestados</h3>
        {loans.length === 0 ? (
          <div className="estoque-row-empty">Nenhum vasilhame emprestado.</div>
        ) : (
          loans.map((loan) => {
            const dias = daysSince(loan.date)
            const restante = loanRemaining(loan)
            return (
              <div key={loan.id} className="estoque-loan">
                <div className="estoque-loan-main">
                  <span className="estoque-loan-name">{loan.clienteNome}</span>
                  <span className="estoque-loan-detail">
                    {restante} vasilhame{restante === 1 ? '' : 's'} · desde {formatDate(loan.date)}{' '}
                    <span className={dias >= 7 ? 'late' : ''}>
                      ({dias === 0 ? 'hoje' : dias === 1 ? 'há 1 dia' : `há ${dias} dias`})
                    </span>
                  </span>
                </div>
                <Button variant="secondary" onClick={() => startReturn(loan)}>Devolveu</Button>
              </div>
            )
          })
        )}
      </Card>

      {/* Modal: carga */}
      <Modal isOpen={modal === 'carga'} onClose={() => setModal(null)} title="Chegou carga">
        <NumberField label="Cheios que chegaram" value={cargaQtd} onChange={setCargaQtd} />
        <p className="estoque-modal-hint">
          Saem {cargaQtd} vazios para a distribuidora.
          {current && current.vazios < cargaQtd && ` Atenção: o estoque mostra só ${current.vazios} vazios.`}
        </p>
        <Button
          variant="primary"
          fullWidth
          loading={isSaving}
          disabled={cargaQtd <= 0}
          onClick={() => run(() => addStockDelivery(cargaQtd))}
        >
          Registrar carga
        </Button>
      </Modal>

      {/* Modal: emprestar */}
      <Modal isOpen={modal === 'emprestar'} onClose={() => setModal(null)} title="Emprestar vasilhame">
        <label className="estoque-text-field">
          <span>Quem levou</span>
          <input
            list="estoque-clientes"
            value={lendName}
            onChange={(e) => setLendName(e.target.value)}
            placeholder="Cliente cadastrado ou só o nome"
            autoComplete="off"
          />
          <datalist id="estoque-clientes">
            {clients.slice(0, 500).map((c) => (
              <option key={c.id || c.nome} value={c.nome} />
            ))}
          </datalist>
        </label>
        <div className="estoque-seg">
          <button type="button" className={lendTipo === 'cheio' ? 'active' : ''} onClick={() => setLendTipo('cheio')}>Saiu cheio</button>
          <button type="button" className={lendTipo === 'vazio' ? 'active' : ''} onClick={() => setLendTipo('vazio')}>Saiu vazio</button>
        </div>
        <NumberField label="Quantidade" value={lendQtd} onChange={(n) => setLendQtd(Math.max(1, n))} />
        <p className="estoque-modal-hint">Para venda com vasilhame emprestado, use a opção “Emprestado” na tela de Vender.</p>
        <Button variant="primary" fullWidth loading={isSaving} onClick={handleLend}>
          Registrar empréstimo
        </Button>
      </Modal>

      {/* Modal: contagem */}
      <Modal isOpen={modal === 'contagem'} onClose={() => setModal(null)} title="Ajustar contagem">
        <p className="estoque-modal-hint" style={{ marginTop: 0 }}>Informe quantos botijões você tem de verdade agora.</p>
        <div className="estoque-fields">
          <NumberField label="Cheios" value={contagem.cheios} onChange={(n) => setContagem((c) => ({ ...c, cheios: n }))} />
          <NumberField label="Vazios" value={contagem.vazios} onChange={(n) => setContagem((c) => ({ ...c, vazios: n }))} />
        </div>
        {current && (contagem.cheios !== current.cheios || contagem.vazios !== current.vazios) && (
          <p className="estoque-modal-hint">
            Diferença: {signed(contagem.cheios - current.cheios)} cheios · {signed(contagem.vazios - current.vazios)} vazios
          </p>
        )}
        <Button variant="primary" fullWidth loading={isSaving} onClick={() => run(() => addStockCount(contagem))}>
          Salvar contagem
        </Button>
      </Modal>

      {/* Modal: devolução */}
      <Modal isOpen={returning !== null} onClose={() => setReturning(null)} title="Devolução de vasilhame">
        {returning && (
          <>
            <p className="estoque-modal-hint" style={{ marginTop: 0 }}>
              <strong>{returning.clienteNome}</strong> está com {loanRemaining(returning)} vasilhame
              {loanRemaining(returning) === 1 ? '' : 's'} desde {formatDate(returning.date)}.
            </p>
            {loanRemaining(returning) > 1 && (
              <NumberField
                label="Quantos devolveu"
                value={returnQtd}
                onChange={(n) => setReturnQtd(Math.min(loanRemaining(returning), Math.max(1, n)))}
              />
            )}
            <p className="estoque-modal-hint">Entram {returnQtd} vazio{returnQtd === 1 ? '' : 's'} no estoque.</p>
            <Button variant="primary" fullWidth loading={isSaving} onClick={() => run(() => returnVasilhame(returning, returnQtd))}>
              Confirmar devolução
            </Button>
          </>
        )}
      </Modal>
    </div>
  )
}
