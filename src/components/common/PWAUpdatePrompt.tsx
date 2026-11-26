import { useEffect, useState } from 'react'
import { useRegisterSW } from 'virtual:pwa-register/react'
import './PWAUpdatePrompt.css'

export default function PWAUpdatePrompt() {
  const {
    offlineReady: [offlineReady, setOfflineReady],
    needRefresh: [needRefresh, setNeedRefresh],
    updateServiceWorker,
  } = useRegisterSW({
    onRegistered(r: ServiceWorkerRegistration | undefined) {
      console.log('SW Registered: ', r)
    },
    onRegisterError(error: Error) {
      console.log('SW registration error', error)
    },
  })

  const [showPrompt, setShowPrompt] = useState(false)

  useEffect(() => {
    if (needRefresh) {
      setShowPrompt(true)
    }
  }, [needRefresh])

  const close = () => {
    setOfflineReady(false)
    setNeedRefresh(false)
    setShowPrompt(false)
  }

  const update = () => {
    updateServiceWorker(true)
    setShowPrompt(false)
  }

  if (!showPrompt && !offlineReady) {
    return null
  }

  return (
    <div className="pwa-update-prompt">
      <div className="pwa-update-prompt-content">
        {offlineReady ? (
          <div className="pwa-update-message">
            <i className="fa-solid fa-check-circle"></i>
            <span>App pronto para uso offline</span>
            <button onClick={close} className="pwa-update-close">
              <i className="fa-solid fa-times"></i>
            </button>
          </div>
        ) : needRefresh ? (
          <div className="pwa-update-message pwa-update-available">
            <i className="fa-solid fa-download"></i>
            <span>Nova versão disponível</span>
            <div className="pwa-update-actions">
              <button onClick={update} className="pwa-update-button">
                Atualizar
              </button>
              <button onClick={close} className="pwa-update-close">
                Depois
              </button>
            </div>
          </div>
        ) : null}
      </div>
    </div>
  )
}
