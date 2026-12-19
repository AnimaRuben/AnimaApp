import { consentTexts } from '../../content/legalTexts'

export default function GuardianConsentForm({
  guardianEmail,
  onGuardianEmail,
  pending = false,
  submitting = false,
  errorMsg = '',
  infoMsg = '',
  onResend,
  onRefresh,
}) {
  if (pending) {
    return (
      <div className="guardian-pending">
        <p className="eyebrow">Autorización pendiente</p>
        <h3 className="card-title">Esperando al tutor legal</h3>
        <p className="muted">
          Hemos enviado un correo a <strong>{guardianEmail || 'el email del tutor'}</strong>.
          Cuando abra el enlace y autorice el consentimiento, vuelve aquí y pulsa
          «Comprobar estado».
        </p>
        {infoMsg && <p className="message message-info" role="status">{infoMsg}</p>}
        {errorMsg && <p className="message message-error" role="alert">{errorMsg}</p>}
        <div className="actions-row">
          <button type="button" className="btn-secondary" onClick={onRefresh} disabled={submitting}>
            Comprobar estado
          </button>
          <button type="button" className="btn-secondary" onClick={onResend} disabled={submitting}>
            {submitting ? 'Enviando...' : 'Reenviar autorización'}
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
        El tutor recibirá un correo con un enlace de autorización válido durante 7 días.
      </p>
    </div>
  )
}
