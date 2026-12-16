import { useEffect, useState } from 'react'
import { useAuth } from '../context/AuthContext'
import { supabase } from '../lib/supabaseClient'
import {
  getCurrentSubscription,
  getNotificationSupport,
  isIos,
  isStandalonePwa,
  removePushSubscription,
  savePushSubscription,
  subscribeToPush,
  unsubscribeFromPush,
} from '../lib/push'

export default function NotificationToggle() {
  const { user, profile, setNotificationsEnabled, refreshProfile } = useAuth()
  const [supportedInfo, setSupportedInfo] = useState(() => getNotificationSupport())
  const [loading, setLoading] = useState(true)
  const [busy, setBusy] = useState(false)
  const [enabled, setEnabled] = useState(false)
  const [message, setMessage] = useState('')
  const [error, setError] = useState('')

  useEffect(() => {
    let mounted = true

    async function init() {
      const info = getNotificationSupport()
      if (!mounted) return
      setSupportedInfo(info)

      try {
        const sub = await getCurrentSubscription()
        if (!mounted) return
        const active = !!sub
        setEnabled(active)

        // Sincronizar perfil si difiere (por ejemplo, se borró la suscripción en otro lado)
        if (profile && profile.notifications_enabled !== active) {
          await setNotificationsEnabled(active)
        }
      } catch (e) {
        console.error(e)
      } finally {
        if (mounted) setLoading(false)
      }
    }

    init()
    return () => {
      mounted = false
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [user?.id])

  async function handleEnable() {
    setError('')
    setMessage('')
    setBusy(true)
    try {
      const info = getNotificationSupport()
      setSupportedInfo(info)

      if (!info.supported) {
        setError(info.reason || 'Este dispositivo no soporta notificaciones.')
        return
      }

      const result = await subscribeToPush()
      if (!result.ok) {
        if (result.permission === 'denied') {
          setError('Has denegado el permiso de notificaciones. No recibirás notificaciones. Puedes cambiarlo en los ajustes del navegador/sistema.')
        } else {
          setError(result.reason || 'No se pudo activar las notificaciones.')
        }
        return
      }

      const { error: saveError } = await savePushSubscription(user.id, result.subscription)
      if (saveError) {
        setError(`No se pudo guardar la suscripción: ${saveError.message}`)
        return
      }

      // Guardar zona horaria y marcar notificaciones como activas
      const { error: profileError } = await setNotificationsEnabled(true)
      if (profileError) {
        setError(`Se guardó la suscripción, pero no se pudo actualizar el perfil: ${profileError.message}`)
        return
      }

      // Generar los 4 horarios de hoy para este usuario (idempotente)
      const { error: scheduleError } = await supabase.rpc('ensure_today_schedule')
      if (scheduleError) {
        // No es bloqueante: el cron horario también los generará.
        console.warn('No se pudo generar el horario de hoy:', scheduleError)
        setMessage('Notificaciones activadas. El horario de hoy se generará automáticamente en breve.')
      } else {
        setMessage('Notificaciones activadas. Recibirás 4 recordatorios al día en horarios aleatorios.')
      }

      setEnabled(true)
      await refreshProfile()
    } catch (e) {
      console.error(e)
      setError(e?.message || 'No se pudo activar las notificaciones.')
    } finally {
      setBusy(false)
    }
  }

  async function handleDisable() {
    setError('')
    setMessage('')
    setBusy(true)
    try {
      await unsubscribeFromPush(user.id)
      await setNotificationsEnabled(false)
      setEnabled(false)
      setMessage('Notificaciones desactivadas en este dispositivo.')
      await refreshProfile()
    } catch (e) {
      console.error(e)
      setError(e?.message || 'No se pudo desactivar las notificaciones.')
    } finally {
      setBusy(false)
    }
  }

  async function handleToggle() {
    if (enabled) {
      await handleDisable()
    } else {
      await handleEnable()
    }
  }

  const iosNotInstalled = isIos() && !isStandalonePwa()

  return (
    <div className="notification-toggle">
      <div className="notification-toggle-row">
        <div>
          <p className="notification-toggle-title">Activar notificaciones</p>
          <p className="muted small">
            Recibe 4 recordatorios al día en momentos aleatorios entre las 08:00 y las 23:59 (hora local).
          </p>
        </div>
        <button
          type="button"
          className={`toggle-btn ${enabled ? 'on' : ''}`}
          onClick={handleToggle}
          disabled={busy || loading}
          aria-pressed={enabled}
          aria-label={enabled ? 'Desactivar notificaciones' : 'Activar notificaciones'}
        >
          <span className="toggle-knob" />
        </button>
      </div>

      {loading && <p className="muted small">Comprobando estado de notificaciones...</p>}

      {!loading && iosNotInstalled && (
        <p className="message message-info">
          Estás en iPhone/iPad. Para recibir notificaciones, primero instala la app: pulsa <strong>Compartir</strong> y luego{' '}
          <strong>“Añadir a pantalla de inicio”</strong>. Después abre la app desde el icono y activa las notificaciones aquí.
        </p>
      )}

      {!loading && !supportedInfo.supported && !iosNotInstalled && (
        <p className="message message-info">
          {supportedInfo.reason || 'Este dispositivo/navegador no soporta notificaciones push.'}
        </p>
      )}

      {!loading && supportedInfo.supported && Notification.permission === 'denied' && !enabled && (
        <p className="message message-info">
          El permiso de notificaciones está bloqueado en el navegador. Para activarlo, cambia el permiso en los ajustes del navegador/sistema y vuelve a intentarlo.
        </p>
      )}

      {error && <p className="message message-error" role="alert">{error}</p>}
      {message && <p className="message message-success" role="status">{message}</p>}
    </div>
  )
}
