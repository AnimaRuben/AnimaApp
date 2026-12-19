import { SUPABASE_AUTH_STORAGE_KEY } from './supabaseClient'

const PROFILE_PREFIX = 'emociones-profile-'

function safeParse(raw) {
  if (!raw) return null
  try {
    return JSON.parse(raw)
  } catch {
    return null
  }
}

function readStorage(key) {
  if (typeof localStorage === 'undefined') return null
  try {
    return localStorage.getItem(key)
  } catch {
    return null
  }
}

function writeStorage(key, value) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.setItem(key, value)
  } catch {
    // Ignorar errores de cuota / almacenamiento privado.
  }
}

function removeStorage(key) {
  if (typeof localStorage === 'undefined') return
  try {
    localStorage.removeItem(key)
  } catch {
    // Ignorar.
  }
}

export function readCachedSession() {
  const parsed = safeParse(readStorage(SUPABASE_AUTH_STORAGE_KEY))
  // Dependiendo de la versión de supabase-js: { currentSession } o directamente session.
  const session = parsed?.currentSession || parsed
  if (!session?.access_token || !session?.user?.id) return null
  return session
}

export function profileCacheKey(userId) {
  return `${PROFILE_PREFIX}${userId}`
}

export function readCachedProfile(userId) {
  if (!userId) return null
  return safeParse(readStorage(profileCacheKey(userId)))
}

export function writeCachedProfile(profile) {
  if (!profile?.id) return
  writeStorage(profileCacheKey(profile.id), JSON.stringify(profile))
}

export function clearCachedProfile(userId) {
  if (!userId) return
  removeStorage(profileCacheKey(userId))
}
