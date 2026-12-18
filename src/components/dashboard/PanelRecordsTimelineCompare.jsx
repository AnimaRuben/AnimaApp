import DailyHistogramCompare from './DailyHistogramCompare'
import WeeklyHistogramCompare from './WeeklyHistogramCompare'
import WeeklyEvolutionChartCompare from './WeeklyEvolutionChartCompare'
import ModalHourStats from './ModalHourStats'
import { useDashboard } from './DashboardProvider'
import { format, parseISO } from 'date-fns'

function formatRangeDate(key, fallback) {
  if (key) {
    try {
      return format(parseISO(key), 'dd/MM/yyyy')
    } catch {
      // continuamos con el fallback
    }
  }
  return new Date(fallback).toLocaleDateString()
}

export default function PanelRecordsTimelineCompare({
  labelA,
  labelB,
  dailyA,
  dailyB,
  weeklyA,
  weeklyB,
  evolutionA,
  evolutionB,
  hourStatsA,
  hourStatsB,
  countA,
  countB,
}) {
  const { range, invertSelection } = useDashboard()

  const rangeLabel = range
    ? `${formatRangeDate(range.startDateKey, range.startDate)} — ${formatRangeDate(range.endDateKey, range.endDate)}`
    : 'Todo el rango'

  return (
    <section className="card panel-card">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Panel 1 · Comparación</p>
          <h2 className="card-title">Línea de registros (A vs B)</h2>
        </div>
        <div className="panel-meta">
          <span className="panel-meta-item">A: {countA} registros</span>
          <span className="panel-meta-item">B: {countB} registros</span>
          <span className="panel-meta-item">{rangeLabel}</span>
          <span className={`panel-meta-item ${invertSelection ? 'warning' : ''}`}>
            {invertSelection ? 'Mostrando FUERA del segmento' : 'Mostrando segmento'}
          </span>
        </div>
      </div>

      <h3 className="subchart-title">Registros por día</h3>
      <DailyHistogramCompare dataA={dailyA} dataB={dailyB} labelA={labelA} labelB={labelB} />

      <h3 className="subchart-title">Registros por semana</h3>
      <WeeklyHistogramCompare dataA={weeklyA} dataB={weeklyB} labelA={labelA} labelB={labelB} />

      <h3 className="subchart-title">Evolución semanal de valencia y activación</h3>
      <WeeklyEvolutionChartCompare dataA={evolutionA} dataB={evolutionB} labelA={labelA} labelB={labelB} />

      <div className="compare-grid" style={{ marginTop: 16 }}>
        <div>
          <p className="compare-side-label compare-side-a">A · {labelA}</p>
          <ModalHourStats hourStats={hourStatsA} />
        </div>
        <div>
          <p className="compare-side-label compare-side-b">B · {labelB}</p>
          <ModalHourStats hourStats={hourStatsB} />
        </div>
      </div>
    </section>
  )
}
