import { supabase } from './supabaseClient'
import { listPendingRecords } from './offlineRecords'
import { isNetworkLikeError } from './networkErrors'

function pad2(value) {
  return String(value).padStart(2, '0')
}

function todayKey() {
  const now = new Date()
  return `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())}`
}

function downloadBlob(content, mimeType, filename) {
  const blob = content instanceof Blob ? content : new Blob([content], { type: mimeType })
  const url = URL.createObjectURL(blob)
  const link = document.createElement('a')
  link.href = url
  link.download = filename
  link.rel = 'noopener'
  document.body.appendChild(link)
  link.click()
  document.body.removeChild(link)
  setTimeout(() => URL.revokeObjectURL(url), 60_000)
}

function chunks(items, size = 100) {
  const out = []
  for (let i = 0; i < items.length; i += size) out.push(items.slice(i, i + size))
  return out
}

function isOffline(err) {
  return isNetworkLikeError(err) || (typeof navigator !== 'undefined' && navigator.onLine === false)
}

export async function exportMyData({ userId, cachedProfile = null }) {
  if (!userId) throw new Error('No hay sesión activa.')

  const warnings = []
  let profile = cachedProfile
  let records = []
  let sensations = []
  let offlinePending = []

  try {
    const { data, error } = await supabase
      .from('profiles')
      .select('*')
      .eq('id', userId)
      .maybeSingle()
    if (error) throw error
    if (data) profile = data
  } catch (err) {
    if (!isOffline(err)) throw err
    warnings.push('Sin conexión: se exporta el perfil guardado en este dispositivo.')
  }

  try {
    const { data, error } = await supabase
      .from('emotion_records')
      .select('*')
      .eq('user_id', userId)
      .order('created_at', { ascending: true })
    if (error) throw error
    records = data || []
  } catch (err) {
    if (!isOffline(err)) throw err
    warnings.push('Sin conexión: no se pudieron descargar los registros de Supabase.')
  }

  const recordIds = records.map((r) => r.id).filter(Boolean)
  if (recordIds.length > 0) {
    try {
      for (const batch of chunks(recordIds)) {
        const { data, error } = await supabase
          .from('body_sensations')
          .select('*')
          .in('record_id', batch)
          .order('created_at', { ascending: true })
        if (error) throw error
        sensations.push(...(data || []))
      }
    } catch (err) {
      if (!isOffline(err)) throw err
      warnings.push('Sin conexión: no se pudieron descargar las sensaciones corporales.')
    }
  }

  try {
    offlinePending = await listPendingRecords(userId)
  } catch (err) {
    console.warn('No se pudieron leer los pendientes locales:', err)
  }

  const payload = {
    exported_at: new Date().toISOString(),
    export_version: '1.0',
    profile,
    emotion_records: records,
    body_sensations: sensations,
    offline_pending: offlinePending,
  }

  downloadBlob(
    JSON.stringify(payload, null, 2),
    'application/json;charset=utf-8',
    `mis_datos_${todayKey()}.json`,
  )

  return { warnings }
}
