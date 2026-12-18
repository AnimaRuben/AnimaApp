import { useEffect, useMemo, useRef, useState } from 'react'
import { format, parseISO } from 'date-fns'
import QuadrantChart from './QuadrantChart'
import QuadrantCellDetail from './QuadrantCellDetail'
import { useDashboard } from './DashboardProvider'
import { fetchBodySensationsByRecordIds } from '../../lib/dashboardQueries'
import { buildDailyQuadrantIndex, buildParcels, buildQuadrantCells } from '../../lib/quadrantData'

function formatDayLabel(dateKey) {
  try {
    return format(parseISO(dateKey), 'dd/MM/yyyy')
  } catch {
    return dateKey
  }
}

export default function PanelQuadrants({
  records,
  eyebrow = 'Panel 2',
  title = 'Diagrama de cuadrantes y parcelas',
}) {
  const { range, invertSelection, selection: dashboardSelection } = useDashboard()
  const [parcelMode, setParcelMode] = useState(false)
  const [viewDay, setViewDay] = useState('all')
  const [hoveredKey, setHoveredKey] = useState(null)
  const [selection, setSelection] = useState(null) // { type:'cell'|'parcel', key, cell?, parcel? }
  const [sensationsCache, setSensationsCache] = useState({})
  const cacheRef = useRef({})
  const requestRef = useRef(0)

  // Reset de UI cuando cambia la selección de usuario/grupo.
  useEffect(() => {
    setViewDay('all')
    setSelection(null)
    setHoveredKey(null)
    setSensationsCache({})
    cacheRef.current = {}
  }, [dashboardSelection])

  const dailyIndex = useMemo(() => buildDailyQuadrantIndex(records), [records])

  // Si el día seleccionado deja de existir en el rango filtrado, volver a resumen.
  useEffect(() => {
    if (viewDay === 'all') return
    const exists = dailyIndex.some((d) => d.date === viewDay)
    if (!exists) setViewDay('all')
  }, [dailyIndex, viewDay])

  // Al cambiar el rango/selección o la vista, deseleccionar para evitar mostrar detalle obsoleto.
  useEffect(() => {
    setSelection(null)
    setHoveredKey(null)
  }, [range?.startDateKey, range?.endDateKey, invertSelection, viewDay, parcelMode])

  const recordsForView = useMemo(() => {
    if (viewDay === 'all') return records || []
    return (records || []).filter((r) => r.localDate === viewDay)
  }, [records, viewDay])

  const { cells, maxCount } = useMemo(() => buildQuadrantCells(recordsForView), [recordsForView])
  const parcels = useMemo(() => buildParcels(cells, 3), [cells])
  const maxParcelCount = useMemo(() => parcels.reduce((m, p) => Math.max(m, p.totalCount), 0), [parcels])

  const selectionKey = selection?.key || null
  const sensationsState = selectionKey ? sensationsCache[selectionKey] : null

  useEffect(() => {
    if (!selection) return
    const key = selection.key
    const recordIds = selection.type === 'parcel' ? selection.parcel.recordIds : selection.cell.recordIds
    if (!recordIds || recordIds.length === 0) {
      setSensationsCache((prev) => ({ ...prev, [key]: { loading: false, error: '', data: [] } }))
      return
    }
    if (cacheRef.current[key]) return

    let cancelled = false
    const requestId = ++requestRef.current
    setSensationsCache((prev) => ({ ...prev, [key]: { loading: true, error: '', data: [] } }))

    ;(async () => {
      try {
        const data = await fetchBodySensationsByRecordIds(recordIds)
        if (cancelled || requestId !== requestRef.current) return
        const next = { loading: false, error: '', data }
        cacheRef.current[key] = next
        setSensationsCache((prev) => ({ ...prev, [key]: next }))
      } catch (err) {
        if (cancelled || requestId !== requestRef.current) return
        const next = { loading: false, error: err?.message || 'No se pudieron cargar las sensaciones.', data: [] }
        cacheRef.current[key] = next
        setSensationsCache((prev) => ({ ...prev, [key]: next }))
      }
    })()

    return () => {
      cancelled = true
    }
  }, [selection])

  const rangeLabel = range
    ? `${formatDayLabel(range.startDateKey)} — ${formatDayLabel(range.endDateKey)}`
    : 'Todo el rango'

  const viewLabel = viewDay === 'all' ? 'Resumen del periodo' : `Día ${formatDayLabel(viewDay)}`
  const daysWithData = dailyIndex.length

  const handleSelectCell = (cell) => {
    setSelection({ type: 'cell', key: `cell:${cell.key}`, cell })
  }

  const handleSelectParcel = (parcel) => {
    setSelection({ type: 'parcel', key: parcel.id, parcel })
  }

  // Cuando estamos en modo parcela, la selección de celda debe resolverse a su parcela.
  const handleSelectCellInParcelMode = (cell) => {
    const parcel = parcels.find((p) => p.cellKeys.has(cell.key))
    if (parcel) handleSelectParcel(parcel)
    else handleSelectCell(cell)
  }

  const handleHoverCell = (cell) => {
    if (!cell) return
    setHoveredKey(cell.key)
    if (parcelMode) return
    handleSelectCell(cell)
  }

  const handleHoverParcel = (parcel) => {
    if (!parcel) return
    setHoveredKey(parcel.id)
    handleSelectParcel(parcel)
  }

  return (
    <section className="card panel-card">
      <div className="panel-header">
        <div>
          <p className="eyebrow">{eyebrow}</p>
          <h2 className="card-title">{title}</h2>
        </div>
        <div className="panel-meta">
          <span className="panel-meta-item">{recordsForView.length} registros (vista)</span>
          <span className="panel-meta-item">{rangeLabel}</span>
          <span className={`panel-meta-item ${invertSelection ? 'warning' : ''}`}>
            {invertSelection ? 'Mostrando FUERA del segmento' : 'Mostrando segmento'}
          </span>
        </div>
      </div>

      <div className="quadrant-controls">
        <label className="field quadrant-view-select">
          <span className="field-label">Vista</span>
          <select className="input" value={viewDay} onChange={(e) => setViewDay(e.target.value)}>
            <option value="all">Resumen del periodo ({(records || []).length} registros)</option>
            {dailyIndex.map((d) => (
              <option key={d.date} value={d.date}>
                {formatDayLabel(d.date)} ({d.count} registro{d.count === 1 ? '' : 's'})
              </option>
            ))}
          </select>
        </label>

        <label className="quadrant-toggle">
          <input
            type="checkbox"
            checked={parcelMode}
            onChange={(e) => setParcelMode(e.target.checked)}
          />
          <span>Ver parcelas</span>
        </label>
      </div>

      <p className="muted small quadrant-help">
        {viewLabel}. Días con registros en el periodo: {daysWithData}.{' '}
        {parcelMode
          ? 'Las casillas anexas con nombres similares (distancia Levenshtein ≤ 3) se fusionan en una misma parcela.'
          : 'Cada casilla muestra el nombre más frecuente. El asterisco (*) indica que hay más nombres.'}
      </p>

      {recordsForView.length === 0 ? (
        <p className="dashboard-empty-selection">
          No hay registros en esta vista. Prueba con otro día o amplía el rango en la barra de tiempo.
        </p>
      ) : (
        <>
          <QuadrantChart
            cells={cells}
            maxCount={maxCount}
            parcels={parcels}
            maxParcelCount={maxParcelCount}
            parcelMode={parcelMode}
            selectedKey={selectionKey}
            hoveredKey={hoveredKey}
            onHoverCell={parcelMode ? handleHoverParcel : handleHoverCell}
            onLeaveCell={() => setHoveredKey(null)}
            onSelectCell={parcelMode ? handleSelectCellInParcelMode : handleSelectCell}
            onSelectParcel={handleSelectParcel}
          />

          <div className="quadrant-legend">
            <span className="legend-dot quadrant-low" /> Menos registros
            <span className="legend-dot quadrant-high" /> Más registros
            <span className="quadrant-legend-note muted small">El color se intensifica con la cantidad de registros en la casilla/parcel.</span>
          </div>

          <QuadrantCellDetail selection={selection} sensationsState={sensationsState} />
        </>
      )}
    </section>
  )
}
