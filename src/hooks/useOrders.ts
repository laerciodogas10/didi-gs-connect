import { useEffect, useState } from 'react'
import { subscribeOrders } from '../services/firebase/orders'
import { Order, isOpenOrder } from '../domain/order'

// Uma única escuta do Firestore para o app todo: a aba Pedidos e o contador
// na barra de baixo leem a mesma lista. Ela começa no primeiro uso e fica
// ligada enquanto o app está aberto, para tocar o alerta em qualquer tela.

interface OrdersState {
  orders: Order[]
  loading: boolean
  error: string | null
}

let state: OrdersState = { orders: [], loading: true, error: null }
const listeners = new Set<(state: OrdersState) => void>()
let started = false
let knownOpenIds: Set<string> | null = null

function setState(patch: Partial<OrdersState>) {
  state = { ...state, ...patch }
  listeners.forEach((listener) => listener(state))
}

// O navegador só deixa tocar som depois que a pessoa tocou na tela
let audio: AudioContext | null = null
function unlockAudio() {
  if (!audio) audio = new AudioContext()
  if (audio.state === 'suspended') audio.resume()
}

function playAlert() {
  if (!audio || audio.state !== 'running') return
  const now = audio.currentTime
  ;[0, 0.25, 0.5].forEach((offset, i) => {
    const osc = audio!.createOscillator()
    const gain = audio!.createGain()
    osc.frequency.value = i === 2 ? 1175 : 880
    gain.gain.setValueAtTime(0.3, now + offset)
    gain.gain.exponentialRampToValueAtTime(0.001, now + offset + 0.2)
    osc.connect(gain).connect(audio!.destination)
    osc.start(now + offset)
    osc.stop(now + offset + 0.2)
  })
}

function start() {
  if (started) return
  started = true
  window.addEventListener('pointerdown', unlockAudio)

  subscribeOrders(
    (orders) => {
      const openIds = new Set(orders.filter(isOpenOrder).map((o) => o.id))
      // A primeira leitura só registra o que já existia
      if (knownOpenIds && [...openIds].some((id) => !knownOpenIds!.has(id))) playAlert()
      knownOpenIds = openIds
      setState({ orders, loading: false, error: null })
    },
    (error) => {
      console.error('Erro ao ouvir pedidos:', error)
      setState({ loading: false, error: 'Não foi possível carregar os pedidos' })
    }
  )
}

export function useOrders(): OrdersState {
  const [current, setCurrent] = useState(state)
  useEffect(() => {
    start()
    listeners.add(setCurrent)
    setCurrent(state)
    return () => {
      listeners.delete(setCurrent)
    }
  }, [])
  return current
}

export function useOpenOrderCount(): number {
  return useOrders().orders.filter(isOpenOrder).length
}
