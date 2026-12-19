import { supabase, SUPABASE_URL } from './supabaseClient'

export const CONSENT_VERSION = '1.0'

export function isUnder14(birthDate) {
  if (!birthDate) return false
  const birth = new Date(`${birthDate}T00:00:00Z`)
  if (Number.isNaN(birth.getTime())) return false
  const now = new Date()
  let age = now.getUTCFullYear() - birth.getUTCFullYear()
  const monthDiff = now.getUTCMonth() - birth.getUTCMonth()
  if (monthDiff < 0 || (monthDiff === 0 && now.getUTCDate() < birth.getUTCDate())) age -= 1
  return age < 14
}

export function consentStatus(profile) {
  if (!profile?.consent_given_at || profile.consent_version !== CONSENT_VERSION) return 'missing'
  if (profile.is_under_14 && !profile.guardian_consent_given_at) return 'guardian_pending'
  return 'valid'
}

export function hasValidConsent(profile) {
  return consentStatus(profile) === 'valid'
}

async function callEdgeFunction(name, body, { withAuth = true } = {}) {
  const headers = { 'Content-Type': 'application/json' }

  if (withAuth) {
    const { data } = await supabase.auth.getSession()
    const token = data?.session?.access_token
    if (!token) throw new Error('No hay sesión activa. Vuelve a iniciar sesión.')
    headers.Authorization = `Bearer ${token}`
  }

  let response
  try {
    response = await fetch(`${SUPABASE_URL}/functions/v1/${name}`, {
      method: 'POST',
      headers,
      body: JSON.stringify(body),
    })
  } catch (err) {
    throw new Error('No se pudo conectar con el servidor. Comprueba tu conexión e inténtalo de nuevo.')
  }

  let payload = {}
  try {
    payload = await response.json()
  } catch {
    // Respuesta sin JSON: se conserva el status.
  }

  if (!response.ok) {
    const err = new Error(payload?.error || `Error del servidor (${response.status})`)
    err.status = response.status
    err.payload = payload
    throw err
  }

  return payload
}

export function submitAdultConsent({ birthDate }) {
  return callEdgeFunction('consent', {
    action: 'adult',
    birthDate,
    consentVersion: CONSENT_VERSION,
  })
}

function withAbsoluteConfirmationUrl(payload) {
  const candidate = payload?.confirmationUrl || payload?.confirmationPath
  if (!candidate) return payload
  if (/^https?:\/\//i.test(candidate)) return { ...payload, confirmationUrl: candidate }
  const origin = typeof window !== 'undefined' ? window.location.origin : ''
  const path = candidate.startsWith('/') ? candidate : `/${candidate}`
  return { ...payload, confirmationUrl: `${origin}${path}` }
}

export function submitMinorConsent({ birthDate, guardianEmail }) {
  return callEdgeFunction('consent', {
    action: 'under14',
    birthDate,
    guardianEmail,
    consentVersion: CONSENT_VERSION,
  }).then(withAbsoluteConfirmationUrl)
}

export function confirmGuardianConsent(token) {
  return callEdgeFunction('consent', { action: 'confirm_guardian', token }, { withAuth: false })
}

export function deleteAccount() {
  return callEdgeFunction('delete-account', {})
}
