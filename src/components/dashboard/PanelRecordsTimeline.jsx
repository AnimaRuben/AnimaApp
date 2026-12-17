import DailyHistogram from './DailyHistogram'
import WeeklyHistogram from './WeeklyHistogram'
import ModalHourStats from './ModalHourStats'
import { useDashboard } from './DashboardProvider'

export default function PanelRecordsTimeline({ dailySeries, weeklySeries, hourStats, recordCount }) {
  const { range, invertSelection } = useDashboard()

  const rangeLabel = range
    ? `${new Date(range.startDate).toLocaleDateString()} — ${new Date(range.endDate).toLocaleDateString()}`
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

      <h3 className="subchart-title">Registros por día</h3>
      <DailyHistogram data={dailySeries} />

      <h3 className="subchart-title">Registros por semana</h3>
      <WeeklyHistogram data={weeklySeries} />

      <ModalHourStats hourStats={hourStats} />
    </section>
  )
}
