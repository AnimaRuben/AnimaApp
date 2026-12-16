import { useEffect, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { useAuth } from '../context/AuthContext'
import { getPlatform, isStandalonePwa } from '../lib/push'

function isIosDevice() {
  const ua = window.navigator.userAgent || ''
  const iOSDevice = /iphone|ipad|ipod/i.test(ua)
  const iPadOs = navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1
  return iOSDevice || iPadOs
}

export default function PwaInstallTutorialPage() {
  const { profile, markPwaTutorialSeen } = useAuth()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [platformChoice, setPlatformChoice] = useState(() => {
    const p = getPlatform()
    if (p === 'ios') return 'ios'
    if (p === 'android') return 'android'
    // fallback: si parece iOS por userAgent especial, detectar
    if (isIosDevice()) return 'ios'
    return 'android'
  })
  const [standalone, setStandalone] = useState(() => isStandalonePwa())
  const [installPrompt, setInstallPrompt] = useState(null)
  const [installing, setInstalling] = useState(false)

  const alreadySeen = !!profile?.has_seen_pwa_tutorial

  useEffect(() => {
    const media = window.matchMedia('(display-mode: standalone)')
    const update = () => setStandalone(isStandalonePwa())
    update()
    if (media.addEventListener) media.addEventListener('change', update)
    else media.addListener(update)
    return () => {
      if (media.removeEventListener) media.removeEventListener('change', update)
      else media.removeListener(update)
    }
  }, [])

  useEffect(() => {
    function handler(e) {
      e.preventDefault()
      setInstallPrompt(e)
    }
    window.addEventListener('beforeinstallprompt', handler)
    return () => window.removeEventListener('beforeinstallprompt', handler)
  }, [])

  async function handleInstallClick() {
    if (!installPrompt) return
    setInstalling(true)
    try {
      installPrompt.prompt()
      await installPrompt.userChoice
      setInstallPrompt(null)
    } finally {
      setInstalling(false)
    }
  }

  async function handleContinue() {
    setErrorMsg('')
    if (alreadySeen) {
      navigate('/', { replace: true })
      return
    }

    setSaving(true)
    try {
      // Solo se marca como visto cuando el usuario pulsa "Continuar/Entendido".
      const { error } = await markPwaTutorialSeen()
      if (error) throw error
      navigate('/', { replace: true })
    } catch (err) {
      console.error(err)
      setErrorMsg('No se pudo guardar tu progreso. Comprueba tu conexión e inténtalo de nuevo.')
    } finally {
      setSaving(false)
    }
  }

  return (
    <Layout title={alreadySeen ? 'Instalar la app' : 'Instala la app'}>
      <div className="tutorial-page">
        {!alreadySeen && (
          <p className="muted intro-text">
            Para una mejor experiencia (y para poder recibir recordatorios), instala la app en tu móvil.
            Este aviso solo aparece la primera vez.
          </p>
        )}

        {standalone && (
          <div className="message message-success" role="status">
            La app ya está instalada en este dispositivo.
          </div>
        )}

        <section className="card">
          <p className="eyebrow">Tutorial de instalación</p>
          <h2 className="card-title">Añadir a pantalla de inicio</h2>
          <p className="muted">
            Elige tu tipo de dispositivo para ver los pasos. Si la detección no es correcta, cámbialo manualmente.
          </p>

          <label className="field">
            <span className="field-label">Ver instrucciones para</span>
            <select
              className="input"
              value={platformChoice}
              onChange={(e) => setPlatformChoice(e.target.value)}
            >
              <option value="android">Android (Chrome)</option>
              <option value="ios">iPhone / iPad (Safari)</option>
            </select>
          </label>

          {platformChoice === 'ios' ? (
            <div className="install-steps">
              <h3 className="install-steps-title">En iPhone o iPad (Safari)</h3>
              <ol className="exercise-list">
                <li>Abre esta página en <strong>Safari</strong>.</li>
                <li>Pulsa el botón <strong>Compartir</strong> (el icono con un cuadrado y una flecha hacia arriba).</li>
                <li>Baja y elige <strong>“Añadir a pantalla de inicio”</strong>.</li>
                <li>Confirma con <strong>“Añadir”</strong>.</li>
                <li>Abre la app desde el nuevo icono en tu pantalla de inicio.</li>
                <li>Dentro de la app, ve a <strong>Ajustes</strong> y activa las notificaciones.</li>
              </ol>
              <p className="muted small">
                Importante: en iPhone/iPad las notificaciones push solo funcionan si abres la app desde el icono instalado en la pantalla de inicio.
              </p>
            </div>
          ) : (
            <div className="install-steps">
              <h3 className="install-steps-title">En Android (Chrome)</h3>
              <ol className="exercise-list">
                <li>Abre esta página en <strong>Chrome</strong>.</li>
                <li>Pulsa el menú <strong>⋮</strong> (arriba a la derecha).</li>
                <li>Elige <strong>“Instalar app”</strong> o <strong>“Añadir a pantalla de inicio”</strong>.</li>
                <li>Confirma la instalación.</li>
                <li>Abre la app desde el icono y activa las notificaciones en <strong>Ajustes</strong>.</li>
              </ol>
              {installPrompt && !standalone && (
                <div className="actions-row">
                  <button type="button" className="btn-secondary" onClick={handleInstallClick} disabled={installing}>
                    {installing ? 'Abriendo instalación...' : 'Instalar app ahora'}
                  </button>
                </div>
              )}
              {!installPrompt && !standalone && (
                <p className="muted small">
                  Si no ves la opción de instalar, usa el menú del navegador como se indica arriba.
                </p>
              )}
            </div>
          )}
        </section>

        {errorMsg && <p className="message message-error" role="alert">{errorMsg}</p>}

        <div className="actions-row">
          <button type="button" className="btn-primary" onClick={handleContinue} disabled={saving}>
            {saving ? 'Guardando...' : alreadySeen ? 'Volver al registro' : 'Continuar'}
          </button>
        </div>
      </div>
    </Layout>
  )
}
