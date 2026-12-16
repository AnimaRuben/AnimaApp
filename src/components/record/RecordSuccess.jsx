export default function RecordSuccess({ onNewRecord, onExit }) {
  return (
    <section className="card success-card">
      <p className="eyebrow">Listo</p>
      <h2 className="card-title">Registro guardado</h2>
      <p className="muted">
        Tu registro se ha guardado correctamente. Gracias por tomarte este momento para escucharte.
      </p>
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
