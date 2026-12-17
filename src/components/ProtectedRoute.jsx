import { Navigate } from 'react-router-dom'
import { useAuth } from '../context/AuthContext'

export default function ProtectedRoute({
  children,
  requireTutorialSeen,
  requirePwaTutorialSeen,
  requireAdmin,
}) {
  const { user, profile, loading } = useAuth()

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

  // Si hay sesión pero no se pudo cargar/crear el perfil, mostrar aviso.
  if (!profile) {
    return (
      <div className="page-loading">
        <div>
          <p>No se pudo cargar tu perfil.</p>
          <p className="muted small">
            Comprueba la conexión y recarga la página. Si es la primera vez, verifica que el SQL se ejecutó en Supabase.
          </p>
        </div>
      </div>
    )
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
