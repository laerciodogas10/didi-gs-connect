import { ButtonHTMLAttributes, ReactNode } from 'react'
import './Button.css'

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: 'primary' | 'danger' | 'secondary'
  children: ReactNode
  fullWidth?: boolean
  loading?: boolean
}

export default function Button({
  variant = 'primary',
  children,
  fullWidth = false,
  loading = false,
  disabled,
  className = '',
  ...props
}: ButtonProps) {
  return (
    <button
      className={`btn btn-${variant} ${fullWidth ? 'btn-full' : ''} ${className}`}
      disabled={disabled || loading}
      {...props}
    >
      {loading ? (
        <>
          <i className="fa-solid fa-spinner fa-spin"></i>
          <span>Processando...</span>
        </>
      ) : (
        children
      )}
    </button>
  )
}
