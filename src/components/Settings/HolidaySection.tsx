import { useEffect, useState } from 'react'
import Button from '../common/Button'
import { isTodayLocalHoliday, setTodayLocalHoliday } from '../../services/firebase/holiday'

/** Link de pedidos: em feriado local o atendimento vai só até 12h */
export default function HolidaySection() {
  const [holiday, setHoliday] = useState<boolean | null>(null)
  const [saving, setSaving] = useState(false)

  useEffect(() => {
    isTodayLocalHoliday()
      .then(setHoliday)
      .catch((err) => {
        console.error('Erro ao ler feriado:', err)
        setHoliday(false)
      })
  }, [])

  const toggle = async () => {
    setSaving(true)
    try {
      await setTodayLocalHoliday(!holiday)
      setHoliday(!holiday)
    } catch (err) {
      console.error('Erro ao salvar feriado:', err)
      alert('❌ Não foi possível salvar. Verifique a internet.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <div className="settings-section">
      <div className="settings-section-header">
        <i className="fa-solid fa-calendar-day"></i>
        <h3>Link de pedidos</h3>
      </div>
      <div className="settings-section-content">
        <p style={{ fontSize: '13px', color: 'var(--text-muted)', marginBottom: '10px' }}>
          Seg a sáb: 7h às 19h · Domingos e feriados: 7h às 12h. Feriados nacionais já são automáticos;
          marque aqui os feriados da cidade.
        </p>
        <Button
          variant={holiday ? 'danger' : 'secondary'}
          fullWidth
          loading={saving}
          disabled={holiday === null}
          onClick={toggle}
        >
          {holiday ? '🎉 Hoje é feriado (toque para desmarcar)' : 'Marcar "Hoje é feriado"'}
        </Button>
      </div>
    </div>
  )
}
