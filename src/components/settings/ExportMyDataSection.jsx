import { useState } from 'react'
import { useAuth } from '../../context/AuthContext'
import { exportMyData } from '../../lib/userDataExport'

export default function ExportMyDataSection() {
  const { user, profile } = useAuth()
  const [exporting, setExporting] = useState(false)
  const [message, setMessage] = useState('')
  const [errorMsg, setErrorMsg] = useState('')

  async function handleExport() {
    setMessage('')
    setErrorMsg('')
    setExporting(true)
    try {
      const { warnings } = await exportMyData({ userId: user.id, cachedProfile: profile })
      setMessage(
        warnings.length > 0
          ? `Descarga preparada. Avisos: ${warnings.join(' ')}`
          : 'Descarga preparada. Revisa el archivo descargado.',
      )
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo exportar tus datos. Inténtalo de nuevo.')
    } finally {
      setExporting(false)
    }
  }

  return (
    <section className="card">
      <p className="eyebrow">Tus datos</p>
      <h2 className="card-title">Exportar mis datos</h2>
      <p className="muted">
        Descarga una copia de tu perfil, registros emocionales, sensaciones corporales y
        registros pendientes en este dispositivo, en formato JSON.
      </p>
      {message && <p className="message message-info" role="status">{message}</p>}
      {errorMsg && <p className="message message-error" role="alert">{errorMsg}</p>}
      <div className="actions-row">
        <button type="button" className="btn-secondary" onClick={handleExport} disabled={exporting}>
          {exporting ? 'Preparando...' : 'Exportar mis datos'}
        </button>
      </div>
    </section>
  )
}
