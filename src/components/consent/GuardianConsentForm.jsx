import { useState } from 'react'
import { consentTexts } from '../../content/legalTexts'

export default function GuardianConsentForm({
  guardianEmail,
  onGuardianEmail,
  pending = false,
  submitting = false,
  errorMsg = '',
  infoMsg = '',
  confirmationUrl = '',
  onGenerateLink,
  onRefresh,
}) {
  const [copied, setCopied] = useState(false)

  async function handleCopy() {
    if (!confirmationUrl) return
    try {
      await navigator.clipboard.writeText(confirmationUrl)
      setCopied(true)
    } catch {
      setCopied(false)
    }
  }

  if (pending) {
    return (
      <div className="guardian-pending">
        <p className="eyebrow">Autorización pendiente</p>
        <h3 className="card-title">Esperando al tutor legal</h3>
        <p className="muted">
          No se envía ningún correo. El centro educativo entregará este enlace al tutor
          (en mano o en papel). Cuando lo abra y autorice el consentimiento, vuelve aquí
          y pulsa «Comprobar estado».
        </p>

        {confirmationUrl && (
          <div className="guardian-link-box">
            <span className="field-label">Enlace de autorización del tutor</span>
            <a href={confirmationUrl} target="_blank" rel="noopener noreferrer" className="guardian-link">
              {confirmationUrl}
            </a>
            <button type="button" className="btn-secondary small" onClick={handleCopy} disabled={submitting}>
              {copied ? 'Enlace copiado' : 'Copiar enlace'}
            </button>
            <p className="muted small">Válido durante 7 días y usable una sola vez.</p>
          </div>
        )}

        {infoMsg && <p className="message message-info" role="status">{infoMsg}</p>}
        {errorMsg && <p className="message message-error" role="alert">{errorMsg}</p>}
        <div className="actions-row">
          <button type="button" className="btn-secondary" onClick={onRefresh} disabled={submitting}>
            Comprobar estado
          </button>
          <button type="button" className="btn-secondary" onClick={onGenerateLink} disabled={submitting}>
            {submitting ? 'Generando...' : 'Generar nuevo enlace'}
          </button>
        </div>
      </div>
    )
  }

  return (
    <div className="guardian-block">
      <p className="eyebrow">Menor de 14 años</p>
      <h3 className="card-title">Consentimiento del tutor legal</h3>
      <p className="muted">{consentTexts.minorNotice}</p>
      <label className="field">
        <span className="field-label">Email del padre/madre/tutor legal</span>
        <input
          type="email"
          className="input"
          value={guardianEmail}
          onChange={(e) => onGuardianEmail(e.target.value)}
          placeholder="tutor@correo.com"
          autoComplete="email"
          required
        />
      </label>
      <p className="muted small">
        Se generará un enlace de autorización válido durante 7 días. El centro educativo
        se lo entregará al tutor o recogerá el consentimiento en papel; no se envían correos.
      </p>
    </div>
  )
}
