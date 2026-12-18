export function getVisibleAlerts(alerts) {
  return (Array.isArray(alerts) ? alerts : []).filter(
    (alert) => alert?.insufficientData === false
  )
}

export default function AlertsList({ id, alerts, open }) {
  if (!open) return null

  const list = getVisibleAlerts(alerts)

  return (
    <div className="alerts-list" id={`alerts-${id}`} role="region" aria-label="Alertas del panel">
      {list.length === 0 && (
        <p className="alerts-empty">Sin datos suficientes para generar alertas.</p>
      )}

      {list.map((alert) => (
        <article key={alert.id} className="alert-card">
          <h4 className="alert-title">{alert.title}</h4>
          <p className="alert-description">{alert.description}</p>
        </article>
      ))}
    </div>
  )
}
