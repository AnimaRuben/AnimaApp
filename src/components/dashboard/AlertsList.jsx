export default function AlertsList({ id, alerts, open }) {
  if (!open) return null

  const list = Array.isArray(alerts) ? alerts : []
  const allInsufficient = list.length === 0 || list.every((alert) => alert.insufficientData)

  return (
    <div className="alerts-list" id={`alerts-${id}`} role="region" aria-label="Alertas del panel">
      {allInsufficient && (
        <p className="alerts-empty">Sin datos suficientes para generar alertas.</p>
      )}

      {list.map((alert) => (
        <article
          key={alert.id}
          className={`alert-card ${alert.insufficientData ? 'alert-card--insufficient' : ''}`}
        >
          <h4 className="alert-title">{alert.title}</h4>
          <p className="alert-description">
            {alert.description}{alert.insufficientData ? '*' : ''}
          </p>
        </article>
      ))}
    </div>
  )
}
