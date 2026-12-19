import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from 'react'
import { useAuth } from './AuthContext'
import useOnlineStatus from '../hooks/useOnlineStatus'
import { countPendingRecords, syncPendingRecords } from '../lib/offlineRecords'

const OfflineSyncContext = createContext(null)

export function OfflineSyncProvider({ children }) {
  const { user } = useAuth()
  const isOnline = useOnlineStatus()
  const [pendingCount, setPendingCount] = useState(0)
  const [syncing, setSyncing] = useState(false)
  const [lastSyncError, setLastSyncError] = useState('')
  const syncingRef = useRef(false)

  const refreshPendingCount = useCallback(async () => {
    if (!user?.id) {
      setPendingCount(0)
      return 0
    }
    const n = await countPendingRecords(user.id)
    setPendingCount(n)
    return n
  }, [user?.id])

  const syncNow = useCallback(async ({ silent = false } = {}) => {
    if (!user?.id || !isOnline || syncingRef.current) return { skipped: true }
    syncingRef.current = true
    setSyncing(true)
    if (!silent) setLastSyncError('')
    try {
      const result = await syncPendingRecords({ userId: user.id })
      await refreshPendingCount()
      if (result.failed > 0 && result.pending > 0) {
        setLastSyncError('Algunos registros pendientes no se pudieron sincronizar. Se reintentará más tarde.')
      } else {
        setLastSyncError('')
      }
      return result
    } catch (err) {
      console.error('Error sincronizando registros pendientes:', err)
      setLastSyncError(err?.message || 'No se pudo sincronizar.')
      await refreshPendingCount()
      return { error: err }
    } finally {
      syncingRef.current = false
      setSyncing(false)
    }
  }, [user?.id, isOnline, refreshPendingCount])

  useEffect(() => {
    refreshPendingCount().catch(console.error)
  }, [refreshPendingCount])

  // Auto-sync al volver online, al iniciar sesión/cargar usuario y al recuperar la pestaña.
  useEffect(() => {
    if (isOnline && user?.id) {
      syncNow({ silent: true }).catch(console.error)
    }
  }, [isOnline, user?.id, syncNow])

  useEffect(() => {
    function handleVisible() {
      if (document.visibilityState === 'visible' && navigator.onLine && user?.id) {
        syncNow({ silent: true }).catch(console.error)
      }
    }
    document.addEventListener('visibilitychange', handleVisible)
    return () => document.removeEventListener('visibilitychange', handleVisible)
  }, [user?.id, syncNow])

  const value = useMemo(() => ({
    isOnline,
    pendingCount,
    syncing,
    lastSyncError,
    refreshPendingCount,
    syncNow,
  }), [isOnline, pendingCount, syncing, lastSyncError, refreshPendingCount, syncNow])

  return <OfflineSyncContext.Provider value={value}>{children}</OfflineSyncContext.Provider>
}

export function useOfflineSync() {
  const ctx = useContext(OfflineSyncContext)
  if (!ctx) throw new Error('useOfflineSync debe usarse dentro de OfflineSyncProvider')
  return ctx
}
