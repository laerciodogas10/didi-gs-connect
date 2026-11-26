import { useState, FormEvent, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { useAuth } from '../hooks/useAuth'
import Card from '../components/common/Card'
import Input from '../components/common/Input'
import Button from '../components/common/Button'
import './LoginPage.css'

export default function LoginPage() {
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [localError, setLocalError] = useState<string | null>(null)
  const { login, loading, error, user } = useAuth()
  const navigate = useNavigate()

  useEffect(() => {
    if (user) {
      navigate('/vender', { replace: true })
    }
  }, [user, navigate])

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault()
    setLocalError(null)

    if (!email.trim() || !password.trim()) {
      setLocalError('Preencha todos os campos')
      return
    }

    try {
      await login(email.trim(), password)
      navigate('/vender')
    } catch (err: any) {
      setLocalError(err.message || 'Erro ao fazer login')
    }
  }

  return (
    <div className="login-page">
      <div className="login-container">
        <Card>
          <div className="login-header">
            <i className="fa-solid fa-fire login-icon"></i>
            <h1>DidiGás</h1>
            <p className="login-subtitle">Faça login para continuar</p>
          </div>

          <form onSubmit={handleSubmit} className="login-form">
            {localError && (
              <div className="login-error">
                <i className="fa-solid fa-triangle-exclamation"></i>
                <span>{localError}</span>
              </div>
            )}

            {error && !localError && (
              <div className="login-error">
                <i className="fa-solid fa-triangle-exclamation"></i>
                <span>{error}</span>
              </div>
            )}

            <Input
              type="email"
              label="Email"
              placeholder="seu@email.com"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              required
              autoComplete="email"
              disabled={loading}
            />

            <Input
              type="password"
              label="Senha"
              placeholder="Digite sua senha"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              required
              autoComplete="current-password"
              disabled={loading}
            />

            <Button
              type="submit"
              variant="primary"
              fullWidth
              loading={loading}
              disabled={loading}
            >
              <i className="fa-solid fa-sign-in-alt"></i> Entrar
            </Button>
          </form>
        </Card>
      </div>
    </div>
  )
}
