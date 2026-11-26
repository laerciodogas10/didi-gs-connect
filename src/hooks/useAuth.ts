import { useState, useEffect } from 'react'
import { useNavigate } from 'react-router-dom'
import { signInWithEmailAndPassword, sendPasswordResetEmail, signOut, onAuthStateChanged, User } from 'firebase/auth'
import { auth } from '../services/firebase/config'

// Um único listener do Firebase Auth para todos os componentes
let globalUser: User | null = auth.currentUser
let globalLoading = !auth.currentUser
let isListenerInitialized = false
const subscribers = new Set<(user: User | null, loading: boolean) => void>()

function publish(user: User | null) {
  globalUser = user
  globalLoading = false
  subscribers.forEach((cb) => cb(user, false))
}

function setupAuthListener() {
  if (isListenerInitialized) return
  isListenerInitialized = true
  if (auth.currentUser) publish(auth.currentUser)

  // Offline o Firebase Auth pode demorar a responder: depois de 2s segue com o usuário em cache
  const timeoutId = setTimeout(() => {
    if (globalLoading) publish(auth.currentUser)
  }, 2000)

  onAuthStateChanged(
    auth,
    (user) => {
      clearTimeout(timeoutId)
      publish(user)
    },
    (err) => {
      clearTimeout(timeoutId)
      console.warn('Auth state error, proceeding with cached user:', err)
      publish(auth.currentUser)
    }
  )
}

const AUTH_ERRORS: Record<string, string> = {
  'auth/user-not-found': 'Usuário não encontrado',
  'auth/wrong-password': 'Senha incorreta',
  'auth/invalid-email': 'Email inválido',
  'auth/too-many-requests': 'Muitas tentativas. Tente novamente mais tarde',
}

function authErrorMessage(code: string | undefined, fallback: string): string {
  return (code && AUTH_ERRORS[code]) || fallback
}

export function useAuth() {
  setupAuthListener()

  const [user, setUser] = useState<User | null>(globalUser)
  const [loading, setLoading] = useState<boolean>(globalLoading)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const handleChange = (newUser: User | null, newLoading: boolean) => {
      setUser(newUser)
      setLoading(newLoading)
    }
    subscribers.add(handleChange)
    // O estado pode ter mudado antes de montar
    handleChange(globalUser, globalLoading)
    return () => {
      subscribers.delete(handleChange)
    }
  }, [])

  const login = async (email: string, password: string) => {
    try {
      setError(null)
      setLoading(true)
      await signInWithEmailAndPassword(auth, email, password)
    } catch (err: any) {
      const errorMessage = authErrorMessage(err.code, 'Erro ao fazer login. Verifique suas credenciais')
      setError(errorMessage)
      throw new Error(errorMessage)
    } finally {
      setLoading(false)
    }
  }

  return { user, loading, error, login }
}

/** Envia o email de redefinição; lança Error com a mensagem para o usuário */
export async function sendPasswordReset(email: string): Promise<void> {
  try {
    await sendPasswordResetEmail(auth, email)
  } catch (err: any) {
    console.error('Erro ao enviar email de redefinição:', err)
    throw new Error(authErrorMessage(err.code, 'Erro ao enviar email de redefinição. Tente novamente.'))
  }
}

/** Pergunta, sai da conta e volta para o login */
export function useLogout() {
  const navigate = useNavigate()
  return async () => {
    if (!confirm('Deseja realmente sair?')) return
    try {
      await signOut(auth)
      publish(null)
      navigate('/login')
    } catch (error) {
      console.error('Erro ao fazer logout:', error)
      alert('Erro ao fazer logout. Tente novamente.')
    }
  }
}
