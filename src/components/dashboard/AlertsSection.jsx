import AlertsList, { getVisibleAlerts } from './AlertsList'
import AlertsToggle from './AlertsToggle'

export default function AlertsSection({ id, alerts, open, onToggle }) {
  return (
    <div className="alerts-section">
      <AlertsToggle
        id={id}
        count={getVisibleAlerts(alerts).length}
        open={open}
        onToggle={onToggle}
      />
      <AlertsList id={id} alerts={alerts} open={open} />
    </div>
  )
}
