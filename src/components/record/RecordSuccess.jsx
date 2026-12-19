export default function RecordSuccess({ onNewRecord, onExit, mode = 'cloud', pendingCount = 0 }) {
  const isPending = mode === 'pending'

  return (
    <section className="card success-card">
      <p className="eyebrow">{isPending ? 'Guardado local' : 'Listo'}</p>
      <h2 className="card-title">
        {isPending ? 'Registro guardado en este dispositivo' : 'Registro guardado'}
      </h2>
      <p className="muted">
        {isPending
          ? 'No hay conexión o no se pudo enviar ahora. El registro se ha guardado en este dispositivo y se sincronizará automáticamente cuando vuelva la conexión.'
          : 'Tu registro se ha guardado correctamente. Gracias por tomarte este momento para escucharte.'}
      </p>
      {isPending && pendingCount > 0 && (
        <p className="muted small" style={{ marginTop: 8 }}>
          Registros pendientes de sincronizar: <strong>{pendingCount}</strong>
        </p>
      )}
      <div className="success-actions">
        <button type="button" className="btn-primary" onClick={onNewRecord}>
          Nuevo registro
        </button>
        <button type="button" className="btn-secondary" onClick={onExit}>
          Salir
        </button>
      </div>
    </section>
  )
}
