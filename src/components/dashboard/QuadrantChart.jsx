import { memo } from 'react'
import {
  AXIS_MARGIN,
  BOTTOM_MARGIN,
  CELL_PX,
  GRID_PX,
  SVG_HEIGHT,
  SVG_WIDTH,
  cellFill,
  cellToSvgRect,
  parcelCentroid,
  parcelFill,
  parcelToPath,
  quadrantLabel,
  truncateLabel,
} from '../../lib/quadrantData'

const X_VALUES = [-5, -4, -3, -2, -1, 1, 2, 3, 4, 5]
const Y_VALUES = [5, 4, 3, 2, 1, -1, -2, -3, -4, -5]

function buildGridCells() {
  const cells = []
  for (const y of Y_VALUES) {
    for (const x of X_VALUES) {
      cells.push({ x, y, key: `${x},${y}` })
    }
  }
  return cells
}

const GRID_CELLS = buildGridCells()

function QuadrantChartBase({
  cells,
  maxCount,
  parcels,
  maxParcelCount,
  parcelMode,
  selectedKey,
  hoveredKey,
  onHoverCell,
  onLeaveCell,
  onSelectCell,
  onSelectParcel,
}) {
  const cellByKey = new Map((cells || []).map((c) => [c.key, c]))
  const parcelByCellKey = new Map()
  if (parcelMode) {
    for (const parcel of parcels || []) {
      for (const key of parcel.cellKeys) parcelByCellKey.set(key, parcel)
    }
  }

  const handleCellActivate = (key) => {
    const cell = cellByKey.get(key)
    if (cell) onSelectCell(cell)
  }

  const handleParcelActivate = (parcel) => {
    onSelectParcel(parcel)
  }

  return (
    <div className="quadrant-chart-wrap">
      <svg
        className="quadrant-chart"
        viewBox={`0 0 ${SVG_WIDTH} ${SVG_HEIGHT}`}
        role="img"
        aria-label="Diagrama de cuadrantes de valencia y activación"
      >
        <defs>
          <style>{`
            .q-axis-label { font: 12px sans-serif; fill: #51635c; }
            .q-axis-title { font: 13px sans-serif; fill: #34413c; font-weight: 600; }
            .q-tick { font: 10px sans-serif; fill: #6f7f79; }
            .q-cell-name { font: 9px sans-serif; fill: #18352a; pointer-events: none; }
            .q-cell-count { font: 9px sans-serif; fill: #27463b; pointer-events: none; }
            .q-empty { fill: #f7faf9; }
          `}</style>
        </defs>

        {/* Fondo */}
        <rect x={AXIS_MARGIN} y={AXIS_MARGIN} width={GRID_PX} height={GRID_PX} fill="#fbfdfc" />

        {/* Celdas base */}
        {GRID_CELLS.map(({ x, y, key }) => {
          const rect = cellToSvgRect(x, y)
          const cell = cellByKey.get(key)
          const parcel = parcelByCellKey.get(key)
          const isSelected = parcelMode
            ? (selectedKey && parcel && selectedKey === parcel.id)
            : selectedKey === key
          const isHovered = parcelMode
            ? (hoveredKey && parcel && hoveredKey === parcel.id)
            : hoveredKey === key

          const fill = cell
            ? (parcelMode ? cellFill(cell.count, maxCount) : cellFill(cell.count, maxCount))
            : '#f7faf9'

          return (
            <g
              key={key}
              className={`quadrant-cell-g ${cell ? 'has-data' : 'empty'} ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}`}
              onMouseEnter={() => {
                if (parcelMode && parcel) onHoverCell(parcel)
                else if (!parcelMode && cell) onHoverCell(cell)
              }}
              onMouseLeave={onLeaveCell}
              onClick={() => {
                if (parcelMode && parcel) handleParcelActivate(parcel)
                else if (!parcelMode && cell) handleCellActivate(key)
              }}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                if (parcelMode && parcel) handleParcelActivate(parcel)
                else if (!parcelMode && cell) handleCellActivate(key)
              }}
              role={cell ? 'button' : undefined}
              tabIndex={cell ? 0 : undefined}
              aria-label={cell ? `Casilla ${quadrantLabel(x, y)}, ${cell.count} registros` : undefined}
            >
              <rect
                x={rect.x}
                y={rect.y}
                width={rect.width}
                height={rect.height}
                fill={parcelMode && parcel ? parcelFill(parcel.totalCount, maxParcelCount) : fill}
                stroke={isSelected ? '#1f4d3d' : isHovered ? '#4f7c6a' : '#d7e2dd'}
                strokeWidth={isSelected ? 2 : 1}
                opacity={parcelMode && !parcel && cell ? 0.35 : 1}
              />
              {!parcelMode && cell && (
                <>
                  <text
                    x={rect.x + rect.width / 2}
                    y={rect.y + rect.height / 2 - 2}
                    textAnchor="middle"
                    className="q-cell-name"
                  >
                    {truncateLabel(cell.topName, 10)}{cell.names.length > 1 ? '*' : ''}
                  </text>
                  <text
                    x={rect.x + rect.width / 2}
                    y={rect.y + rect.height / 2 + 10}
                    textAnchor="middle"
                    className="q-cell-count"
                  >
                    {cell.count}
                  </text>
                </>
              )}
            </g>
          )
        })}

        {/* Líneas de cuadrícula */}
        {Array.from({ length: 11 }).map((_, i) => {
          const pos = AXIS_MARGIN + i * CELL_PX
          return (
            <g key={`grid-${i}`}>
              <line x1={AXIS_MARGIN} y1={pos} x2={AXIS_MARGIN + GRID_PX} y2={pos} stroke="#dbe6e1" strokeWidth={i === 5 ? 0 : 1} />
              <line x1={pos} y1={AXIS_MARGIN} x2={pos} y2={AXIS_MARGIN + GRID_PX} stroke="#dbe6e1" strokeWidth={i === 5 ? 0 : 1} />
            </g>
          )
        })}

        {/* Ejes centrales */}
        <line
          x1={AXIS_MARGIN + GRID_PX / 2}
          y1={AXIS_MARGIN}
          x2={AXIS_MARGIN + GRID_PX / 2}
          y2={AXIS_MARGIN + GRID_PX}
          stroke="#51635c"
          strokeWidth={2}
        />
        <line
          x1={AXIS_MARGIN}
          y1={AXIS_MARGIN + GRID_PX / 2}
          x2={AXIS_MARGIN + GRID_PX}
          y2={AXIS_MARGIN + GRID_PX / 2}
          stroke="#51635c"
          strokeWidth={2}
        />

        {/* Parcelas fusionadas (modo parcela) */}
        {parcelMode && (parcels || []).map((parcel) => {
          const d = parcelToPath(parcel.cells)
          if (!d) return null
          const center = parcelCentroid(parcel.cells)
          const isSelected = selectedKey === parcel.id
          const isHovered = hoveredKey === parcel.id
          return (
            <g
              key={parcel.id}
              className={`quadrant-parcel ${isSelected ? 'selected' : ''} ${isHovered ? 'hovered' : ''}`}
              onMouseEnter={() => onHoverCell(parcel)}
              onMouseLeave={onLeaveCell}
              onClick={() => handleParcelActivate(parcel)}
              onKeyDown={(e) => {
                if (e.key !== 'Enter' && e.key !== ' ') return
                e.preventDefault()
                handleParcelActivate(parcel)
              }}
              role="button"
              tabIndex={0}
              aria-label={`Parcela ${parcel.label}, ${parcel.totalCount} registros`}
            >
              <path
                d={d}
                fill={parcelFill(parcel.totalCount, maxParcelCount)}
                fillOpacity={0.88}
                stroke={isSelected ? '#1f4d3d' : '#3f6a58'}
                strokeWidth={isSelected ? 3 : 2}
              />
              <text
                x={center.cx}
                y={center.cy - 2}
                textAnchor="middle"
                className="q-cell-name"
                style={{ fontSize: '10px', fontWeight: 700 }}
              >
                {truncateLabel(parcel.label, 14)}{parcel.names.length > 1 ? '*' : ''}
              </text>
              <text
                x={center.cx}
                y={center.cy + 11}
                textAnchor="middle"
                className="q-cell-count"
                style={{ fontSize: '10px' }}
              >
                {parcel.totalCount}
              </text>
            </g>
          )
        })}

        {/* Ticks y etiquetas */}
        {X_VALUES.map((x) => {
          const { x: rx, width } = cellToSvgRect(x, 1)
          return (
            <text key={`xt-${x}`} x={rx + width / 2} y={AXIS_MARGIN + GRID_PX + 16} textAnchor="middle" className="q-tick">
              {x > 0 ? `+${x}` : `${x}`}
            </text>
          )
        })}
        {Y_VALUES.map((y) => {
          const { y: ry, height } = cellToSvgRect(-1, y)
          return (
            <text key={`yt-${y}`} x={AXIS_MARGIN - 8} y={ry + height / 2 + 3} textAnchor="end" className="q-tick">
              {y > 0 ? `+${y}` : `${y}`}
            </text>
          )
        })}

        {/* Títulos de ejes */}
        <text x={AXIS_MARGIN + GRID_PX / 2} y={AXIS_MARGIN + GRID_PX + 38} textAnchor="middle" className="q-axis-title">
          Valencia (desagradable ← | → agradable)
        </text>
        <text
          x={14}
          y={AXIS_MARGIN + GRID_PX / 2}
          textAnchor="middle"
          className="q-axis-title"
          transform={`rotate(-90 14 ${AXIS_MARGIN + GRID_PX / 2})`}
        >
          Activación (desactiva ↓ | ↑ activa)
        </text>

        {/* Etiquetas de cuadrantes */}
        <text x={AXIS_MARGIN + GRID_PX * 0.75} y={AXIS_MARGIN + 14} textAnchor="middle" className="q-axis-label">Agradable / Activa</text>
        <text x={AXIS_MARGIN + GRID_PX * 0.25} y={AXIS_MARGIN + 14} textAnchor="middle" className="q-axis-label">Desagradable / Activa</text>
        <text x={AXIS_MARGIN + GRID_PX * 0.25} y={AXIS_MARGIN + GRID_PX - 6} textAnchor="middle" className="q-axis-label">Desagradable / Desactiva</text>
        <text x={AXIS_MARGIN + GRID_PX * 0.75} y={AXIS_MARGIN + GRID_PX - 6} textAnchor="middle" className="q-axis-label">Agradable / Desactiva</text>
      </svg>
    </div>
  )
}

const QuadrantChart = memo(QuadrantChartBase)
export default QuadrantChart
