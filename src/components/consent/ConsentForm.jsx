import { Link } from 'react-router-dom'
import GuardianConsentForm from './GuardianConsentForm'
import { consentTexts } from '../../content/legalTexts'

export default function ConsentForm({
  birthDate,
  onBirthDate,
  consentAccepted,
  onConsentAccepted,
  pushConsent,
  onPushConsent,
  isMinor,
  guardianEmail,
  onGuardianEmail,
  onSubmit,
  submitting,
  errorMsg,
  infoMsg,
}) {
  return (
    <form className="card consent-card" onSubmit={onSubmit}>
      <p className="eyebrow">Antes de empezar</p>
      <h2 className="card-title">{consentTexts.title}</h2>
      <p className="muted">
        Lee atentamente esta información. Puedes consultar la política de privacidad y la
        hoja de información para familias antes de decidir.
      </p>

      <div className="legal-links inline">
        <Link to="/privacidad" target="_blank" rel="noopener noreferrer">
          Política de privacidad
        </Link>
        <Link to="/familias" target="_blank" rel="noopener noreferrer">
          Información para familias
        </Link>
      </div>

      <label className="field">
        <span className="field-label">Fecha de nacimiento</span>
        <input
          type="date"
          className="input"
          value={birthDate}
          onChange={(e) => onBirthDate(e.target.value)}
          max={new Date().toISOString().slice(0, 10)}
          required
        />
      </label>

      {isMinor && (
        <GuardianConsentForm
          guardianEmail={guardianEmail}
          onGuardianEmail={onGuardianEmail}
        />
      )}

      <div className="consent-checks">
        <label className="check-row">
          <input
            type="checkbox"
            checked={consentAccepted}
            onChange={(e) => onConsentAccepted(e.target.checked)}
            required
          />
          <span>{consentTexts.purposeCheckbox}</span>
        </label>

        <label className="check-row">
          <input
            type="checkbox"
            checked={pushConsent}
            onChange={(e) => onPushConsent(e.target.checked)}
          />
          <span>{consentTexts.pushCheckbox}</span>
        </label>
      </div>

      {errorMsg && <p className="message message-error" role="alert">{errorMsg}</p>}
      {infoMsg && <p className="message message-info" role="status">{infoMsg}</p>}

      <div className="actions-row">
        <button type="submit" className="btn-primary" disabled={submitting}>
          {submitting
            ? 'Guardando...'
            : isMinor
              ? 'Enviar autorización al tutor'
              : 'Aceptar y continuar'}
        </button>
      </div>
    </form>
  )
}
