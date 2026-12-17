import { quadrantLabel } from '../../lib/quadrantData'

function groupSensations(sensations) {
  const map = new Map()
  for (const s of sensations || []) {
    const part = String(s.body_part || '').trim() || '(sin parte)'
    const sensation = String(s.sensation || '').trim() || '(sin sensación)'
    const intensity = Number(s.intensity) || 0
    const key = `${part.toLowerCase()}|${sensation.toLowerCase()}|${intensity}`
    const prev = map.get(key)
    if (prev) {
      prev.count += 1
    } else {
      map.set(key, { part, sensation, intensity, count: 1 })
    }
  }
  return [...map.values()].sort(
    (a, b) => b.count - a.count || a.part.localeCompare(b.part, 'es') || a.sensation.localeCompare(b.sensation, 'es')
  )
}

export default function QuadrantCellDetail({ selection, sensationsState }) {
  if (!selection) {
    return (
      <div className="quadrant-detail empty">
        <p className="muted small">
          Pasa el cursor o toca una casilla para ver los nombres, las sensaciones corporales y las descripciones asociadas.
        </p>
      </div>
    )
  }

  const { type, cell, parcel } = selection
  const title = type === 'parcel'
    ? `Parcela: ${parcel.label}`
    : `Casilla: ${quadrantLabel(cell.x, cell.y)}`
  const names = type === 'parcel' ? parcel.names : cell.names
  const descriptions = type === 'parcel' ? (parcel.descriptions || []) : (cell.descriptions || [])
  const total = type === 'parcel' ? parcel.totalCount : cell.count
  const coords = type === 'parcel'
    ? `${parcel.cells.length} casillas combinadas`
    : `x=${cell.x > 0 ? '+' : ''}${cell.x}, y=${cell.y > 0 ? '+' : ''}${cell.y}`

  const { loading, error, data } = sensationsState || { loading: false, error: '', data: [] }
  const grouped = groupSensations(data)

  return (
    <div className="quadrant-detail">
      <div className="quadrant-detail-header">
        <div>
          <p className="eyebrow">Detalle</p>
          <h3 className="quadrant-detail-title">{title}</h3>
          <p className="muted small">{coords} · {total} registro{total === 1 ? '' : 's'}</p>
        </div>
      </div>

      <div className="quadrant-detail-grid">
        <div className="quadrant-detail-block">
          <h4 className="quadrant-detail-subtitle">Nombres (frecuencia)</h4>
          {names.length === 0 ? (
            <p className="muted small">Sin nombres.</p>
          ) : (
            <ul className="quadrant-name-list">
              {names.map((n) => (
                <li key={n.name} className="quadrant-name-item">
                  <span className="quadrant-name-text">{n.name}</span>
                  <span className="quadrant-name-count">{n.count}</span>
                </li>
              ))}
            </ul>
          )}
          {names.length > 1 && (
            <p className="muted small">* Hay más de un nombre en esta {type === 'parcel' ? 'parcela' : 'casilla'}.</p>
          )}
        </div>

        <div className="quadrant-detail-block">
          <h4 className="quadrant-detail-subtitle">Sensaciones corporales asociadas</h4>
          {loading && <p className="muted small">Cargando sensaciones...</p>}
          {!loading && error && <p className="error-text small">{error}</p>}
          {!loading && !error && grouped.length === 0 && (
            <p className="muted small">No hay sensaciones corporales registradas para estos registros.</p>
          )}
          {!loading && !error && grouped.length > 0 && (
            <ul className="quadrant-sensation-list">
              {grouped.map((s) => (
                <li key={`${s.part}-${s.sensation}-${s.intensity}`} className="quadrant-sensation-item">
                  <span className="quadrant-sensation-main">
                    <strong>{s.part}</strong>: {s.sensation} <span className="muted">(int. {s.intensity})</span>
                  </span>
                  {s.count > 1 && <span className="quadrant-name-count">{s.count}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="quadrant-detail-block quadrant-detail-block-full">
          <h4 className="quadrant-detail-subtitle">Descripción (opcional)</h4>
          {descriptions.length === 0 ? (
            <p className="muted small">Sin descripción.</p>
          ) : (
            <ul className="quadrant-description-list">
              {descriptions.map((d) => (
                <li key={d.text} className="quadrant-description-item">
                  <span className="quadrant-description-text">“{d.text}”</span>
                  {d.count > 1 && <span className="quadrant-name-count">{d.count}</span>}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  )
}
