import { format, parseISO } from 'date-fns'
import DailyHistogram from './DailyHistogram'
import WeeklyHistogram from './WeeklyHistogram'
import WeeklyEvolutionChart from './WeeklyEvolutionChart'
import ModalHourStats from './ModalHourStats'
import { useDashboard } from './DashboardProvider'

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

export default function PanelRecordsTimeline({ dailySeries, weeklySeries, weeklyEvolution, hourStats, recordCount }) {
  const { range, invertSelection } = useDashboard()

  const rangeLabel = range
    ? `${formatRangeDate(range.startDateKey, range.startDate)} — ${formatRangeDate(range.endDateKey, range.endDate)}`
    : 'Todo el rango'

  return (
    <section className="card panel-card">
      <div className="panel-header">
        <div>
          <p className="eyebrow">Panel 1</p>
          <h2 className="card-title">Línea de registros</h2>
        </div>
        <div className="panel-meta">
          <span className="panel-meta-item">{recordCount} registros</span>
          <span className="panel-meta-item">{rangeLabel}</span>
          <span className={`panel-meta-item ${invertSelection ? 'warning' : ''}`}>
            {invertSelection ? 'Mostrando FUERA del segmento' : 'Mostrando segmento'}
          </span>
        </div>
      </div>

      {recordCount === 0 && (
        <p className="dashboard-empty-selection">
          No hay registros en esta selección. Prueba a ampliar el rango o desactiva “Invertir selección”.
        </p>
      )}

      <h3 className="subchart-title">Registros por día</h3>
      <DailyHistogram data={dailySeries} />

      <h3 className="subchart-title">Registros por semana</h3>
      <WeeklyHistogram data={weeklySeries} />

      <h3 className="subchart-title">Evolución semanal de valencia y activación</h3>
      <WeeklyEvolutionChart data={weeklyEvolution} />

      <ModalHourStats hourStats={hourStats} />
    </section>
  )
}
