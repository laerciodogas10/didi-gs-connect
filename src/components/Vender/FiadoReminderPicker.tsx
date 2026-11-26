import { useState, useEffect } from 'react'
import { localDateKey } from '../../utils/formatters'
import './FiadoReminderPicker.css'

interface FiadoReminderPickerProps {
  date: string
  time: string
  onDateChange: (date: string) => void
  onTimeChange: (time: string) => void
}

export function getDefaultDate(): string {
  return localDateKey(new Date())
}

/** Próxima hora cheia, no máximo 23:00 */
export function getDefaultTime(): string {
  const hour = Math.min(new Date().getHours() + 1, 23)
  return `${String(hour).padStart(2, '0')}:00`
}

function formatDateLabel(dateStr: string): string {
  if (!dateStr) return ''
  const [year, month, day] = dateStr.split('-').map(Number)
  const date = new Date(year, month - 1, day)
  const today = new Date()
  today.setHours(0, 0, 0, 0)
  const tomorrow = new Date(today)
  tomorrow.setDate(tomorrow.getDate() + 1)

  if (date.getTime() === today.getTime()) return 'Hoje'
  if (date.getTime() === tomorrow.getTime()) return 'Amanhã'

  return date.toLocaleDateString('pt-BR', {
    weekday: 'short',
    day: '2-digit',
    month: '2-digit',
  })
}

function formatTimeLabel(timeStr: string): string {
  if (!timeStr) return ''
  const [hours, minutes] = timeStr.split(':').map(Number)
  const h = hours % 12 || 12
  const ampm = hours >= 12 ? 'PM' : 'AM'
  return `${h}:${String(minutes).padStart(2, '0')} ${ampm}`
}

export default function FiadoReminderPicker({
  date,
  time,
  onDateChange,
  onTimeChange,
}: FiadoReminderPickerProps) {
  const [isVisible, setIsVisible] = useState(false)

  useEffect(() => {
    // A classe entra depois do primeiro quadro para a transição CSS acontecer
    requestAnimationFrame(() => setIsVisible(true))
  }, [])

  return (
    <div className={`fiado-reminder ${isVisible ? 'fiado-reminder--visible' : ''}`}>
      <div className="fiado-reminder__header">
        <i className="fa-solid fa-bell"></i>
        <span>Lembrete de Cobrança</span>
      </div>

      <div className="fiado-reminder__fields">
        <div className="fiado-reminder__field">
          <div className="fiado-reminder__field-icon">
            <i className="fa-solid fa-calendar"></i>
          </div>
          <div className="fiado-reminder__field-info">
            <span className="fiado-reminder__field-label">Data</span>
            <span className="fiado-reminder__field-value">{formatDateLabel(date)}</span>
          </div>
          <input
            type="date"
            className="fiado-reminder__input-overlay"
            value={date}
            min={getDefaultDate()}
            onChange={(e) => onDateChange(e.target.value)}
          />
        </div>

        <div className="fiado-reminder__field">
          <div className="fiado-reminder__field-icon">
            <i className="fa-solid fa-clock"></i>
          </div>
          <div className="fiado-reminder__field-info">
            <span className="fiado-reminder__field-label">Horário</span>
            <span className="fiado-reminder__field-value">{formatTimeLabel(time)}</span>
          </div>
          <input
            type="time"
            className="fiado-reminder__input-overlay"
            value={time}
            onChange={(e) => onTimeChange(e.target.value)}
          />
        </div>
      </div>
    </div>
  )
}
