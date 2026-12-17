export default function DashboardEmptyState({ loading, error, message, onRetry }) {
  return (
    <section className="card dashboard-state">
      <h2 className="card-title">
        {loading ? 'Cargando datos...' : error ? 'No se pudieron cargar los datos' : 'Sin datos'}
      </h2>
      <p className="muted">
        {error || message || (loading ? 'Un momento, por favor.' : 'No hay registros disponibles para la selección actual.')}
      </p>
      {onRetry && !loading && (
        <button type="button" className="btn-secondary" onClick={onRetry}>
          Reintentar
        </button>
      )}
    </section>
  )
}
