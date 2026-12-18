import { useMemo, useState } from 'react'
import { confirmRulerDissonance, deleteRulerDissonance } from '../../lib/dashboardQueries'
import { buildDivisions, buildOverlaps, detectDissonances } from '../../lib/panel3Data'
import { getQuadrantOptions, quadrantLabelFromValues } from '../../lib/rulerDictionary'

const QUADRANT_OPTIONS = getQuadrantOptions()

function formatQuadrant(valence, activation) {
  if (!valence || !activation) return '—'
  return quadrantLabelFromValues(valence, activation)
}

function recordLabel(record) {
  const when = record?.created_at ? new Date(record.created_at).toLocaleString() : ''
  return when ? `(${when})` : ''
}

function DissonanceItem({ item, adminUserId, onConfirmed, busyId, setBusyId }) {
  const [expected, setExpected] = useState(() => {
    if (item.expectedValence && item.expectedActivation) return `${item.expectedValence}|${item.expectedActivation}`
    return ''
  })
  const [expectedVInt, setExpectedVInt] = useState('')
  const [expectedAInt, setExpectedAInt] = useState('')
  const [error, setError] = useState('')

  const isBusy = busyId === item.recordId

  async function handleConfirm() {
    setError('')
    if (!expected) {
      setError('Selecciona el cuadrante esperado según RULER.')
      return
    }
    if (!adminUserId) {
      setError('No se encontró el usuario administrador.')
      return
    }
    const [expectedValence, expectedActivation] = expected.split('|')
    const payload = {
      user_id: item.userId,
      record_id: item.recordId,
      feeling_word: item.feelingWord,
      user_valence: item.userValence,
      user_activation: item.userActivation,
      user_valence_intensity: item.userValenceIntensity ?? null,
      user_activation_intensity: item.userActivationIntensity ?? null,
      expected_valence: expectedValence,
      expected_activation: expectedActivation,
      expected_intensity_valence: expectedVInt ? Number(expectedVInt) : null,
      expected_intensity_activation: expectedAInt ? Number(expectedAInt) : null,
      detection_type: item.detectionType,
      confirmed_by: adminUserId,
    }

    try {
      setBusyId(item.recordId)
      await confirmRulerDissonance(payload)
      await onConfirmed()
    } catch (err) {
      console.error(err)
      setError(err?.message || 'No se pudo guardar la disonancia.')
    } finally {
      setBusyId(null)
    }
  }

  return (
    <div className="dissonance-item">
      <div className="dissonance-item-main">
        <p className="dissonance-word">
          <strong>{item.feelingWord || '(sin nombre)'}</strong>{' '}
          <span className="muted small">{recordLabel(item.record)}</span>
        </p>
        <p className="small">
          <span className="badge">{item.detectionType === 'missing_in_dictionary' ? 'No está en diccionario' : 'Cuadrante distinto'}</span>
        </p>
        <p className="small muted">
          Usuario marcó: <strong>{formatQuadrant(item.userValence, item.userActivation)}</strong>
          {item.userValenceIntensity ? ` (V ${item.userValenceIntensity}, A ${item.userActivationIntensity})` : ''}
        </p>
        {item.detectionType === 'quadrant_mismatch' && item.match?.canonical && (
          <p className="small muted">
            RULER (diccionario): <strong>{formatQuadrant(item.expectedValence, item.expectedActivation)}</strong> (coincide con “{item.match.canonical}”)
          </p>
        )}
        {item.detectionType === 'missing_in_dictionary' && item.match?.status === 'ambiguous' && (
          <p className="small muted">Coincidencia ambigua en el diccionario; revisa manualmente.</p>
        )}
      </div>

      <div className="dissonance-form">
        <label className="field">
          <span className="field-label">Cuadrante esperado (RULER)</span>
          <select className="input" value={expected} onChange={(e) => setExpected(e.target.value)} disabled={isBusy}>
            <option value="">Selecciona...</option>
            {QUADRANT_OPTIONS.map((q) => (
              <option key={q.key} value={q.key}>{q.label}</option>
            ))}
          </select>
        </label>
        <div className="dissonance-intensities">
          <label className="field">
            <span className="field-label">Int. valencia (opcional)</span>
            <select className="input" value={expectedVInt} onChange={(e) => setExpectedVInt(e.target.value)} disabled={isBusy}>
              <option value="">—</option>
              {[1,2,3,4,5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Int. activación (opcional)</span>
            <select className="input" value={expectedAInt} onChange={(e) => setExpectedAInt(e.target.value)} disabled={isBusy}>
              <option value="">—</option>
              {[1,2,3,4,5].map((n) => <option key={n} value={n}>{n}</option>)}
            </select>
          </label>
        </div>
        {error && <p className="error-text small">{error}</p>}
        <button type="button" className="btn-primary small" onClick={handleConfirm} disabled={isBusy}>
          {isBusy ? 'Guardando...' : 'Confirmar disonancia'}
        </button>
      </div>
    </div>
  )
}

export default function PanelDissonances({
  records,
  selection,
  dissonances,
  dissonancesError,
  adminUserId,
  onDissonanceConfirmed,
}) {
  const [busyId, setBusyId] = useState(null)
  const [deleteError, setDeleteError] = useState('')

  const { pending, confirmedInRange, confirmedAllLoaded } = useMemo(
    () => detectDissonances(records, dissonances),
    [records, dissonances]
  )
  const divisions = useMemo(() => buildDivisions(records), [records])
  const overlaps = useMemo(() => buildOverlaps(records), [records])

  const showUser = selection?.type !== 'user'
  const profileLabel = (userId) => userId ? `Usuario: ${userId.slice(0, 8)}…` : ''

  async function handleDelete(id) {
    setDeleteError('')
    try {
      await deleteRulerDissonance(id)
      await onDissonanceConfirmed()
    } catch (err) {
      console.error(err)
      setDeleteError(err?.message || 'No se pudo eliminar la disonancia.')
    }
  }

  return (
    <section className="card panel-card">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Panel 3</p>
          <h2 className="card-title">Disonancias, divisiones y solapamientos</h2>
        </div>
        <div className="panel-meta">
          <span className="panel-meta-item">{pending.length} pendientes</span>
          <span className="panel-meta-item">{confirmedAllLoaded.length} confirmadas</span>
          <span className="panel-meta-item">{divisions.length} divisiones</span>
          <span className="panel-meta-item">{overlaps.length} solapamientos</span>
        </div>
      </div>

      {dissonancesError && (
        <p className="error-text small" style={{ marginBottom: 12 }}>
          No se pudieron cargar/guardar disonancias confirmadas. Si es la primera vez, ejecuta el SQL <code>phase2c_ruler_dissonances.sql</code> en Supabase. Detalle: {dissonancesError}
        </p>
      )}

      <div className="panel3-block">
        <h3 className="subchart-title">Disonancias detectadas (pendientes de confirmar)</h3>
        <p className="muted small">
          Se comparan las palabras del usuario con el diccionario RULER (con normalización morfológica). Debes revisar y confirmar manualmente.
        </p>
        {pending.length === 0 ? (
          <p className="muted small">No hay disonancias pendientes en la selección actual.</p>
        ) : (
          <div className="dissonance-list">
            {pending.map((item) => (
              <DissonanceItem
                key={item.recordId}
                item={item}
                adminUserId={adminUserId}
                onConfirmed={onDissonanceConfirmed}
                busyId={busyId}
                setBusyId={setBusyId}
              />
            ))}
          </div>
        )}
      </div>

      <div className="panel3-block">
        <h3 className="subchart-title">Disonancias confirmadas</h3>
        {deleteError && <p className="error-text small">{deleteError}</p>}
        {confirmedAllLoaded.length === 0 ? (
          <p className="muted small">No hay disonancias confirmadas para esta selección.</p>
        ) : (
          <div className="table-wrap">
            <table className="data-table">
              <thead>
                <tr>
                  {showUser && <th>Usuario</th>}
                  <th>Palabra</th>
                  <th>Cuadrante usuario</th>
                  <th>Cuadrante esperado (RULER)</th>
                  <th>Tipo</th>
                  <th>Fecha</th>
                  <th></th>
                </tr>
              </thead>
              <tbody>
                {confirmedAllLoaded.map((d) => (
                  <tr key={d.id}>
                    {showUser && <td className="muted small">{(d.user_id || '').slice(0, 8)}…</td>}
                    <td><strong>{d.feeling_word}</strong></td>
                    <td>{formatQuadrant(d.user_valence, d.user_activation)}</td>
                    <td>{formatQuadrant(d.expected_valence, d.expected_activation)}</td>
                    <td className="small">{d.detection_type === 'missing_in_dictionary' ? 'No estaba en diccionario' : 'Cuadrante distinto'}</td>
                    <td className="small muted">{d.created_at ? new Date(d.created_at).toLocaleString() : '—'}</td>
                    <td>
                      <button type="button" className="btn-link-danger" onClick={() => handleDelete(d.id)}>Eliminar</button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        {confirmedInRange.length !== confirmedAllLoaded.length && confirmedAllLoaded.length > 0 && (
          <p className="muted small" style={{ marginTop: 8 }}>
            Mostrando todas las disonancias confirmadas cargadas para la selección (incluye registros fuera del rango actual si ya estaban confirmadas).
          </p>
        )}
      </div>

      <div className="panel3-block">
        <h3 className="subchart-title">Divisiones</h3>
        <p className="muted small">Un mismo nombre asociado a dos o más ubicaciones (casillas) diferentes.</p>
        {divisions.length === 0 ? (
          <p className="muted small">No se han detectado divisiones.</p>
        ) : (
          <div className="panel3-list">
            {divisions.map((d) => (
              <div key={d.key} className="panel3-list-item">
                <p><strong>{d.name}</strong> <span className="muted small">({d.totalCount} registros, {d.locationCount} ubicaciones)</span></p>
                <ul className="panel3-sublist">
                  {d.locations.map((loc) => (
                    <li key={loc.key}>
                      {loc.quadrant} — valencia {loc.valence} {loc.valenceIntensity}, activación {loc.activation} {loc.activationIntensity}
                      {' '}<span className="muted">({loc.count})</span>
                    </li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>

      <div className="panel3-block">
        <h3 className="subchart-title">Solapamientos</h3>
        <p className="muted small">Una misma ubicación (casilla) con más de un nombre diferente.</p>
        {overlaps.length === 0 ? (
          <p className="muted small">No se han detectado solapamientos.</p>
        ) : (
          <div className="panel3-list">
            {overlaps.map((o) => (
              <div key={o.key} className="panel3-list-item">
                <p><strong>{o.label}</strong> <span className="muted small">({o.totalCount} registros, {o.nameCount} nombres)</span></p>
                <p className="small muted">{o.quadrant}</p>
                <ul className="panel3-sublist">
                  {o.names.map((n) => (
                    <li key={n.name}>{n.name} <span className="muted">({n.count})</span></li>
                  ))}
                </ul>
              </div>
            ))}
          </div>
        )}
      </div>
    </section>
  )
}
