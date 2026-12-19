import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'
import useOnlineStatus from '../hooks/useOnlineStatus'
import { hasValidConsent } from '../lib/consent'

export default function ProtectedRoute({
  children,
  requireTutorialSeen,
  requirePwaTutorialSeen,
  requireAdmin,
  requireConsent = false,
}) {
  const { user, profile, loading, profileError } = useAuth()
  const isOnline = useOnlineStatus()

  if (loading) {
    return (
      <div className="page-loading">
        <p>Cargando...</p>
      </div>
    )
  }

  if (!user) {
    return <Navigate to="/login" replace />
  }

  // Perfil no disponible: distinguir sin conexión de un error real de SQL/RLS.
  if (!profile) {
    const offline = !isOnline || profileError === 'network'
    return (
      <div className="page-loading">
        <div>
          <p>{offline ? 'Sin conexión' : 'No se pudo cargar tu perfil.'}</p>
          <p className="muted small">
            {offline
              ? 'Estás sin conexión y no hay una copia local del perfil. Vuelve a conectarte para continuar.'
              : 'Comprueba tus permisos o ejecuta el SQL de perfiles en Supabase. Detalle: ' + (profileError || 'desconocido')}
          </p>
        </div>
      </div>
    )
  }

  // RGPD: sin consentimiento válido no se puede registrar ni usar el resto de la app.
  if (requireConsent && !hasValidConsent(profile)) {
    return <Navigate to="/consentimiento" replace />
  }

  if (requireTutorialSeen === true && !profile.has_seen_tutorial) {
    return <Navigate to="/tutorial" replace />
  }

  if (requireTutorialSeen === false && profile.has_seen_tutorial) {
    return <Navigate to="/" replace />
  }

  if (requirePwaTutorialSeen === true && !profile.has_seen_pwa_tutorial) {
    return <Navigate to="/instalar" replace />
  }

  if (requirePwaTutorialSeen === false && profile.has_seen_pwa_tutorial) {
    return <Navigate to="/" replace />
  }

  if (requireAdmin === true && profile.role !== 'admin') {
    return <Navigate to="/" replace />
  }

  return children
}
