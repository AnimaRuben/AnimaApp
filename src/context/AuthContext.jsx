import { createContext, useCallback, useContext, useEffect, useRef, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { getDeviceTimezone } from '../lib/push'
import useOnlineStatus from '../hooks/useOnlineStatus'
import {
  clearCachedProfile,
  readCachedProfile,
  readCachedSession,
  writeCachedProfile,
} from '../lib/authCache'
import { isNetworkLikeError } from '../lib/networkErrors'

const AuthContext = createContext(null)

const PROFILE_SELECT = 'id, email, has_seen_tutorial, has_seen_pwa_tutorial, timezone, notifications_enabled, role, consent_given_at, consent_version, birth_date, is_under_14, guardian_email, guardian_consent_given_at'

function getInitialAuthState() {
  const cachedSession = readCachedSession()
  const cachedProfile = cachedSession?.user?.id ? readCachedProfile(cachedSession.user.id) : null
  return {
    session: cachedSession,
    profile: cachedProfile,
    // Si hay sesión cacheada, mostramos la app enseguida; si no, mostramos el login.
    loading: false,
  }
}

export function AuthProvider({ children }) {
  const initial = useRef(getInitialAuthState())
  const [session, setSession] = useState(initial.current.session)
  const [profile, setProfile] = useState(initial.current.profile)
  const [loading, setLoading] = useState(initial.current.loading)
  const [profileError, setProfileError] = useState('') // '' | 'network' | 'error'
  const isOnline = useOnlineStatus()
  const verifyingRef = useRef(false)

  function applyProfile(next, { clearError = true } = {}) {
    if (next) {
      setProfile(next)
      writeCachedProfile(next)
      if (clearError) setProfileError('')
    } else {
      setProfile(null)
    }
    return next
  }

  // Carga (o crea defensivamente) el perfil del usuario.
  // Offline: usa la copia cacheada en localStorage; no muestra error de SQL.
  async function loadProfile(user) {
    if (!user) {
      setProfile(null)
      clearCachedProfile(session?.user?.id)
      return null
    }

    const cached = readCachedProfile(user.id)
    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_SELECT)
      .eq('id', user.id)
      .maybeSingle()

    if (error) {
      if (isNetworkLikeError(error)) {
        console.warn('Sin conexión al cargar perfil; usando datos cacheados.')
        if (cached) {
          applyProfile(cached, { clearError: false })
          setProfileError('network')
          return cached
        }
        setProfile(null)
        setProfileError('network')
        return null
      }

      console.error('Error cargando perfil:', error)
      setProfileError('error')
      // Intento defensivo: crear la fila si falta (no cambia flags de tutorial)
      const { data: upserted, error: upsertError } = await supabase
        .from('profiles')
        .upsert({ id: user.id, email: user.email }, { onConflict: 'id', ignoreDuplicates: true })
        .select(PROFILE_SELECT)
        .maybeSingle()

      if (upsertError) {
        if (isNetworkLikeError(upsertError)) {
          if (cached) applyProfile(cached, { clearError: false })
          setProfileError('network')
          return cached || null
        }
        console.error('Error creando perfil defensivo:', upsertError)
        setProfile(null)
        setProfileError('error')
        return null
      }
      return applyProfile(upserted || cached)
    }

    if (data) {
      // Usar la zona horaria cacheada si estamos offline (no escribimos en Supabase).
      if (!navigator.onLine && cached) return applyProfile(cached)

      const tz = getDeviceTimezone()
      if (tz && data.timezone !== tz) {
        const { data: updated } = await supabase
          .from('profiles')
          .update({ timezone: tz, updated_at: new Date().toISOString() })
          .eq('id', user.id)
          .select(PROFILE_SELECT)
          .maybeSingle()
        return applyProfile(updated || { ...data, timezone: tz })
      }
      return applyProfile(data)
    }

    // No existe la fila: crearla de forma defensiva (flags por defecto false)
    const { data: created, error: insertError } = await supabase
      .from('profiles')
      .upsert(
        { id: user.id, email: user.email, timezone: getDeviceTimezone() },
        { onConflict: 'id', ignoreDuplicates: true }
      )
      .select(PROFILE_SELECT)
      .maybeSingle()

    if (insertError) {
      if (isNetworkLikeError(insertError)) {
        if (cached) applyProfile(cached, { clearError: false })
        setProfileError('network')
        return cached || null
      }
      console.error('Error creando perfil:', insertError)
      const { data: reread } = await supabase
        .from('profiles')
        .select(PROFILE_SELECT)
        .eq('id', user.id)
        .maybeSingle()
      return applyProfile(reread || cached)
    }

    return applyProfile(created || cached)
  }

  // Verificación en segundo plano cuando vuelve la conexión.
  useEffect(() => {
    if (!isOnline || !session?.user || verifyingRef.current) return undefined
    verifyingRef.current = true

    const verify = async () => {
      try {
        const { data, error } = await supabase.auth.getSession()
        if (error) throw error
        const freshSession = data?.session ?? null
        if (!freshSession) {
          // La sesión cacheada dejó de ser válida.
          clearCachedProfile(session.user.id)
          setSession(null)
          setProfile(null)
          setProfileError('')
          return
        }
        setSession(freshSession)
        await loadProfile(freshSession.user)
      } catch (err) {
        if (!isNetworkLikeError(err)) console.error('Error verificando sesión:', err)
        // Si falla la red, conservamos la sesión cacheada y su perfil.
      } finally {
        verifyingRef.current = false
      }
    }

    verify().catch(() => { verifyingRef.current = false })
    return undefined
  }, [isOnline, session?.user?.id])

  useEffect(() => {
    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        setSession(newSession)
        if (newSession?.user) {
          await loadProfile(newSession.user)
        } else {
          setProfile(null)
          setProfileError('')
        }
        setLoading(false)
      }
    )

    return () => {
      subscription.subscription.unsubscribe()
    }
  }, [])

  const signOut = useCallback(async () => {
    try {
      await supabase.auth.signOut()
    } catch (err) {
      if (!isNetworkLikeError(err)) console.error('Error cerrando sesión:', err)
      // Offline cerramos solo la sesión local; los pendientes en IndexedDB se conservan.
    }
    clearCachedProfile(session?.user?.id)
    setSession(null)
    setProfile(null)
    setProfileError('')
  }, [session?.user?.id])

  async function markTutorialSeen() {
    const user = session?.user
    if (!user) return { error: new Error('No hay sesión activa') }

    const { data, error } = await supabase
      .from('profiles')
      .update({ has_seen_tutorial: true, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select(PROFILE_SELECT)
      .single()

    if (!error && data) applyProfile(data)
    return { data, error }
  }

  async function markPwaTutorialSeen() {
    const user = session?.user
    if (!user) return { error: new Error('No hay sesión activa') }

    const { data, error } = await supabase
      .from('profiles')
      .update({ has_seen_pwa_tutorial: true, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select(PROFILE_SELECT)
      .single()

    if (!error && data) applyProfile(data)
    return { data, error }
  }

  async function setNotificationsEnabled(enabled) {
    const user = session?.user
    if (!user) return { error: new Error('No hay sesión activa') }

    const { data, error } = await supabase
      .from('profiles')
      .update({
        notifications_enabled: enabled,
        timezone: getDeviceTimezone(),
        updated_at: new Date().toISOString(),
      })
      .eq('id', user.id)
      .select(PROFILE_SELECT)
      .single()

    if (!error && data) applyProfile(data)
    return { data, error }
  }

  async function refreshProfile() {
    if (session?.user) return loadProfile(session.user)
    return null
  }

  const value = {
    session,
    user: session?.user ?? null,
    profile,
    profileError,
    loading,
    signOut,
    markTutorialSeen,
    markPwaTutorialSeen,
    setNotificationsEnabled,
    refreshProfile,
  }

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>
}

export function useAuth() {
  const ctx = useContext(AuthContext)
  if (!ctx) throw new Error('useAuth debe usarse dentro de AuthProvider')
  return ctx
}
