import { FormEvent, ReactNode, useEffect, useRef, useState } from 'react'
import {
  GasDoPovoMethod,
  ORDER_PAYMENTS,
  OrderForm,
  OrderPayment,
  STORE_WHATSAPP,
  customerWhatsappMessage,
  orderSummary,
  whatsappUrl,
} from '../domain/order'
import { formatPhoneNumber } from '../utils/formatters'
import './PedidoPublicoPage.css'

// Página aberta pelos clientes, sem login. Não fala com o Firebase: pergunta
// o horário e envia o pedido para a função api/pedido.js.

const API = '/api/pedido'
const STORAGE_KEY = 'didigas-pedido-cliente'
const REDIRECT_SECONDS = 4
const MAX_QTD = 10

const MONTHS = ['Jan', 'Fev', 'Mar', 'Abr', 'Mai', 'Jun', 'Jul', 'Ago', 'Set', 'Out', 'Nov', 'Dez']

const PAYMENT_ICONS: Record<OrderPayment, string> = {
  Dinheiro: '💵',
  Pix: '⚡',
  Cartão: '💳',
  'Gás do Povo': '🔥',
}

type Status = { kind: 'loading' } | { kind: 'open' } | { kind: 'closed'; message: string } | { kind: 'error' }

/** Dados do cliente lembrados no navegador dele (o CPF não fica salvo) */
type SavedCustomer = Pick<
  OrderForm,
  'nome' | 'telefone' | 'aniversario' | 'rua' | 'numero' | 'bairro' | 'referencia' | 'formaPagto' | 'gasDoPovo'
>

const EMPTY_FORM: OrderForm = {
  nome: '',
  telefone: '',
  aniversario: '',
  rua: '',
  numero: '',
  bairro: '',
  referencia: '',
  observacao: '',
  qtd: 1,
  formaPagto: 'Dinheiro',
  gasDoPovo: null,
  cpf: null,
  latitude: null,
  longitude: null,
}

function loadSaved(): OrderForm {
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null') as Partial<SavedCustomer> | null
    return saved ? { ...EMPTY_FORM, ...saved } : EMPTY_FORM
  } catch {
    return EMPTY_FORM
  }
}

function save(form: OrderForm) {
  const { nome, telefone, aniversario, rua, numero, bairro, referencia, formaPagto, gasDoPovo } = form
  const saved: SavedCustomer = { nome, telefone, aniversario, rua, numero, bairro, referencia, formaPagto, gasDoPovo }
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(saved))
  } catch {
    // Navegador sem armazenamento: só não vem preenchido da próxima vez
  }
}

function formatCpf(value: string): string {
  const d = value.replace(/\D/g, '').slice(0, 11)
  return d
    .replace(/^(\d{3})(\d)/, '$1.$2')
    .replace(/^(\d{3})\.(\d{3})(\d)/, '$1.$2.$3')
    .replace(/\.(\d{3})(\d)/, '.$1-$2')
}

export default function PedidoPublicoPage() {
  const [status, setStatus] = useState<Status>({ kind: 'loading' })
  const [form, setForm] = useState<OrderForm>(loadSaved)
  const [sending, setSending] = useState(false)
  const [error, setError] = useState<string | null>(null)
  const [locating, setLocating] = useState(false)
  const [sent, setSent] = useState<OrderForm | null>(null)
  const [countdown, setCountdown] = useState(REDIRECT_SECONDS)
  const honeypot = useRef<HTMLInputElement>(null)

  useEffect(() => {
    document.title = 'Peça seu gás · Didi Gás'
    fetch(API)
      .then((r) => {
        if (!r.ok) throw new Error(`HTTP ${r.status}`)
        return r.json()
      })
      .then((data) => setStatus(data.open ? { kind: 'open' } : { kind: 'closed', message: data.message }))
      .catch(() => setStatus({ kind: 'error' }))
  }, [])

  const whatsappLink = sent ? whatsappUrl(STORE_WHATSAPP, customerWhatsappMessage(sent)) : ''

  useEffect(() => {
    if (!sent) return
    if (countdown <= 0) {
      window.location.href = whatsappLink
      return
    }
    const id = setTimeout(() => setCountdown(countdown - 1), 1000)
    return () => clearTimeout(id)
  }, [sent, countdown, whatsappLink])

  const set = <K extends keyof OrderForm>(key: K, value: OrderForm[K]) => setForm((f) => ({ ...f, [key]: value }))

  const [birthDay, birthMonth] = form.aniversario ? form.aniversario.split('/') : ['', '']
  const setBirthday = (day: string, month: string) => set('aniversario', day && month ? `${day}/${month}` : '')

  const choosePayment = (formaPagto: OrderPayment) =>
    setForm((f) => ({ ...f, formaPagto, gasDoPovo: formaPagto === 'Gás do Povo' ? f.gasDoPovo : null }))

  const useMyLocation = () => {
    if (!navigator.geolocation) {
      setError('Seu celular não permitiu pegar a localização')
      return
    }
    setLocating(true)
    navigator.geolocation.getCurrentPosition(
      (pos) => {
        setForm((f) => ({ ...f, latitude: pos.coords.latitude, longitude: pos.coords.longitude }))
        setLocating(false)
      },
      () => {
        setError('Não conseguimos sua localização. Confira se o GPS está ligado e permita o acesso.')
        setLocating(false)
      },
      { enableHighAccuracy: true, timeout: 15000 }
    )
  }

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    if (sending) return
    if (form.formaPagto === 'Gás do Povo' && !form.gasDoPovo) {
      setError('No Gás do Povo, escolha CPF ou Cartão do benefício')
      return
    }
    setSending(true)
    setError(null)
    try {
      const body = {
        ...form,
        cpf: form.gasDoPovo === 'CPF' ? form.cpf : null,
        website: honeypot.current?.value || '',
      }
      const response = await fetch(API, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(body),
      })
      const data = await response.json().catch(() => ({}))
      if (!response.ok) throw new Error(data.error || 'Não foi possível enviar o pedido')
      save(form)
      setSent({ ...form, telefone: formatPhoneNumber(form.telefone), cpf: body.cpf })
      window.scrollTo(0, 0)
    } catch (err: any) {
      setError(err.message || 'Sem conexão. Tente de novo.')
    } finally {
      setSending(false)
    }
  }

  if (sent) {
    return (
      <Shell>
        <div className="pp-card pp-success">
          <div className="pp-success-icon">✅</div>
          <h1>Pedido recebido!</h1>
          <p>Seu pedido já chegou para a gente. Confira:</p>
          <pre className="pp-summary">{orderSummary(sent)}</pre>
          <p className="pp-muted">
            {countdown > 0
              ? `Abrindo o WhatsApp em ${countdown}s para você enviar o resumo...`
              : 'Abrindo o WhatsApp...'}
          </p>
          <a className="pp-btn pp-btn-whatsapp" href={whatsappLink}>
            Enviar no WhatsApp agora
          </a>
        </div>
      </Shell>
    )
  }

  if (status.kind === 'loading') {
    return (
      <Shell>
        <div className="pp-card pp-center pp-muted">Carregando...</div>
      </Shell>
    )
  }

  if (status.kind === 'closed' || status.kind === 'error') {
    return (
      <Shell>
        <div className="pp-card pp-center">
          <div className="pp-success-icon">{status.kind === 'closed' ? '🕒' : '⚠️'}</div>
          <h1>{status.kind === 'closed' ? 'Estamos fechados agora' : 'Não foi possível abrir o pedido'}</h1>
          <p>
            {status.kind === 'closed'
              ? status.message
              : 'Tente de novo em instantes ou fale com a gente pelo WhatsApp.'}
          </p>
          <a className="pp-btn pp-btn-whatsapp" href={whatsappUrl(STORE_WHATSAPP, 'Olá! Quero pedir gás.')}>
            Falar no WhatsApp
          </a>
        </div>
      </Shell>
    )
  }

  return (
    <Shell>
      <form className="pp-card" onSubmit={handleSubmit}>
        <h1>Peça seu gás P13</h1>
        <p className="pp-muted">Preencha e toque em Fazer pedido. Entregamos na sua porta 🛵</p>

        <Field label="Seu nome">
          <input required autoComplete="name" value={form.nome} onChange={(e) => set('nome', e.target.value)} />
        </Field>

        <Field label="WhatsApp (com DDD)">
          <input
            required
            type="tel"
            inputMode="tel"
            autoComplete="tel"
            placeholder="(83) 99999-9999"
            value={formatPhoneNumber(form.telefone) || form.telefone}
            onChange={(e) => set('telefone', e.target.value.replace(/\D/g, '').slice(0, 13))}
          />
        </Field>

        <Field label="Aniversário (opcional)">
          <div className="pp-row">
            <select value={birthDay} onChange={(e) => setBirthday(e.target.value, birthMonth)}>
              <option value="">Dia</option>
              {Array.from({ length: 31 }, (_, i) => String(i + 1).padStart(2, '0')).map((d) => (
                <option key={d} value={d}>{d}</option>
              ))}
            </select>
            <select value={birthMonth} onChange={(e) => setBirthday(birthDay, e.target.value)}>
              <option value="">Mês</option>
              {MONTHS.map((m, i) => (
                <option key={m} value={String(i + 1).padStart(2, '0')}>{m}</option>
              ))}
            </select>
          </div>
        </Field>

        <h2>Endereço de entrega</h2>
        <Field label="Rua">
          <input required autoComplete="address-line1" value={form.rua} onChange={(e) => set('rua', e.target.value)} />
        </Field>
        <div className="pp-row">
          <Field label="Número" className="pp-narrow">
            <input required inputMode="text" value={form.numero} onChange={(e) => set('numero', e.target.value)} />
          </Field>
          <Field label="Bairro">
            <input required value={form.bairro} onChange={(e) => set('bairro', e.target.value)} />
          </Field>
        </div>
        <Field label="Ponto de referência">
          <input
            placeholder="Ex.: perto da padaria, portão azul"
            value={form.referencia}
            onChange={(e) => set('referencia', e.target.value)}
          />
        </Field>
        <button type="button" className="pp-btn pp-btn-light" onClick={useMyLocation} disabled={locating}>
          {locating ? 'Pegando localização...' : form.latitude != null ? '📍 Localização adicionada ✓' : '📍 Usar minha localização'}
        </button>

        <h2>Quantos botijões?</h2>
        <div className="pp-qty">
          <button type="button" onClick={() => set('qtd', Math.max(1, form.qtd - 1))} aria-label="Menos">−</button>
          <span>{form.qtd}</span>
          <button type="button" onClick={() => set('qtd', Math.min(MAX_QTD, form.qtd + 1))} aria-label="Mais">+</button>
        </div>

        <h2>Forma de pagamento</h2>
        <div className="pp-options">
          {ORDER_PAYMENTS.map((p) => (
            <button
              key={p}
              type="button"
              className={`pp-option ${form.formaPagto === p ? 'selected' : ''}`}
              onClick={() => choosePayment(p)}
            >
              <span>{PAYMENT_ICONS[p]}</span> {p}
            </button>
          ))}
        </div>

        {form.formaPagto === 'Gás do Povo' && (
          <div className="pp-subbox">
            <div className="pp-muted">Como você vai passar o benefício na maquineta?</div>
            <div className="pp-options pp-options-2">
              {(['CPF', 'Cartão'] as GasDoPovoMethod[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  className={`pp-option ${form.gasDoPovo === m ? 'selected' : ''}`}
                  onClick={() => set('gasDoPovo', m)}
                >
                  {m === 'CPF' ? 'CPF' : 'Cartão do benefício'}
                </button>
              ))}
            </div>
            {form.gasDoPovo === 'CPF' && (
              <Field label="CPF">
                <input
                  required
                  inputMode="numeric"
                  placeholder="000.000.000-00"
                  value={formatCpf(form.cpf || '')}
                  onChange={(e) => set('cpf', e.target.value.replace(/\D/g, '').slice(0, 11))}
                />
              </Field>
            )}
          </div>
        )}

        <Field label="Observação (opcional)">
          <textarea
            rows={2}
            placeholder="Ex.: troco para R$ 200, deixar com o porteiro"
            value={form.observacao}
            onChange={(e) => set('observacao', e.target.value)}
          />
        </Field>

        {/* Campo escondido contra robôs */}
        <input ref={honeypot} name="website" tabIndex={-1} autoComplete="off" className="pp-hidden" aria-hidden="true" />

        {error && <div className="pp-error">{error}</div>}

        <button type="submit" className="pp-btn pp-btn-primary" disabled={sending}>
          {sending ? 'Enviando...' : 'Fazer pedido'}
        </button>
      </form>
    </Shell>
  )
}

function Shell({ children }: { children: ReactNode }) {
  return (
    <div className="pp-page">
      <header className="pp-header">
        <img src="/logo.png" alt="Didi Gás" />
      </header>
      <main className="pp-main">{children}</main>
    </div>
  )
}

function Field({ label, className = '', children }: { label: string; className?: string; children: ReactNode }) {
  return (
    <label className={`pp-field ${className}`}>
      <span>{label}</span>
      {children}
    </label>
  )
}
