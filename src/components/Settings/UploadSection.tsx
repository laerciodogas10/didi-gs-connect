import { useState, useRef } from 'react'
import { ImportSpec, UploadResult } from '../../services/import'
import './UploadSection.css'

export default function UploadSection({ spec }: { spec: ImportSpec }) {
  const { tableName, sheetName, description } = spec
  const [dragActive, setDragActive] = useState(false)
  const [isUploading, setIsUploading] = useState(false)
  const [uploadResult, setUploadResult] = useState<UploadResult | null>(null)
  const fileInputRef = useRef<HTMLInputElement>(null)

  const handleDrag = (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    if (e.type === 'dragenter' || e.type === 'dragover') {
      setDragActive(true)
    } else if (e.type === 'dragleave') {
      setDragActive(false)
    }
  }

  const handleDrop = async (e: React.DragEvent) => {
    e.preventDefault()
    e.stopPropagation()
    setDragActive(false)

    if (e.dataTransfer.files && e.dataTransfer.files[0]) {
      await handleFile(e.dataTransfer.files[0])
    }
  }

  const handleFileInput = async (e: React.ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files[0]) {
      await handleFile(e.target.files[0])
    }
  }

  const handleFile = async (file: File) => {
    if (!file.name.endsWith('.xlsx') && !file.name.endsWith('.xls')) {
      setUploadResult({
        success: 0,
        skipped: 0,
        errors: ['Formato de arquivo inválido. Use arquivos .xlsx ou .xls'],
      })
      return
    }

    setUploadResult(null)
    setIsUploading(true)
    try {
      setUploadResult(await spec.importFile(file))
    } catch (error: any) {
      setUploadResult({ success: 0, skipped: 0, errors: [error.message || `Erro ao processar arquivo de ${tableName.toLowerCase()}`] })
    } finally {
      setIsUploading(false)
    }

    if (fileInputRef.current) {
      fileInputRef.current.value = ''
    }
  }

  const handleClick = () => {
    fileInputRef.current?.click()
  }

  return (
    <div className="upload-section">
      <div className="upload-section-header">
        <i className="fa-solid fa-upload"></i>
        <div>
          <h4>{tableName}</h4>
          <p className="upload-description">{description}</p>
          <p className="upload-sheet-name">
            <small>Planilha: <strong>{sheetName}</strong></small>
          </p>
        </div>
      </div>

      <div
        className={`upload-dropzone ${dragActive ? 'drag-active' : ''} ${isUploading ? 'uploading' : ''}`}
        onDragEnter={handleDrag}
        onDragLeave={handleDrag}
        onDragOver={handleDrag}
        onDrop={handleDrop}
        onClick={handleClick}
      >
        <input
          ref={fileInputRef}
          type="file"
          accept=".xlsx,.xls"
          onChange={handleFileInput}
          disabled={isUploading}
          style={{ display: 'none' }}
        />

        {isUploading ? (
          <div className="upload-loading">
            <i className="fa-solid fa-spinner fa-spin"></i>
            <span>Processando arquivo...</span>
          </div>
        ) : (
          <div className="upload-content">
            <i className="fa-solid fa-file-excel"></i>
            <p>Clique ou arraste o arquivo Excel aqui</p>
            <small>Formatos aceitos: .xlsx, .xls</small>
          </div>
        )}
      </div>

      {uploadResult && (
        <div className="upload-result">
          {uploadResult.success > 0 && (
            <div className="upload-success">
              <i className="fa-solid fa-check-circle"></i>
              <span>
                {uploadResult.success} registro(s) importado(s) com sucesso
                {uploadResult.skipped > 0 && ` • ${uploadResult.skipped} duplicado(s) ignorado(s)`}
              </span>
            </div>
          )}

          {uploadResult.errors.length > 0 && (
            <div className="upload-errors">
              <i className="fa-solid fa-triangle-exclamation"></i>
              <div>
                <strong>Erros encontrados ({uploadResult.errors.length}):</strong>
                <ul>
                  {uploadResult.errors.slice(0, 10).map((error, index) => (
                    <li key={index}>{error}</li>
                  ))}
                  {uploadResult.errors.length > 10 && (
                    <li>... e mais {uploadResult.errors.length - 10} erro(s)</li>
                  )}
                </ul>
              </div>
            </div>
          )}

          {uploadResult.success === 0 && uploadResult.skipped === 0 && uploadResult.errors.length === 0 && (
            <div className="upload-info">
              <i className="fa-solid fa-info-circle"></i>
              <span>Nenhum registro foi importado</span>
            </div>
          )}
        </div>
      )}
    </div>
  )
}
