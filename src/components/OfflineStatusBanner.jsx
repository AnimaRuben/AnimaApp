export default function OfflineStatusBanner({
  isOnline,
  pendingCount = 0,
  syncing = false,
  lastSyncError = '',
  onSyncNow,
  showSyncButton = true,
  compact = false,
}) {
  if (isOnline && pendingCount === 0 && !syncing && !lastSyncError) return null

  const showOffline = !isOnline

  return (
    <div
      className={`offline-banner ${showOffline ? 'offline' : 'online-pending'} ${compact ? 'compact' : ''}`}
      role="status"
      aria-live="polite"
    >
      <div className="offline-banner-main">
        <span className={`offline-dot ${showOffline ? 'offline' : 'pending'}`} aria-hidden="true" />
        <div className="offline-banner-text">
          <p className="offline-banner-title">
            {showOffline ? 'Sin conexión' : 'Conexión disponible'}
          </p>
          <p className="offline-banner-detail">
            {showOffline
              ? 'Los registros se guardarán en este dispositivo y se sincronizarán automáticamente cuando vuelva la conexión.'
              : syncing
                ? 'Sincronizando registros pendientes...'
                : `Tienes ${pendingCount} registro(s) pendiente(s) de sincronizar.`}
          </p>
          {lastSyncError && !showOffline && (
            <p className="offline-banner-error">{lastSyncError}</p>
          )}
        </div>
      </div>

      <div className="offline-banner-actions">
        {pendingCount > 0 && (
          <span className="offline-badge">
            {pendingCount} pendiente{pendingCount === 1 ? '' : 's'}
          </span>
        )}
        {showSyncButton && onSyncNow && isOnline && pendingCount > 0 && (
          <button type="button" className="btn-secondary small" onClick={onSyncNow} disabled={syncing}>
            {syncing ? 'Sincronizando...' : 'Sincronizar ahora'}
          </button>
        )}
      </div>
    </div>
  )
}
