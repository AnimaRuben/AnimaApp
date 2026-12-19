import { Link } from 'react-router-dom'
import Layout from '../components/Layout'
import NotificationToggle from '../components/NotificationToggle'
import ExportMyDataSection from '../components/settings/ExportMyDataSection'
import DeleteAccountSection from '../components/settings/DeleteAccountSection'

export default function SettingsPage() {
  return (
    <Layout title="Ajustes">
      <p className="muted intro-text">
        Aquí puedes activar los recordatorios, revisar la información legal y gestionar tus datos.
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

      <section className="card">
        <p className="eyebrow">Información legal</p>
        <h2 className="card-title">Transparencia y derechos</h2>
        <p className="muted">
          Puedes consultar en cualquier momento la política de privacidad y la hoja de información para familias.
        </p>
        <div className="legal-links">
          <Link to="/privacidad">Política de privacidad</Link>
          <Link to="/familias">Información para familias</Link>
        </div>
      </section>

      <ExportMyDataSection />
      <DeleteAccountSection />
    </Layout>
  )
}
