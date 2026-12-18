function fmtSigned(value) {
  if (value === null || value === undefined || value === '') return '—'
  const n = Number(value)
  if (!Number.isFinite(n)) return '—'
  return `${n > 0 ? '+' : ''}${n.toFixed(2)}`
}

const ROWS = [
  { key: 'recordCount', label: 'Registros' },
  { key: 'daysWithRecords', label: 'Días con registros' },
  { key: 'avgValence', label: 'Media valencia (±5)', format: fmtSigned },
  { key: 'avgActivation', label: 'Media activación (±5)', format: fmtSigned },
  { key: 'dominantQuadrant', label: 'Cuadrante dominante' },
  { key: 'confirmedDissonances', label: 'Disonancias confirmadas (rango)' },
  { key: 'pendingDissonances', label: 'Disonancias pendientes' },
  { key: 'divisions', label: 'Divisiones' },
  { key: 'overlaps', label: 'Solapamientos' },
]

export default function ComparisonMetrics({ labelA, labelB, metricsA, metricsB }) {
  return (
    <section className="card panel-card">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Comparación</p>
          <h2 className="card-title">Métricas clave</h2>
        </div>
      </div>
      <div className="table-wrap">
        <table className="data-table compare-metrics-table">
          <thead>
            <tr>
              <th>Métrica</th>
              <th>A · {labelA}</th>
              <th>B · {labelB}</th>
            </tr>
          </thead>
          <tbody>
            {ROWS.map((row) => {
              const a = metricsA?.[row.key]
              const b = metricsB?.[row.key]
              const format = row.format || ((v) => (v === null || v === undefined || v === '' ? '—' : String(v)))
              return (
                <tr key={row.key}>
                  <td>{row.label}</td>
                  <td><strong>{format(a)}</strong></td>
                  <td><strong>{format(b)}</strong></td>
                </tr>
              )
            })}
          </tbody>
        </table>
      </div>
      <p className="muted small" style={{ marginTop: 10 }}>
        Valencia: agradable + / desagradable −. Activación: activa + / desactiva −. El rango de la barra de tiempo se aplica a ambos.
      </p>
    </section>
  )
}
