import { formatHour, formatMissingRanges } from '../../lib/dashboardData'

export default function ModalHourStats({ hourStats }) {
  if (!hourStats) return null

  const { counts, mode, second, missingHours } = hourStats

  return (
    <section className="card hour-stats">
      <p className="eyebrow">Patrones horarios</p>
      <h2 className="card-title">Hora moda y franjas vacías</h2>

      <div className="hour-stat-grid">
        <div className="hour-stat-box">
          <span className="hour-stat-label">Hora moda</span>
          <strong className="hour-stat-value">
            {mode ? `${formatHour(mode.hour)} (${mode.count})` : 'Sin datos'}
          </strong>
        </div>
        <div className="hour-stat-box">
          <span className="hour-stat-label">Siguiente hora más frecuente</span>
          <strong className="hour-stat-value">
            {second ? `${formatHour(second.hour)} (${second.count})` : 'Sin datos'}
          </strong>
        </div>
      </div>

      <div className="hour-counts" aria-label="Distribución por hora">
        {counts.map((count, hour) => (
          <div
            key={hour}
            className={`hour-count-bar ${count === 0 ? 'empty' : ''}`}
            title={`${formatHour(hour)}: ${count} registros`}
          >
            <span className="hour-count-fill" style={{ height: `${Math.min(100, count * 12)}%` }} />
            <span className="hour-count-label">{String(hour).padStart(2, '0')}</span>
          </div>
        ))}
      </div>

      <p className="muted">
        <strong>Periodos sin registros:</strong> {formatMissingRanges(missingHours)}
      </p>
    </section>
  )
}
