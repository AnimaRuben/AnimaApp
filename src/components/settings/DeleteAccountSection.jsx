import { useState } from 'react'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../../context/AuthContext'
import { deleteAccount } from '../../lib/consent'
import { clearCachedProfile } from '../../lib/authCache'
import { listPendingRecords, removePendingRecord } from '../../lib/offlineRecords'

export default function DeleteAccountSection() {
  const { user, signOut } = useAuth()
  const [open, setOpen] = useState(false)
  const [password, setPassword] = useState('')
  const [deleting, setDeleting] = useState(false)
  const [errorMsg, setErrorMsg] = useState('')
  const [successMsg, setSuccessMsg] = useState('')

  function close() {
    if (deleting) return
    setOpen(false)
    setPassword('')
    setErrorMsg('')
  }

  async function handleConfirm() {
    setErrorMsg('')
    if (!password) {
      setErrorMsg('Introduce tu contraseña para confirmar el borrado.')
      return
    }

    setDeleting(true)
    try {
      const { error: reauthError } = await supabase.auth.signInWithPassword({
        email: user.email,
        password,
      })
      if (reauthError) {
        throw new Error('La contraseña no es correcta. No se ha borrado nada.')
      }

      await deleteAccount()

      const pending = await listPendingRecords(user.id)
      await Promise.all(pending.map((item) => removePendingRecord(item.localId)))
      clearCachedProfile(user.id)
      sessionStorage.setItem('gdpr_account_deleted', '1')

      setOpen(false)
      setPassword('')
      setSuccessMsg('Tu cuenta y todos tus datos han sido eliminados.')

      try {
        await signOut()
      } catch (err) {
        console.warn('Error cerrando sesión local tras borrado:', err)
      }
    } catch (err) {
      setErrorMsg(err?.message || 'No se pudo borrar la cuenta. Inténtalo de nuevo.')
    } finally {
      setDeleting(false)
    }
  }

  return (
    <section className="card danger-zone">
      <p className="eyebrow">RGPD</p>
      <h2 className="card-title">Borrar mi cuenta y todos mis datos</h2>
      <p className="muted">
        Esta acción es permanente. Se eliminarán tu cuenta, tus registros emocionales,
        sensaciones corporales, preferencias de notificación y datos pendientes en este
        dispositivo. No se puede deshacer.
      </p>
      {successMsg && <p className="message message-info" role="status">{successMsg}</p>}
      <div className="actions-row">
        <button type="button" className="btn-danger" onClick={() => setOpen(true)}>
          Borrar mi cuenta y todos mis datos
        </button>
      </div>

      {open && (
        <div
          className="dialog-overlay"
          role="dialog"
          aria-modal="true"
          aria-label="Confirmar borrado de cuenta"
          onClick={(e) => { if (e.target === e.currentTarget) close() }}
        >
          <div className="dialog">
            <h2 className="dialog-title">Confirmar borrado</h2>
            <p className="dialog-message">
              Escribe tu contraseña actual para confirmar que eres tú. La contraseña solo
              se usa en este dispositivo para verificar tu identidad.
            </p>
            <label className="field">
              <span className="field-label">Contraseña actual</span>
              <input
                type="password"
                className="input"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                autoComplete="current-password"
                required
              />
            </label>
            {errorMsg && <p className="message message-error" role="alert">{errorMsg}</p>}
            <div className="dialog-actions">
              <button type="button" className="btn-secondary" onClick={close} disabled={deleting}>
                Cancelar
              </button>
              <button type="button" className="btn-danger" onClick={handleConfirm} disabled={deleting}>
                {deleting ? 'Borrando...' : 'Borrar definitivamente'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  )
}
