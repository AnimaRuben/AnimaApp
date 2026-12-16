import { supabase } from './supabaseClient'

export function getDeviceTimezone() {
  try {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Madrid'
  } catch {
    return 'Europe/Madrid'
  }
}

export function isStandalonePwa() {
  return (
    window.matchMedia('(display-mode: standalone)').matches ||
    window.navigator.standalone === true
  )
}

export function isIos() {
  const ua = window.navigator.userAgent || ''
  const iOSDevice = /iphone|ipad|ipod/i.test(ua)
  // iPadOS can present as MacIntel
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return iOSDevice || iPadOs
}

export function isAndroid() {
  return /android/i.test(window.navigator.userAgent || '')
}

export function getPlatform() {
  if (isIos()) return 'ios'
  if (isAndroid()) return 'android'
  return 'other'
}

export function getNotificationSupport() {
  const hasWindow = typeof window !== 'undefined'
  const notificationsApi = hasWindow && 'Notification' in window
  const serviceWorkerApi = hasWindow && 'serviceWorker' in navigator
  const pushApi = hasWindow && 'PushManager' in window
  const secure = hasWindow ? window.isSecureContext : false

  let reason = null
  if (!hasWindow) reason = 'No hay entorno de navegador.'
  else if (!secure) reason = 'Las notificaciones push requieren HTTPS (o localhost).'
  else if (!notificationsApi) reason = 'Este navegador no soporta notificaciones.'
  else if (!serviceWorkerApi || !pushApi) reason = 'Este navegador no soporta notificaciones push.'
  else if (isIos() && !isStandalonePwa()) {
    reason = 'En iPhone/iPad debes instalar la app en la pantalla de inicio y abrirla desde el icono para activar notificaciones.'
  }

  return {
    supported: !reason,
    reason,
    notificationsApi,
    serviceWorkerApi,
    pushApi,
    secure,
    platform: getPlatform(),
    isStandalone: hasWindow ? isStandalonePwa() : false,
  }
}

function urlBase64ToUint8Array(base64String) {
  const padding = '='.repeat((4 - (base64String.length % 4)) % 4)
  const base64 = (base64String + padding).replace(/-/g, '+').replace(/_/g, '/')
  const rawData = window.atob(base64)
  const outputArray = new Uint8Array(rawData.length)
  for (let i = 0; i < rawData.length; i += 1) {
    outputArray[i] = rawData.charCodeAt(i)
  }
  return outputArray
}

export async function getCurrentSubscription() {
  if (!('serviceWorker' in navigator)) return null
  const reg = await navigator.serviceWorker.ready
  return reg.pushManager.getSubscription()
}

export async function subscribeToPush() {
  const support = getNotificationSupport()
  if (!support.supported) {
    return { ok: false, reason: support.reason }
  }

  const vapidPublicKey = import.meta.env.VITE_VAPID_PUBLIC_KEY
  if (!vapidPublicKey) {
    return { ok: false, reason: 'Falta configurar la clave pública VAPID (VITE_VAPID_PUBLIC_KEY).' }
  }

  const permission = await Notification.requestPermission()
  if (permission !== 'granted') {
    return {
      ok: false,
      permission,
      reason:
        permission === 'denied'
          ? 'Has denegado el permiso de notificaciones. Puedes cambiarlo en los ajustes del navegador.'
          : 'No se concedió el permiso de notificaciones.',
    }
  }

  const reg = await navigator.serviceWorker.ready
  let subscription = await reg.pushManager.getSubscription()

  if (!subscription) {
    subscription = await reg.pushManager.subscribe({
      userVisibleOnly: true,
      applicationServerKey: urlBase64ToUint8Array(vapidPublicKey),
    })
  }

  return { ok: true, permission, subscription }
}

export function subscriptionToRow(subscription, userId) {
  const json = subscription.toJSON()
  return {
    user_id: userId,
    endpoint: subscription.endpoint,
    p256dh: json.keys?.p256dh,
    auth: json.keys?.auth,
    user_agent: navigator.userAgent,
    updated_at: new Date().toISOString(),
  }
}

export async function savePushSubscription(userId, subscription) {
  const row = subscriptionToRow(subscription, userId)
  const { error } = await supabase
    .from('push_subscriptions')
    .upsert(row, { onConflict: 'user_id,endpoint' })
  return { error }
}

export async function removePushSubscription(userId, subscription) {
  if (!subscription) return { error: null }
  const { error } = await supabase
    .from('push_subscriptions')
    .delete()
    .eq('user_id', userId)
    .eq('endpoint', subscription.endpoint)
  return { error }
}

export async function unsubscribeFromPush(userId) {
  const subscription = await getCurrentSubscription()
  if (subscription) {
    await removePushSubscription(userId, subscription)
    try {
      await subscription.unsubscribe()
    } catch {
      // ignorar: puede fallar si ya no es válida
    }
  }
  return { ok: true }
}
