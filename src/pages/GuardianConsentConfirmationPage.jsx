import { useEffect, useState } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import Layout from '../components/Layout'
import { confirmGuardianConsent } from '../lib/consent'

export default function GuardianConsentConfirmationPage() {
  const [params] = useSearchParams()
  const token = params.get('token') || ''
  const [status, setStatus] = useState('loading')
  const [message, setMessage] = useState('')

  useEffect(() => {
    let active = true
    setStatus('loading')

    if (!token) {
      setStatus('error')
      setMessage('El enlace no incluye un token de autorización.')
      return undefined
    }

    confirmGuardianConsent(token)
      .then(() => {
        if (!active) return
        setStatus('ok')
        setMessage('Autorización confirmada. La persona ya puede continuar en la aplicación.')
      })
      .catch((err) => {
        if (!active) return
        setStatus('error')
        setMessage(err?.message || 'No se pudo confirmar la autorización.')
      })

    return () => { active = false }
  }, [token])

  return (
    <Layout title="Autorización del tutor">
      <section className="card">
        {status === 'loading' && <p className="muted">Comprobando el enlace...</p>}
        {status === 'ok' && <p className="message message-info" role="status">{message}</p>}
        {status === 'error' && <p className="message message-error" role="alert">{message}</p>}
        <div className="actions-row">
          <Link className="btn-primary inline-link-button" to="/login">
            Ir al inicio de sesión
          </Link>
        </div>
      </section>
    </Layout>
  )
}
