import { useState, useEffect } from 'react'
import './HeroSection.css'

const DAYS = ['Domingo', 'Segunda-feira', 'Terça-feira', 'Quarta-feira', 'Quinta-feira', 'Sexta-feira', 'Sábado']

function currentDateTime() {
  const now = new Date()
  const day = String(now.getDate()).padStart(2, '0')
  const month = String(now.getMonth() + 1).padStart(2, '0')
  const minutes = String(now.getMinutes()).padStart(2, '0')
  const ampm = now.getHours() >= 12 ? 'PM' : 'AM'
  return {
    date: `${DAYS[now.getDay()]}, ${day}/${month}/${now.getFullYear()}`,
    time: `${now.getHours() % 12 || 12}:${minutes} ${ampm}`,
  }
}

export default function HeroSection() {
  const [dateTime, setDateTime] = useState(currentDateTime)

  useEffect(() => {
    const interval = setInterval(() => setDateTime(currentDateTime()), 60000)
    return () => clearInterval(interval)
  }, [])

  return (
    <div className="hero-section">
      <div className="hero-datetime">
        <span className="hero-date">{dateTime.date}</span>
        <span className="hero-time">{dateTime.time}</span>
      </div>
    </div>
  )
}
