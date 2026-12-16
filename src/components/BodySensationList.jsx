import LikertScale from './LikertScale'

function emptyRow() {
  return {
    localId: `${Date.now()}-${Math.random().toString(16).slice(2)}`,
    bodyPart: '',
    sensation: '',
    intensity: null,
  }
}

export default function BodySensationList({ rows, onChange }) {
  function addRow() {
    onChange([...rows, emptyRow()])
  }

  function removeRow(localId) {
    onChange(rows.filter((r) => r.localId !== localId))
  }

  function updateRow(localId, field, value) {
    onChange(
      rows.map((r) => (r.localId === localId ? { ...r, [field]: value } : r))
    )
  }

  return (
    <div className="sensation-list">
      {rows.length === 0 && (
        <p className="muted empty-note">
          Sin sensaciones corporales registradas (opcional). Puedes añadir una si lo deseas.
        </p>
      )}

      {rows.map((row, index) => (
        <div key={row.localId} className="sensation-row">
          <div className="sensation-row-header">
            <span className="sensation-row-title">Sensación {index + 1}</span>
            <button
              type="button"
              className="btn-link-danger"
              onClick={() => removeRow(row.localId)}
              aria-label={`Quitar sensación ${index + 1}`}
            >
              Quitar
            </button>
          </div>

          <div className="sensation-fields">
            <label className="field">
              <span className="field-label">Parte del cuerpo</span>
              <input
                type="text"
                className="input"
                placeholder="Ej. pecho, garganta..."
                value={row.bodyPart}
                onChange={(e) => updateRow(row.localId, 'bodyPart', e.target.value)}
                maxLength={60}
              />
            </label>

            <label className="field">
              <span className="field-label">Sensación</span>
              <input
                type="text"
                className="input"
                placeholder="Ej. tensión, calor, nudo..."
                value={row.sensation}
                onChange={(e) => updateRow(row.localId, 'sensation', e.target.value)}
                maxLength={60}
              />
            </label>
          </div>

          <div className="field">
            <span className="field-label">Intensidad</span>
            <LikertScale
              name={`sensation-intensity-${row.localId}`}
              value={row.intensity}
              onChange={(n) => updateRow(row.localId, 'intensity', n)}
              leftLabel="Muy leve"
              rightLabel="Muy intensa"
            />
          </div>
        </div>
      ))}

      <button type="button" className="btn-secondary" onClick={addRow}>
        + Añadir sensación
      </button>
    </div>
  )
}
