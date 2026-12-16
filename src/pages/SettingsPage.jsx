import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import NotificationToggle from '../components/NotificationToggle'

export default function SettingsPage() {
  return (
    <Layout title="Ajustes">
      <p className="muted intro-text">
        Aquí puedes activar los recordatorios y volver a ver el tutorial de instalación.
      </p>

      <section className="card">
        <p className="eyebrow">Notificaciones</p>
        <h2 className="card-title">Recordatorios diarios</h2>
        <NotificationToggle />
      </section>

      <section className="card">
        <p className="eyebrow">Instalación</p>
        <h2 className="card-title">Tutorial de instalación</h2>
        <p className="muted">
          Si necesitas ver de nuevo cómo instalar la app en tu móvil (Android o iPhone/iPad), puedes abrir el tutorial.
        </p>
        <Link className="btn-secondary inline-link-button" to="/instalar">
          Ver tutorial de instalación
        </Link>
      </section>
    </Layout>
  )
}
