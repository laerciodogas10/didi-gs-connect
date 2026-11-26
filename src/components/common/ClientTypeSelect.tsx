import { useEffect } from 'react'
import { useClientTypes } from '../../hooks/useClientTypes'

interface ClientTypeSelectProps {
  value: string
  onChange: (type: string) => void
}

/** Começa no primeiro tipo da lista; mostra também um tipo antigo que já saiu da lista */
export default function ClientTypeSelect({ value, onChange }: ClientTypeSelectProps) {
  const { types, defaultType } = useClientTypes()

  useEffect(() => {
    if (!value && types.length > 0) onChange(defaultType)
  }, [value, types.length, defaultType, onChange])

  return (
    <select className="select-field" value={value} onChange={(e) => onChange(e.target.value)}>
      {value && !types.includes(value) && <option value={value}>{value}</option>}
      {types.map((type) => (
        <option key={type} value={type}>
          {type}
        </option>
      ))}
    </select>
  )
}
