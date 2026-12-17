import { format } from 'date-fns'
import { useDashboard } from './DashboardProvider'
import { rangeFromIndices } from '../../lib/dashboardData'

export default function TimeBar({ dailySeries, loading }) {
  const { range, setRange, invertSelection, toggleInvertSelection, resetRange } = useDashboard()

  if (loading) {
    return <div className="dashboard-loading-block">Cargando barra de tiempo...</div>
  }

  if (!dailySeries || dailySeries.length === 0) {
    return <p className="muted">No hay registros para mostrar en la barra de tiempo.</p>
  }

  const lastIndex = dailySeries.length - 1
  const startIndex = range?.startIndex ?? 0
  const endIndex = range?.endIndex ?? lastIndex

  const leftPct = (startIndex / lastIndex) * 100
  const rightPct = ((endIndex - startIndex) / lastIndex) * 100

  function handleRangeChange(value) {
    const parsed = Number(value)
    if (!Number.isFinite(parsed)) return
    setRange(rangeFromIndices(dailySeries, parsed, endIndex))
  }

  function handleRangeEnd(value) {
    const parsed = Number(value)
    if (!Number.isFinite(parsed)) return
    setRange(rangeFromIndices(dailySeries, startIndex, parsed))
  }

  return (
    <div className="timebar">
      <div className="timebar-header">
        <div>
          <p className="eyebrow">Barra de tiempo compartida</p>
          <h2 className="card-title">Selecciona un periodo</h2>
        </div>
        <div className="timebar-actions">
          <button type="button" className={`btn-secondary small ${invertSelection ? 'active-filter' : ''}`} onClick={toggleInvertSelection}>
            {invertSelection ? 'Selección invertida' : 'Invertir selección'}
          </button>
          <button type="button" className="btn-secondary small" onClick={resetRange}>
            Ver todo
          </button>
        </div>
      </div>

      <p className="muted small">
        Arrastra los controles para elegir un segmento. El Panel 1 mostrará solo ese segmento
        {invertSelection ? ' —ahora está invertido: muestra todo lo de fuera.' : ' o podrás invertir la selección.'}
      </p>

      <div className="timebar-track-wrap">
        <div className="timebar-track" role="slider" aria-label="Inicio del rango" aria-valuemin={0} aria-valuemax={lastIndex} aria-valuenow={startIndex}>
          <div
            className="timebar-selection"
            style={{ left: `${leftPct}%`, width: `${Math.max(rightPct, 0)}%` }}
          />
          {dailySeries.map((point, idx) => (
            <button
              key={point.date}
              type="button"
              className={`timebar-dot ${idx >= startIndex && idx <= endIndex ? 'selected' : ''}`}
              style={{ left: `${(idx / lastIndex) * 100}%` }}
              onClick={() => setRange(rangeFromIndices(dailySeries, idx, idx))}
              title={`${point.date}: ${point.count} registros`}
              aria-label={`${point.date}, ${point.count} registros`}
            />
          ))}
        </div>

        <div className="timebar-sliders">
          <input
            type="range"
            min={0}
            max={lastIndex}
            value={startIndex}
            onChange={(e) => handleRangeChange(e.target.value)}
            aria-label="Fecha de inicio del rango"
          />
          <input
            type="range"
            min={0}
            max={lastIndex}
            value={endIndex}
            onChange={(e) => handleRangeEnd(e.target.value)}
            aria-label="Fecha de fin del rango"
          />
        </div>
      </div>

      <div className="timebar-range-label">
        <span>{format(new Date(dailySeries[startIndex].timestamp), 'dd/MM/yyyy')}</span>
        <span>{format(new Date(dailySeries[endIndex].timestamp), 'dd/MM/yyyy')}</span>
      </div>
    </div>
  )
}
