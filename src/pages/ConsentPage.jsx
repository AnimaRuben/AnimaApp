import { useEffect, useState } from 'react'
import { Navigate, useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import ConsentForm from '../components/consent/ConsentForm'
import GuardianConsentForm from '../components/consent/GuardianConsentForm'
import { useAuth } from '../context/AuthContext'
import {
  consentStatus,
  hasValidConsent,
  isUnder14,
  submitAdultConsent,
  submitMinorConsent,
} from '../lib/consent'

export default function ConsentPage() {
  const { profile, refreshProfile, setNotificationsEnabled } = useAuth()
  const navigate = useNavigate()
  const status = consentStatus(profile)

  const [birthDate, setBirthDate] = useState(profile?.birth_date || '')
  const [guardianEmail, setGuardianEmail] = useState(profile?.guardian_email || '')
  const [consentAccepted, setConsentAccepted] = useState(false)
  const [pushConsent, setPushConsent] = useState(false)
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')

  const linkStorageKey = `gdpr_guardian_link_${profile?.id || 'me'}`
  const [confirmationUrl, setConfirmationUrl] = useState(() => {
    try {
      return sessionStorage.getItem(linkStorageKey) || ''
    } catch {
      return ''
    }
  })

  function storeConfirmationUrl(url) {
    setConfirmationUrl(url)
    try {
      sessionStorage.setItem(linkStorageKey, url)
    } catch {
      // Almacenamiento no disponible: el enlace sigue visible en esta sesión.
    }
  }

  const pending = status === 'guardian_pending'
  const minor = pending || (birthDate ? isUnder14(birthDate) : false)

  useEffect(() => {
    function handleVisible() {
      if (document.visibilityState === 'visible' && consentStatus(profile) === 'guardian_pending') {
        refreshProfile().catch(console.error)
      }
    }
    document.addEventListener('visibilitychange', handleVisible)
    return () => document.removeEventListener('visibilitychange', handleVisible)
  }, [profile, refreshProfile])

  useEffect(() => {
    if (status === 'valid') {
      try {
        sessionStorage.removeItem(linkStorageKey)
      } catch {
        // Nada que limpiar.
      }
    }
  }, [status, linkStorageKey])

  if (hasValidConsent(profile)) {
    return <Navigate to={profile.has_seen_tutorial ? '/' : '/tutorial'} replace />
  }

  function friendlyError(err) {
    const msg = String(err?.message || '')
    if (msg.includes('conexión') || msg.includes('fetch')) {
      return 'Necesitas conexión para guardar el consentimiento. Inténtalo de nuevo cuando estés online.'
    }
    return msg || 'No se pudo guardar el consentimiento. Inténtalo de nuevo.'
  }

  async function refresh() {
    const next = await refreshProfile()
    if (next) setInfoMsg('Estado actualizado.')
    return next
  }

  async function handleGenerateLink() {
    setErrorMsg('')
    setInfoMsg('')
    setSubmitting(true)
    try {
      const effectiveEmail = guardianEmail || profile?.guardian_email || ''
      if (!birthDate || !effectiveEmail) throw new Error('Faltan la fecha de nacimiento o el email del tutor.')
      const result = await submitMinorConsent({ birthDate, guardianEmail: effectiveEmail })
      setGuardianEmail(effectiveEmail)
      if (result?.confirmationUrl) storeConfirmationUrl(result.confirmationUrl)
      setInfoMsg('Nuevo enlace generado. El enlace anterior ya no es válido. Entregalo al tutor.')
      await refreshProfile().catch(() => {})
    } catch (err) {
      setErrorMsg(friendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')

    if (!birthDate) {
      setErrorMsg('Indica tu fecha de nacimiento.')
      return
    }
    if (!consentAccepted) {
      setErrorMsg('Debes aceptar el consentimiento para poder registrar emociones.')
      return
    }
    if (minor && !guardianEmail.trim()) {
      setErrorMsg('Introduce el email del tutor legal.')
      return
    }

    setSubmitting(true)
    try {
      if (minor) {
        const result = await submitMinorConsent({ birthDate, guardianEmail: guardianEmail.trim() })
        if (result?.confirmationUrl) storeConfirmationUrl(result.confirmationUrl)
      } else {
        await submitAdultConsent({ birthDate })
      }

      if (pushConsent) {
        const { error } = await setNotificationsEnabled(true)
        if (error) {
          setInfoMsg('Consentimiento guardado, pero no se pudieron activar los recordatorios push.')
        }
      }

      let next = null
      try {
        next = await refreshProfile()
      } catch {
        // Si falla la verificación, la navegación usa el perfil actual.
      }

      if (minor) {
        setInfoMsg('Enlace generado. Entregalo al tutor o al centro educativo; espera a que autorice el consentimiento.')
      } else {
        navigate((next || profile)?.has_seen_tutorial ? '/' : '/tutorial', { replace: true })
      }
    } catch (err) {
      setErrorMsg(friendlyError(err))
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <Layout title="Consentimiento informado">
      <p className="muted intro-text">
        Antes de registrar tus emociones necesitamos tu consentimiento informado.
      </p>

      {pending ? (
        <GuardianConsentForm
          guardianEmail={profile?.guardian_email || guardianEmail}
          pending
          submitting={submitting}
          errorMsg={errorMsg}
          infoMsg={infoMsg}
          confirmationUrl={confirmationUrl}
          onGenerateLink={handleGenerateLink}
          onRefresh={refresh}
        />
      ) : (
        <ConsentForm
          birthDate={birthDate}
          onBirthDate={(value) => { setBirthDate(value); setErrorMsg('') }}
          consentAccepted={consentAccepted}
          onConsentAccepted={setConsentAccepted}
          pushConsent={pushConsent}
          onPushConsent={setPushConsent}
          isMinor={minor}
          guardianEmail={guardianEmail}
          onGuardianEmail={(value) => { setGuardianEmail(value); setErrorMsg('') }}
          onSubmit={handleSubmit}
          submitting={submitting}
          errorMsg={errorMsg}
          infoMsg={infoMsg}
        />
      )}
    </Layout>
  )
}
