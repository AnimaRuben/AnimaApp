import { useState } from 'react'
import { useNavigate } from 'react-router-dom'
import Layout from '../components/Layout'
import { useAuth } from '../context/AuthContext'

export default function TutorialPage() {
  const { profile, markTutorialSeen } = useAuth()
  const navigate = useNavigate()
  const [saving, setSaving] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')

  async function handleContinue() {
    setErrorMsg('')
    setSaving(true)
    try {
      // Solo se marca como visto cuando el usuario pulsa "Continuar".
      // Si cierra la app antes, has_seen_tutorial sigue siendo false.
      const { error } = await markTutorialSeen()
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
    <Layout title={profile?.has_seen_tutorial ? 'Tutorial' : 'Antes de empezar'}>
      <div className="tutorial-page">
        {!profile?.has_seen_tutorial && (
          <p className="muted intro-text">
            Esta es una breve introducción para ayudarte a reconocer lo que sientes. Solo la verás la primera vez.
          </p>
        )}

        <section className="card">
          <p className="eyebrow">Paso 1</p>
          <h2 className="card-title">Vídeo explicativo</h2>
          <p className="muted">
            Aquí irá un vídeo corto sobre cómo identificar sensaciones, emociones y su intensidad.
          </p>
          <div className="video-placeholder" role="img" aria-label="Vídeo explicativo (pendiente de añadir)">
            <div className="video-placeholder-inner">
              <span className="video-icon" aria-hidden="true">▶</span>
              <p className="video-placeholder-title">Vídeo próximamente</p>
              <p className="muted small">El contenido se añadirá más adelante.</p>
            </div>
          </div>
        </section>

        <section className="card">
          <p className="eyebrow">Paso 2</p>
          <h2 className="card-title">Juego de entrenamiento</h2>
          <p className="muted">
            Un pequeño ejercicio práctico para entrenar la introspección antes de hacer tu primer registro.
          </p>
          <div className="exercise-placeholder">
            <p className="exercise-placeholder-title">Entrenamiento próximamente</p>
            <ul className="exercise-list">
              <li>Observa qué sensaciones hay en tu cuerpo ahora mismo.</li>
              <li>Identifica si lo que sientes es agradable o desagradable.</li>
              <li>Nota si te activa o te desactiva.</li>
              <li>Ponle una palabra a lo que sientes.</li>
            </ul>
            <p className="muted small">Este espacio se convertirá en un juego interactivo más adelante.</p>
          </div>
        </section>

        {errorMsg && <p className="message message-error" role="alert">{errorMsg}</p>}

        <div className="actions-row">
          {profile?.has_seen_tutorial ? (
            <button type="button" className="btn-primary" onClick={() => navigate('/')}>
              Volver al registro
            </button>
          ) : (
            <button type="button" className="btn-primary" onClick={handleContinue} disabled={saving}>
              {saving ? 'Guardando...' : 'Continuar'}
            </button>
          )}
        </div>
      </div>
    </Layout>
  )
}
