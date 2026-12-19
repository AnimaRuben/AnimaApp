import { createClient } from '@supabase/supabase-js'

const supabaseUrl = import.meta.env.VITE_SUPABASE_URL
const supabaseAnonKey = import.meta.env.VITE_SUPABASE_ANON_KEY

if (!supabaseUrl || !supabaseAnonKey) {
  console.warn(
    'Faltan las variables de entorno de Supabase. Crea un archivo .env.local con VITE_SUPABASE_URL y VITE_SUPABASE_ANON_KEY.'
  )
}

export const supabase = createClient(supabaseUrl, supabaseAnonKey)

export const SUPABASE_URL = supabaseUrl

// La librería de Supabase guarda la sesión en localStorage con esta clave.
// La necesitamos para arrancar offline sin esperar a la verificación de red.
function getProjectRef(url) {
  try {
    const host = new URL(url).hostname
    return host.split('.')[0] || 'local'
  } catch {
    return 'local'
  }
}

export const SUPABASE_AUTH_STORAGE_KEY = `sb-${getProjectRef(supabaseUrl)}-auth-token`
