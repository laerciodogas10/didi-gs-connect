import { useState, useEffect } from 'react'
import {
  getDailySummary,
  getMonthlySummary,
  getAdvancedAnalysis,
  PeriodSummary,
  AdvancedAnalysis,
  AnalysisPeriod,
} from '../services/firebase/analytics'
import { PAYMENT_CATEGORIES, PaymentCategory } from '../domain/sale'
import { formatCurrency, formatDate, isToday } from '../utils/formatters'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import SalesHeatmap from '../components/Estatisticas/SalesHeatmap'
import './EstatisticasPage.css'

const MONTHS = [
  'Janeiro', 'Fevereiro', 'Março', 'Abril', 'Maio', 'Junho',
  'Julho', 'Agosto', 'Setembro', 'Outubro', 'Novembro', 'Dezembro',
]

/** Fiado aparece à parte: é dinheiro que ainda não entrou */
const RECEIVED_CATEGORIES: PaymentCategory[] = ['dinheiro', 'pix', 'cartao', 'gasDoPovo']

export default function EstatisticasPage() {
  const [view, setView] = useState<'resumo' | 'analise'>('resumo')
  const [date, setDate] = useState(new Date())
  const [monthDate, setMonthDate] = useState(new Date())
  const [dailySummary, setDailySummary] = useState<PeriodSummary | null>(null)
  const [monthlySummary, setMonthlySummary] = useState<PeriodSummary | null>(null)
  const [analysis, setAnalysis] = useState<AdvancedAnalysis | null>(null)
  const [analysisFilter, setAnalysisFilter] = useState<AnalysisPeriod>('MES_ATUAL')
  const [customStartDate, setCustomStartDate] = useState('')
  const [customEndDate, setCustomEndDate] = useState('')
  const [isLoadingAnalysis, setIsLoadingAnalysis] = useState(false)
  const [isHeatmapOpen, setIsHeatmapOpen] = useState(false)

  const loadDailySummary = async () => {
    try {
      const summary = await getDailySummary(date)
      setDailySummary(summary)
    } catch (error) {
      console.error('Error loading daily summary:', error)
    }
  }

  const loadMonthlySummary = async () => {
    try {
      const summary = await getMonthlySummary(monthDate)
      setMonthlySummary(summary)
    } catch (error) {
      console.error('Error loading monthly summary:', error)
    }
  }

  const loadAnalysis = async () => {
    if (analysisFilter === 'CUSTOM' && (!customStartDate || !customEndDate)) {
      alert('Selecione as datas de início e fim.')
      return
    }

    setIsLoadingAnalysis(true)
    try {
      const data = await getAdvancedAnalysis(
        analysisFilter,
        customStartDate || undefined,
        customEndDate || undefined
      )
      setAnalysis(data)
    } catch (error: any) {
      console.error('Error loading analysis:', error)
      alert('Erro ao carregar análise: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setIsLoadingAnalysis(false)
    }
  }

  useEffect(() => {
    if (view === 'resumo') {
      loadDailySummary()
      loadMonthlySummary()
    }
  }, [view, date, monthDate])

  useEffect(() => {
    if (view === 'analise' && analysisFilter !== 'CUSTOM') {
      loadAnalysis()
    }
  }, [view, analysisFilter])

  const changeDate = (days: number) => {
    const newDate = new Date(date)
    newDate.setDate(newDate.getDate() + days)
    setDate(newDate)
  }

  const changeMonth = (delta: number) => {
    const newDate = new Date(monthDate)
    newDate.setMonth(newDate.getMonth() + delta)
    setMonthDate(newDate)
  }

  const isCurrentMonth = (d: Date) => {
    const today = new Date()
    return d.getMonth() === today.getMonth() && d.getFullYear() === today.getFullYear()
  }

  return (
    <div className="container estatisticas-page">
      <div className="stat-toggle-container">
        <button
          className={`stat-toggle-btn ${view === 'resumo' ? 'active' : ''}`}
          onClick={() => setView('resumo')}
        >
          Resumo Diário
        </button>
        <button
          className={`stat-toggle-btn ${view === 'analise' ? 'active' : ''}`}
          onClick={() => setView('analise')}
        >
          Análise Avançada
        </button>
      </div>

      {view === 'resumo' && (
        <>
          <div className="date-selector">
            <button
              className="date-selector-btn"
              onClick={() => changeDate(-1)}
            >
              <i className="fa-solid fa-chevron-left"></i>
            </button>
            <span className="date-display">{isToday(date) ? 'Hoje' : formatDate(date)}</span>
            <button
              className="date-selector-btn"
              onClick={() => changeDate(1)}
              disabled={isToday(date)}
            >
              <i className="fa-solid fa-chevron-right"></i>
            </button>
          </div>

          <Card className="text-center">
            <span className="stat-highlight">Lucro Líquido (Dia)</span>
            <div className="stat-number stat-lucro">
              {formatCurrency(dailySummary?.lucro || 0)}
            </div>
            <div className="grid-2" style={{ marginTop: '20px', borderBottom: '1px solid var(--gray-border)', paddingBottom: '16px', marginBottom: '16px' }}>
              <div className="stat-box">
                <div className="stat-label">Faturamento BRUTO</div>
                <div className="stat-value">
                  {formatCurrency(dailySummary?.faturamento || 0)}
                </div>
              </div>
              <div className="stat-box">
                <div className="stat-label">Faturamento Recebido</div>
                <div className="stat-value">
                  {formatCurrency((dailySummary?.faturamento || 0) - (dailySummary?.porPagamento.fiado.valor || 0))}
                </div>
              </div>
            </div>

            <div className="stat-box" style={{ marginBottom: '8px' }}>
              <div className="stat-label">Produtos Vendidos</div>
              <div className="products-list">
                {dailySummary?.detalheProdutos &&
                Object.keys(dailySummary.detalheProdutos).length > 0 ? (
                  Object.entries(dailySummary.detalheProdutos).map(([prod, qtd]) => (
                    <span key={prod} className="product-badge">
                      {prod}: {qtd}
                    </span>
                  ))
                ) : (
                  <span>{dailySummary?.qtd || 0}</span>
                )}
              </div>
            </div>

            <div className="stat-box">
              <div className="stat-label">Fiados Recebidos (Hoje)</div>
              <div className="stat-value stat-success">
                {formatCurrency(dailySummary?.recebidoFiado || 0)}
              </div>
            </div>
          </Card>

          <Card>
            <div className="label-title" style={{ marginBottom: '12px' }}>
              Meios de Pagamento (Dia)
            </div>
            {RECEIVED_CATEGORIES.map((category) => (
              <PaymentBar
                key={category}
                category={category}
                value={dailySummary?.porPagamento[category].valor || 0}
                quantity={dailySummary?.porPagamento[category].qtd || 0}
                total={dailySummary?.faturamento || 1}
              />
            ))}
            <div style={{ marginTop: '12px' }}>
              <div className="flex justify-between" style={{ fontSize: '13px', fontWeight: 'bold' }}>
                <span>
                  <span>{dailySummary?.porPagamento.fiado.qtd || 0} gás</span>{' '}
                  <i className={PAYMENT_CATEGORIES.fiado.icon} style={{ color: PAYMENT_CATEGORIES.fiado.color }}></i>{' '}
                  {PAYMENT_CATEGORIES.fiado.label}
                </span>
                <span>{formatCurrency(dailySummary?.porPagamento.fiado.valor || 0)}</span>
              </div>
            </div>
          </Card>

          <Card className="rank-valores-card">
            <div className="label-title" style={{ marginBottom: '12px' }}>
              Ranking por Valor
            </div>
            {dailySummary?.rankValores?.length ? (
              dailySummary.rankValores.map((item) => (
                <div key={item.valor} className="flex justify-between" style={{ fontSize: '13px', fontWeight: 'bold', padding: '6px 0', borderBottom: '1px solid var(--gray-border)' }}>
                  <span>{item.qtd} gás</span>
                  <span>{formatCurrency(item.valor)}</span>
                </div>
              ))
            ) : (
              <div style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
                Nenhuma venda registrada.
              </div>
            )}
          </Card>

          <Card className="monthly-card">
            <div className="flex justify-between items-center" style={{ marginBottom: '12px' }}>
              <span className="label-title" style={{ color: '#00796b', marginBottom: 0 }}>
                Resumo Mensal
              </span>
              <div className="flex items-center gap-2">
                <button
                  style={{ background: 'none', border: 'none', color: '#00796b', cursor: 'pointer', fontSize: '14px', padding: '4px' }}
                  onClick={() => changeMonth(-1)}
                >
                  <i className="fa-solid fa-chevron-left"></i>
                </button>
                <span style={{ color: '#00796b', fontWeight: 900, fontSize: '14px', minWidth: '80px', textAlign: 'center' }}>
                  {MONTHS[monthDate.getMonth()]}/{monthDate.getFullYear()}
                </span>
                <button
                  style={{ background: 'none', border: 'none', color: '#00796b', cursor: 'pointer', fontSize: '14px', padding: '4px' }}
                  onClick={() => changeMonth(1)}
                  disabled={isCurrentMonth(monthDate)}
                >
                  <i className="fa-solid fa-chevron-right"></i>
                </button>
              </div>
            </div>

            <div className="stat-box-white" style={{ marginBottom: '12px', textAlign: 'center', padding: '14px' }}>
              <div className="stat-label" style={{ color: 'var(--success)', fontWeight: 'bold', fontSize: '12px' }}>
                LUCRO MENSAL (LÍQUIDO)
              </div>
              <div className="stat-value stat-success" style={{ fontSize: '24px', fontWeight: 'bold', marginTop: '4px' }}>
                {formatCurrency(monthlySummary?.lucro || 0)}
              </div>
            </div>

            <div className="grid-2 gap-2" style={{ marginBottom: '12px' }}>
              <div className="stat-box-white">
                <div className="stat-label">Total Gás (Qtd)</div>
                <div className="stat-value stat-primary">{monthlySummary?.qtd || 0}</div>
              </div>
              <div className="stat-box-white">
                <div className="stat-label">Dinheiro Total</div>
                <div className="stat-value stat-success">
                  {formatCurrency(monthlySummary?.porPagamento.dinheiro.valor || 0)}
                </div>
              </div>
            </div>
            <div className="grid-2 gap-2">
              <div className="stat-box-white">
                <div className="stat-label">Total Pix</div>
                <div className="stat-value" style={{ color: 'teal' }}>
                  {formatCurrency(monthlySummary?.porPagamento.pix.valor || 0)}
                </div>
              </div>
              <div className="stat-box-white">
                <div className="stat-label">Total Cartão</div>
                <div className="stat-value stat-primary">
                  {formatCurrency(monthlySummary?.porPagamento.cartao.valor || 0)}
                </div>
              </div>
              <div className="stat-box-white">
                <div className="stat-label">Total Gás do Povo</div>
                <div className="stat-value" style={{ color: 'var(--laranja)' }}>
                  {formatCurrency(monthlySummary?.porPagamento.gasDoPovo.valor || 0)}
                </div>
              </div>
            </div>
            <div className="stat-box-white" style={{ marginTop: '8px' }}>
              <div className="stat-label">Total Fiado</div>
              <div className="stat-value" style={{ color: 'var(--fiado)' }}>
                {formatCurrency(monthlySummary?.porPagamento.fiado.valor || 0)}
              </div>
            </div>
          </Card>
        </>
      )}

      {view === 'analise' && (
        <>
          <Card>
            <label className="label-title">Filtro de Período</label>
            <select
              className="select-field"
              value={analysisFilter}
              onChange={(e) => setAnalysisFilter(e.target.value as AnalysisPeriod)}
            >
              <option value="MES_ATUAL">Mês Atual</option>
              <option value="3_MESES">Últimos 3 Meses</option>
              <option value="CUSTOM">Personalizado</option>
            </select>
            {analysisFilter === 'CUSTOM' && (
              <div className="grid-2" style={{ marginTop: '8px' }}>
                <Input
                  type="date"
                  label="Data Início"
                  value={customStartDate}
                  onChange={(e) => setCustomStartDate(e.target.value)}
                />
                <Input
                  type="date"
                  label="Data Fim"
                  value={customEndDate}
                  onChange={(e) => setCustomEndDate(e.target.value)}
                />
              </div>
            )}
            <Button
              variant="primary"
              fullWidth
              onClick={loadAnalysis}
              loading={isLoadingAnalysis}
              style={{ marginTop: '10px', padding: '10px', fontSize: '14px' }}
            >
              <i className="fa-solid fa-magnifying-glass"></i> Analisar
            </Button>
          </Card>

          {analysis && (
            <>
              <Card>
                <div className="section-title">
                  <i className="fa-solid fa-fire" style={{ color: 'var(--laranja)' }}></i> Mapa de Calor de Vendas
                </div>
                <p className="heatmap-description">
                  Abra o mapa para visualizar onde estão concentradas as vendas.
                </p>
                <Button
                  variant="primary"
                  fullWidth
                  onClick={() => setIsHeatmapOpen((isOpen) => !isOpen)}
                  style={{ padding: '10px', fontSize: '14px' }}
                >
                  <i className={`fa-solid fa-${isHeatmapOpen ? 'eye-slash' : 'map-location-dot'}`}></i>{' '}
                  {isHeatmapOpen ? 'Fechar mapa de calor' : 'Abrir mapa de calor'}
                </Button>
                {isHeatmapOpen && (
                  <div style={{ marginTop: '12px' }}>
                    <SalesHeatmap points={analysis.heatmapPoints || []} />
                  </div>
                )}
              </Card>

              <Card>
                <div className="section-title">
                  <i className="fa-solid fa-trophy" style={{ color: 'var(--laranja)' }}></i> Top Clientes
                </div>
                <div className="rank-list">
                  {analysis.rankClientes.length > 0 ? (
                    analysis.rankClientes.map((c, i) => (
                      <div key={i} className="rank-row">
                        <div className="rank-pos">{i + 1}.</div>
                        <div className="rank-info">
                          <div className="rank-name">{c.nome}</div>
                          <div className="rank-detail">{c.qtd} compras</div>
                        </div>
                        <div className="rank-value">{formatCurrency(c.total)}</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
                      Sem dados no período.
                    </div>
                  )}
                </div>
              </Card>

              <Card>
                <div className="section-title">
                  <i className="fa-solid fa-shop" style={{ color: 'var(--primary)' }}></i> Análise por Tipo
                </div>
                <div className="rank-list">
                  {analysis.rankTipos.length > 0 ? (
                    analysis.rankTipos.map((t, i) => (
                      <div key={i} className="rank-row">
                        <div className="rank-pos">{i + 1}.</div>
                        <div className="rank-info">
                          <div className="rank-name">
                            {t.tipo} <span style={{ fontSize: '10px', color: 'var(--text-muted)' }}>({t.share.toFixed(1)}%)</span>
                          </div>
                          <div className="rank-detail">Ticket Médio: {formatCurrency(t.ticket)}</div>
                        </div>
                        <div className="rank-value">{t.qtd} vendas</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
                      Sem dados.
                    </div>
                  )}
                </div>
              </Card>

              <Card>
                <div className="section-title">
                  <i className="fa-solid fa-tag" style={{ color: 'var(--success)' }}></i> Valores Mais Vendidos
                </div>
                <div className="rank-list">
                  {analysis.rankPrecos.length > 0 ? (
                    analysis.rankPrecos.map((p, i) => (
                      <div key={i} className="rank-row">
                        <div className="rank-info">
                          <div className="rank-name">{formatCurrency(p.valor)}</div>
                          <div className="rank-detail">{p.share.toFixed(1)}% das vendas</div>
                        </div>
                        <div className="rank-value">{p.count} un</div>
                      </div>
                    ))
                  ) : (
                    <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
                      Sem dados.
                    </div>
                  )}
                </div>
              </Card>

              <Card>
                <div className="section-title">
                  <i className="fa-solid fa-users" style={{ color: 'var(--roxo)' }}></i> Frequência de Clientes
                </div>
                <div className="grid-2 gap-2" style={{ marginBottom: '16px' }}>
                  <div className="stat-box">
                    <div style={{ fontSize: '10px', fontWeight: 'bold', color: 'var(--text-muted)' }}>
                      NOVOS NO PERÍODO
                    </div>
                    <div className="stat-value stat-success">
                      {analysis.clientesNovos?.length || 0}
                      {analysis.percentualNovos !== undefined && (
                        <span style={{ fontSize: '12px', marginLeft: '4px', color: 'var(--text-muted)' }}>
                          ({analysis.percentualNovos.toFixed(1)}%)
                        </span>
                      )}
                    </div>
                  </div>
                  <div className="stat-box">
                    <div style={{ fontSize: '10px', fontWeight: 'bold', color: 'var(--text-muted)' }}>
                      RECORRENTES
                    </div>
                    <div className="stat-value stat-primary">
                      {analysis.clientesRecorrentes || 0}
                      {analysis.percentualRecorrentes !== undefined && (
                        <span style={{ fontSize: '12px', marginLeft: '4px', color: 'var(--text-muted)' }}>
                          ({analysis.percentualRecorrentes.toFixed(1)}%)
                        </span>
                      )}
                    </div>
                  </div>
                </div>
                <div className="label-title" style={{ color: 'var(--warning)', marginTop: '16px' }}>
                  <i className="fa-solid fa-clock" style={{ marginRight: '6px' }}></i>
                  Clientes Inativos (+30 dias)
                </div>
                <div className="missing-clients-list" style={{ marginBottom: '16px' }}>
                  {analysis.clientesInativos30 && analysis.clientesInativos30.length > 0 ? (
                    analysis.clientesInativos30.map((c, i) => (
                      <div key={i} className="missing-client-item">
                        <span style={{ fontWeight: 'bold', color: 'var(--text-dark)' }}>{c.nome}</span>
                        <span style={{ color: 'var(--warning)', fontWeight: 'bold' }}>{c.diasSemComprar} dias</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
                      Nenhum cliente inativo há +30 dias.
                    </div>
                  )}
                </div>
                <div className="label-title" style={{ color: 'var(--danger)', marginTop: '0' }}>
                  <i className="fa-solid fa-exclamation-triangle" style={{ marginRight: '6px' }}></i>
                  Clientes Sumidos (+60 dias)
                </div>
                <div className="missing-clients-list">
                  {analysis.clientesSumidos && analysis.clientesSumidos.length > 0 ? (
                    analysis.clientesSumidos.map((c, i) => (
                      <div key={i} className="missing-client-item">
                        <span style={{ fontWeight: 'bold', color: 'var(--text-dark)' }}>{c.nome}</span>
                        <span style={{ color: 'var(--danger)', fontWeight: 'bold' }}>{c.diasSemComprar} dias</span>
                      </div>
                    ))
                  ) : (
                    <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
                      Nenhum cliente sumido há +60 dias.
                    </div>
                  )}
                </div>
              </Card>
            </>
          )}
        </>
      )}
    </div>
  )
}

function PaymentBar({ category, value, quantity, total }: { category: PaymentCategory; value: number; quantity: number; total: number }) {
  const { label, icon, color } = PAYMENT_CATEGORIES[category]
  const percentage = total > 0 ? (value / total) * 100 : 0

  return (
    <div style={{ marginBottom: '12px' }}>
      <div className="flex justify-between" style={{ fontSize: '13px', fontWeight: 'bold' }}>
        <span>
          <span>{quantity} gás</span>{' '}
          <i className={icon} style={{ color }}></i> {label}
        </span>
        <span>{formatCurrency(value)}</span>
      </div>
      <div className="progress-bg">
        <div className="progress-fill" style={{ background: color, width: `${percentage}%` }}></div>
      </div>
    </div>
  )
}
