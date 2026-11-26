import { useEffect, useState } from 'react'
import { getClients } from '../../services/firebase/clients'
import { UpcomingBirthday, birthdayMessage, upcomingBirthdays } from '../../domain/client'
import { whatsappUrl } from '../../domain/order'
import { cleanPhoneNumber, localDateKey } from '../../utils/formatters'

const WEEK = 7
const STORAGE_KEY = 'didigas-aniversariantes'

/**
 * Ler todos os clientes gasta uma leitura por cliente da cota diária do
 * Firebase: a lista da semana é calculada uma vez por dia e guardada no aparelho.
 */
async function loadBirthdays(): Promise<UpcomingBirthday[]> {
  const today = localDateKey(new Date())
  try {
    const saved = JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null')
    if (saved?.day === today) return saved.birthdays
  } catch {
    // sem cache: busca de novo
  }
  const birthdays = upcomingBirthdays(await getClients(), new Date(), WEEK)
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ day: today, birthdays }))
  } catch {
    // sem armazenamento: só busca de novo na próxima vez
  }
  return birthdays
}

function whenText(daysAway: number): string {
  if (daysAway === 0) return 'hoje'
  if (daysAway === 1) return 'amanhã'
  return `em ${daysAway} dias`
}

export default function BirthdaysCard() {
  const [birthdays, setBirthdays] = useState<UpcomingBirthday[]>([])
  const [showWeek, setShowWeek] = useState(false)

  useEffect(() => {
    loadBirthdays()
      .then(setBirthdays)
      .catch((err) => console.error('Erro ao carregar aniversariantes:', err))
  }, [])

  const today = birthdays.filter((b) => b.daysAway === 0)
  const week = birthdays.filter((b) => b.daysAway > 0)
  const list = showWeek ? birthdays : today

  return (
    <div className="birthdays-card">
      <div className="birthdays-header">
        <h3>🎂 Aniversariantes de hoje {today.length > 0 && `(${today.length})`}</h3>
        {week.length > 0 && (
          <button type="button" className="order-link-btn" onClick={() => setShowWeek(!showWeek)}>
            {showWeek ? 'só hoje' : `+ ${week.length} na semana`}
          </button>
        )}
      </div>

      {list.length === 0 && <div className="order-muted">Ninguém faz aniversário hoje.</div>}

      {list.map(({ client, daysAway }) => {
        const phone = cleanPhoneNumber(client.telefone)
        return (
          <div key={client.id} className="birthday-row">
            <div>
              <div className="birthday-name">{client.nome}</div>
              <div className="order-muted">
                {client.nascimento!.slice(8, 10)}/{client.nascimento!.slice(5, 7)} · {whenText(daysAway)}
              </div>
            </div>
            {phone.length >= 10 ? (
              <a
                className="order-btn order-btn-whatsapp"
                href={whatsappUrl(phone, birthdayMessage(client.nome))}
                target="_blank"
                rel="noreferrer"
              >
                🎉 Mandar parabéns
              </a>
            ) : (
              <span className="order-muted">sem WhatsApp</span>
            )}
          </div>
        )
      })}
    </div>
  )
}
