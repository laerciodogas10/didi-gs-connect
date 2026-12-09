import { useState, useEffect, useMemo, useCallback } from 'react'
import { useClients } from '../hooks/useClients'
import { useClientSearch } from '../hooks/useClientSearch'
import { useProducts } from '../hooks/useProducts'
import { useLocation } from '../hooks/useLocation'
import { getSalesHistory } from '../services/firebase/sales'
import { submitSale } from '../services/offline/sync'
import { cleanPhoneNumber, dayLabel, formatCurrency, formatPhoneNumber, formatTime, isToday, normalizeNameOrPhone } from '../utils/formatters'
import { readClipboard } from '../utils/clipboard'
import { findClientByName, matchesClientExactly } from '../domain/client'
import { NewSale, PAYMENT_METHODS, SaleEntry, isCanceled, isFiado, paymentStyle } from '../domain/sale'
import { Product } from '../domain/product'
import { VasilhameMode, isWaterProduct } from '../domain/stock'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import Modal from '../components/common/Modal'
import SaleRow from '../components/common/SaleRow'
import ClientTypeSelect from '../components/common/ClientTypeSelect'
import PaymentSelector, { CARD_NOT_CHOSEN } from '../components/Vender/PaymentSelector'
import QuantityControl from '../components/Vender/QuantityControl'
import ClientMap from '../components/Vender/ClientMap'
import ClientSearchDropdown from '../components/Vender/ClientSearchDropdown'
import ProductEditModal from '../components/Vender/ProductEditModal'
import ProductButton from '../components/Vender/ProductButton'
import FiadoReminderPicker, { getDefaultDate, getDefaultTime } from '../components/Vender/FiadoReminderPicker'
import './VenderPage.css'

interface TodayStats {
  gas: number
  water: number
  lastSaleTime: string
  /** A última venda de hoje, ou a mais recente se hoje ainda não vendeu */
  lastSale: SaleEntry | null
}

async function loadTodayStats(): Promise<TodayStats> {
  const active = (await getSalesHistory(50)).filter((sale) => !isCanceled(sale))
  const today = active.filter((sale) => isToday(sale.date))

  let gas = 0
  let water = 0
  for (const item of today.flatMap((sale) => sale.items)) {
    const name = item.produtoNome.toUpperCase()
    if (name.includes('AGUA') || name.includes('ÁGUA')) water += item.qtd
    else gas += item.qtd
  }
  return {
    gas,
    water,
    lastSaleTime: today[0] ? formatTime(today[0].date) : '--:--',
    lastSale: today[0] || active[0] || null,
  }
}

export default function VenderPage() {
  const { clients } = useClients()
  const { products, isLoading: isLoadingProducts, error: productsError, loadProducts } = useProducts()
  const { location, getCurrentLocation } = useLocation()

  const [clientName, setClientName] = useState('')
  const [isDropdownOpen, setIsDropdownOpen] = useState(false)
  const { results: clientSearchResults, exactMatch } = useClientSearch(clientName)
  const [selectedClientType, setSelectedClientType] = useState('')
  const [selectedProduct, setSelectedProduct] = useState<Product | null>(null)
  const [quantity, setQuantity] = useState(1)
  const [selectedAddressId, setSelectedAddressId] = useState<string | undefined>(undefined)
  const [paymentMethod, setPaymentMethod] = useState<string>(PAYMENT_METHODS.DINHEIRO)
  const [vasilhame, setVasilhame] = useState<VasilhameMode>('troca')
  const [fiadoDate, setFiadoDate] = useState(getDefaultDate)
  const [fiadoTime, setFiadoTime] = useState(getDefaultTime)
  const [isSubmitting, setIsSubmitting] = useState(false)
  const [productModalMode, setProductModalMode] = useState<'list' | 'create' | null>(null)
  const [stats, setStats] = useState<TodayStats>({ gas: 0, water: 0, lastSaleTime: '--:--', lastSale: null })
  const [isLastSaleModalOpen, setIsLastSaleModalOpen] = useState(false)

  const refreshStats = useCallback(() => {
    loadTodayStats().then(setStats).catch((err) => console.error('Error loading today stats:', err))
  }, [])

  useEffect(() => {
    refreshStats()
  }, [refreshStats])

  useEffect(() => {
    if (products.length > 0 && !selectedProduct) setSelectedProduct(products[0])
  }, [products, selectedProduct])

  // Cliente cadastrado com o nome digitado (ou escolhido na lista)
  const registeredClient = useMemo(() => findClientByName(clients, clientName), [clients, clientName])
  const clientAddresses = useMemo(() => registeredClient?.enderecos || [], [registeredClient])
  const selectedAddress = clientAddresses.find((a) => a.id === selectedAddressId)

  useEffect(() => {
    const preferred = clientAddresses.find((addr) => addr.isDefault) || clientAddresses[0]
    setSelectedAddressId(preferred?.id)
  }, [clientAddresses])

  useEffect(() => {
    if (exactMatch?.tipo) setSelectedClientType(exactMatch.tipo)
  }, [exactMatch])

  useEffect(() => {
    if (!isDropdownOpen) return
    const handleClickOutside = (event: MouseEvent) => {
      const target = event.target as HTMLElement
      if (!target.closest('.client-search-dropdown') && !target.closest('.input-wrapper')) {
        setIsDropdownOpen(false)
      }
    }
    document.addEventListener('mousedown', handleClickOutside)
    return () => document.removeEventListener('mousedown', handleClickOutside)
  }, [isDropdownOpen])

  const handleClientInput = (value: string) => {
    setClientName(normalizeNameOrPhone(value))
    setIsDropdownOpen(true)
  }

  const handleClientChosen = (nome: string, tipo?: string) => {
    setClientName(nome)
    if (tipo) setSelectedClientType(tipo)
    setIsDropdownOpen(false)
  }

  const isRegistered =
    clientName.trim() !== '' && clients.some((c) => matchesClientExactly(c, clientName))

  const lastSale = stats.lastSale
  const lastSalePhone = lastSale
    ? lastSale.telefone || findClientByName(clients, lastSale.clienteNome)?.telefone || ''
    : ''

  const resetForm = () => {
    setClientName('')
    setQuantity(1)
    setPaymentMethod(PAYMENT_METHODS.DINHEIRO)
    setVasilhame('troca')
    setFiadoDate(getDefaultDate())
    setFiadoTime(getDefaultTime())
  }

  const handleSubmit = async () => {
    const nome = clientName.trim()
    if (!nome) {
      alert('Digite ou selecione o nome do cliente!')
      return
    }
    if (!selectedProduct) {
      alert('Selecione um produto!')
      return
    }
    if (paymentMethod === CARD_NOT_CHOSEN) {
      alert('Escolha Crédito ou Débito!')
      return
    }

    setIsSubmitting(true)
    const currentLocation = await getCurrentLocation()

    const sale: NewSale = {
      clienteId: registeredClient?.id,
      clienteNome: nome,
      telefone: registeredClient?.telefone,
      items: [{
        produtoId: selectedProduct.id,
        produtoNome: selectedProduct.nome,
        qtd: quantity,
        valorUnit: selectedProduct.preco,
        custoTotal: selectedProduct.custo,
      }],
      formaPagto: paymentMethod,
      tipoCliente: selectedClientType,
      latitude: currentLocation.latitude,
      longitude: currentLocation.longitude,
      enderecoId: selectedAddressId,
      vasilhame: isWaterProduct(selectedProduct.nome) ? undefined : vasilhame,
    }
    const lembrete = isFiado(sale)
      ? { dataLembrete: fiadoDate, horaLembrete: fiadoTime }
      : undefined

    try {
      const outcome = await submitSale(sale, lembrete)
      alert(outcome === 'queued' ? '⚠️ Sem conexão. Venda guardada localmente.' : '✅ Venda registrada!')
      resetForm()
      refreshStats()
    } catch (error: any) {
      console.error('Error creating sale:', error)
      alert('❌ Erro ao registrar venda: ' + (error.message || 'Erro desconhecido'))
    } finally {
      setIsSubmitting(false)
    }
  }

  const lastSalePayment = paymentStyle(lastSale?.formaPagto)

  return (
    <div className="vender-page">
      <div className="container">
        <div className="quick-summary">
          <div className="quick-summary-item">
            <span className="stat-label">VENDAS HOJE</span>
            <div id="resumo-qtd-simples" style={{ marginTop: '4px' }}>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-dark)' }}>
                Gás: <span style={{ color: 'var(--primary)', fontSize: '18px' }}>{stats.gas}</span>
              </div>
              <div style={{ fontSize: '16px', fontWeight: 'bold', color: 'var(--text-dark)' }}>
                Água: <span style={{ color: '#3b82f6', fontSize: '18px' }}>{stats.water}</span>
              </div>
            </div>
          </div>
          <div className="quick-summary-item" id="ultima-venda-card">
            <span className="stat-label">ÚLTIMA VENDA (HORA)</span>
            <div className="stat-number" style={{ color: 'var(--text-dark)', marginTop: '4px' }} id="ultima-venda-hora">
              {stats.lastSaleTime}
            </div>
          </div>

          {lastSale && (
            <SaleRow
              sale={lastSale}
              className="last-sale-history-row"
              onClick={() => setIsLastSaleModalOpen(true)}
              title="Toque para ver detalhes da última venda"
            />
          )}
        </div>

        <Card className="sale-form-card">
          <div style={{ marginBottom: '8px' }}>
            <label className="label-title">CLIENTE</label>
            <div className="client-search-wrapper">
              <div style={{ position: 'relative' }}>
                <Input
                  placeholder="Digite ou busque o nome do cliente..."
                  value={clientName}
                  type="text"
                  inputMode="text"
                  autoComplete="off"
                  onChange={(e) => handleClientInput(e.target.value)}
                />
                <button
                  type="button"
                  className="client-paste-button"
                  onClick={async () => {
                    const text = await readClipboard()
                    if (text) handleClientInput(text)
                  }}
                  aria-label="Colar telefone do cliente"
                >
                  <i className="fa-solid fa-paste"></i> COLAR
                </button>
                {isDropdownOpen && (
                  <ClientSearchDropdown
                    results={clientSearchResults}
                    searchTerm={clientName}
                    hasExactMatch={exactMatch !== undefined}
                    onSelect={(client) => handleClientChosen(client.nome, client.tipo)}
                    onSelectWalkIn={(nome) => handleClientChosen(nome)}
                  />
                )}
              </div>
              {clientName.trim() && (
                <div className="feedback-busca">
                  {isRegistered ? (
                    <span style={{ color: '#16a34a' }}>
                      <i className="fa-solid fa-check-circle"></i> Cliente Cadastrado:{' '}
                      <strong>{clientName.trim()}</strong>
                    </span>
                  ) : (
                    <span style={{ color: 'var(--text-muted, #64748b)' }}>
                      <i className="fa-solid fa-user-pen" style={{ color: 'var(--primary)' }}></i> Cliente (Avulso):{' '}
                      <strong>{clientName.trim()}</strong>
                    </span>
                  )}
                </div>
              )}
            </div>
          </div>

          <div style={{ marginBottom: '16px' }}>
            <label className="label-title">TIPO DE CLIENTE</label>
            <ClientTypeSelect value={selectedClientType} onChange={setSelectedClientType} />
          </div>

          {clientAddresses.length > 0 && (
            <div style={{ marginBottom: '16px' }}>
              <label className="label-title">ENDEREÇO</label>
              <select
                className="select-field"
                value={selectedAddressId || ''}
                onChange={(e) => setSelectedAddressId(e.target.value || undefined)}
              >
                {clientAddresses.map((addr) => (
                  <option key={addr.id || addr.nome} value={addr.id}>
                    {addr.nome} - {addr.endereco}
                  </option>
                ))}
              </select>
            </div>
          )}

          {selectedAddress && (
            <ClientMap address={selectedAddress} vendorLocation={location} className="client-map-vender" />
          )}

          <div className="loc-info">
            <i className="fa-solid fa-location-crosshairs"></i>{' '}
            {location.latitude && location.longitude
              ? 'Localização capturada'
              : location.error || 'GPS pronto...'}
          </div>

          <div style={{ marginBottom: '16px' }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '6px' }}>
              <label className="label-title" style={{ marginBottom: 0 }}>PRODUTO</label>
              <button type="button" className="btn-manage-header" onClick={() => setProductModalMode('list')}>
                <i className="fa-solid fa-pen-to-square"></i> Editar Produtos
              </button>
            </div>
            {isLoadingProducts ? (
              <div className="text-center" style={{ padding: '20px' }}>
                <i className="fa-solid fa-spinner fa-spin" style={{ fontSize: '20px', color: 'var(--primary)', marginRight: '8px' }}></i>
                Carregando Produtos...
              </div>
            ) : productsError ? (
              <div className="text-center" style={{ padding: '20px', color: 'var(--danger)' }}>
                <i className="fa-solid fa-triangle-exclamation" style={{ marginRight: '8px' }}></i>
                {productsError}
              </div>
            ) : products.length > 0 ? (
              <div className="grid-2" id="grid-produtos">
                {products.map((product, index) => (
                  <ProductButton
                    key={product.id || index}
                    nome={product.nome}
                    preco={product.preco}
                    cor={product.cor}
                    selected={selectedProduct?.id === product.id}
                    onClick={() => setSelectedProduct(product)}
                  />
                ))}
                <div className="produto-card produto-card-add" onClick={() => setProductModalMode('create')}>
                  <i className="fa-solid fa-plus" style={{ fontSize: '20px', marginBottom: '2px' }}></i>
                  <span style={{ fontSize: '11px', fontWeight: 'bold', textTransform: 'uppercase' }}>
                    + Adicionar
                  </span>
                </div>
              </div>
            ) : (
              <div className="text-center" style={{ padding: '20px', color: 'var(--text-muted)' }}>
                <p style={{ marginBottom: '12px' }}>Nenhum produto cadastrado.</p>
                <Button variant="primary" onClick={() => setProductModalMode('create')}>
                  <i className="fa-solid fa-plus" style={{ marginRight: '6px' }}></i> Cadastrar Primeiro Produto
                </Button>
              </div>
            )}
          </div>

          <div className="flex gap-2" style={{ marginBottom: '16px', alignItems: 'flex-start' }}>
            <div style={{ flex: '0 0 78px' }}>
              <label className="label-title">QTD</label>
              <QuantityControl
                quantity={quantity}
                onIncrease={() => setQuantity((q) => q + 1)}
                onDecrease={() => setQuantity((q) => Math.max(1, q - 1))}
              />
            </div>
            <div style={{ flex: '1', minWidth: 0 }}>
              <label className="label-title">PAGAMENTO</label>
              <PaymentSelector selected={paymentMethod} onSelect={setPaymentMethod} />
            </div>
          </div>

          {selectedProduct && !isWaterProduct(selectedProduct.nome) && (
            <div style={{ marginBottom: '16px' }}>
              <label className="label-title">VASILHAME</label>
              <div className="vasilhame-toggle" role="radiogroup" aria-label="Vasilhame">
                <button
                  type="button"
                  role="radio"
                  aria-checked={vasilhame === 'troca'}
                  className={`vasilhame-option ${vasilhame === 'troca' ? 'active' : ''}`}
                  onClick={() => setVasilhame('troca')}
                >
                  <i className="fa-solid fa-right-left"></i> Troca
                </button>
                <button
                  type="button"
                  role="radio"
                  aria-checked={vasilhame === 'emprestado'}
                  className={`vasilhame-option emprestado ${vasilhame === 'emprestado' ? 'active' : ''}`}
                  onClick={() => setVasilhame('emprestado')}
                >
                  <i className="fa-solid fa-handshake"></i> Emprestado
                </button>
              </div>
              {vasilhame === 'emprestado' && (
                <div className="vasilhame-hint">
                  O cliente leva sem entregar o vazio. Fica na lista de emprestados do Estoque até devolver.
                </div>
              )}
            </div>
          )}

          {isFiado({ formaPagto: paymentMethod }) && (
            <div style={{ marginBottom: '16px' }}>
              <FiadoReminderPicker
                date={fiadoDate}
                time={fiadoTime}
                onDateChange={setFiadoDate}
                onTimeChange={setFiadoTime}
              />
            </div>
          )}

          <Button variant="primary" fullWidth loading={isSubmitting} onClick={handleSubmit} style={{ marginTop: '16px' }}>
            CONFIRMAR VENDA
          </Button>
        </Card>
      </div>

      <ProductEditModal
        isOpen={productModalMode !== null}
        onClose={() => setProductModalMode(null)}
        products={products}
        initialMode={productModalMode || 'list'}
        onSuccess={() => loadProducts(true)}
      />

      <Modal isOpen={isLastSaleModalOpen} onClose={() => setIsLastSaleModalOpen(false)} title="Detalhes da Última Venda">
        {lastSale && (
          <div className="last-sale-modal-content">
            <div className="last-sale-modal-banner">
              <div className="last-sale-modal-time">
                <i className="fa-solid fa-calendar-day" style={{ color: 'var(--primary)' }}></i>
                <span>{dayLabel(lastSale.date)} às {formatTime(lastSale.date)}</span>
              </div>
              <span className="last-sale-status-badge status-active">Ativa</span>
            </div>

            <div className="last-sale-modal-section">
              <div className="last-sale-modal-section-title">
                <i className="fa-solid fa-user"></i> Cliente
              </div>
              <div className="last-sale-modal-client-row">
                <div>
                  <div className="last-sale-client-title">{lastSale.clienteNome || 'Consumidor'}</div>
                  {lastSalePhone ? (
                    <div className="last-sale-client-phone">
                      <i className="fa-solid fa-phone"></i> {formatPhoneNumber(lastSalePhone)}
                    </div>
                  ) : (
                    <div className="last-sale-client-phone text-muted">Telefone não informado</div>
                  )}
                </div>

                {lastSalePhone && (
                  <div className="last-sale-client-actions">
                    <a
                      href={`https://wa.me/55${cleanPhoneNumber(lastSalePhone)}`}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="btn-action-whatsapp"
                      title="Abrir WhatsApp"
                    >
                      <i className="fa-brands fa-whatsapp"></i> WhatsApp
                    </a>
                    <a href={`tel:${cleanPhoneNumber(lastSalePhone)}`} className="btn-action-call" title="Fazer ligação">
                      <i className="fa-solid fa-phone"></i> Ligar
                    </a>
                  </div>
                )}
              </div>
            </div>

            <div className="last-sale-modal-section">
              <div className="last-sale-modal-section-title">
                <i className="fa-solid fa-box-open"></i> Itens da Venda
              </div>
              <div className="last-sale-items-list">
                {lastSale.items.map((item, idx) => (
                  <div key={idx} className="last-sale-item-row">
                    <div className="last-sale-item-name">
                      <span className="last-sale-item-qty">{item.qtd}x</span>
                      <span className="last-sale-item-product">{item.produtoNome}</span>
                    </div>
                    <div className="last-sale-item-price">
                      {item.valorUnit ? formatCurrency(item.valorUnit * item.qtd) : '-'}
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="last-sale-modal-section">
              <div className="last-sale-modal-section-title">
                <i className="fa-solid fa-receipt"></i> Pagamento e Entrega
              </div>
              <div className="last-sale-info-cols">
                <div className="last-sale-col">
                  <span className="col-label">Forma de Pagamento:</span>
                  <span className="col-value">
                    <i className={lastSalePayment.icon} style={{ color: lastSalePayment.color, marginRight: '6px' }}></i>
                    {lastSale.formaPagto || 'Não informado'}
                  </span>
                </div>
                {lastSale.tipoCliente && (
                  <div className="last-sale-col">
                    <span className="col-label">Tipo de Cliente / Entrega:</span>
                    <span className="col-value">
                      <i className="fa-solid fa-truck" style={{ marginRight: '6px', color: 'var(--primary)' }}></i>
                      {lastSale.tipoCliente}
                    </span>
                  </div>
                )}
              </div>
            </div>

            <div className="last-sale-modal-total-box">
              <span className="total-label">VALOR TOTAL</span>
              <span className="total-amount">{formatCurrency(lastSale.total || 0)}</span>
            </div>

            <div className="last-sale-modal-actions">
              <Button variant="secondary" fullWidth onClick={() => setIsLastSaleModalOpen(false)}>
                Fechar
              </Button>
            </div>
          </div>
        )}
      </Modal>
    </div>
  )
}
