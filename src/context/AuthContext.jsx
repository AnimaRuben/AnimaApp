import { createContext, useContext, useEffect, useState } from 'react'
import { supabase } from '../lib/supabaseClient'
import { getDeviceTimezone } from '../lib/push'

const AuthContext = createContext(null)

const PROFILE_SELECT = 'id, email, has_seen_tutorial, has_seen_pwa_tutorial, timezone, notifications_enabled, role'

export function AuthProvider({ children }) {
  const [session, setSession] = useState(null)
  const [profile, setProfile] = useState(null)
  const [loading, setLoading] = useState(true)

  // Carga (o crea defensivamente) el perfil del usuario.
  // No toca has_seen_tutorial ni has_seen_pwa_tutorial si la fila ya existe.
  async function loadProfile(user) {
    if (!user) {
      setProfile(null)
      return null
    }

    const { data, error } = await supabase
      .from('profiles')
      .select(PROFILE_SELECT)
      .eq('id', user.id)
      .maybeSingle()

    if (error) {
      console.error('Error cargando perfil:', error)
      // Intento defensivo: crear la fila si falta (no cambia flags de tutorial)
      const { data: upserted, error: upsertError } = await supabase
        .from('profiles')
        .upsert({ id: user.id, email: user.email }, { onConflict: 'id', ignoreDuplicates: true })
        .select(PROFILE_SELECT)
        .maybeSingle()
      if (upsertError) {
        console.error('Error creando perfil defensivo:', upsertError)
        setProfile(null)
        return null
      }
      if (!upserted) {
        const { data: reread } = await supabase
          .from('profiles')
          .select(PROFILE_SELECT)
          .eq('id', user.id)
          .maybeSingle()
        setProfile(reread || null)
        return reread || null
      }
      setProfile(upserted)
      return upserted
    }

    if (data) {
      // Guardar la zona horaria local si cambió (no afecta flags de tutorial).
      const tz = getDeviceTimezone()
      if (tz && data.timezone !== tz) {
        const { data: updated } = await supabase
          .from('profiles')
          .update({ timezone: tz, updated_at: new Date().toISOString() })
          .eq('id', user.id)
          .select(PROFILE_SELECT)
          .maybeSingle()
        const finalProfile = updated || { ...data, timezone: tz }
        setProfile(finalProfile)
        return finalProfile
      }
      setProfile(data)
      return data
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
      console.error('Error creando perfil:', insertError)
      const { data: reread } = await supabase
        .from('profiles')
        .select(PROFILE_SELECT)
        .eq('id', user.id)
        .maybeSingle()
      setProfile(reread || null)
      return reread || null
    }

    if (created) {
      setProfile(created)
      return created
    }

    const { data: reread } = await supabase
      .from('profiles')
      .select(PROFILE_SELECT)
      .eq('id', user.id)
      .maybeSingle()
    setProfile(reread || null)
    return reread || null
  }

  useEffect(() => {
    let mounted = true

    async function init() {
      const { data } = await supabase.auth.getSession()
      if (!mounted) return
      const currentSession = data.session ?? null
      setSession(currentSession)
      if (currentSession?.user) {
        await loadProfile(currentSession.user)
      }
      if (mounted) setLoading(false)
    }

    init()

    const { data: subscription } = supabase.auth.onAuthStateChange(
      async (_event, newSession) => {
        if (!mounted) return
        setSession(newSession)
        if (newSession?.user) {
          await loadProfile(newSession.user)
        } else {
          setProfile(null)
        }
        setLoading(false)
      }
    )

    return () => {
      mounted = false
      subscription.subscription.unsubscribe()
    }
  }, [])

  async function signOut() {
    await supabase.auth.signOut()
    setSession(null)
    setProfile(null)
  }

  async function markTutorialSeen() {
    const user = session?.user
    if (!user) return { error: new Error('No hay sesión activa') }

    const { data, error } = await supabase
      .from('profiles')
      .update({ has_seen_tutorial: true, updated_at: new Date().toISOString() })
      .eq('id', user.id)
      .select(PROFILE_SELECT)
      .single()

    if (!error && data) {
      setProfile(data)
    }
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

    if (!error && data) {
      setProfile(data)
    }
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

    if (!error && data) {
      setProfile(data)
    }
    return { data, error }
  }

  async function refreshProfile() {
    if (session?.user) {
      return loadProfile(session.user)
    }
    return null
  }

  const value = {
    session,
    user: session?.user ?? null,
    profile,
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
