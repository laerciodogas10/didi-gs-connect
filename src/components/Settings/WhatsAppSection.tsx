import { useEffect, useRef, useState } from 'react'
import Button from '../common/Button'
import {
  WhatsAppConnection,
  finishWhatsAppConnection,
  getWhatsAppConnection,
} from '../../services/firebase/whatsapp'
import { formatDate } from '../../utils/formatters'

// Liga o número do gás ao sistema pela Coexistência da Meta: o número continua
// no app WhatsApp Business do celular e o sistema passa a receber as mensagens.
// O botão abre o cadastro incorporado da Meta (Embedded Signup), onde se lê um
// QR code com o WhatsApp Business.

const APP_ID = import.meta.env.VITE_META_APP_ID
const CONFIG_ID = import.meta.env.VITE_META_CONFIG_ID
const GRAPH_VERSION = import.meta.env.VITE_META_GRAPH_VERSION || 'v23.0'

interface FacebookSdk {
  init(options: Record<string, unknown>): void
  login(callback: (response: { authResponse?: { code?: string } }) => void, options: Record<string, unknown>): void
}

declare global {
  interface Window {
    FB?: FacebookSdk
    fbAsyncInit?: () => void
  }
}

let sdkPromise: Promise<FacebookSdk> | null = null

function loadFacebookSdk(): Promise<FacebookSdk> {
  sdkPromise ??= new Promise((resolve, reject) => {
    window.fbAsyncInit = () => {
      window.FB!.init({ appId: APP_ID, autoLogAppEvents: true, xfbml: false, version: GRAPH_VERSION })
      resolve(window.FB!)
    }
    const script = document.createElement('script')
    script.src = 'https://connect.facebook.net/pt_BR/sdk.js'
    script.async = true
    script.crossOrigin = 'anonymous'
    script.onerror = () => {
      sdkPromise = null
      reject(new Error('Não foi possível carregar o Facebook. Verifique a internet.'))
    }
    document.body.appendChild(script)
  })
  return sdkPromise
}

interface SignupSession {
  wabaId?: string
  phoneNumberId?: string
}

export default function WhatsAppSection() {
  const [connection, setConnection] = useState<WhatsAppConnection | null | undefined>(undefined)
  const [busy, setBusy] = useState(false)
  const [message, setMessage] = useState<string | null>(null)
  const session = useRef<SignupSession>({})

  useEffect(() => {
    getWhatsAppConnection()
      .then(setConnection)
      .catch(() => setConnection(null))
  }, [])

  // A janela da Meta avisa por mensagem quais contas foram ligadas
  useEffect(() => {
    const onMessage = (event: MessageEvent) => {
      if (!event.origin.endsWith('facebook.com')) return
      try {
        const data = typeof event.data === 'string' ? JSON.parse(event.data) : event.data
        if (data?.type !== 'WA_EMBEDDED_SIGNUP') return
        if (String(data.event || '').startsWith('FINISH')) {
          session.current = { wabaId: data.data?.waba_id, phoneNumberId: data.data?.phone_number_id }
        } else if (data.event === 'CANCEL') {
          setMessage(`Cadastro interrompido${data.data?.current_step ? ` na etapa ${data.data.current_step}` : ''}.`)
        } else if (data.event === 'ERROR') {
          setMessage(`A Meta mostrou um erro: ${data.data?.error_message || 'desconhecido'}`)
        }
      } catch {
        // mensagens de outros scripts do Facebook
      }
    }
    window.addEventListener('message', onMessage)
    return () => window.removeEventListener('message', onMessage)
  }, [])

  const connect = async () => {
    if (!APP_ID || !CONFIG_ID) {
      setMessage('Faltam VITE_META_APP_ID e VITE_META_CONFIG_ID na Vercel.')
      return
    }
    setBusy(true)
    setMessage(null)
    session.current = {}
    try {
      const FB = await loadFacebookSdk()
      FB.login(
        (response) => {
          const code = response.authResponse?.code
          // A mensagem com os ids pode chegar logo depois do login
          setTimeout(async () => {
            const { wabaId, phoneNumberId } = session.current
            if (!code || !wabaId) {
              setMessage('O cadastro não terminou. Tente de novo.')
              setBusy(false)
              return
            }
            try {
              await finishWhatsAppConnection({ code, wabaId, phoneNumberId })
              setConnection(await getWhatsAppConnection())
              setMessage('✅ WhatsApp conectado! Os contatos novos vão aparecer em Cadastro.')
            } catch (err) {
              setMessage(`❌ ${(err as Error).message}`)
            } finally {
              setBusy(false)
            }
          }, 1500)
        },
        {
          config_id: CONFIG_ID,
          response_type: 'code',
          override_default_response_type: true,
          extras: {
            setup: {},
            featureType: 'whatsapp_business_app_onboarding',
            sessionInfoVersion: '3',
          },
        }
      )
    } catch (err) {
      setMessage(`❌ ${(err as Error).message}`)
      setBusy(false)
    }
  }

  return (
    <div className="settings-section">
      <div className="settings-section-header">
        <i className="fa-brands fa-whatsapp"></i>
        <h3>WhatsApp do gás</h3>
      </div>
      <div className="settings-section-content">
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '10px' }}>
          Só leitura: o sistema recebe as mensagens para cadastrar clientes novos, mas nunca envia nada.
          O WhatsApp Business continua no celular, com as notificações de sempre.
        </p>
        {connection && (
          <p style={{ fontSize: '13px', marginBottom: '10px' }}>
            ✅ Conectado desde {formatDate(connection.conectadoAt.toDate())}
          </p>
        )}
        <Button
          variant={connection ? 'secondary' : 'primary'}
          fullWidth
          loading={busy}
          disabled={connection === undefined}
          onClick={connect}
        >
          {connection ? 'Conectar de novo' : 'Conectar WhatsApp'}
        </Button>
        {message && <p style={{ fontSize: '13px', marginTop: '10px' }}>{message}</p>}
      </div>
    </div>
  )
}
