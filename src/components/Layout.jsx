import { Link, useLocation, useNavigate } from 'react-router-dom'
import { useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { useOfflineSync } from '../context/OfflineSyncContext'
import ConfirmDialog from './ConfirmDialog'
import OfflineStatusBanner from './OfflineStatusBanner'

export default function Layout({ children, title, hasUnsavedChanges = false }) {
  const { user, profile, signOut } = useAuth()
  const { isOnline, pendingCount, syncing, lastSyncError, syncNow } = useOfflineSync()
  const location = useLocation()
  const navigate = useNavigate()
  const onTutorial = location.pathname === '/tutorial'
  const onSettings = location.pathname === '/ajustes'
  const onPanel = location.pathname === '/panel'
  const showOfflineBanner = !onPanel && !!user
  const [pendingAction, setPendingAction] = useState(null) // 'signout' | 'tutorial' | 'settings' | 'panel' | null

  function requestSignOut() {
    if (hasUnsavedChanges) {
      setPendingAction('signout')
    } else {
      signOut()
    }
  }

  function requestGoTutorial(e) {
    if (!hasUnsavedChanges) return
    e.preventDefault()
    setPendingAction('tutorial')
  }

  function requestGoSettings(e) {
    if (!hasUnsavedChanges) return
    e.preventDefault()
    setPendingAction('settings')
  }

  function requestGoPanel(e) {
    if (!hasUnsavedChanges) return
    e.preventDefault()
    setPendingAction('panel')
  }

  function handleConfirm() {
    const action = pendingAction
    setPendingAction(null)
    if (action === 'signout') {
      signOut()
    } else if (action === 'tutorial') {
      navigate('/tutorial')
    } else if (action === 'settings') {
      navigate('/ajustes')
    } else if (action === 'panel') {
      navigate('/panel')
    }
  }

  function handleCancel() {
    setPendingAction(null)
  }

  return (
    <div className="app-shell">
      <header className="app-header">
        <div className="app-header-inner">
          <div className="brand">
            <span className="brand-mark" aria-hidden="true">●</span>
            <span className="brand-name">Registro emocional</span>
          </div>
          {user && (
            <nav className="app-nav" aria-label="Navegación">
              {!onTutorial && (
                <Link className="nav-link" to="/tutorial" onClick={requestGoTutorial}>
                  Ver tutorial
                </Link>
              )}
              {!onSettings && (
                <Link className="nav-link" to="/ajustes" onClick={requestGoSettings}>
                  Ajustes
                </Link>
              )}
              {profile?.role === 'admin' && !onPanel && (
                <Link className="nav-link admin-link" to="/panel" onClick={requestGoPanel}>
                  Panel
                </Link>
              )}
              <button type="button" className="nav-link nav-button" onClick={requestSignOut}>
                Salir
              </button>
            </nav>
          )}
        </div>
      </header>

      <main className="app-main">
        <div className="page">
          {showOfflineBanner && (
            <OfflineStatusBanner
              isOnline={isOnline}
              pendingCount={pendingCount}
              syncing={syncing}
              lastSyncError={lastSyncError}
              onSyncNow={() => syncNow()}
              compact
            />
          )}
          {title && <h1 className="page-title">{title}</h1>}
          {children}
        </div>
      </main>

      <footer className="app-footer">
        <p>Tu espacio personal de registro.</p>
      </footer>

      <ConfirmDialog
        open={pendingAction !== null}
        title="Salir sin guardar"
        message="Si sales ahora, se perderá la información no guardada. ¿Quieres salir de todos modos?"
        confirmLabel="Salir de todos modos"
        cancelLabel="Cancelar"
        onConfirm={handleConfirm}
        onCancel={handleCancel}
      />
    </div>
  )
}
