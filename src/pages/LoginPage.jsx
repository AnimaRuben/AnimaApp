import { useEffect, useState } from 'react'
import { Link, Navigate } from 'react-router-dom'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../context/AuthContext'
import { hasValidConsent } from '../lib/consent'

export default function LoginPage() {
  const { user, profile, loading } = useAuth()
  const [mode, setMode] = useState('login') // 'login' | 'signup'
  const [email, setEmail] = useState('')
  const [password, setPassword] = useState('')
  const [submitting, setSubmitting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [infoMsg, setInfoMsg] = useState('')
  const [accountDeleted] = useState(
    () => typeof sessionStorage !== 'undefined' && sessionStorage.getItem('gdpr_account_deleted') === '1'
  )

  useEffect(() => {
    if (accountDeleted) sessionStorage.removeItem('gdpr_account_deleted')
  }, [accountDeleted])

  if (!loading && user && profile) {
    const target = !hasValidConsent(profile)
      ? '/consentimiento'
      : profile.has_seen_tutorial
        ? '/'
        : '/tutorial'
    return <Navigate to={target} replace />
  }

  async function handleSubmit(e) {
    e.preventDefault()
    setErrorMsg('')
    setInfoMsg('')
    setSubmitting(true)

    const cleanEmail = email.trim()

    try {
      if (mode === 'signup') {
        const { data, error } = await supabase.auth.signUp({
          email: cleanEmail,
          password,
          options: {
            emailRedirectTo: window.location.origin,
          },
        })
        if (error) throw error

        // Con "Confirm email" activado, normalmente no hay sesión hasta confirmar.
        if (!data.session) {
          setInfoMsg(
            'Cuenta creada. Revisa tu correo y confirma el enlace antes de iniciar sesión. Si no lo ves, comprueba la carpeta de spam.'
          )
          setMode('login')
          setPassword('')
        } else {
          // Por si la confirmación estuviera desactivada en algún entorno.
          setInfoMsg('Cuenta creada. Ya puedes entrar.')
        }
      } else {
        const { error } = await supabase.auth.signInWithPassword({
          email: cleanEmail,
          password,
        })
        if (error) throw error
        // La redirección la hace el AuthContext/este componente al detectar sesión.
      }
    } catch (err) {
      const msg = (err?.message || '').toLowerCase()
      if (msg.includes('email not confirmed')) {
        setErrorMsg('Tu correo aún no está confirmado. Revisa tu bandeja de entrada y abre el enlace de confirmación antes de iniciar sesión.')
      } else if (msg.includes('invalid login credentials')) {
        setErrorMsg('Correo o contraseña incorrectos.')
      } else if (msg.includes('user already registered')) {
        setErrorMsg('Este correo ya está registrado. Prueba a iniciar sesión.')
      } else if (msg.includes('password should be at least')) {
        setErrorMsg('La contraseña debe tener al menos 6 caracteres.')
      } else {
        setErrorMsg(err?.message || 'Ha ocurrido un error. Inténtalo de nuevo.')
      }
    } finally {
      setSubmitting(false)
    }
  }

  return (
    <div className="login-page">
      <div className="login-card">
        <div className="login-header">
          <span className="brand-mark large" aria-hidden="true">●</span>
          <p className="eyebrow">Proyecto de inteligencia emocional</p>
          <h1 className="login-title">Registro emocional</h1>
          <p className="muted">
            {mode === 'login'
              ? 'Entra con tu correo y contraseña.'
              : 'Crea una cuenta para empezar a registrar cómo te sientes.'}
          </p>
        </div>

        <div className="mode-toggle" role="tablist" aria-label="Modo de acceso">
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'login'}
            className={`mode-toggle-btn ${mode === 'login' ? 'active' : ''}`}
            onClick={() => { setMode('login'); setErrorMsg(''); setInfoMsg('') }}
          >
            Iniciar sesión
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={mode === 'signup'}
            className={`mode-toggle-btn ${mode === 'signup' ? 'active' : ''}`}
            onClick={() => { setMode('signup'); setErrorMsg(''); setInfoMsg('') }}
          >
            Crear cuenta
          </button>
        </div>

        <form className="form" onSubmit={handleSubmit}>
          <label className="field">
            <span className="field-label">Correo electrónico</span>
            <input
              type="email"
              className="input"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="tu@correo.com"
              autoComplete="email"
              required
            />
          </label>

          <label className="field">
            <span className="field-label">Contraseña</span>
            <input
              type="password"
              className="input"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Mínimo 6 caracteres"
              autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              minLength={6}
              required
            />
          </label>

          {errorMsg && <p className="message message-error" role="alert">{errorMsg}</p>}
          {infoMsg && <p className="message message-info" role="status">{infoMsg}</p>}

          <button type="submit" className="btn-primary btn-full" disabled={submitting}>
            {submitting
              ? 'Un momento...'
              : mode === 'login'
                ? 'Entrar'
                : 'Crear cuenta'}
          </button>
        </form>

        {accountDeleted && (
          <p className="message message-info" role="status">
            Tu cuenta y todos tus datos han sido eliminados.
          </p>
        )}

        <div className="legal-links login-legal-links">
          <Link to="/privacidad">Política de privacidad</Link>
          <Link to="/familias">Información para familias</Link>
        </div>

        <p className="login-footnote muted">
          {mode === 'signup'
            ? 'Al crear la cuenta recibirás un correo para confirmarla.'
            : 'Si es tu primera vez, elige "Crear cuenta".'}
        </p>
      </div>
    </div>
  )
}
