export default function AlertsToggle({ id, count, open, onToggle }) {
  return (
    <button
      type="button"
      className="btn-secondary small alerts-toggle"
      aria-expanded={open}
      aria-controls={`alerts-${id}`}
      onClick={onToggle}
    >
      Alertas <span className="alerts-count">({count})</span>
    </button>
  )
}
