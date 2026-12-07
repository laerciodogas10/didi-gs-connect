import { useState } from 'react'
import { sendPasswordReset, useAuth, useLogout } from '../hooks/useAuth'
import { useClientTypes } from '../hooks/useClientTypes'
import { IMPORTS } from '../services/import'
import Card from '../components/common/Card'
import Button from '../components/common/Button'
import Input from '../components/common/Input'
import UploadSection from '../components/Settings/UploadSection'
import HolidaySection from '../components/Settings/HolidaySection'
import WhatsAppSection from '../components/Settings/WhatsAppSection'
import './SettingsPage.css'

export default function SettingsPage() {
  const { user } = useAuth()
  const handleLogout = useLogout()
  const [isResettingPassword, setIsResettingPassword] = useState(false)
  const [passwordResetMessage, setPasswordResetMessage] = useState<string | null>(null)
  const [passwordResetError, setPasswordResetError] = useState<string | null>(null)

  const {
    types: clientTypes,
    addType,
    removeType,
    renameType,
    error: typesError,
  } = useClientTypes()
  const [newTypeName, setNewTypeName] = useState('')
  const [editingType, setEditingType] = useState<string | null>(null)
  const [editingTypeName, setEditingTypeName] = useState('')
  const [isSavingType, setIsSavingType] = useState(false)

  const handlePasswordReset = async () => {
    if (!user?.email) {
      setPasswordResetError('Email não encontrado. Não é possível redefinir a senha.')
      return
    }

    setIsResettingPassword(true)
    setPasswordResetError(null)
    setPasswordResetMessage(null)

    try {
      await sendPasswordReset(user.email)
      setPasswordResetMessage('Email de redefinição de senha enviado! Verifique sua caixa de entrada.')
    } catch (error: any) {
      setPasswordResetError(error.message)
    } finally {
      setIsResettingPassword(false)
    }
  }

  /** Mostra o erro e libera os botões; a mensagem de regra (tipo repetido...) vem de typesError */
  const saveTypes = async (action: () => Promise<void>, errorMessage: string) => {
    setIsSavingType(true)
    try {
      await action()
      return true
    } catch {
      alert(errorMessage)
      return false
    } finally {
      setIsSavingType(false)
    }
  }

  const handleAddType = async () => {
    if (!newTypeName.trim()) return
    if (await saveTypes(() => addType(newTypeName), 'Erro ao adicionar tipo')) setNewTypeName('')
  }

  const handleRenameType = async (oldType: string) => {
    if (await saveTypes(() => renameType(oldType, editingTypeName), 'Erro ao renomear tipo')) {
      setEditingType(null)
      setEditingTypeName('')
    }
  }

  const handleRemoveType = async (typeToRemove: string) => {
    if (!confirm(`Remover o tipo "${typeToRemove}"?`)) return
    await saveTypes(() => removeType(typeToRemove), 'Erro ao remover tipo')
  }

  return (
    <div className="container settings-page">
      <Card>
        <h2 style={{ fontSize: '18px', fontWeight: 'bold', marginBottom: '20px', borderBottom: '1px solid var(--gray-border)', paddingBottom: '10px' }}>
          Configurações
        </h2>

        <div className="settings-section">
          <div className="settings-section-header">
            <i className="fa-solid fa-user"></i>
            <h3>Informações da Conta</h3>
          </div>
          <div className="settings-section-content">
            {user && (
              <div className="user-info">
                <div className="user-info-item">
                  <span className="user-info-label">Email:</span>
                  <span className="user-info-value">{user.email || 'Não informado'}</span>
                </div>
                {user.displayName && (
                  <div className="user-info-item">
                    <span className="user-info-label">Nome:</span>
                    <span className="user-info-value">{user.displayName}</span>
                  </div>
                )}
              </div>
            )}
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-header">
            <i className="fa-solid fa-key"></i>
            <h3>Segurança</h3>
          </div>
          <div className="settings-section-content">
            <div className="password-reset-container">
              <p className="password-reset-description">
                Para redefinir sua senha, enviaremos um email com instruções para o endereço cadastrado.
              </p>
              {passwordResetMessage && (
                <div className="password-reset-success">
                  <i className="fa-solid fa-check-circle"></i>
                  <span>{passwordResetMessage}</span>
                </div>
              )}
              {passwordResetError && (
                <div className="password-reset-error">
                  <i className="fa-solid fa-triangle-exclamation"></i>
                  <span>{passwordResetError}</span>
                </div>
              )}
              <Button
                variant="secondary"
                fullWidth
                loading={isResettingPassword}
                onClick={handlePasswordReset}
                disabled={!user?.email || isResettingPassword}
              >
                <i className="fa-solid fa-envelope"></i> Enviar Email de Redefinição
              </Button>
            </div>
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-header">
            <i className="fa-solid fa-database"></i>
            <h3>Importação de Dados</h3>
          </div>
          <div className="settings-section-content">
            <p className="upload-section-intro">
              Faça upload de arquivos Excel (.xlsx) para importar dados para o banco de dados.
              Apenas novos registros serão adicionados (duplicados serão ignorados).
            </p>
            
            {IMPORTS.map((spec) => (
              <UploadSection key={spec.sheetName} spec={spec} />
            ))}
          </div>
        </div>

        <div className="settings-section">
          <div className="settings-section-header">
            <i className="fa-solid fa-tags"></i>
            <h3>Tipos de Cliente</h3>
          </div>
          <div className="settings-section-content">
            <p style={{
              color: 'var(--text-muted)',
              fontSize: 'var(--font-size-sm)',
              margin: '0 0 16px 0',
              lineHeight: 1.5,
            }}>
              Gerencie os tipos de cliente disponíveis no cadastro e na venda.
            </p>

            {typesError && (
              <div className="password-reset-error" style={{ marginBottom: '12px' }}>
                <i className="fa-solid fa-triangle-exclamation"></i>
                <span>{typesError}</span>
              </div>
            )}

            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', marginBottom: '16px' }}>
              {clientTypes.map((type) => (
                <div
                  key={type}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    gap: '8px',
                    padding: '10px 12px',
                    background: 'var(--gray-light)',
                    borderRadius: 'var(--radius-md)',
                    border: '1px solid var(--gray-border)',
                  }}
                >
                  {editingType === type ? (
                    <>
                      <input
                        type="text"
                        value={editingTypeName}
                        onChange={(e) => setEditingTypeName(e.target.value)}
                        onKeyDown={(e) => {
                          if (e.key === 'Enter') handleRenameType(type)
                          if (e.key === 'Escape') setEditingType(null)
                        }}
                        autoFocus
                        style={{
                          flex: 1,
                          padding: '6px 10px',
                          border: '1px solid var(--primary)',
                          borderRadius: 'var(--radius-sm)',
                          fontSize: 'var(--font-size-sm)',
                          fontWeight: 600,
                          textTransform: 'uppercase',
                          outline: 'none',
                        }}
                      />
                      <button
                        onClick={() => handleRenameType(type)}
                        disabled={isSavingType}
                        style={{
                          background: 'var(--primary)',
                          color: '#fff',
                          border: 'none',
                          borderRadius: 'var(--radius-sm)',
                          padding: '6px 10px',
                          cursor: 'pointer',
                          fontSize: '13px',
                        }}
                      >
                        <i className="fa-solid fa-check"></i>
                      </button>
                      <button
                        onClick={() => setEditingType(null)}
                        style={{
                          background: 'var(--gray-border)',
                          color: 'var(--text-dark)',
                          border: 'none',
                          borderRadius: 'var(--radius-sm)',
                          padding: '6px 10px',
                          cursor: 'pointer',
                          fontSize: '13px',
                        }}
                      >
                        <i className="fa-solid fa-xmark"></i>
                      </button>
                    </>
                  ) : (
                    <>
                      <span style={{
                        flex: 1,
                        fontWeight: 600,
                        fontSize: 'var(--font-size-sm)',
                        color: 'var(--text-dark)',
                        textTransform: 'uppercase',
                      }}>
                        {type}
                      </span>
                      <button
                        onClick={() => {
                          setEditingType(type)
                          setEditingTypeName(type)
                        }}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: 'var(--primary)',
                          cursor: 'pointer',
                          padding: '4px 8px',
                          fontSize: '14px',
                        }}
                        title="Editar"
                      >
                        <i className="fa-solid fa-pen"></i>
                      </button>
                      <button
                        onClick={() => handleRemoveType(type)}
                        disabled={isSavingType || clientTypes.length <= 1}
                        style={{
                          background: 'none',
                          border: 'none',
                          color: clientTypes.length <= 1 ? 'var(--gray-border)' : 'var(--danger)',
                          cursor: clientTypes.length <= 1 ? 'not-allowed' : 'pointer',
                          padding: '4px 8px',
                          fontSize: '14px',
                        }}
                        title="Remover"
                      >
                        <i className="fa-solid fa-trash"></i>
                      </button>
                    </>
                  )}
                </div>
              ))}
            </div>

            <div style={{ display: 'flex', gap: '8px' }}>
              <Input
                placeholder="Novo tipo (ex: SORVETERIA)"
                value={newTypeName}
                onChange={(e) => setNewTypeName(e.target.value)}
                onKeyDown={(e: React.KeyboardEvent) => {
                  if (e.key === 'Enter') handleAddType()
                }}
                style={{ flex: 1, textTransform: 'uppercase' }}
              />
              <Button
                variant="primary"
                onClick={handleAddType}
                loading={isSavingType}
                disabled={!newTypeName.trim() || isSavingType}
                style={{ whiteSpace: 'nowrap' }}
              >
                <i className="fa-solid fa-plus"></i> Adicionar
              </Button>
            </div>
          </div>
        </div>

        <HolidaySection />

        <WhatsAppSection />

        <div className="settings-section">
          <div className="settings-section-header">
            <i className="fa-solid fa-sign-out-alt"></i>
            <h3>Ações</h3>
          </div>
          <div className="settings-section-content">
            <Button
              variant="danger"
              fullWidth
              onClick={handleLogout}
            >
              <i className="fa-solid fa-sign-out-alt"></i> Sair da Conta
            </Button>
          </div>
        </div>
      </Card>
    </div>
  )
}
