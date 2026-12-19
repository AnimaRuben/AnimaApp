import { supabase } from './supabaseClient'
import { getOfflineDb, PENDING_STORE } from './offlineDb'

export function isNetworkLikeError(err) {
  if (!err) return false
  const msg = String(err.message || err || '').toLowerCase()
  return (
    msg.includes('failed to fetch') ||
    msg.includes('network') ||
    msg.includes('load failed') ||
    (msg.includes('fetch') && msg.includes('failed')) ||
    (err.name === 'TypeError' && msg.includes('fetch'))
  )
}

export function createLocalId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) return crypto.randomUUID()
  return `local-${Date.now()}-${Math.random().toString(16).slice(2)}`
}

export async function addPendingRecord(item) {
  const db = await getOfflineDb()
  const record = {
    status: 'pending',
    attempts: 0,
    lastError: null,
    remoteRecordId: null,
    ...item,
  }
  await db.put(PENDING_STORE, record)
  return record
}

export async function listPendingRecords(userId) {
  const db = await getOfflineDb()
  if (!userId) return []
  const items = await db.getAllFromIndex(PENDING_STORE, 'by_userId', userId)
  return items.sort((a, b) => String(a.createdAtLocal || '').localeCompare(String(b.createdAtLocal || '')))
}

export async function countPendingRecords(userId) {
  const db = await getOfflineDb()
  if (!userId) return 0
  const items = await db.getAllKeysFromIndex(PENDING_STORE, 'by_userId', userId)
  return items.length
}

export async function removePendingRecord(localId) {
  const db = await getOfflineDb()
  await db.delete(PENDING_STORE, localId)
}

async function patchPendingRecord(localId, patch) {
  const db = await getOfflineDb()
  const existing = await db.get(PENDING_STORE, localId)
  if (!existing) return null
  const next = { ...existing, ...patch }
  await db.put(PENDING_STORE, next)
  return next
}

async function syncOneRecord(item) {
  let remoteRecordId = item.remoteRecordId || null

  // 1) Insertar emotion_records solo si no se insertó antes (fallo parcial).
  if (!remoteRecordId) {
    const recordPayload = {
      user_id: item.userId,
      created_at: item.createdAtLocal || new Date().toISOString(),
      valence: item.payload.valence,
      valence_intensity: item.payload.valence_intensity,
      activation: item.payload.activation,
      activation_intensity: item.payload.activation_intensity,
      feeling_word: item.payload.feeling_word,
      description: item.payload.description || null,
    }

    const { data: record, error: recordError } = await supabase
      .from('emotion_records')
      .insert(recordPayload)
      .select('id')
      .single()

    if (recordError) throw recordError
    remoteRecordId = record.id
    await patchPendingRecord(item.localId, { remoteRecordId, status: 'syncing', lastError: null })
  }

  // 2) Insertar sensaciones (si hay), evitando duplicar en reintentos parciales.
  const rows = Array.isArray(item.sensationRows) ? item.sensationRows : []
  if (rows.length > 0) {
    const { data: existingSensations, error: checkError } = await supabase
      .from('body_sensations')
      .select('id')
      .eq('record_id', remoteRecordId)
      .limit(1)

    if (checkError) throw checkError

    const alreadyInserted = Array.isArray(existingSensations) && existingSensations.length > 0
    if (!alreadyInserted) {
      const sensationsPayload = rows.map((row) => ({
        record_id: remoteRecordId,
        body_part: String(row.bodyPart ?? row.body_part ?? '').trim(),
        sensation: String(row.sensation ?? '').trim(),
        intensity: row.intensity,
      }))
      const { error: sensationsError } = await supabase
        .from('body_sensations')
        .insert(sensationsPayload)
      if (sensationsError) throw sensationsError
    }
  }

  await removePendingRecord(item.localId)
  return { ok: true }
}

let syncLock = null

export async function syncPendingRecords({ userId } = {}) {
  if (!userId) return { synced: 0, failed: 0, pending: 0 }
  if (syncLock) return syncLock

  syncLock = (async () => {
    const pending = await listPendingRecords(userId)
    let synced = 0
    let failed = 0

    for (const item of pending) {
      try {
        await patchPendingRecord(item.localId, { status: 'syncing', lastError: null })
        await syncOneRecord(item)
        synced += 1
      } catch (err) {
        failed += 1
        await patchPendingRecord(item.localId, {
          status: 'error',
          attempts: (item.attempts || 0) + 1,
          lastError: err?.message || String(err),
        })
        // Error de red: parar para reintentar luego. Otros errores: continuar con el resto.
        if (isNetworkLikeError(err) || (typeof navigator !== 'undefined' && navigator.onLine === false)) break
      }
    }

    const remaining = await countPendingRecords(userId)
    return { synced, failed, pending: remaining }
  })()

  try {
    return await syncLock
  } finally {
    syncLock = null
  }
}
